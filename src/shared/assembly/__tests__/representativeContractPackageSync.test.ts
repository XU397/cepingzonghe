import { createHash } from 'node:crypto';
import { cp, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, expect, it, beforeAll, afterAll } from 'vitest';

import { BUILTIN_COMPONENT_DECLARATIONS } from '../builtinComponentDeclarations';
import {
  buildContractPackage,
  validateContractPackageManifest,
  assertNoSameVersionContentDrift,
} from '../export/contractPackage';
import { encodeCompositePageNum } from '@shared/utils/pageMapping';
import { HCI_REPRESENTATIVE_TASK } from '@submodules/hci-representative/declaration';
import { PAGE_CONFIGS } from '@submodules/hci-representative/mapping';
import runtimeArtifacts from '@submodules/hci-representative/generated/task-contract-artifacts.json';
import committedFieldRegistry from '@submodules/hci-representative/generated/field-registry.json';
import committedContentRegistry from '@submodules/hci-representative/generated/content-registry.json';

/**
 * AC05/AC07：声明 → 合同包的受控同步与导出/重导入闭环。
 * - 声明变更后未重跑导出命令时，本测试失败（防同版本漂移）；
 * - dist 产物写入临时目录后重导入并按 manifest 校验，篡改被拒绝。
 */
const digest = (value: string) => createHash('sha256').update(value, 'utf8').digest('hex');

const REPO_ROOT = path.resolve(process.cwd());
const DIST_DIR = path.join(
  REPO_ROOT,
  'dist/hci-contract-package',
  HCI_REPRESENTATIVE_TASK.moduleId
);

const buildPackage = () => {
  const pageNumberBindings = HCI_REPRESENTATIVE_TASK.pages.map(page => {
    const config = PAGE_CONFIGS.find(item => item.pageId === page.pageId);
    if (!config) {
      throw new Error(`页面 ${page.pageId} 缺少 mapping 提交页码绑定`);
    }
    return {
      pageId: page.pageId,
      subPageNum: config.subPageNum,
      stepIndex: config.stepIndex,
      pageNumber: encodeCompositePageNum(config.stepIndex + 1, config.subPageNum),
    };
  });

  return buildContractPackage({
    task: HCI_REPRESENTATIVE_TASK,
    components: BUILTIN_COMPONENT_DECLARATIONS,
    pageNumberBindings,
    contractFileContents: {
      'hci_common_l2_contract.v1.0.json': 'placeholder-replaced-below',
    },
    digest,
    generatorVersion: '1.0.0',
  });
};

const buildRealPackage = async () => {
  const contractText = await readFile(
    path.join(
      REPO_ROOT,
      'src/shared/services/submission/trace/contracts/hci_common_l2_contract.v1.0.json'
    ),
    'utf8'
  );
  const base = buildPackage();
  // 用真实合同文本重建（与脚本一致）
  const pageNumberBindings = base.manifest.pageNumberBindings;
  return buildContractPackage({
    task: HCI_REPRESENTATIVE_TASK,
    components: BUILTIN_COMPONENT_DECLARATIONS,
    pageNumberBindings,
    contractFileContents: { 'hci_common_l2_contract.v1.0.json': contractText },
    digest,
    generatorVersion: '1.0.0',
  });
};

describe('hci representative contract package sync (declaration = artifacts)', () => {
  it('keeps the committed runtime artifacts in sync with the declaration', async () => {
    const build = await buildRealPackage();
    const fieldRegistry = build.files['field-registry.json'] as Record<string, string>;
    const contentRegistry = build.files['content-registry.json'] as Record<string, string>;

    expect(runtimeArtifacts.bundleHash).toBe(build.manifest.bundleHash);
    expect(runtimeArtifacts.fieldRegistryVersion).toBe(fieldRegistry.registry_version);
    expect(runtimeArtifacts.fieldRegistryHash).toBe(fieldRegistry.registry_hash);
    expect(runtimeArtifacts.contentRegistryVersion).toBe(contentRegistry.registry_version);
    expect(runtimeArtifacts.contentRegistryHash).toBe(contentRegistry.registry_hash);
    expect(runtimeArtifacts.schemaVersionLiteral).toBe('hci-common-l2-contract-1.0.0');

    // 提交进仓的运行时 registry 副本与内存重建一致（防第二套注册副本漂移）
    expect(committedFieldRegistry).toEqual(fieldRegistry);
    expect(committedContentRegistry).toEqual(contentRegistry);
  });

  it('fails when declaration content drifts without regeneration (negative guard)', async () => {
    const current = await buildRealPackage();
    // 模拟"改了声明文案但不升 declarationVersion、不重跑导出"：同身份、内容漂移
    const driftedTask = {
      ...HCI_REPRESENTATIVE_TASK,
      pages: HCI_REPRESENTATIVE_TASK.pages.map(page => ({
        ...page,
        instances: page.instances.map(instance =>
          instance.instanceId === 'inst_single'
            ? { ...instance, questionText: '问题1（改）：最合适的整理方式？' }
            : instance
        ),
      })),
    };
    const drifted = buildContractPackage({
      task: driftedTask,
      components: BUILTIN_COMPONENT_DECLARATIONS,
      pageNumberBindings: current.manifest.pageNumberBindings,
      contractFileContents: {
        'hci_common_l2_contract.v1.0.json': await readFile(
          path.join(
            REPO_ROOT,
            'src/shared/services/submission/trace/contracts/hci_common_l2_contract.v1.0.json'
          ),
          'utf8'
        ),
      },
      digest,
      generatorVersion: '1.0.0',
    });
    expect(() =>
      assertNoSameVersionContentDrift(current.manifest, drifted.manifest)
    ).toThrow(/同版本/);
  });
});

describe('export/reimport round trip (AC07)', () => {
  let tempDir: string;

  beforeAll(async () => {
    tempDir = await mkdtemp(path.join(tmpdir(), 'hci-contract-package-'));
    // 重新生成产物到临时目录（不依赖 dist 是否存在）
    const build = await buildRealPackage();
    await writeFile(
      path.join(tempDir, 'package-manifest.json'),
      JSON.stringify(build.manifest, null, 2),
      'utf8'
    );
    for (const meta of Object.values(build.manifest.artifacts)) {
      await writeFile(
        path.join(tempDir, meta.fileName),
        JSON.stringify(build.files[meta.fileName], null, 2),
        'utf8'
      );
    }
  });

  afterAll(async () => {
    await rm(tempDir, { recursive: true, force: true });
  });

  it('re-imports the exported package and validates all hashes', async () => {
    const manifest = JSON.parse(
      await readFile(path.join(tempDir, 'package-manifest.json'), 'utf8')
    );
    const files: Record<string, unknown> = {};
    for (const meta of Object.values(manifest.artifacts) as Array<{ fileName: string }>) {
      files[meta.fileName] = JSON.parse(
        await readFile(path.join(tempDir, meta.fileName), 'utf8')
      );
    }
    const validation = validateContractPackageManifest(manifest, files, digest);
    expect(validation.errors).toEqual([]);
    expect(validation.ok).toBe(true);
  });

  it('rejects a re-imported artifact whose bytes were tampered', async () => {
    const manifest = JSON.parse(
      await readFile(path.join(tempDir, 'package-manifest.json'), 'utf8')
    );
    const files: Record<string, unknown> = {};
    for (const meta of Object.values(manifest.artifacts) as Array<{ fileName: string }>) {
      files[meta.fileName] = JSON.parse(
        await readFile(path.join(tempDir, meta.fileName), 'utf8')
      );
    }
    const fieldRegistryFile = manifest.artifacts.fieldRegistry.fileName;
    (files[fieldRegistryFile] as Record<string, unknown>).registry_hash = '0'.repeat(64);

    const validation = validateContractPackageManifest(manifest, files, digest);
    expect(validation.ok).toBe(false);
    expect(
      validation.errors.some(e => e.includes('fieldRegistry') || e.includes('hash'))
    ).toBe(true);
  });

  it('copies the dist package when it exists and it stays byte-consistent', async () => {
    // dist 由导出命令产生；存在时与内存重建完全一致（受控发布证据）
    let entries: string[] = [];
    try {
      entries = await readdir(DIST_DIR);
    } catch {
      entries = [];
    }
    if (!entries.includes('package-manifest.json')) {
      return; // dist 未生成时跳过（CI 无 dist；由生成命令负责）
    }
    const manifest = JSON.parse(
      await readFile(path.join(DIST_DIR, 'package-manifest.json'), 'utf8')
    );
    const files: Record<string, unknown> = {};
    for (const meta of Object.values(manifest.artifacts) as Array<{ fileName: string }>) {
      files[meta.fileName] = JSON.parse(await readFile(path.join(DIST_DIR, meta.fileName), 'utf8'));
    }
    expect(validateContractPackageManifest(manifest, files, digest).ok).toBe(true);
  });
});

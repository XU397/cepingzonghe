import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, expect, it, beforeAll, afterAll } from 'vitest';

import { readContractTextNormalized } from '../export/contractText';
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
 * - 声明变更后未重跑导出命令（或未升版）时，本测试/导出守卫失败；
 * - 产物写入临时目录后重导入并按 manifest 校验（含合同文件字节），
 *   篡改被拒绝。
 */
const digest = (value: string) => createHash('sha256').update(value, 'utf8').digest('hex');

const REPO_ROOT = path.resolve(process.cwd());
const CONTRACT_FILE_NAME = 'hci_common_l2_contract.v1.1.0.json';
const CONTRACT_PATH = path.join(
  REPO_ROOT,
  'src/shared/services/submission/trace/contracts',
  CONTRACT_FILE_NAME
);
const DIST_DIR = path.join(
  REPO_ROOT,
  'dist/hci-contract-package',
  HCI_REPRESENTATIVE_TASK.moduleId
);
const RUNTIME_ARTIFACTS_PATH = path.join(
  REPO_ROOT,
  'src/submodules/hci-representative/generated/task-contract-artifacts.json'
);

/**
 * 真实导出命令路径（F1）：本文件串行执行，避免与其他测试并行读写
 * generated/task-contract-artifacts.json 产生竞态。
 */
const runExportCommand = () => {
  try {
    const stdout = execFileSync(
      process.execPath,
      ['scripts/export-hci-contract-package.ts'],
      { cwd: REPO_ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }
    );
    return { status: 0, stdout, stderr: '' };
  } catch (error) {
    const err = error as { status?: number; stdout?: string; stderr?: string };
    return { status: err.status ?? 1, stdout: err.stdout || '', stderr: err.stderr || '' };
  }
};

describe('real export command path (F1/R3-1)', () => {
  it('exits non-zero and refuses to overwrite when same-version drift is injected', async () => {
    const original = readFileSync(RUNTIME_ARTIFACTS_PATH, 'utf8');
    try {
      // 注入漂移：把已提交发布身份的 bundleHash 改成与当前构建必然不同的值
      const tampered = JSON.parse(original);
      tampered.bundleHash = 'f'.repeat(64);
      await writeFile(RUNTIME_ARTIFACTS_PATH, JSON.stringify(tampered, null, 2), 'utf8');

      const result = runExportCommand();
      expect(result.status).not.toBe(0);
      expect(result.stderr).toContain('同版本内容漂移');

      // 拒绝导出时不得覆盖发布身份
      const after = JSON.parse(readFileSync(RUNTIME_ARTIFACTS_PATH, 'utf8'));
      expect(after.bundleHash).toBe('f'.repeat(64));
    } finally {
      await writeFile(RUNTIME_ARTIFACTS_PATH, original, 'utf8');
    }
  });

  /**
   * 拒绝路径的全输出不变性（P3-a）：为所有导出输出预置互不相同的 sentinel，
   * 断言损坏/非法基线下 dist manifest、两份 registry 副本、runtime 基线
   * 全部字节不变（不依赖 dist 预先存在）。
   */
  const OUTPUT_PATHS = () => ({
    runtime: RUNTIME_ARTIFACTS_PATH,
    fieldRegistry: path.join(path.dirname(RUNTIME_ARTIFACTS_PATH), 'field-registry.json'),
    contentRegistry: path.join(path.dirname(RUNTIME_ARTIFACTS_PATH), 'content-registry.json'),
    distManifest: path.join(DIST_DIR, 'package-manifest.json'),
  });

  const withSentinelOutputs = async (
    baselineText: string,
    run: () => { status: number; stdout: string; stderr: string },
    expectStderr: RegExp
  ) => {
    const paths = OUTPUT_PATHS();
    const originals = new Map<string, string | null>();
    const sentinels = new Map<string, string>();
    try {
      // 预置互不相同的 sentinel（缺失的输出文件也创建，便于断言"未被写入"）
      await mkdir(path.dirname(paths.distManifest), { recursive: true });
      for (const [name, filePath] of Object.entries(paths)) {
        originals.set(filePath, existsSync(filePath) ? readFileSync(filePath, 'utf8') : null);
        const sentinel = `SENTINEL-${name}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
        sentinels.set(filePath, sentinel);
        await writeFile(filePath, sentinel, 'utf8');
      }
      // 基线文件本身写入给定的损坏内容
      await writeFile(paths.runtime, baselineText, 'utf8');

      const result = run();
      expect(result.status).not.toBe(0);
      expect(result.stderr).toMatch(expectStderr);

      // 全部输出保持 sentinel（runtime 保持给定基线文本），未被覆盖
      expect(readFileSync(paths.runtime, 'utf8')).toBe(baselineText);
      for (const [name, filePath] of Object.entries(paths)) {
        if (name === 'runtime') {
          continue;
        }
        expect(readFileSync(filePath, 'utf8')).toBe(sentinels.get(filePath));
      }
    } finally {
      for (const [filePath, original] of originals) {
        if (original === null) {
          await rm(filePath, { force: true });
        } else {
          await writeFile(filePath, original, 'utf8');
        }
      }
    }
  };

  it('fails closed on a corrupted (non-JSON) baseline without overwriting any output (R2-4/P3-a)', async () => {
    await withSentinelOutputs(
      '{corrupted baseline',
      runExportCommand,
      /fail-closed/
    );
  });

  it('fails closed on a JSON null baseline without overwriting any output (R3-1)', async () => {
    await withSentinelOutputs(
      'null',
      runExportCommand,
      /不是合法对象|损坏基线/
    );
  });

  /**
   * HCI-CP-02 R2c：多模块导出不得部分发布——第二模块守卫拒绝时，
   * 第一模块（以及任何模块）的输出都必须未被写入。
   *
   * 复现介质隔离：`git archive HEAD` 复制导出脚本+依赖到 mkdtemp 独立
   * 目录，改副本中模块二 declaration title（同版本内容漂移），预置两
   * 模块全部 dist sentinel、记录六份 runtime 原始字节，Node 跑副本脚本
   * 断言 exit=1 且全部输出零变化。副本方案对原缺陷敏感（已在临时提交
   * 上验证：逐模块提前写出 → 模块一 dist sentinel 被覆盖即 RED），
   * 且全程不触碰工作树共享文件，无跨文件竞态。
   *
   * Windows 下从临时目录按相对路径解压，避免 GNU tar 误认盘符为远端。
   * 归档限定 scripts + src/shared + 各代表模块路径（仓库其余内容含
   * tracked symlink，tar 无法物化）。注意：本测试锁定的是已提交实现
   * （git archive HEAD），工作树未提交改动不参与。
   */
  it('refuses to publish any module when a later module guard rejects (R2c archive-isolated)', async () => {
    const tmp = await mkdtemp(path.join(tmpdir(), 'hci-export-r2c-'));
    try {
      const tarPath = path.join(tmp, 'head.tar');
      execFileSync(
        'git',
        [
          'archive',
          '--format=tar',
          '-o',
          tarPath,
          'HEAD',
          'package.json',
          'scripts',
          'src/shared',
          'src/submodules/hci-representative',
          'src/submodules/hci-experiment-representative',
          'src/submodules/hci-timeline-representative',
          'src/submodules/hci-ticketing-representative',
          'src/submodules/g8-banana-browning-experiment',
          'src/submodules/g7-honey-viscosity-experiment',
          'src/submodules/g7-experiment',
          'src/submodules/g4-experiment',
          'src/submodules/g8-drone-imaging',
          'src/submodules/g8-mikania-experiment',
          'src/submodules/g8-pv-sand-experiment',
          // The Node exporter consumes declarations only. Avoid materializing
          // binary assets with non-ASCII names through Windows bsdtar.
          ':(exclude)src/submodules/*/assets/**',
        ],
        { cwd: REPO_ROOT }
      );
      // Relative input works with both Windows bsdtar and GNU tar (no drive-letter colon).
      execFileSync('tar', ['-xf', 'head.tar'], { cwd: tmp });

      // 副本内对模块二 declaration 注入同版本内容漂移（title 变化、版本不变）
      const declarationPath = path.join(
        tmp,
        'src/submodules/hci-experiment-representative/declaration.ts'
      );
      const declarationText = await readFile(declarationPath, 'utf8');
      const driftedText = declarationText.replace(
        "title: '共享实验流程代表页'",
        "title: '共享实验流程代表页（R2c 漂移注入）'"
      );
      expect(driftedText).not.toBe(declarationText);
      await writeFile(declarationPath, driftedText, 'utf8');

      // 记录全部 runtime 原始字节（各模块 × 基线 + 双 registry 副本）
      const runtimeFiles = [
        'src/submodules/hci-representative/generated/task-contract-artifacts.json',
        'src/submodules/hci-representative/generated/field-registry.json',
        'src/submodules/hci-representative/generated/content-registry.json',
        'src/submodules/hci-experiment-representative/generated/task-contract-artifacts.json',
        'src/submodules/hci-experiment-representative/generated/field-registry.json',
        'src/submodules/hci-experiment-representative/generated/content-registry.json',
        'src/submodules/hci-timeline-representative/generated/task-contract-artifacts.json',
        'src/submodules/hci-timeline-representative/generated/field-registry.json',
        'src/submodules/hci-timeline-representative/generated/content-registry.json',
        'src/submodules/hci-ticketing-representative/generated/task-contract-artifacts.json',
        'src/submodules/hci-ticketing-representative/generated/field-registry.json',
        'src/submodules/hci-ticketing-representative/generated/content-registry.json',
        'src/submodules/g8-banana-browning-experiment/generated/task-contract-artifacts.json',
        'src/submodules/g8-banana-browning-experiment/generated/field-registry.json',
        'src/submodules/g8-banana-browning-experiment/generated/content-registry.json',
        'src/submodules/g7-honey-viscosity-experiment/generated/task-contract-artifacts.json',
        'src/submodules/g7-honey-viscosity-experiment/generated/field-registry.json',
        'src/submodules/g7-honey-viscosity-experiment/generated/content-registry.json',
        'src/submodules/g7-experiment/generated/task-contract-artifacts.json',
        'src/submodules/g7-experiment/generated/field-registry.json',
        'src/submodules/g7-experiment/generated/content-registry.json',
        'src/submodules/g4-experiment/generated/task-contract-artifacts.json',
        'src/submodules/g4-experiment/generated/field-registry.json',
        'src/submodules/g4-experiment/generated/content-registry.json',
      ].map(rel => path.join(tmp, rel));
      const shortModules = ['g8-drone-imaging', 'g8-mikania-experiment', 'g8-pv-sand-experiment'];
      for (const id of shortModules) {
        const modulePath = path.join(tmp, 'src/submodules', id);
        // HEAD before the short migration has no declarations for these tasks.
        if (!existsSync(path.join(modulePath, 'declaration.ts'))) continue;
        for (const name of ['task-contract-artifacts', 'field-registry', 'content-registry']) {
          runtimeFiles.push(path.join(modulePath, 'generated', `${name}.json`));
        }
      }
      const runtimeOriginals = new Map(
        runtimeFiles.map(filePath => [filePath, readFileSync(filePath, 'utf8')])
      );

      // 预置全部模块 dist 输出 sentinel（副本内，不被任何测试 import）
      const distSentinels = new Map<string, string>();
      for (const moduleId of [
        ...shortModules,
        'hci-representative-page',
        'hci-experiment-representative',
        'hci-timeline-representative',
        'hci-ticketing-representative',
        'g8-banana-browning-experiment',
        'g7-honey-viscosity-experiment',
        'g7-experiment',
        'g4-experiment',
      ]) {
        const distDir = path.join(tmp, 'dist/hci-contract-package', moduleId);
        await mkdir(distDir, { recursive: true });
        for (const fileName of [
          'package-manifest.json',
          'component-catalog.json',
          'task-manifest.json',
          'page-facts.json',
          'field-registry.json',
          'content-registry.json',
          'hci_common_l2_contract.v1.1.0.json',
        ]) {
          const filePath = path.join(distDir, fileName);
          const sentinel = `SENTINEL-R2C-${moduleId}-${fileName}-${Date.now()}`;
          distSentinels.set(filePath, sentinel);
          await writeFile(filePath, sentinel, 'utf8');
        }
      }

      // 跑副本导出命令：模块二漂移应在阶段一被拒（exit=1，零写入）
      let status = 0;
      let stderr = '';
      try {
        execFileSync(process.execPath, ['scripts/export-hci-contract-package.ts'], {
          cwd: tmp,
          encoding: 'utf8',
          stdio: ['ignore', 'pipe', 'pipe'],
        });
      } catch (error) {
        const err = error as { status?: number; stderr?: string };
        status = err.status ?? 1;
        stderr = err.stderr || '';
      }
      expect(status).not.toBe(0);
      expect(stderr).toContain('同版本内容漂移');
      expect(stderr).toContain('hci-experiment-representative');

      // 零部分发布：全部模块 dist sentinel 保持；全部 runtime 字节不变
      for (const [filePath, sentinel] of distSentinels) {
        expect(readFileSync(filePath, 'utf8')).toBe(sentinel);
      }
      for (const [filePath, original] of runtimeOriginals) {
        expect(readFileSync(filePath, 'utf8')).toBe(original);
      }
    } finally {
      await rm(tmp, { recursive: true, force: true });
    }
  });

  it('exits zero and keeps identity when no drift exists', async () => {
    if (!existsSync(RUNTIME_ARTIFACTS_PATH)) {
      throw new Error('runtime artifacts must exist before this test');
    }
    const before = readFileSync(RUNTIME_ARTIFACTS_PATH, 'utf8');
    // HCI-CP-02：同一命令按模块循环导出；跨模块断言放在本文件内串行执行，
    // 避免与实验模块 sync 测试文件并行运行导出命令产生写竞态。
    const EXPERIMENT_RUNTIME_ARTIFACTS_PATH = path.join(
      REPO_ROOT,
      'src/submodules/hci-experiment-representative/generated/task-contract-artifacts.json'
    );
    const experimentBefore = existsSync(EXPERIMENT_RUNTIME_ARTIFACTS_PATH)
      ? readFileSync(EXPERIMENT_RUNTIME_ARTIFACTS_PATH, 'utf8')
      : null;
    const result = runExportCommand();
    expect(result.status).toBe(0);
    expect(result.stdout).toContain('bundleHash=');
    const after = readFileSync(RUNTIME_ARTIFACTS_PATH, 'utf8');
    // 按解析内容比较（EOL 归一化后身份不变）
    expect(JSON.parse(after)).toEqual(JSON.parse(before));
    // 多模块循环：实验模块同样被重写且身份不变
    expect(result.stdout).toContain('moduleId=hci-experiment-representative');
    expect(existsSync(EXPERIMENT_RUNTIME_ARTIFACTS_PATH)).toBe(true);
    const experimentAfter = readFileSync(EXPERIMENT_RUNTIME_ARTIFACTS_PATH, 'utf8');
    if (experimentBefore !== null) {
      expect(JSON.parse(experimentAfter)).toEqual(JSON.parse(experimentBefore));
    }
  });
});

const buildRealPackage = async () => {
  const contractText = await readContractTextNormalized(CONTRACT_PATH);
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
    contractFileContents: { [CONTRACT_FILE_NAME]: contractText },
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
    expect(runtimeArtifacts.declarationVersion).toBe(build.manifest.declarationVersion);
    expect(runtimeArtifacts.fieldRegistryVersion).toBe(fieldRegistry.registry_version);
    expect(runtimeArtifacts.fieldRegistryHash).toBe(fieldRegistry.registry_hash);
    expect(runtimeArtifacts.contentRegistryVersion).toBe(contentRegistry.registry_version);
    expect(runtimeArtifacts.contentRegistryHash).toBe(contentRegistry.registry_hash);
    expect(runtimeArtifacts.schemaVersionLiteral).toBe('hci-common-l2-contract-1.1.0');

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
    const contractText = await readContractTextNormalized(CONTRACT_PATH);
    const drifted = buildContractPackage({
      task: driftedTask,
      components: BUILTIN_COMPONENT_DECLARATIONS,
      pageNumberBindings: current.manifest.pageNumberBindings,
      contractFileContents: { [CONTRACT_FILE_NAME]: contractText },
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
    await writeFile(path.join(tempDir, CONTRACT_FILE_NAME), await readContractTextNormalized(CONTRACT_PATH), 'utf8');
  });

  afterAll(async () => {
    await rm(tempDir, { recursive: true, force: true });
  });

  it('re-imports the exported package and validates all hashes including contract bytes', async () => {
    const manifest = JSON.parse(
      await readFile(path.join(tempDir, 'package-manifest.json'), 'utf8')
    );
    const files: Record<string, unknown> = {};
    for (const meta of Object.values(manifest.artifacts) as Array<{ fileName: string }>) {
      files[meta.fileName] = JSON.parse(
        await readFile(path.join(tempDir, meta.fileName), 'utf8')
      );
    }
    const contractFileContents: Record<string, string> = {
      [CONTRACT_FILE_NAME]: await readFile(path.join(tempDir, CONTRACT_FILE_NAME), 'utf8'),
    };
    const validation = validateContractPackageManifest(manifest, files, digest, contractFileContents);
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

    const validation = validateContractPackageManifest(
      manifest,
      files,
      digest,
      { [CONTRACT_FILE_NAME]: await readFile(path.join(tempDir, CONTRACT_FILE_NAME), 'utf8') }
    );
    expect(validation.ok).toBe(false);
    expect(
      validation.errors.some(e => e.includes('fieldRegistry') || e.includes('hash'))
    ).toBe(true);
  });
});

// dist 由导出命令产生且会被 npm run build 清空；未生成时显式 skip，
// 不把"dist 缺失"静默记为通过。
describe.skipIf(!existsSync(path.join(DIST_DIR, 'package-manifest.json')))(
  'dist package (when generated)',
  () => {
    it('stays byte-consistent with the in-memory rebuild', async () => {
      const manifest = JSON.parse(
        await readFile(path.join(DIST_DIR, 'package-manifest.json'), 'utf8')
      );
      const files: Record<string, unknown> = {};
      for (const meta of Object.values(manifest.artifacts) as Array<{ fileName: string }>) {
        files[meta.fileName] = JSON.parse(await readFile(path.join(DIST_DIR, meta.fileName), 'utf8'));
      }
      const validation = validateContractPackageManifest(
        manifest,
        files,
        digest,
        { [CONTRACT_FILE_NAME]: await readFile(path.join(DIST_DIR, CONTRACT_FILE_NAME), 'utf8') }
      );
      expect(validation.ok).toBe(true);
    });
  }
);

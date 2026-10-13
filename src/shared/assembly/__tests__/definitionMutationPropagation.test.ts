import { createHash } from 'node:crypto';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { readContractTextNormalized } from '../export/contractText';
import { buildContractPackage } from '../export/contractPackage';
import { assertExportAllowed } from '../export/exportGuard';
import { BUILTIN_COMPONENT_DECLARATIONS } from '../builtinComponentDeclarations';
import { encodeCompositePageNum } from '@shared/utils/pageMapping';
import {
  G4_TASK_DECLARATION,
  G4_DECLARATION_PAGE_CONFIGS,
} from '@submodules/g4-experiment/declaration';
import {
  G8_BANANA_TASK_DECLARATION,
  BANANA_DECLARATION_PAGE_CONFIGS,
} from '@submodules/g8-banana-browning-experiment/declaration';

/**
 * HCI-CP-11 AC04：改变一项组件声明与一项页面组装后重新生成，
 * 目录/事实产物准确变化且版本/hash 可核对。
 *
 * 用内存重建（buildContractPackage）做变异传播证明（真实命令路径的
 * 同版本漂移拒绝由 representativeContractPackageSync 的 R2c 归档负例覆盖）：
 * - 组件声明变异（description）→ component-catalog 变化 + bundleHash 变化，
 *   task-manifest/page-facts 字节不变（变化精确落在目录）；
 * - 页面组装变异（页标题）→ task-manifest 与 page-facts 变化 + bundleHash
 *   变化，component-catalog 字节不变；
 * - 变异只影响本模块身份（banana 的 bundleHash 不随 g4 变异变化）；
 * - 同版本不同内容被发布守卫拒绝（版本/hash 可核对的出口纪律）。
 */

const digest = (value: string) => createHash('sha256').update(value, 'utf8').digest('hex');

const REPO_ROOT = path.resolve(process.cwd());
const CONTRACT_FILE_NAME = 'hci_common_l2_contract.v1.1.0.json';

interface BuildResult {
  manifest: { bundleHash: string; artifacts: Record<string, unknown> };
  files: Record<string, unknown>;
}

const buildFor = async (
  task: typeof G4_TASK_DECLARATION,
  pageConfigs: Array<{ pageId: string; subPageNum: number; stepIndex: number }>,
  components: typeof BUILTIN_COMPONENT_DECLARATIONS
): Promise<BuildResult> => {
  const contractText = await readContractTextNormalized(
    path.join(REPO_ROOT, 'src/shared/services/submission/trace/contracts', CONTRACT_FILE_NAME)
  );
  const pageNumberBindings = pageConfigs.map(config => ({
    pageId: config.pageId,
    subPageNum: config.subPageNum,
    stepIndex: config.stepIndex,
    pageNumber: encodeCompositePageNum(config.stepIndex + 1, config.subPageNum),
  }));
  return buildContractPackage({
    task,
    components,
    pageNumberBindings,
    contractFileContents: { [CONTRACT_FILE_NAME]: contractText },
    digest,
    generatorVersion: '1.0.0',
  }) as unknown as BuildResult;
};

const clone = <T>(value: T): T => structuredClone(value);

describe('definition mutation propagation (HCI-CP-11 AC04)', () => {
  it('baseline builds reproduce the committed g4 identity', async () => {
    const baseline = await buildFor(G4_TASK_DECLARATION, G4_DECLARATION_PAGE_CONFIGS, BUILTIN_COMPONENT_DECLARATIONS);
    expect(baseline.manifest.bundleHash).toBe(
      '3f6c2bbab80314420157cb3b321e2f6b7848f0b1532fcd1c5f6af8d96013323c'
    );
  });

  it('mutating one component declaration changes the catalog and bundle hash precisely', async () => {
    const baseline = await buildFor(G4_TASK_DECLARATION, G4_DECLARATION_PAGE_CONFIGS, BUILTIN_COMPONENT_DECLARATIONS);

    const mutatedComponents = clone(BUILTIN_COMPONENT_DECLARATIONS);
    const textInput = mutatedComponents.find(
      component => component.componentId === 'hci.text.input'
    )!;
    textInput.description = `${textInput.description}（变异标记：目录说明变化）`;

    const mutated = await buildFor(G4_TASK_DECLARATION, G4_DECLARATION_PAGE_CONFIGS, mutatedComponents);

    // 目录准确变化：新说明进入 component-catalog
    expect(JSON.stringify(mutated.files['component-catalog.json'])).toContain('变异标记：目录说明变化');
    // 变化精确落在目录：task-manifest 与 page-facts 字节不变
    expect(mutated.files['task-manifest.json']).toEqual(baseline.files['task-manifest.json']);
    expect(mutated.files['page-facts.json']).toEqual(baseline.files['page-facts.json']);
    // hash 可核对：bundleHash 与目录产物 hash 均变化
    expect(mutated.manifest.bundleHash).not.toBe(baseline.manifest.bundleHash);
    const catalogArtifact = (name: string, build: BuildResult) => {
      const artifacts = build.manifest.artifacts as Record<
        string,
        { fileName: string; contentHash: string }
      >;
      return Object.values(artifacts).find(meta => meta.fileName === name)!;
    };
    expect(catalogArtifact('component-catalog.json', mutated).contentHash).not.toBe(
      catalogArtifact('component-catalog.json', baseline).contentHash
    );
    expect(catalogArtifact('task-manifest.json', mutated).contentHash).toBe(
      catalogArtifact('task-manifest.json', baseline).contentHash
    );
    expect(catalogArtifact('page-facts.json', mutated).contentHash).toBe(
      catalogArtifact('page-facts.json', baseline).contentHash
    );
  });

  it('mutating one page assembly changes manifest/facts and bundle hash precisely', async () => {
    const baseline = await buildFor(G4_TASK_DECLARATION, G4_DECLARATION_PAGE_CONFIGS, BUILTIN_COMPONENT_DECLARATIONS);

    const mutatedTask = clone(G4_TASK_DECLARATION);
    const pricingPage = mutatedTask.pages.find(page => page.pageId === 'ticket-pricing')!;
    pricingPage.title = '火车购票：车票计价（页面组装变异）';

    const mutated = await buildFor(mutatedTask, G4_DECLARATION_PAGE_CONFIGS, BUILTIN_COMPONENT_DECLARATIONS);

    // 事实/清单准确变化：新标题进入 task-manifest 与 page-facts
    expect(JSON.stringify(mutated.files['task-manifest.json'])).toContain('页面组装变异');
    expect(JSON.stringify(mutated.files['page-facts.json'])).toContain('页面组装变异');
    // 变化不落在组件目录：component-catalog 字节不变
    expect(mutated.files['component-catalog.json']).toEqual(baseline.files['component-catalog.json']);
    // hash 可核对
    expect(mutated.manifest.bundleHash).not.toBe(baseline.manifest.bundleHash);
  });

  it('a g4 assembly mutation does not leak into other module identities (banana)', async () => {
    const bananaBaseline = await buildFor(
      G8_BANANA_TASK_DECLARATION,
      BANANA_DECLARATION_PAGE_CONFIGS,
      BUILTIN_COMPONENT_DECLARATIONS
    );
    // HCI-CP-13：banana 1.3.0 基线（页型改非保留名；历史 1.2.0 =
    // bf438fc518ca6dabfe348fdb014269917a8981a74a81be2043827fd9aefa61ae）
    expect(bananaBaseline.manifest.bundleHash).toBe(
      '95ac2fdffa67e2d97bc340415c3cae53e8555978131057f1b2557a3cf71c8b6f'
    );

    const mutatedG4 = clone(G4_TASK_DECLARATION);
    mutatedG4.pages.find(page => page.pageId === 'ticket-pricing')!.title = '火车购票：车票计价（页面组装变异）';
    await buildFor(mutatedG4, G4_DECLARATION_PAGE_CONFIGS, BUILTIN_COMPONENT_DECLARATIONS);

    // 重新构建 banana（同一组件清单）身份不变：模块间身份隔离
    const bananaRebuilt = await buildFor(
      G8_BANANA_TASK_DECLARATION,
      BANANA_DECLARATION_PAGE_CONFIGS,
      BUILTIN_COMPONENT_DECLARATIONS
    );
    expect(bananaRebuilt.manifest.bundleHash).toBe(bananaBaseline.manifest.bundleHash);
  });

  it('same version with mutated content is rejected by the export guard (version discipline)', async () => {
    const baseline = await buildFor(G4_TASK_DECLARATION, G4_DECLARATION_PAGE_CONFIGS, BUILTIN_COMPONENT_DECLARATIONS);
    const mutatedComponents = clone(BUILTIN_COMPONENT_DECLARATIONS);
    mutatedComponents.find(component => component.componentId === 'hci.text.input')!.description =
      '变异说明——同版本漂移必须被拒绝';
    const mutated = await buildFor(G4_TASK_DECLARATION, G4_DECLARATION_PAGE_CONFIGS, mutatedComponents);
    // 已提交发布身份（与 baseline 相同）+ 同版本新内容 → 漂移拒绝
    const committedIdentity = {
      moduleId: baseline.manifest.moduleId,
      declarationVersion: baseline.manifest.declarationVersion,
      bundleHash: baseline.manifest.bundleHash,
    };
    expect(() => assertExportAllowed(committedIdentity, mutated.manifest)).toThrow(
      /同版本内容漂移被拒绝/
    );
  });
});

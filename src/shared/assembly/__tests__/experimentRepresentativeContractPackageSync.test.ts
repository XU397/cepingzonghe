import { createHash } from 'node:crypto';
import { readContractTextNormalized } from '../export/contractText';
import { buildContractPackage, assertNoSameVersionContentDrift } from '../export/contractPackage';
import { BUILTIN_COMPONENT_DECLARATIONS } from '../builtinComponentDeclarations';
import { encodeCompositePageNum } from '@shared/utils/pageMapping';
import { HCI_EXPERIMENT_REPRESENTATIVE_TASK } from '@submodules/hci-experiment-representative/declaration';
import { PAGE_CONFIGS } from '@submodules/hci-experiment-representative/mapping';
import runtimeArtifacts from '@submodules/hci-experiment-representative/generated/task-contract-artifacts.json';
import committedFieldRegistry from '@submodules/hci-experiment-representative/generated/field-registry.json';
import committedContentRegistry from '@submodules/hci-experiment-representative/generated/content-registry.json';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * HCI-CP-02：实验代表模块的声明 ↔ 产物同步保护。
 *
 * 与 representativeContractPackageSync.test.ts 的区别：本文件不直接运行
 * 真实导出命令（vitest 文件级并行会与该文件 concurrently 写 generated/
 * 产生竞态）；真实命令路径的正/负例由该文件串行覆盖（同一导出循环、
 * 同一守卫调用），本文件负责实验模块的内存重建一致性：
 * - 提交进仓的 runtime artifacts 与声明内存重建一致（防第二套副本漂移）；
 * - 同版本不同内容（改声明不升版）被 assertNoSameVersionContentDrift 拒绝；
 * - 实验组件进入该任务组件目录且实例携带 experiment_model 引用。
 */
const digest = (value: string) => createHash('sha256').update(value, 'utf8').digest('hex');

const REPO_ROOT = path.resolve(process.cwd());
const CONTRACT_FILE_NAME = 'hci_common_l2_contract.v1.1.0.json';
const CONTRACT_PATH = path.join(
  REPO_ROOT,
  'src/shared/services/submission/trace/contracts',
  CONTRACT_FILE_NAME
);

const buildExperimentPackage = async () => {
  const contractText = await readContractTextNormalized(CONTRACT_PATH);
  const pageNumberBindings = HCI_EXPERIMENT_REPRESENTATIVE_TASK.pages.map(page => {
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
    task: HCI_EXPERIMENT_REPRESENTATIVE_TASK,
    components: BUILTIN_COMPONENT_DECLARATIONS,
    pageNumberBindings,
    contractFileContents: { [CONTRACT_FILE_NAME]: contractText },
    digest,
    generatorVersion: '1.0.0',
  });
};

describe('hci experiment representative contract package sync (declaration = artifacts)', () => {
  it('keeps the committed runtime artifacts in sync with the declaration', async () => {
    const build = await buildExperimentPackage();
    const fieldRegistry = build.files['field-registry.json'] as Record<string, string>;
    const contentRegistry = build.files['content-registry.json'] as Record<string, string>;

    expect(runtimeArtifacts.bundleHash).toBe(build.manifest.bundleHash);
    expect(runtimeArtifacts.declarationVersion).toBe(build.manifest.declarationVersion);
    expect(runtimeArtifacts.fieldRegistryVersion).toBe(fieldRegistry.registry_version);
    expect(runtimeArtifacts.fieldRegistryHash).toBe(fieldRegistry.registry_hash);
    expect(runtimeArtifacts.contentRegistryVersion).toBe(contentRegistry.registry_version);
    expect(runtimeArtifacts.contentRegistryHash).toBe(contentRegistry.registry_hash);
    expect(runtimeArtifacts.schemaVersionLiteral).toBe('hci-common-l2-contract-1.1.0');

    expect(committedFieldRegistry).toEqual(fieldRegistry);
    expect(committedContentRegistry).toEqual(contentRegistry);
  });

  it('exports the experiment component and per-instance experiment_model refs in the package', async () => {
    const build = await buildExperimentPackage();
    const catalog = build.files['component-catalog.json'] as {
      components: Array<{ componentId: string; usage: { instanceCount: number } }>;
    };
    const experimentComponent = catalog.components.find(
      component => component.componentId === 'hci.experiment.simulation'
    );
    expect(experimentComponent).toBeDefined();
    expect(experimentComponent!.usage.instanceCount).toBe(2);

    const manifest = build.files['task-manifest.json'] as {
      pages: Array<{ instances: Array<Record<string, unknown>> }>;
    };
    const experimentInstances = manifest.pages[0].instances.filter(
      instance => instance.component_id === 'hci.experiment.simulation'
    );
    expect(experimentInstances.map(instance => instance.experiment_model)).toEqual([
      { model_id: 'model.kettle-heating', model_version: '1.0.0' },
      { model_id: 'model.ramp-slide', model_version: '1.0.0' },
    ]);
  });

  it('fails when declaration content drifts without regeneration (negative guard)', async () => {
    const current = await buildExperimentPackage();
    const driftedTask = {
      ...HCI_EXPERIMENT_REPRESENTATIVE_TASK,
      pages: HCI_EXPERIMENT_REPRESENTATIVE_TASK.pages.map(page => ({
        ...page,
        instances: page.instances.map(instance =>
          instance.instanceId === 'inst_exp_kettle'
            ? {
                ...instance,
                questionText: '实验一（改）：电热水壶加热',
              }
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
    expect(() => assertNoSameVersionContentDrift(current.manifest, drifted.manifest)).toThrow(
      /同版本/
    );
  });
});

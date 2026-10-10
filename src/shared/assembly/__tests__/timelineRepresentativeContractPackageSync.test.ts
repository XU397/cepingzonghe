import { createHash } from 'node:crypto';
import { readContractTextNormalized } from '../export/contractText';
import { buildContractPackage, assertNoSameVersionContentDrift } from '../export/contractPackage';
import { BUILTIN_COMPONENT_DECLARATIONS } from '../builtinComponentDeclarations';
import { encodeCompositePageNum } from '@shared/utils/pageMapping';
import { HCI_TIMELINE_REPRESENTATIVE_TASK } from '@submodules/hci-timeline-representative/declaration';
import { PAGE_CONFIGS } from '@submodules/hci-timeline-representative/mapping';
import runtimeArtifacts from '@submodules/hci-timeline-representative/generated/task-contract-artifacts.json';
import committedFieldRegistry from '@submodules/hci-timeline-representative/generated/field-registry.json';
import committedContentRegistry from '@submodules/hci-timeline-representative/generated/content-registry.json';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * HCI-CP-03：时间线代表模块的声明 ↔ 产物同步保护。
 *
 * 本文件不运行真实导出命令（vitest 文件级并行与命令路径测试会互踩
 * generated/，CP-02 教训）；命令路径由 representativeContractPackageSync
 * 文件串行覆盖。本文件负责时间线模块的内存重建一致性：
 * - 提交进仓的 runtime artifacts 与声明内存重建一致（防第二套副本漂移）；
 * - 同版本不同内容（改声明不升版）被 assertNoSameVersionContentDrift 拒绝；
 * - 时间线组件进入该任务组件目录且实例携带 timeline 任务规则配置。
 */
const digest = (value: string) => createHash('sha256').update(value, 'utf8').digest('hex');

const REPO_ROOT = path.resolve(process.cwd());
const CONTRACT_FILE_NAME = 'hci_common_l2_contract.v1.1.0.json';
const CONTRACT_PATH = path.join(
  REPO_ROOT,
  'src/shared/services/submission/trace/contracts',
  CONTRACT_FILE_NAME
);

const buildTimelinePackage = async () => {
  const contractText = await readContractTextNormalized(CONTRACT_PATH);
  const pageNumberBindings = HCI_TIMELINE_REPRESENTATIVE_TASK.pages.map(page => {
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
    task: HCI_TIMELINE_REPRESENTATIVE_TASK,
    components: BUILTIN_COMPONENT_DECLARATIONS,
    pageNumberBindings,
    contractFileContents: { [CONTRACT_FILE_NAME]: contractText },
    digest,
    generatorVersion: '1.0.0',
  });
};

describe('hci timeline representative contract package sync (declaration = artifacts)', () => {
  it('keeps the committed runtime artifacts in sync with the declaration', async () => {
    const build = await buildTimelinePackage();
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

  it('exports the timeline component and per-instance task-rule config in the package', async () => {
    const build = await buildTimelinePackage();
    const catalog = build.files['component-catalog.json'] as {
      components: Array<{ componentId: string; usage: { instanceCount: number } }>;
    };
    const timelineComponent = catalog.components.find(
      component => component.componentId === 'hci.timeline.plan_board'
    );
    expect(timelineComponent).toBeDefined();
    expect(timelineComponent!.usage.instanceCount).toBe(2);

    const manifest = build.files['task-manifest.json'] as {
      pages: Array<{ instances: Array<Record<string, unknown>> }>;
    };
    const timelineInstances = manifest.pages[0].instances.filter(
      instance => instance.component_id === 'hci.timeline.plan_board'
    );
    expect(timelineInstances).toHaveLength(2);
    // AC01：五项活动时长与任务规则来自配置（g4 既有规则原样发布）
    timelineInstances.forEach(instance => {
      const timeline = instance.timeline as {
        items: Array<{ durationMinutes: number }>;
        tracks: Array<{ trackId: string }>;
      };
      expect(timeline.items.map(item => item.durationMinutes)).toEqual([1, 10, 2, 2, 6]);
      expect(timeline.tracks.map(track => track.trackId)).toEqual(['track_main', 'track_sub']);
    });
  });

  it('fails when declaration content drifts without regeneration (negative guard)', async () => {
    const current = await buildTimelinePackage();
    const driftedTask = {
      ...HCI_TIMELINE_REPRESENTATIVE_TASK,
      pages: HCI_TIMELINE_REPRESENTATIVE_TASK.pages.map(page => ({
        ...page,
        instances: page.instances.map(instance =>
          instance.instanceId === 'inst_plan_one'
            ? {
                ...instance,
                questionText: '方案一（改）：请拖动活动条安排出发前的准备',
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

import { describe, expect, it } from 'vitest';
import { validateTaskDeclaration } from '../validateTaskDeclaration';
import { buildTaskFieldRegistry } from '../export/taskRegistry';
import { buildContractPackage } from '../export/contractPackage';
import { encodeCompositePageNum } from '@shared/utils/pageMapping';
import {
  BUILTIN_COMPONENT_DECLARATIONS,
  getBuiltinComponentDeclaration,
} from '../builtinComponentDeclarations';
import type { TaskDeclaration } from '../types';

/**
 * HCI-CP-03 S1：assembly 模型扩展 timeline_plan 组件种类。
 *
 * - 内置白盒目录登记 hci.timeline.plan_board（共享时间线方案编排板）；
 * - 声明校验：timeline_plan 实例必须携带 timeline 配置
 *   （活动项/轨道来自任务配置，组件不重新设计测评），
 *   非 timeline_plan 实例不得携带；
 * - field registry 派生 timeline_plan_board 角色；
 * - 合同包 manifest 导出 timeline 配置（活动时长与轨道规则随包发布）。
 */

const digest = (value: string) => {
  let hash = 0;
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash * 31 + value.charCodeAt(i)) | 0;
  }
  return `digest_${Math.abs(hash)}`;
};

/** 五项活动与轨道规则直接取自 g4 既有任务配置（不重新设计测评） */
const G4_LEGACY_TIMELINE = {
  items: [
    { itemId: 'task_wash_kettle', label: '洗水壶', durationMinutes: 1, orderIndex: 1 },
    { itemId: 'task_boil_water', label: '烧热水', durationMinutes: 10, orderIndex: 2 },
    { itemId: 'task_fill_thermos', label: '灌水到保温杯', durationMinutes: 2, orderIndex: 3 },
    { itemId: 'task_pack_bag', label: '整理背包', durationMinutes: 2, orderIndex: 4 },
    { itemId: 'task_breakfast', label: '吃早饭', durationMinutes: 6, orderIndex: 5 },
  ],
  tracks: [
    { trackId: 'track_main', label: '主线' },
    { trackId: 'track_sub', label: '并行线' },
  ],
};

const buildTimelineTask = (
  instanceOverrides: Record<string, unknown> = {}
): TaskDeclaration => ({
  moduleId: 'hci-timeline-test',
  moduleName: '时间线组装测试',
  declarationVersion: '1.0.0',
  taskFamily: 'hci-timeline-test',
  pages: [
    {
      pageId: 'hci_timeline_test_page',
      pageType: 'HCI_TIMELINE_TEST',
      order: 1,
      title: '时间线页',
      instances: [
        {
          instanceId: 'inst_plan_a',
          componentId: 'hci.timeline.plan_board',
          fieldId: 'field_plan_a',
          questionText: '方案一：请拖动活动条安排时间',
          timeline: G4_LEGACY_TIMELINE,
          ...instanceOverrides,
        },
      ],
      facts: [],
    },
  ],
  contractRefs: [
    { contractId: 'hci-common-l2-contract', version: '1.1.0', relationship: 'inherits' },
  ],
  source: { repo: 'cp', path: 'src/submodules/hci-timeline-test/declaration.ts' },
});

describe('builtin timeline component declaration (HCI-CP-03)', () => {
  it('registers hci.timeline.plan_board in the builtin white-box catalog', () => {
    const declaration = getBuiltinComponentDeclaration('hci.timeline.plan_board');
    expect(declaration).toBeDefined();
    expect(declaration!.componentKind).toBe('timeline_plan');
    expect(declaration!.events.map(event => event.eventType)).toEqual([
      'DRAG_START',
      'DRAG_END',
    ]);
    declaration!.events.forEach(event => {
      expect(event.actor).toBe('student');
    });
    // 白盒目录唯一源：不能出现第二份时间线组件声明
    expect(
      BUILTIN_COMPONENT_DECLARATIONS.filter(
        component => component.componentKind === 'timeline_plan'
      )
    ).toHaveLength(1);
  });
});

describe('validateTaskDeclaration timeline kind (HCI-CP-03)', () => {
  it('accepts a timeline_plan instance with items and tracks from task config', () => {
    const result = validateTaskDeclaration(buildTimelineTask(), BUILTIN_COMPONENT_DECLARATIONS);
    expect(result.ok).toBe(true);
    expect(result.errors).toEqual([]);
  });

  it('rejects a timeline_plan instance without timeline config', () => {
    const task = buildTimelineTask();
    delete (task.pages[0].instances[0] as Record<string, unknown>).timeline;
    const result = validateTaskDeclaration(task, BUILTIN_COMPONENT_DECLARATIONS);
    expect(result.ok).toBe(false);
    expect(result.errors.some(e => e.includes('inst_plan_a') && e.includes('timeline'))).toBe(
      true
    );
  });

  it('rejects a timeline_plan instance with empty items or empty tracks', () => {
    const noItems = buildTimelineTask({ timeline: { ...G4_LEGACY_TIMELINE, items: [] } });
    const noTracks = buildTimelineTask({
      timeline: { ...G4_LEGACY_TIMELINE, tracks: [] },
    });
    for (const task of [noItems, noTracks]) {
      const result = validateTaskDeclaration(task, BUILTIN_COMPONENT_DECLARATIONS);
      expect(result.ok).toBe(false);
      expect(
        result.errors.some(e => e.includes('inst_plan_a') && e.includes('timeline'))
      ).toBe(true);
    }
  });

  it('rejects timeline items with missing identity, non-positive duration or duplicate ids', () => {
    const broken = buildTimelineTask({
      timeline: {
        items: [
          { itemId: '', label: '空ID', durationMinutes: 1, orderIndex: 1 },
          { itemId: 'task_dup', label: '重复', durationMinutes: 2, orderIndex: 2 },
          { itemId: 'task_dup', label: '重复', durationMinutes: 2, orderIndex: 3 },
          { itemId: 'task_bad_duration', label: '零时长', durationMinutes: 0, orderIndex: 4 },
        ],
        tracks: [{ trackId: 'track_main', label: '主线' }],
      },
    });
    const result = validateTaskDeclaration(broken, BUILTIN_COMPONENT_DECLARATIONS);
    expect(result.ok).toBe(false);
    const joined = result.errors.join('\n');
    expect(joined).toContain('itemId');
    expect(joined).toContain('task_dup');
    expect(joined).toContain('durationMinutes');
  });

  it('rejects duplicate track ids in timeline config', () => {
    const task = buildTimelineTask({
      timeline: {
        items: G4_LEGACY_TIMELINE.items,
        tracks: [
          { trackId: 'track_main', label: '主线' },
          { trackId: 'track_main', label: '重复轨道' },
        ],
      },
    });
    const result = validateTaskDeclaration(task, BUILTIN_COMPONENT_DECLARATIONS);
    expect(result.ok).toBe(false);
    expect(
      result.errors.some(e => e.includes('track_main') && e.includes('重复'))
    ).toBe(true);
  });

  it('rejects a non-timeline instance carrying timeline config', () => {
    const task = buildTimelineTask({
      componentId: 'hci.content.block',
      fieldId: 'field_content_a',
      content: { body: '正文' },
    });
    const result = validateTaskDeclaration(task, BUILTIN_COMPONENT_DECLARATIONS);
    expect(result.ok).toBe(false);
    expect(
      result.errors.some(
        e => e.includes('inst_plan_a') && e.includes('timeline') && e.includes('content')
      )
    ).toBe(true);
  });
});

describe('field registry timeline role (HCI-CP-03)', () => {
  it('derives the timeline_plan_board role for timeline instances', () => {
    const registry = buildTaskFieldRegistry(
      buildTimelineTask(),
      BUILTIN_COMPONENT_DECLARATIONS,
      digest
    );
    const entry = registry.pages.hci_timeline_test_page.fields.field_plan_a;
    expect(entry.field_role).toBe('timeline_plan_board');
    expect(entry.component_id).toBe('hci.timeline.plan_board');
  });
});

describe('contract package timeline instance config export (HCI-CP-03)', () => {
  it('exports the timeline items and tracks in the task manifest instance entry', () => {
    const task = buildTimelineTask();
    const build = buildContractPackage({
      task,
      components: BUILTIN_COMPONENT_DECLARATIONS,
      pageNumberBindings: [
        {
          pageId: 'hci_timeline_test_page',
          subPageNum: 1,
          stepIndex: 0,
          pageNumber: encodeCompositePageNum(1, 1),
        },
      ],
      contractFileContents: {
        'hci_common_l2_contract.v1.1.0.json': JSON.stringify({
          contract_id: 'hci-common-l2-contract',
          contract_version: '1.1.0',
        }),
      },
      digest,
      generatorVersion: '1.0.0',
    });
    const manifest = build.files['task-manifest.json'] as unknown as {
      pages: Array<{
        instances: Array<{ instance_id: string; timeline?: unknown }>;
      }>;
    };
    const instance = manifest.pages[0].instances[0];
    expect(instance.instance_id).toBe('inst_plan_a');
    expect(instance.timeline).toEqual({
      items: G4_LEGACY_TIMELINE.items,
      tracks: G4_LEGACY_TIMELINE.tracks,
    });
  });

  it('changes bundleHash when the task-rule durations change (identity sensitivity, F7 pattern)', () => {
    const buildWith = (duration: number) => {
      const task = buildTimelineTask({
        timeline: {
          items: G4_LEGACY_TIMELINE.items.map(item =>
            item.itemId === 'task_boil_water' ? { ...item, durationMinutes: duration } : item
          ),
          tracks: G4_LEGACY_TIMELINE.tracks,
        },
      });
      const build = buildContractPackage({
        task,
        components: BUILTIN_COMPONENT_DECLARATIONS,
        pageNumberBindings: [
          {
            pageId: 'hci_timeline_test_page',
            subPageNum: 1,
            stepIndex: 0,
            pageNumber: encodeCompositePageNum(1, 1),
          },
        ],
        contractFileContents: {
          'hci_common_l2_contract.v1.1.0.json': JSON.stringify({
            contract_id: 'hci-common-l2-contract',
            contract_version: '1.1.0',
          }),
        },
        digest,
        generatorVersion: '1.0.0',
      });
      return build.manifest.bundleHash;
    };
    // 同版本下任务规则时长变化必须改变发布身份（导出守卫据此拒绝漂移）
    expect(buildWith(10)).not.toBe(buildWith(11));
  });
});

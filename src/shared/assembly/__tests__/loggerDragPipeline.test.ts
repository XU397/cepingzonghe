import { describe, expect, it } from 'vitest';
import { createPageTraceLogger } from '@shared/services/submission/trace/logger';
import { createTaskTraceValidator } from '../runtime/createTaskTraceValidator';
import { buildTaskFieldRegistry, buildTaskContentRegistry } from '../export/taskRegistry';
import { RULE_CONFIG_HASH, RULE_CONFIG_VERSION } from '@shared/services/submission/trace/contracts';
import { fixtureComponents, fixtureTask } from './testFixtures';
import type { TraceOperationDraft } from '@shared/services/submission/trace/types';

/**
 * F2 正例：拖拽事件经真实 logger（createValue 白名单投影）→ JSON 序列化
 * 往返 → 任务级校验器的完整链路，覆盖开始/完成/取消/区域外结束四结局。
 * 变异背景：createValue 白名单曾丢弃 drag_id/item_id/drag_outcome/
 * target_instance_id，序列化后字段不存在。
 */
const digest = (value: string) => {
  let hash = 0;
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 31 + value.charCodeAt(index)) >>> 0;
  }
  return hash.toString(16).padStart(64, '0');
};

const fieldRegistry = buildTaskFieldRegistry(fixtureTask, fixtureComponents, digest);
const contentRegistry = buildTaskContentRegistry(fixtureTask, fixtureComponents, digest);
const schemaLiteral = 'hci-common-l2-contract-1.1.0';

const validator = createTaskTraceValidator({
  fieldRegistry,
  contentRegistry,
  schemaVersionLiteral: schemaLiteral,
});

const buildLogger = () => {
  const operations: TraceOperationDraft[] = [];
  const logger = createPageTraceLogger({
    page: {
      legacyPageId: 'export_test_page',
      standardPageId: 'export_test_page',
      pageIndex: 1,
      pageType: 'HCI_EXPORT_TEST_PAGE' as never,
      lifecycleMode: 'l2-trace',
      requiredFields: ['field_single', 'field_text_1'],
    },
    pageNumber: '1.01',
    flowContext: null,
    logOperation: operation => operations.push(operation),
    registryMetadata: {
      schemaVersion: schemaLiteral,
      fieldRegistryVersion: fieldRegistry.registry_version,
      fieldRegistryHash: fieldRegistry.registry_hash,
      contentRegistryVersion: contentRegistry.registry_version,
      contentRegistryHash: contentRegistry.registry_hash,
      ruleConfigVersion: RULE_CONFIG_VERSION,
      ruleConfigHash: RULE_CONFIG_HASH,
    },
  });
  return { logger, operations };
};

/** 模拟提交层真实序列化：operation → JSON → parse → 重编号 */
const serializeRoundTrip = (operations: TraceOperationDraft[]) =>
  JSON.parse(JSON.stringify(operations)).map((operation: TraceOperationDraft, index: number) => ({
    ...operation,
    code: index + 1,
  }));

describe('logger drag event serialization → task validator (F2)', () => {
  it('keeps drag fields through serialization and validates all four outcomes', () => {
    const { logger, operations } = buildLogger();
    logger.startPage({ actor: 'system' });

    // 结局一：完成（落到已注册实例 inst_multi）
    logger.dragStart({ dragId: 'drag_1', itemId: 'item_card_1', sourceInstanceId: 'inst_multi', valueBefore: { zone: 'source' } });
    const completeEnd = logger.dragEnd({
      dragId: 'drag_1',
      itemId: 'item_card_1',
      outcome: 'complete',
      targetInstanceId: 'inst_multi',
      valueBefore: { zone: 'source' },
      valueAfter: { zone: 'target' },
    });
    expect(completeEnd.value.drag_id).toBe('drag_1');
    expect(completeEnd.value.drag_outcome).toBe('complete');
    expect(completeEnd.value.target_instance_id).toBe('inst_multi');

    // 结局二：取消
    logger.dragStart({ dragId: 'drag_2', itemId: 'item_card_2', sourceInstanceId: 'inst_multi', valueBefore: { zone: 'a' } });
    logger.dragEnd({ dragId: 'drag_2', itemId: 'item_card_2', outcome: 'cancel', valueBefore: { zone: 'a' } });

    // 结局三：区域外结束（drop_zone_id 为 value 字段）
    logger.dragStart({ dragId: 'drag_3', itemId: 'item_card_3', sourceInstanceId: 'inst_multi', valueBefore: { zone: 'b' } });
    const outsideEnd = logger.dragEnd({
      dragId: 'drag_3',
      itemId: 'item_card_3',
      outcome: 'outside_target',
      dropZoneId: 'zone_outside',
      valueBefore: { zone: 'b' },
    });
    expect(outsideEnd.value.drop_zone_id).toBe('zone_outside');

    logger.submitAttempt({
      validationStatus: 'success',
      targetId: 'next_button',
      submitTrigger: 'next_button',
      metadata: { actor: 'student' },
    });

    // 序列化往返后字段仍在（F2 变异点）
    const roundTripped = serializeRoundTrip(operations);
    const serializedEnds = roundTripped.filter(op => op.eventType === 'DRAG_END');
    expect(serializedEnds.map(op => op.value.drag_outcome)).toEqual([
      'complete',
      'cancel',
      'outside_target',
    ]);
    expect(serializedEnds[0].value.target_instance_id).toBe('inst_multi');
    expect(serializedEnds[2].value.drop_zone_id).toBe('zone_outside');
    expect(roundTripped.filter(op => op.eventType === 'DRAG_START').every(op => typeof op.value.drag_id === 'string')).toBe(true);

    // 真实校验器通过（含配对与 actor 检查）
    expect(() =>
      validator({
        pageNumber: '1.01',
        pageDesc: '导出测试页',
        operationList: roundTripped,
        answerList: [],
        beginTime: '2026-10-10 10:00:00',
        endTime: '2026-10-10 10:01:00',
        imgList: [],
      })
    ).not.toThrow();
  });

  it('dragStart/dragEnd always emit actor=student and drag_item target_type', () => {
    const { logger, operations } = buildLogger();
    logger.dragStart({ dragId: 'drag_x', itemId: 'item_x', sourceInstanceId: 'inst_single' });
    logger.dragEnd({ dragId: 'drag_x', itemId: 'item_x', outcome: 'cancel', valueBefore: null });
    operations.forEach(op => {
      expect(op.value.metadata.actor).toBe('student');
      expect(op.value.target_type).toBe('drag_item');
    });
  });
});

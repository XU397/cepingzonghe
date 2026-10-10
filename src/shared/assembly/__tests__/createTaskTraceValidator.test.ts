import { describe, expect, it } from 'vitest';
import { createTaskTraceValidator } from '../runtime/createTaskTraceValidator';
import { buildTaskFieldRegistry, buildTaskContentRegistry } from '../export/taskRegistry';
import {
  RULE_CONFIG_HASH,
  RULE_CONFIG_VERSION,
} from '@shared/services/submission/trace/contracts';
import { fixtureComponents, fixtureTask } from './testFixtures';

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

interface Op {
  code: number;
  targetElement: string;
  eventType: string;
  time: string;
  pageId?: string;
  value: Record<string, any>;
}

const baseMetadata = {
  schema_version: schemaLiteral,
  field_registry_version: fieldRegistry.registry_version,
  field_registry_hash: fieldRegistry.registry_hash,
  content_registry_version: contentRegistry.registry_version,
  content_registry_hash: contentRegistry.registry_hash,
  rule_config_version: RULE_CONFIG_VERSION,
  rule_config_hash: RULE_CONFIG_HASH,
};

const buildOp = (index: number, eventType: string, value: Record<string, any>): Op => ({
  code: index,
  targetElement: `P1.01_target_${index}`,
  eventType,
  time: '2026-10-10T10:00:00.000+08:00',
  pageId: 'export_test_page',
  value: {
    trace_id: `trace_${index}`,
    page_id: 'export_test_page',
    page_type: 'HCI_EXPORT_TEST_PAGE',
    target_id: `target_${index}`,
    target_type: 'text',
    ...value,
    metadata: { ...baseMetadata, ...(value.metadata || {}) },
  },
});

const cloneOps = (ops: Op[]) => ops.map(op => JSON.parse(JSON.stringify(op)));

const startPageOp = (index: number) =>
  buildOp(index, 'START_PAGE', {
    target_id: 'page',
    target_type: 'page',
    metadata: { actor: 'system' },
  });

const submitOp = (index: number) =>
  buildOp(index, 'SUBMIT_ATTEMPT', {
    submit_attempt_id: 'submit_1',
    validation_status: 'success',
    target_id: 'next_button',
    target_type: 'button',
    metadata: { submit_trigger: 'next_button', actor: 'student' },
  });

const dragStartOp = (index: number, dragId: string) =>
  buildOp(index, 'DRAG_START', {
    drag_id: dragId,
    item_id: 'item_1',
    target_id: 'item_1',
    target_type: 'drag_item',
    value_before: { zone: 'source' },
    metadata: { actor: 'student', source_instance_id: 'inst_multi' },
  });

const dragEndOp = (index: number, dragId: string, extra: Record<string, any> = {}) =>
  buildOp(index, 'DRAG_END', {
    drag_id: dragId,
    item_id: 'item_1',
    drag_outcome: 'cancel',
    target_id: 'item_1',
    target_type: 'drag_item',
    value_before: { zone: 'source' },
    metadata: { actor: 'student' },
    ...extra,
  });

const buildValidMark = () => ({
  pageNumber: '1.01',
  pageDesc: '导出测试页',
  operationList: [
    startPageOp(1),
    buildOp(2, 'CONTENT_EXPOSE', {
      content_id: 'intro_content',
      target_id: 'intro_content',
      target_type: 'content',
      metadata: { actor: 'system' },
    }),
    buildOp(3, 'SELECT_ANSWER', {
      question_id: 'field_single',
      option_id: 'option_a',
      value_before: null,
      value_after: 'option_a',
      target_id: 'inst_single',
      target_type: 'radio',
      metadata: { actor: 'student' },
    }),
    buildOp(4, 'SELECT_ANSWER', {
      question_id: 'field_single',
      option_id: 'option_b',
      value_before: 'option_a',
      value_after: 'option_b',
      target_id: 'inst_single',
      target_type: 'radio',
      metadata: { actor: 'student' },
    }),
    buildOp(5, 'CHECKBOX_TOGGLE', {
      question_id: 'field_multi',
      option_id: 'option_a',
      value_before: [],
      value_after: ['option_a'],
      target_id: 'inst_multi_option_a',
      target_type: 'checkbox',
      metadata: { actor: 'student' },
    }),
    buildOp(6, 'CHECKBOX_TOGGLE', {
      question_id: 'field_multi',
      option_id: 'option_a',
      value_before: ['option_a'],
      value_after: [],
      target_id: 'inst_multi_option_a',
      target_type: 'checkbox',
      metadata: { actor: 'student' },
    }),
    buildOp(7, 'TEXT_FOCUS', {
      field_id: 'field_text_1',
      value_before: '',
      target_id: 'field_text_1',
      target_type: 'text',
      metadata: { actor: 'student' },
    }),
    buildOp(8, 'TEXT_BLUR', {
      field_id: 'field_text_1',
      value_before: '',
      value_after: '想法一内容',
      target_id: 'field_text_1',
      target_type: 'text',
      metadata: { actor: 'student' },
    }),
    submitOp(9),
  ],
  answerList: [],
  beginTime: '2026-10-10 10:00:00',
  endTime: '2026-10-10 10:01:00',
  imgList: [],
});

const validate = (mark: unknown) => {
  try {
    validator(mark);
    return null;
  } catch (error) {
    return (error as Error).message;
  }
};

describe('createTaskTraceValidator (contract-sourced rules)', () => {
  it('accepts a valid task-scoped L2 mark', () => {
    expect(validate(buildValidMark())).toBeNull();
  });

  it('rejects operations whose page_id is not in the task registry', () => {
    const mark: any = buildValidMark();
    mark.operationList[1].value.page_id = 'unknown_page';
    expect(validate(mark)).toMatch(/not found in task registry|page_id/i);
  });

  it('rejects wrong task registry literals in metadata (drift diagnostics)', () => {
    const mark: any = buildValidMark();
    mark.operationList[0].value.metadata.field_registry_hash = 'f'.repeat(64);
    expect(validate(mark)).toMatch(/field_registry_hash/);
  });

  it('rejects text events whose field_id is not registered on the page', () => {
    const mark: any = buildValidMark();
    mark.operationList[6].value.field_id = 'field_text_missing';
    expect(validate(mark)).toMatch(/field_text_missing|Field Registry/i);
  });

  it('rejects answer events with unregistered question or option ids', () => {
    const unknownQuestion: any = buildValidMark();
    unknownQuestion.operationList[2].value.question_id = 'field_missing';
    expect(validate(unknownQuestion)).toMatch(/question_id/);

    const unknownOption: any = buildValidMark();
    unknownOption.operationList[2].value.option_id = 'option_z';
    expect(validate(unknownOption)).toMatch(/option/);
  });

  it('rejects legacy event types and marks missing START_PAGE', () => {
    const legacy: any = buildValidMark();
    legacy.operationList[3].eventType = 'radio_select';
    expect(validate(legacy)).toMatch(/legacy/i);

    const noStart: any = buildValidMark();
    noStart.operationList = noStart.operationList.filter(
      (op: any) => op.eventType !== 'START_PAGE'
    );
    noStart.operationList.forEach((op: any, index: number) => {
      op.code = index + 1;
    });
    expect(validate(noStart)).toMatch(/START_PAGE/);
  });

  it('requires actor per event type: missing actor and mislabeled system exposure are rejected', () => {
    // 缺 actor 的学生事件
    const missingActor: any = buildValidMark();
    delete missingActor.operationList[2].value.metadata.actor;
    expect(validate(missingActor)).toMatch(/actor.*student.*SELECT_ANSWER|SELECT_ANSWER.*actor/i);

    // 系统曝光错标 student
    const mislabeled: any = buildValidMark();
    mislabeled.operationList[1].value.metadata.actor = 'student';
    expect(validate(mislabeled)).toMatch(/actor.*system.*CONTENT_EXPOSE|CONTENT_EXPOSE.*actor/i);

    // START_PAGE 缺 actor
    const startNoActor: any = buildValidMark();
    delete startNoActor.operationList[0].value.metadata.actor;
    expect(validate(startNoActor)).toMatch(/actor.*system.*START_PAGE|START_PAGE.*actor/i);

    // SUBMIT_ATTEMPT(success) 缺 actor
    const submitNoActor: any = buildValidMark();
    delete submitNoActor.operationList[8].value.metadata.actor;
    expect(validate(submitNoActor)).toMatch(/actor.*student.*SUBMIT_ATTEMPT|SUBMIT_ATTEMPT.*actor/i);

    // SUBMIT_ATTEMPT(timeout) 允许缺省，但不得为 student
    const timeoutSubmit: any = buildValidMark();
    timeoutSubmit.operationList[8].value.validation_status = 'timeout';
    timeoutSubmit.operationList[8].value.metadata.actor = 'student';
    expect(validate(timeoutSubmit)).toMatch(/actor/i);
    timeoutSubmit.operationList[8].value.metadata.actor = 'system';
    expect(validate(timeoutSubmit)).toBeNull();
  });

  it('enforces experiment required boundaries sourced from the contract', () => {
    // SET_EXP_PARAM 缺前后值
    const noBeforeAfter: any = buildValidMark();
    noBeforeAfter.operationList.push(
      buildOp(10, 'SET_EXP_PARAM', {
        param_id: 'exp_param_days',
        param_name: 'days',
        target_id: 'exp_param_days',
        target_type: 'experiment',
        metadata: { actor: 'student' },
      })
    );
    expect(validate(noBeforeAfter)).toMatch(/value_before.*SET_EXP_PARAM|SET_EXP_PARAM.*value_before/i);

    // EXECUTE_EXP 缺快照与 run_seq
    const noSnapshots: any = buildValidMark();
    noSnapshots.operationList.push(
      buildOp(10, 'EXECUTE_EXP', {
        exp_run_id: 'run_1',
        target_id: 'execute_exp',
        target_type: 'experiment',
        metadata: { actor: 'student' },
      })
    );
    const message = validate(noSnapshots);
    expect(message).toMatch(/param_snapshot|result_snapshot|run_seq/);

    // 完整 EXECUTE_EXP 通过
    const validExecute: any = buildValidMark();
    validExecute.operationList.push(
      buildOp(10, 'EXECUTE_EXP', {
        exp_run_id: 'run_1',
        target_id: 'execute_exp',
        target_type: 'experiment',
        metadata: {
          actor: 'student',
          param_snapshot: { days: 3 },
          result_snapshot: { browning: 0.4 },
          run_seq: 1,
        },
      })
    );
    expect(validate(validExecute)).toBeNull();

    // RESET_EXP 缺重置前状态
    const noResetState: any = buildValidMark();
    noResetState.operationList.push(
      buildOp(10, 'RESET_EXP', {
        target_id: 'reset_exp',
        target_type: 'experiment',
        metadata: { actor: 'student' },
      })
    );
    expect(validate(noResetState)).toMatch(/param_snapshot_before_reset|reset_count/);
  });

  it('enforces drag pairing, outcome requirements and instance attribution', () => {
    // 孤立 DRAG_END（无配对 START）
    const orphanEnd: any = buildValidMark();
    orphanEnd.operationList.push(dragEndOp(10, 'drag_orphan'));
    expect(validate(orphanEnd)).toMatch(/必须命中一个未闭合的 DRAG_START/);

    // 孤立 DRAG_START（无配对 END）
    const orphanStart: any = buildValidMark();
    orphanStart.operationList.push(dragStartOp(10, 'drag_orphan'));
    expect(validate(orphanStart)).toMatch(/没有配对的 DRAG_END/);

    // 完成结局缺 value_after
    const completeNoAfter: any = buildValidMark();
    completeNoAfter.operationList.push(
      dragStartOp(10, 'drag_1'),
      dragEndOp(11, 'drag_1', {
        drag_outcome: 'complete',
        target_instance_id: 'inst_multi',
      })
    );
    expect(validate(completeNoAfter)).toMatch(/value_after/);

    // 完成结局目标实例未注册
    const completeUnknownTarget: any = buildValidMark();
    completeUnknownTarget.operationList.push(
      dragStartOp(10, 'drag_1'),
      dragEndOp(11, 'drag_1', {
        drag_outcome: 'complete',
        target_instance_id: 'inst_not_registered',
        value_after: { zone: 'target' },
      })
    );
    expect(validate(completeUnknownTarget)).toMatch(/target_instance_id/);

    // 区域外结束：drop_zone_id 为 value 字段，缺失拒绝
    const outsideMissingZone: any = buildValidMark();
    outsideMissingZone.operationList.push(dragStartOp(10, 'drag_1'), dragEndOp(11, 'drag_1'));
    outsideMissingZone.operationList[10].value.drag_outcome = 'outside_target';
    expect(validate(outsideMissingZone)).toMatch(/drop_zone_id/);

    // 起点所属实例未注册
    const startUnknownInstance: any = buildValidMark();
    startUnknownInstance.operationList.push(dragStartOp(10, 'drag_1'), dragEndOp(11, 'drag_1'));
    startUnknownInstance.operationList[9].value.metadata.source_instance_id = 'inst_unknown';
    expect(validate(startUnknownInstance)).toMatch(/source_instance_id/);

    // 合法成对拖拽（cancel 结局）通过
    const validPair: any = buildValidMark();
    validPair.operationList.push(dragStartOp(10, 'drag_1'), dragEndOp(11, 'drag_1'));
    expect(validate(validPair)).toBeNull();
  });

  it('rejects null identity fields instead of treating them as present (R2-2)', () => {
    // SET_EXP_PARAM param_id = null
    const nullParamId: any = buildValidMark();
    nullParamId.operationList.push(
      buildOp(10, 'SET_EXP_PARAM', {
        param_id: null,
        param_name: 'days',
        value_before: 1,
        value_after: 3,
        target_id: 'exp_param_days',
        target_type: 'experiment',
        metadata: { actor: 'student' },
      })
    );
    expect(validate(nullParamId)).toMatch(/param_id.*non-empty string/);

    // SET_EXP_PARAM param_name = null
    const nullParamName: any = buildValidMark();
    nullParamName.operationList.push(
      buildOp(10, 'SET_EXP_PARAM', {
        param_id: 'exp_param_days',
        param_name: null,
        value_before: 1,
        value_after: 3,
        target_id: 'exp_param_days',
        target_type: 'experiment',
        metadata: { actor: 'student' },
      })
    );
    expect(validate(nullParamName)).toMatch(/param_name.*non-empty string/);

    // EXECUTE_EXP exp_run_id = null
    const nullRunId: any = buildValidMark();
    nullRunId.operationList.push(
      buildOp(10, 'EXECUTE_EXP', {
        exp_run_id: null,
        target_id: 'execute_exp',
        target_type: 'experiment',
        metadata: {
          actor: 'student',
          param_snapshot: { days: 3 },
          result_snapshot: { browning: 0.4 },
          run_seq: 1,
        },
      })
    );
    expect(validate(nullRunId)).toMatch(/exp_run_id.*non-empty string/);

    // 拖拽 item_id = null（起止成对也拒绝）
    const nullDragItem: any = buildValidMark();
    nullDragItem.operationList.push(dragStartOp(10, 'drag_n'));
    nullDragItem.operationList[9].value.item_id = null;
    nullDragItem.operationList.push(dragEndOp(11, 'drag_n'));
    nullDragItem.operationList[10].value.item_id = null;
    expect(validate(nullDragItem)).toMatch(/item_id.*non-empty string/);

    // 对照：状态字段 value_before = null 合法（首设边界）
    const nullStateOk: any = buildValidMark();
    nullStateOk.operationList.push(
      buildOp(10, 'SET_EXP_PARAM', {
        param_id: 'exp_param_days',
        param_name: 'days',
        value_before: null,
        value_after: 3,
        target_id: 'exp_param_days',
        target_type: 'experiment',
        metadata: { actor: 'student' },
      })
    );
    expect(validate(nullStateOk)).toBeNull();
  });

  it('enforces ordered one-attempt drag pairing (R2-3)', () => {
    // END 先于 START
    const endBeforeStart: any = buildValidMark();
    endBeforeStart.operationList.push(dragEndOp(10, 'drag_x'));
    endBeforeStart.operationList.push(dragStartOp(11, 'drag_x'));
    expect(validate(endBeforeStart)).toMatch(/必须命中一个未闭合的 DRAG_START/);

    // 一个 START 配两个 END
    const doubleEnd: any = buildValidMark();
    doubleEnd.operationList.push(dragStartOp(10, 'drag_y'));
    doubleEnd.operationList.push(dragEndOp(11, 'drag_y'));
    doubleEnd.operationList.push(dragEndOp(12, 'drag_y'));
    expect(validate(doubleEnd)).toMatch(/必须命中一个未闭合的 DRAG_START|重复/);

    // 同 drag_id 起止 item_id 不一致
    const itemMismatch: any = buildValidMark();
    itemMismatch.operationList.push(dragStartOp(10, 'drag_z'));
    itemMismatch.operationList[9].value.item_id = 'item_left';
    itemMismatch.operationList[9].value.target_id = 'item_left';
    itemMismatch.operationList.push(dragEndOp(11, 'drag_z'));
    itemMismatch.operationList[10].value.item_id = 'item_right';
    itemMismatch.operationList[10].value.target_id = 'item_right';
    expect(validate(itemMismatch)).toMatch(/item\/target 与其 DRAG_START 不一致/);

    // 已闭合 drag_id 不可再 START（每个 drag_id 一次尝试）
    const reopened: any = buildValidMark();
    reopened.operationList.push(dragStartOp(10, 'drag_w'));
    reopened.operationList.push(dragEndOp(11, 'drag_w'));
    reopened.operationList.push(dragStartOp(12, 'drag_w'));
    expect(validate(reopened)).toMatch(/重复/);

    // 未闭合时不可重复 START
    const doubleStart: any = buildValidMark();
    doubleStart.operationList.push(dragStartOp(10, 'drag_v'));
    doubleStart.operationList.push(dragStartOp(11, 'drag_v'));
    expect(validate(doubleStart)).toMatch(/重复/);
  });

  it('requires submit attempts to carry attempt id, status and trigger', () => {
    const mark: any = buildValidMark();
    delete mark.operationList[8].value.submit_attempt_id;
    expect(validate(mark)).toMatch(/submit_attempt_id/);
  });
});

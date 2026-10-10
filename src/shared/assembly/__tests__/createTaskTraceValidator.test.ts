import { describe, expect, it } from 'vitest';
import { createTaskTraceValidator } from '../runtime/createTaskTraceValidator';
import { buildTaskFieldRegistry, buildTaskContentRegistry } from '../export/taskRegistry';
import {
  RULE_CONFIG_HASH,
  RULE_CONFIG_VERSION,
} from '@shared/services/submission/trace/contracts';
import { fixtureComponents, fixtureTask } from './testFixtures';

const digest = (value: string) => {
  // 测试内确定性摘要（仅用于构造 registry 字面量，不参与断言语义）
  let hash = 0;
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 31 + value.charCodeAt(index)) >>> 0;
  }
  return hash.toString(16).padStart(64, '0');
};

const fieldRegistry = buildTaskFieldRegistry(fixtureTask, fixtureComponents, digest);
const contentRegistry = buildTaskContentRegistry(fixtureTask, fixtureComponents, digest);

const schemaLiteral = 'hci-common-l2-contract-1.0.0';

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

const buildValidMark = () => ({
  pageNumber: '1.01',
  pageDesc: '导出测试页',
  operationList: [
    buildOp(1, 'START_PAGE', { target_id: 'page', target_type: 'page' }),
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
    }),
    buildOp(4, 'SELECT_ANSWER', {
      question_id: 'field_single',
      option_id: 'option_b',
      value_before: 'option_a',
      value_after: 'option_b',
      target_id: 'inst_single',
      target_type: 'radio',
    }),
    buildOp(5, 'CHECKBOX_TOGGLE', {
      question_id: 'field_multi',
      option_id: 'option_a',
      value_before: [],
      value_after: ['option_a'],
      target_id: 'inst_multi_option_a',
      target_type: 'checkbox',
    }),
    buildOp(6, 'CHECKBOX_TOGGLE', {
      question_id: 'field_multi',
      option_id: 'option_a',
      value_before: ['option_a'],
      value_after: [],
      target_id: 'inst_multi_option_a',
      target_type: 'checkbox',
    }),
    buildOp(7, 'TEXT_FOCUS', {
      field_id: 'field_text_1',
      value_before: '',
      target_id: 'field_text_1',
      target_type: 'text',
    }),
    buildOp(8, 'TEXT_BLUR', {
      field_id: 'field_text_1',
      value_before: '',
      value_after: '想法一内容',
      target_id: 'field_text_1',
      target_type: 'text',
    }),
    buildOp(9, 'SUBMIT_ATTEMPT', {
      submit_attempt_id: 'submit_1',
      validation_status: 'success',
      target_id: 'next_button',
      target_type: 'button',
      metadata: { submit_trigger: 'next_button' },
    }),
  ],
  answerList: [],
  beginTime: '2026-10-10 10:00:00',
  endTime: '2026-10-10 10:01:00',
  imgList: [],
});

describe('createTaskTraceValidator', () => {
  it('accepts a valid task-scoped L2 mark', () => {
    expect(() => validator(buildValidMark())).not.toThrow();
  });

  it('rejects operations whose page_id is not in the task registry', () => {
    const mark: any = buildValidMark();
    mark.operationList[1].value.page_id = 'unknown_page';
    expect(() => validator(mark)).toThrow(/not found in task registry|page_id/i);
  });

  it('rejects wrong task registry literals in metadata (drift diagnostics)', () => {
    const mark: any = buildValidMark();
    mark.operationList[0].value.metadata.field_registry_hash = 'f'.repeat(64);
    expect(() => validator(mark)).toThrow(/field_registry_hash/);
  });

  it('rejects text events whose field_id is not registered on the page', () => {
    const mark: any = buildValidMark();
    mark.operationList[6].value.field_id = 'field_text_missing';
    expect(() => validator(mark)).toThrow(/field_text_missing|Field Registry/i);
  });

  it('rejects answer events with unregistered question or option ids', () => {
    const unknownQuestion: any = buildValidMark();
    unknownQuestion.operationList[2].value.question_id = 'field_missing';
    expect(() => validator(unknownQuestion)).toThrow(/question_id/);

    const unknownOption: any = buildValidMark();
    unknownOption.operationList[2].value.option_id = 'option_z';
    expect(() => validator(unknownOption)).toThrow(/option/);
  });

  it('rejects legacy event types and marks missing START_PAGE', () => {
    const legacy: any = buildValidMark();
    legacy.operationList[3].eventType = 'radio_select';
    expect(() => validator(legacy)).toThrow(/legacy/i);

    const noStart: any = buildValidMark();
    noStart.operationList = noStart.operationList.filter(
      (op: any) => op.eventType !== 'START_PAGE'
    );
    noStart.operationList.forEach((op: any, index: number) => {
      op.code = index + 1;
    });
    expect(() => validator(noStart)).toThrow(/START_PAGE/);
  });

  it('enforces the drag boundary from the common contract when drag events appear', () => {
    const validDrag: any = buildValidMark();
    validDrag.operationList.push(
      buildOp(10, 'DRAG_START', {
        target_id: 'drag_item_1',
        target_type: 'drag_item',
        metadata: {
          actor: 'student',
          source_instance_id: 'inst_multi',
        },
      })
    );
    validDrag.operationList[9].value.drag_id = 'drag_1';
    validDrag.operationList[9].value.item_id = 'item_1';
    validDrag.operationList.push(
      buildOp(11, 'DRAG_END', {
        drag_id: 'drag_1',
        item_id: 'item_1',
        drag_outcome: 'outside_target',
        value_before: { zone: 'source' },
        target_id: 'drag_item_1',
        target_type: 'drag_item',
        metadata: { actor: 'student', drop_zone_id: 'zone_outside' },
      })
    );
    expect(() => validator(validDrag)).not.toThrow();

    const missingOutcome: any = buildValidMark();
    missingOutcome.operationList.push(
      buildOp(10, 'DRAG_END', {
        drag_id: 'drag_1',
        item_id: 'item_1',
        target_id: 'drag_item_1',
        target_type: 'drag_item',
        metadata: { actor: 'student' },
      })
    );
    expect(() => validator(missingOutcome)).toThrow(/drag_outcome/);

    const badOutcome: any = buildValidMark();
    badOutcome.operationList.push(
      buildOp(10, 'DRAG_END', {
        drag_id: 'drag_1',
        item_id: 'item_1',
        drag_outcome: 'dropped_somewhere',
        target_id: 'drag_item_1',
        target_type: 'drag_item',
        metadata: { actor: 'student' },
      })
    );
    expect(() => validator(badOutcome)).toThrow(/drag_outcome/);

    const startWithoutInstance: any = buildValidMark();
    startWithoutInstance.operationList.push(
      buildOp(10, 'DRAG_START', {
        drag_id: 'drag_1',
        item_id: 'item_1',
        target_id: 'drag_item_1',
        target_type: 'drag_item',
        metadata: { actor: 'student' },
      })
    );
    expect(() => validator(startWithoutInstance)).toThrow(/source_instance_id/);
  });

  it('requires submit attempts to carry attempt id, status and trigger', () => {
    const mark: any = buildValidMark();
    delete mark.operationList[8].value.submit_attempt_id;
    expect(() => validator(mark)).toThrow(/submit_attempt_id/);
  });
});

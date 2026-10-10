import {
  RULE_CONFIG_HASH,
  RULE_CONFIG_VERSION,
  TRACE_EVENT_TYPES,
} from '@shared/services/submission/trace/contracts';
import hciContractJson from '@shared/services/submission/trace/contracts/hci_common_l2_contract.v1.1.0.json';
import type {
  TaskContentRegistry,
  TaskFieldRegistry,
} from '../export/taskRegistry';

/**
 * 任务级 L2 trace 校验器（HCI 声明式组装用）。
 *
 * 与既有 validateTraceMark（banana 硬编码 registry）并行存在、互不影响：
 * 本校验器按任务自身的 field/content registry（从同一任务声明派生）校验
 * page_id/field_id/option_id，并强制 hci-common-l2-contract 的行为边界。
 *
 * 必填字段表、拖拽结局枚举、配对要求、实例归属与 actor 映射均从
 * hci-common-l2-contract JSON 同源读取，禁止在此手写第二份副本。
 * rule_config 仍指向全局 v2.2 合同。
 */

export interface TaskTraceValidatorOptions {
  fieldRegistry: TaskFieldRegistry;
  contentRegistry: TaskContentRegistry;
  /** 任务 logger 发出的 schema_version 字面量（如 hci-common-l2-contract-1.1.0） */
  schemaVersionLiteral: string;
}

type JsonRecord = Record<string, unknown>;

const asRecord = (value: unknown): JsonRecord | undefined =>
  value && typeof value === 'object' && !Array.isArray(value) ? (value as JsonRecord) : undefined;

const asStringArray = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];

const contract = hciContractJson as unknown as JsonRecord;
const contractDrag = asRecord(asRecord(contract.behavior_boundaries)?.drag);
const contractExperiment = asRecord(asRecord(contract.behavior_boundaries)?.experiment);
const contractActor = asRecord(contract.actor_convention);
const contractDragEvents = asRecord(asRecord(contract.event_families)?.increment_drag);
const contractFieldKinds = asRecord(contract.validation_field_kinds);
const IDENTITY_FIELDS = new Set<string>(
  asStringArray(contractFieldKinds?.identity_fields)
);
const STATE_FIELDS = new Set<string>(asStringArray(contractFieldKinds?.state_fields));

// 合同两表一致性自检：同一字段不得同时声明为身份与状态（P3-b 接入点）
for (const field of IDENTITY_FIELDS) {
  if (STATE_FIELDS.has(field)) {
    throw new Error(
      `[createTaskTraceValidator] 合同 validation_field_kinds 冲突：字段 "${field}" 同时出现在 identity_fields 与 state_fields`
    );
  }
}

const DRAG_OUTCOME_SET = new Set<string>(
  asStringArray(contractDrag?.drag_outcome_enum)
);
const DRAG_PAIRING_REQUIRED = contractDrag?.pairing_required === true;
const DRAG_START_VALUE_REQUIRED = new Set(
  asStringArray(asRecord(contractDrag?.required_value_fields)?.start)
);
const DRAG_END_VALUE_REQUIRED = new Set(
  asStringArray(asRecord(contractDrag?.required_value_fields)?.end)
);
const DRAG_OUTCOME_REQUIREMENTS = asRecord(contractDrag?.outcome_requirements);
const EXPERIMENT_REQUIRED_VALUE_FIELDS = asRecord(
  contractExperiment?.required_value_fields
);
const EXPERIMENT_EXECUTE_METADATA_REQUIRED = new Set(
  asStringArray(contractExperiment?.execute_metadata_required)
);
const EXPERIMENT_RESET_METADATA_REQUIRED = new Set(
  asStringArray(contractExperiment?.reset_metadata_required)
);
const STUDENT_ACTOR_EVENTS = new Set(
  asStringArray(contractActor?.student_required_events)
);
const SYSTEM_ACTOR_EVENTS = new Set(asStringArray(contractActor?.system_required_events));
const ACTOR_VALUES = new Set(asStringArray(contractActor?.values));

const TRACE_TIMESTAMP_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}(Z|[+-]\d{2}:\d{2})$/;
const VALIDATION_STATUS_SET = new Set(['success', 'blocked', 'auto', 'timeout', 'none']);
const USER_INITIATED_SUBMIT_STATUS = new Set(['success', 'blocked']);

const INHERITED_EVENT_SET = new Set<string>(TRACE_EVENT_TYPES);
const CONTRACT_INCREMENT_EVENTS = new Set<string>(
  Object.keys({ ...(asRecord(contractDragEvents) || {}) })
);

const TEXT_EVENTS = new Set(['TEXT_FOCUS', 'TEXT_CHANGE', 'TEXT_BLUR']);
const CONTENT_EVENTS = new Set(['CONTENT_EXPOSE', 'CONTENT_ACTIVATE', 'CONTENT_VIEW']);
const ANSWER_EVENTS = new Set(['CHECKBOX_TOGGLE', 'SELECT_ANSWER']);
const LEGACY_EVENT_TYPES = new Set([
  'page_enter',
  'page_exit',
  'next_click',
  'auto_submit',
  'flow_context',
  'input_change',
  'radio_select',
  'checkbox_check',
  'checkbox_uncheck',
  'simulation_operation',
  'simulation_run_result',
  'click',
  'change',
]);

interface ValidatableOperation extends Record<string, unknown> {
  code?: unknown;
  targetElement?: unknown;
  eventType?: unknown;
  time?: unknown;
  value?: unknown;
}

/**
 * 拖拽尝试配对状态（R2-3）：按 operationList 顺序维护。
 * 每个 drag_id 只允许一次尝试（一次 START + 一次 END）；
 * END 必须命中未闭合尝试且 item/target 一致。
 */
interface DragAttemptState {
  status: 'open' | 'closed';
  itemId: unknown;
  targetId: unknown;
}

const assertCondition = (condition: unknown, message: string): asserts condition => {
  if (!condition) {
    throw new Error(`TaskTraceMark validation failed: ${message}`);
  }
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  Boolean(value && typeof value === 'object' && !Array.isArray(value));

/** 字段存在（值可为 null，但不得为 undefined/缺失） */
const hasOwnValue = (value: Record<string, unknown>, key: string): boolean =>
  Object.prototype.hasOwnProperty.call(value, key) && value[key] !== undefined;

/**
 * 类型感知的必填校验（R2-2，从合同 validation_field_kinds 同源消费）：
 * - identity_fields（drag_id/item_id/param_id/param_name/exp_run_id/
 *   target_instance_id/drop_zone_id）：必须为非空字符串，null 即身份缺失；
 * - state_fields（value_before/value_after）：只要求存在，值可为 null；
 * - 未列入两表的必填字段按 identity 口径处理（从严，合同扩展新字段时
 *   默认不会被弱化为可空）。
 */
const requirePresentValueFields = (
  value: Record<string, any>,
  fields: Set<string> | string[],
  index: number,
  context: string
) => {
  for (const field of fields) {
    const fieldValue = value[field];
    const isIdentityField = IDENTITY_FIELDS.has(field) || !STATE_FIELDS.has(field);
    if (isIdentityField) {
      assertCondition(
        typeof fieldValue === 'string' && fieldValue.length > 0,
        `operationList[${index}].value.${field} must be a non-empty string for ${context}`
      );
    } else {
      assertCondition(
        hasOwnValue(value, field),
        `operationList[${index}].value.${field} is required for ${context}`
      );
    }
  }
};

export function createTaskTraceValidator(options: TaskTraceValidatorOptions) {
  const { fieldRegistry, contentRegistry, schemaVersionLiteral } = options;

  const registryPagesById = new Map<string, { page_type: string; fields: Record<string, any> }>();
  const instanceIdsByPageId = new Map<string, Set<string>>();
  Object.entries(fieldRegistry.pages).forEach(([pageId, page]) => {
    registryPagesById.set(pageId, { page_type: page.page_type, fields: page.fields });
    const instanceIds = new Set<string>();
    Object.values(page.fields).forEach(field => instanceIds.add(field.instance_id));
    instanceIdsByPageId.set(pageId, instanceIds);
  });
  const contentPageById = new Map(Object.entries(contentRegistry.pages));

  const validateOperation = (
    operation: unknown,
    index: number,
    operations: unknown[],
    dragAttempts: Map<string, DragAttemptState>
  ) => {
    assertCondition(isRecord(operation), `operationList[${index}] must be an object`);
    const eventType = operation.eventType as string;
    assertCondition(
      Number.isInteger(operation.code) && (operation.code as number) > 0,
      `operationList[${index}].code must be a positive integer`
    );
    if (index > 0) {
      const previous = isRecord(operations[index - 1]) ? operations[index - 1] : {};
      assertCondition(
        Number.isInteger(previous.code) && (operation.code as number) > (previous.code as number),
        `operationList[${index}].code must be greater than previous operation code`
      );
    }
    assertCondition(
      typeof operation.targetElement === 'string' && operation.targetElement.length > 0,
      `operationList[${index}].targetElement is required`
    );
    assertCondition(
      typeof eventType === 'string' && eventType.length > 0,
      `operationList[${index}].eventType is required`
    );
    assertCondition(
      !LEGACY_EVENT_TYPES.has(eventType),
      `operationList[${index}].eventType is legacy, not an L2 trace eventType`
    );
    assertCondition(
      INHERITED_EVENT_SET.has(eventType) || CONTRACT_INCREMENT_EVENTS.has(eventType),
      `operationList[${index}].eventType "${eventType}" is not allowed by the task contract`
    );
    assertCondition(
      typeof operation.time === 'string' && TRACE_TIMESTAMP_PATTERN.test(operation.time),
      `operationList[${index}].time must match trace timestamp format`
    );

    assertCondition(isRecord(operation.value), `operationList[${index}].value must be an object`);
    const value = operation.value as Record<string, any>;
    assertCondition(
      typeof value.trace_id === 'string' && value.trace_id.length > 0,
      `operationList[${index}].value.trace_id is required`
    );
    assertCondition(
      typeof value.page_id === 'string' && value.page_id.length > 0,
      `operationList[${index}].value.page_id is required`
    );
    const registryPage = registryPagesById.get(value.page_id);
    assertCondition(
      Boolean(registryPage),
      `operationList[${index}].value.page_id "${value.page_id}" is not found in task registry`
    );
    assertCondition(
      typeof value.target_id === 'string' && value.target_id.length > 0,
      `operationList[${index}].value.target_id is required`
    );
    if (registryPage && typeof registryPage.page_type === 'string') {
      assertCondition(
        value.page_type === registryPage.page_type,
        `operationList[${index}].value.page_type does not match task registry`
      );
    }
    if (eventType === 'DRAG_START' || eventType === 'DRAG_END') {
      assertCondition(
        value.target_type === 'drag_item',
        `operationList[${index}].value.target_type must be drag_item for ${eventType}`
      );
    }
    assertCondition(isRecord(value.metadata), `operationList[${index}].value.metadata is required`);

    // 任务级合同字面量（同源 registry；漂移必须可诊断）
    const literals: Array<[string, string]> = [
      ['schema_version', schemaVersionLiteral],
      ['field_registry_version', fieldRegistry.registry_version],
      ['field_registry_hash', fieldRegistry.registry_hash],
      ['content_registry_version', contentRegistry.registry_version],
      ['content_registry_hash', contentRegistry.registry_hash],
      ['rule_config_version', RULE_CONFIG_VERSION],
      ['rule_config_hash', RULE_CONFIG_HASH],
    ];
    literals.forEach(([key, expected]) => {
      if (Object.prototype.hasOwnProperty.call(value.metadata, key)) {
        assertCondition(
          value.metadata[key] === expected,
          `operationList[${index}].value.metadata.${key} must be ${expected}`
        );
      }
    });
    if (eventType === 'START_PAGE') {
      literals.forEach(([key, expected]) => {
        assertCondition(
          value.metadata[key] === expected,
          `operationList[${index}].value.metadata.${key} must be ${expected}`
        );
      });
    }

    // actor 约定（从合同同源消费映射；按事件类型核对语义）
    const actor = value.metadata.actor;
    if (eventType === 'SUBMIT_ATTEMPT') {
      const status = value.validation_status;
      if (USER_INITIATED_SUBMIT_STATUS.has(status)) {
        assertCondition(
          actor === 'student',
          `operationList[${index}].value.metadata.actor must be student for user-initiated SUBMIT_ATTEMPT`
        );
      } else {
        assertCondition(
          actor === undefined || actor === 'system',
          `operationList[${index}].value.metadata.actor must be system (or absent) for auto/timeout SUBMIT_ATTEMPT`
        );
      }
    } else if (STUDENT_ACTOR_EVENTS.has(eventType)) {
      assertCondition(
        actor === 'student',
        `operationList[${index}].value.metadata.actor must be student for ${eventType}`
      );
    } else if (SYSTEM_ACTOR_EVENTS.has(eventType)) {
      assertCondition(
        actor === 'system',
        `operationList[${index}].value.metadata.actor must be system for ${eventType}`
      );
    } else if (actor !== undefined) {
      assertCondition(
        ACTOR_VALUES.has(actor),
        `operationList[${index}].value.metadata.actor "${String(actor)}" is not in contract actor enum`
      );
    }

    if (TEXT_EVENTS.has(eventType)) {
      const fieldId = value.field_id;
      assertCondition(
        typeof fieldId === 'string' && registryPage?.fields[fieldId],
        `operationList[${index}].value.field_id "${fieldId}" is not in task Field Registry`
      );
    }

    if (CONTENT_EVENTS.has(eventType)) {
      const contentId = value.content_id;
      assertCondition(
        typeof contentId === 'string' &&
          Boolean(contentPageById.get(value.page_id)?.content_blocks[contentId]),
        `operationList[${index}].value.content_id "${contentId}" is not in task Content Registry`
      );
    }

    if (ANSWER_EVENTS.has(eventType)) {
      const questionId = value.question_id;
      const field = registryPage?.fields[questionId as string];
      assertCondition(
        typeof questionId === 'string' && Boolean(field),
        `operationList[${index}].value.question_id "${questionId}" is not in task Field Registry`
      );
      const optionId = value.option_id;
      assertCondition(
        typeof optionId === 'string' && optionId.length > 0,
        `operationList[${index}].value.option_id is required`
      );
      if (field?.options) {
        assertCondition(
          Boolean(field.options[optionId]),
          `operationList[${index}].value.option_id "${optionId}" is not registered for "${questionId}"`
        );
      }
    }

    // 实验边界：必填字段表从合同同源读取
    if (eventType === 'SET_EXP_PARAM') {
      requirePresentValueFields(
        value,
        asStringArray(EXPERIMENT_REQUIRED_VALUE_FIELDS?.set_param),
        index,
        'SET_EXP_PARAM'
      );
    }
    if (eventType === 'EXECUTE_EXP') {
      requirePresentValueFields(
        value,
        asStringArray(EXPERIMENT_REQUIRED_VALUE_FIELDS?.execute),
        index,
        'EXECUTE_EXP'
      );
      EXPERIMENT_EXECUTE_METADATA_REQUIRED.forEach(key => {
        assertCondition(
          hasOwnValue(value.metadata, key),
          `operationList[${index}].value.metadata.${key} is required for EXECUTE_EXP`
        );
      });
      assertCondition(
        isRecord(value.metadata.param_snapshot) && isRecord(value.metadata.result_snapshot),
        `operationList[${index}].value.metadata.param_snapshot/result_snapshot must be objects`
      );
      assertCondition(
        typeof value.metadata.run_seq === 'number' && Number.isFinite(value.metadata.run_seq),
        `operationList[${index}].value.metadata.run_seq must be a number`
      );
    }
    if (eventType === 'RESET_EXP') {
      EXPERIMENT_RESET_METADATA_REQUIRED.forEach(key => {
        assertCondition(
          hasOwnValue(value.metadata, key),
          `operationList[${index}].value.metadata.${key} is required for RESET_EXP`
        );
      });
      assertCondition(
        isRecord(value.metadata.param_snapshot_before_reset),
        `operationList[${index}].value.metadata.param_snapshot_before_reset must be an object`
      );
      assertCondition(
        typeof value.metadata.reset_count === 'number' && Number.isFinite(value.metadata.reset_count),
        `operationList[${index}].value.metadata.reset_count must be a number`
      );
    }

    // 拖拽边界：结局枚举/必填/实例归属/有序配对状态机，全部从合同同源读取
    if (eventType === 'DRAG_START') {
      requirePresentValueFields(value, DRAG_START_VALUE_REQUIRED, index, 'DRAG_START');
      assertCondition(
        typeof value.drag_id === 'string' && value.drag_id.length > 0,
        `operationList[${index}].value.drag_id is required for DRAG_START`
      );
      assertCondition(
        typeof value.metadata.source_instance_id === 'string' &&
          value.metadata.source_instance_id.length > 0,
        `operationList[${index}].value.metadata.source_instance_id is required for DRAG_START`
      );
      assertCondition(
        instanceIdsByPageId.get(value.page_id)?.has(value.metadata.source_instance_id as string),
        `operationList[${index}].value.metadata.source_instance_id "${String(
          value.metadata.source_instance_id
        )}" is not a registered instance on this page`
      );
      if (dragAttempts.has(value.drag_id)) {
        throw new Error(
          `TaskTraceMark validation failed: DRAG_START drag_id "${value.drag_id}" 重复：每个 drag_id 只允许一次尝试（起止各一条）`
        );
      }
      dragAttempts.set(value.drag_id, {
        status: 'open',
        itemId: value.item_id,
        targetId: value.target_id,
      });
    }
    if (eventType === 'DRAG_END') {
      requirePresentValueFields(value, DRAG_END_VALUE_REQUIRED, index, 'DRAG_END');
      assertCondition(
        typeof value.drag_outcome === 'string' && DRAG_OUTCOME_SET.has(value.drag_outcome),
        `operationList[${index}].value.drag_outcome must be one of ${[...DRAG_OUTCOME_SET].join('|')}`
      );
      const outcomeRequirements = asStringArray(DRAG_OUTCOME_REQUIREMENTS?.[value.drag_outcome]);
      requirePresentValueFields(
        value,
        outcomeRequirements,
        index,
        `DRAG_END(${value.drag_outcome})`
      );
      if (value.drag_outcome === 'complete') {
        const targetInstanceId = value.target_instance_id;
        assertCondition(
          typeof targetInstanceId === 'string' && targetInstanceId.length > 0,
          `operationList[${index}].value.target_instance_id is required when drag_outcome=complete`
        );
        assertCondition(
          instanceIdsByPageId.get(value.page_id)?.has(targetInstanceId),
          `operationList[${index}].value.target_instance_id "${targetInstanceId}" is not a registered instance on this page`
        );
      }
      if (value.drag_outcome === 'outside_target') {
        assertCondition(
          typeof value.drop_zone_id === 'string' && value.drop_zone_id.length > 0,
          `operationList[${index}].value.drop_zone_id is required when drag_outcome=outside_target`
        );
      }
      const attempt = dragAttempts.get(value.drag_id);
      assertCondition(
        Boolean(attempt) && attempt!.status === 'open',
        `operationList[${index}].value.DRAG_END drag_id "${String(
          value.drag_id
        )}" 必须命中一个未闭合的 DRAG_START（END 先于 START、重复 END 或闭合后再 END 均拒绝）`
      );
      if (attempt) {
        assertCondition(
          value.item_id === attempt.itemId && value.target_id === attempt.targetId,
          `operationList[${index}].value.DRAG_END drag_id "${String(
            value.drag_id
          )}" 的 item/target 与其 DRAG_START 不一致（起止必须指向同一拖拽对象）`
        );
        attempt.status = 'closed';
      }
    }

    if (eventType === 'SUBMIT_ATTEMPT') {
      assertCondition(
        typeof value.submit_attempt_id === 'string' && value.submit_attempt_id.length > 0,
        `operationList[${index}].value.submit_attempt_id is required`
      );
      assertCondition(
        typeof value.validation_status === 'string' &&
          VALIDATION_STATUS_SET.has(value.validation_status),
        `operationList[${index}].value.validation_status is invalid`
      );
      assertCondition(
        typeof value.metadata.submit_trigger === 'string' &&
          value.metadata.submit_trigger.length > 0,
        `operationList[${index}].value.metadata.submit_trigger is required`
      );
    }
  };

  return function validateTaskTraceMark(mark: unknown): void {
    assertCondition(isRecord(mark), 'mark must be an object');
    assertCondition(Array.isArray(mark.operationList), 'operationList must be an array');
    assertCondition(mark.operationList.length > 0, 'operationList must not be empty');
    const dragAttempts = new Map<string, DragAttemptState>();
    (mark.operationList as unknown[]).forEach((operation, index) =>
      validateOperation(operation, index, mark.operationList as unknown[], dragAttempts)
    );
    assertCondition(
      (mark.operationList as unknown[]).some(
        operation => isRecord(operation) && operation.eventType === 'START_PAGE'
      ),
      'operationList must contain START_PAGE'
    );
    if (DRAG_PAIRING_REQUIRED) {
      dragAttempts.forEach((attempt, dragId) => {
        assertCondition(
          attempt.status === 'closed',
          `DRAG_START drag_id "${dragId}" 没有配对的 DRAG_END（每个开始尝试必须闭合）`
        );
      });
    }
  };
}

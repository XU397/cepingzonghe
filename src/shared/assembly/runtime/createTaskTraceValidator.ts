import {
  RULE_CONFIG_HASH,
  RULE_CONFIG_VERSION,
  TRACE_EVENT_TYPES,
} from '@shared/services/submission/trace/contracts';
import type {
  TaskContentRegistry,
  TaskFieldRegistry,
} from '../export/taskRegistry';

/**
 * 任务级 L2 trace 校验器（HCI 声明式组装用）。
 *
 * 与既有 validateTraceMark（banana 硬编码 registry）并行存在、互不影响：
 * 本校验器按任务自身的 field/content registry（从同一任务声明派生）校验
 * page_id/field_id/option_id，并强制 hci-common-l2-contract 的行为边界
 * （含拖拽事件族与 actor 约定）。rule_config 仍指向全局 v2.2 合同。
 */

export interface TaskTraceValidatorOptions {
  fieldRegistry: TaskFieldRegistry;
  contentRegistry: TaskContentRegistry;
  /** 任务 logger 发出的 schema_version 字面量（如 hci-common-l2-contract-1.0.0） */
  schemaVersionLiteral: string;
}

const TRACE_TIMESTAMP_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}(Z|[+-]\d{2}:\d{2})$/;
const VALIDATION_STATUS_SET = new Set(['success', 'blocked', 'auto', 'timeout', 'none']);
const DRAG_OUTCOME_SET = new Set(['complete', 'cancel', 'outside_target']);
const ACTOR_SET = new Set(['student', 'system']);

const INHERITED_EVENT_SET = new Set<string>(TRACE_EVENT_TYPES);
const CONTRACT_INCREMENT_EVENTS = new Set<string>(['DRAG_START', 'DRAG_END']);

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

const assertCondition = (condition: unknown, message: string): asserts condition => {
  if (!condition) {
    throw new Error(`TaskTraceMark validation failed: ${message}`);
  }
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  Boolean(value && typeof value === 'object' && !Array.isArray(value));

export function createTaskTraceValidator(options: TaskTraceValidatorOptions) {
  const { fieldRegistry, contentRegistry, schemaVersionLiteral } = options;

  const fieldPageById = new Map(
    Object.entries(fieldRegistry.pages).map(([pageId, page]) => [pageId, {
      page_type: page.page_type,
      fields: page.fields,
    }])
  );
  const contentPageById = new Map(Object.entries(contentRegistry.pages));

  const getRegistryPage = (pageId: string) => fieldPageById.get(pageId);

  const validateOperation = (operation: unknown, index: number, operations: unknown[]) => {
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
    const registryPage = getRegistryPage(value.page_id);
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

    if (eventType === 'SET_EXP_PARAM') {
      ['param_id', 'param_name'].forEach(key =>
        assertCondition(
          typeof value[key] === 'string' && value[key].length > 0,
          `operationList[${index}].value.${key} is required`
        )
      );
    }
    if (eventType === 'EXECUTE_EXP') {
      assertCondition(
        typeof value.exp_run_id === 'string' && value.exp_run_id.length > 0,
        `operationList[${index}].value.exp_run_id is required`
      );
    }

    if (eventType === 'DRAG_START') {
      ['drag_id', 'item_id'].forEach(key =>
        assertCondition(
          typeof value[key] === 'string' && value[key].length > 0,
          `operationList[${index}].value.${key} is required for DRAG_START`
        )
      );
      assertCondition(
        typeof value.metadata.source_instance_id === 'string' &&
          value.metadata.source_instance_id.length > 0,
        `operationList[${index}].value.metadata.source_instance_id is required for DRAG_START`
      );
      assertCondition(
        ACTOR_SET.has(value.metadata.actor),
        `operationList[${index}].value.metadata.actor is required for DRAG_START`
      );
    }
    if (eventType === 'DRAG_END') {
      ['drag_id', 'item_id'].forEach(key =>
        assertCondition(
          typeof value[key] === 'string' && value[key].length > 0,
          `operationList[${index}].value.${key} is required for DRAG_END`
        )
      );
      assertCondition(
        typeof value.drag_outcome === 'string' && DRAG_OUTCOME_SET.has(value.drag_outcome),
        `operationList[${index}].value.drag_outcome must be one of complete|cancel|outside_target`
      );
      if (value.drag_outcome === 'complete') {
        assertCondition(
          typeof value.target_instance_id === 'string' && value.target_instance_id.length > 0,
          `operationList[${index}].value.target_instance_id is required when drag_outcome=complete`
        );
      }
      if (value.drag_outcome === 'outside_target') {
        assertCondition(
          typeof value.metadata.drop_zone_id === 'string' && value.metadata.drop_zone_id.length > 0,
          `operationList[${index}].value.metadata.drop_zone_id is required when drag_outcome=outside_target`
        );
      }
      assertCondition(
        value.value_before !== undefined,
        `operationList[${index}].value.value_before (drag 前状态) is required for DRAG_END`
      );
      assertCondition(
        ACTOR_SET.has(value.metadata.actor),
        `operationList[${index}].value.metadata.actor is required for DRAG_END`
      );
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
    (mark.operationList as unknown[]).forEach(validateOperation);
    assertCondition(
      (mark.operationList as unknown[]).some(
        operation => isRecord(operation) && operation.eventType === 'START_PAGE'
      ),
      'operationList must contain START_PAGE'
    );
  };
}

import { buildTargetElementPrefix } from '@shared/utils/pageMapping.ts';
import {
  CONTENT_REGISTRY_HASH,
  CONTENT_REGISTRY_VERSION,
  FIELD_REGISTRY_HASH,
  FIELD_REGISTRY_VERSION,
  PAGE_IDLE_THRESHOLD_MS,
  RULE_CONFIG_HASH,
  RULE_CONFIG_VERSION,
  TRACE_SCHEMA_VERSION,
} from './contracts';
import type {
  ChatScrollOptions,
  L2TraceEventType,
  PageIdleOptions,
  TraceEventValue,
  TraceFlowContext,
  TraceIdFactory,
  TraceOperationDraft,
  TracePageLike,
  TraceTargetType,
} from './types';

export interface TraceLoggerOptions {
  page: TracePageLike;
  pageNumber: string;
  flowContext?: TraceFlowContext | null;
  logOperation: (_operation: TraceOperationDraft) => void;
  now?: () => Date;
  idFactory?: Partial<TraceIdFactory>;
  /**
   * 任务级 registry 元数据覆盖（HCI 声明式组装用）。
   * 未提供时保持 banana v2.2 合同字面量，既有模块行为不变；
   * 提供时仅覆盖给出的字段，其余沿用默认。
   */
  registryMetadata?: Partial<TraceRegistryMetadata>;
}

export interface TraceRegistryMetadata {
  schemaVersion: string;
  fieldRegistryVersion: string;
  fieldRegistryHash: string;
  contentRegistryVersion: string;
  contentRegistryHash: string;
  ruleConfigVersion: string;
  ruleConfigHash: string;
}

export interface TraceEmitOptions {
  targetId: string;
  targetType: TraceTargetType;
  metadata?: Record<string, unknown>;
  time?: Date;
  emit?: boolean;
}

export interface SelectAnswerOptions {
  questionId: string;
  optionId: string;
  optionText?: string;
  valueBefore?: string | null;
  targetId: string;
  questionIndex?: number;
  totalQuestionCount?: number;
  /** 可选附加元数据（如 actor 约定），与既有字段合并 */
  metadata?: Record<string, unknown>;
}

export interface SubmitAttemptOptions {
  validationStatus: 'success' | 'blocked' | 'auto' | 'timeout';
  missingFields?: string[];
  targetId?: string;
  submitTrigger?: string;
  /** 可选附加元数据（如 actor 约定），与既有字段合并 */
  metadata?: Record<string, unknown>;
}

export type DragOutcome = 'complete' | 'cancel' | 'outside_target';

export interface DragStartOptions {
  dragId: string;
  itemId: string;
  /** 拖拽对象所属实例/方案（合同 metadata.source_instance_id） */
  sourceInstanceId: string;
  valueBefore?: unknown;
  metadata?: Record<string, unknown>;
}

export interface DragEndOptions {
  dragId: string;
  itemId: string;
  outcome: DragOutcome;
  /** 结局为 complete 时落入的目标实例/方案 ID */
  targetInstanceId?: string;
  /** 结局为 outside_target 时实际落点区域 ID（value 字段） */
  dropZoneId?: string;
  valueBefore?: unknown;
  valueAfter?: unknown;
  metadata?: Record<string, unknown>;
}

export const DEFAULT_TRACE_TIMEZONE_OFFSET_MINUTES = 8 * 60;

export const formatTraceTimestamp = (
  date: Date,
  timezoneOffsetMinutes = DEFAULT_TRACE_TIMEZONE_OFFSET_MINUTES
): string => {
  const pad = (value: number, length = 2) => String(value).padStart(length, '0');
  const offsetSign = timezoneOffsetMinutes >= 0 ? '+' : '-';
  const absoluteOffset = Math.abs(timezoneOffsetMinutes);
  const localDate = new Date(date.getTime() + timezoneOffsetMinutes * 60_000);

  return [
    `${localDate.getUTCFullYear()}-${pad(localDate.getUTCMonth() + 1)}-${pad(localDate.getUTCDate())}`,
    `T${pad(localDate.getUTCHours())}:${pad(localDate.getUTCMinutes())}:${pad(localDate.getUTCSeconds())}.${pad(localDate.getUTCMilliseconds(), 3)}`,
    `${offsetSign}${pad(Math.floor(absoluteOffset / 60))}:${pad(absoluteOffset % 60)}`,
  ].join('');
};

const defaultIdFactory: TraceIdFactory = {
  traceId: () => `trace_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`,
  submitAttemptId: () => `submit_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
  expRunId: (pageId, runSeq) => `${pageId}_exp_run_${runSeq}`,
  rowId: (pageId, rowSeq) => `${pageId}_row_${rowSeq}`,
};

const toTraceText = (value: unknown): string => String(value ?? '');

export function createPageTraceLogger(options: TraceLoggerOptions) {
  const idFactory = { ...defaultIdFactory, ...options.idFactory };
  const now = options.now || (() => new Date());
  const targetPrefix = buildTargetElementPrefix(options.pageNumber);
  const registryMetadata: TraceRegistryMetadata = {
    schemaVersion: TRACE_SCHEMA_VERSION,
    fieldRegistryVersion: FIELD_REGISTRY_VERSION,
    fieldRegistryHash: FIELD_REGISTRY_HASH,
    contentRegistryVersion: CONTENT_REGISTRY_VERSION,
    contentRegistryHash: CONTENT_REGISTRY_HASH,
    ruleConfigVersion: RULE_CONFIG_VERSION,
    ruleConfigHash: RULE_CONFIG_HASH,
    ...(options.registryMetadata || {}),
  };

  const createValue = (
    patch: Partial<TraceEventValue>,
    metadata: Record<string, unknown> = {}
  ): TraceEventValue => ({
    trace_id: patch.trace_id || idFactory.traceId(),
    page_id: options.page.standardPageId,
    page_type: options.page.pageType,
    target_id: patch.target_id,
    target_type: patch.target_type || 'page',
    field_id: patch.field_id,
    content_id: patch.content_id,
    question_id: patch.question_id,
    option_id: patch.option_id,
    row_id: patch.row_id,
    param_id: patch.param_id,
    param_name: patch.param_name,
    chart_id: patch.chart_id,
    point_id: patch.point_id,
    exp_run_id: patch.exp_run_id,
    submit_attempt_id: patch.submit_attempt_id,
    drag_id: patch.drag_id,
    item_id: patch.item_id,
    drag_outcome: patch.drag_outcome,
    target_instance_id: patch.target_instance_id,
    drop_zone_id: patch.drop_zone_id,
    value_before: patch.value_before,
    value_after: patch.value_after,
    validation_status: patch.validation_status,
    metadata: {
      ...metadata,
      schema_version: registryMetadata.schemaVersion,
      field_registry_version: registryMetadata.fieldRegistryVersion,
      field_registry_hash: registryMetadata.fieldRegistryHash,
      content_registry_version: registryMetadata.contentRegistryVersion,
      content_registry_hash: registryMetadata.contentRegistryHash,
      rule_config_version: registryMetadata.ruleConfigVersion,
      rule_config_hash: registryMetadata.ruleConfigHash,
      page_index: options.page.pageIndex,
      legacy_page_id: options.page.legacyPageId,
    },
  });

  const emit = (
    type: L2TraceEventType,
    patch: Partial<TraceEventValue>,
    emitOptions: TraceEmitOptions
  ): TraceOperationDraft => {
    const value = createValue(
      {
        ...patch,
        target_id: patch.target_id || emitOptions.targetId,
        target_type: patch.target_type || emitOptions.targetType,
      },
      emitOptions.metadata
    );
    const operation: TraceOperationDraft = {
      targetElement: `${targetPrefix}${emitOptions.targetId}`,
      eventType: type,
      value,
      time: formatTraceTimestamp(emitOptions.time || now()),
      pageId: options.page.legacyPageId,
    };
    if (emitOptions.emit !== false) {
      options.logOperation(operation);
    }
    return operation;
  };

  return {
    emit,
    startPage(metadata: Record<string, unknown> = {}) {
      return emit(
        'START_PAGE',
        {},
        {
          targetId: 'page',
          targetType: 'page',
          metadata: {
            ...metadata,
            flow_context: options.flowContext || null,
          },
        }
      );
    },
    textFocus(fieldId: string, valueBefore: unknown, metadata: Record<string, unknown> = {}) {
      const before = toTraceText(valueBefore);
      return emit(
        'TEXT_FOCUS',
        {
          field_id: fieldId,
          value_before: before,
        },
        {
          targetId: fieldId,
          targetType: 'text',
          metadata: { char_count_before: before.length, ...metadata },
        }
      );
    },
    textChange(fieldId: string, valueBefore: unknown, valueAfter: unknown, metadata = {}) {
      const before = toTraceText(valueBefore);
      const after = toTraceText(valueAfter);
      return emit(
        'TEXT_CHANGE',
        {
          field_id: fieldId,
          value_before: before,
          value_after: null,
        },
        {
          targetId: fieldId,
          targetType: 'text',
          metadata: {
            char_count_before: before.length,
            char_count_after: after.length,
            char_delta: after.length - before.length,
            ...metadata,
          },
        }
      );
    },
    textBlur(fieldId: string, valueBefore: unknown, valueAfter: unknown, metadata = {}) {
      const before = toTraceText(valueBefore);
      const after = toTraceText(valueAfter);
      return emit(
        'TEXT_BLUR',
        {
          field_id: fieldId,
          value_before: before,
          value_after: after,
        },
        {
          targetId: fieldId,
          targetType: 'text',
          metadata: {
            char_count_before: before.length,
            char_count_after: after.length,
            char_delta: after.length - before.length,
            ...metadata,
          },
        }
      );
    },
    pageIdle(options: PageIdleOptions) {
      return emit(
        'PAGE_IDLE',
        {},
        {
          targetId: 'page',
          targetType: 'page',
          time: options.time,
          metadata: {
            idle_duration_ms: options.idleDurationMs,
            idle_phase: options.idlePhase,
            page_visible: options.pageVisible,
            window_focused: options.windowFocused,
            threshold_ms: PAGE_IDLE_THRESHOLD_MS,
          },
        }
      );
    },
    chatScroll(options: ChatScrollOptions) {
      return emit(
        'CHAT_SCROLL',
        {},
        {
          targetId: 'chat_window',
          targetType: 'content',
          time: options.time,
          metadata: {
            scroll_delta: options.scrollDelta,
            scroll_direction: options.scrollDirection,
            visible_content_ids_before: [...options.visibleContentIdsBefore],
            visible_content_ids_after: [...options.visibleContentIdsAfter],
            phase: options.phase,
          },
        }
      );
    },
    contentActivate(contentId: string, targetType: TraceTargetType = 'content', metadata = {}) {
      return emit('CONTENT_ACTIVATE', { content_id: contentId }, { targetId: contentId, targetType, metadata });
    },
    openModal(contentId: string, metadata = {}) {
      return emit('OPEN_MODAL', { content_id: contentId }, { targetId: contentId, targetType: 'modal', metadata });
    },
    closeModal(contentId: string, dwellMs: number, metadata = {}) {
      return emit('CLOSE_MODAL', { content_id: contentId }, { targetId: contentId, targetType: 'modal', metadata: { dwell_ms: dwellMs, ...metadata } });
    },
    selectAnswer(options: SelectAnswerOptions) {
      return emit(
        'SELECT_ANSWER',
        {
          question_id: options.questionId,
          option_id: options.optionId,
          value_before: options.valueBefore ?? null,
          value_after: options.optionId,
        },
        {
          targetId: options.targetId,
          targetType: 'radio',
          metadata: {
            option_text: options.optionText,
            question_index: options.questionIndex,
            total_question_count: options.totalQuestionCount,
            ...(options.metadata || {}),
          },
        }
      );
    },
    setExpParam(paramId: string, paramName: string, valueBefore: unknown, valueAfter: unknown, metadata = {}) {
      return emit(
        'SET_EXP_PARAM',
        {
          param_id: paramId,
          param_name: paramName,
          value_before: valueBefore,
          value_after: valueAfter,
        },
        {
          targetId: paramId,
          targetType: 'experiment',
          metadata,
        }
      );
    },
    executeExp(expRunId: string, metadata = {}) {
      return emit('EXECUTE_EXP', { exp_run_id: expRunId }, { targetId: 'execute_exp', targetType: 'experiment', metadata });
    },
    resetExp(metadata = {}) {
      return emit('RESET_EXP', {}, { targetId: 'reset_exp', targetType: 'experiment', metadata });
    },
    addRow(rowId: string, metadata = {}) {
      return emit(
        'ADD_ROW',
        { field_id: 'plan_table', row_id: rowId },
        { targetId: rowId, targetType: 'table', metadata }
      );
    },
    deleteRow(rowId: string, metadata = {}) {
      return emit(
        'DELETE_ROW',
        { field_id: 'plan_table', row_id: rowId },
        { targetId: rowId, targetType: 'table', metadata }
      );
    },
    setPlanParam(rowId: string, paramId: string, valueBefore: unknown, valueAfter: unknown, metadata = {}) {
      return emit(
        'SET_PLAN_PARAM',
        {
          field_id: 'plan_table',
          row_id: rowId,
          param_id: paramId,
          value_before: valueBefore,
          value_after: valueAfter,
        },
        {
          targetId: `${rowId}_${paramId}`,
          targetType: 'table',
          metadata,
        }
      );
    },
    selectBest(rowId: string, previousBestRowId: string | null) {
      return emit(
        'SELECT_BEST',
        {
          field_id: 'plan_table',
          row_id: rowId,
          value_before: previousBestRowId,
          value_after: rowId,
        },
        {
          targetId: `${rowId}_best`,
          targetType: 'table',
          metadata: {
            previous_best_row_id: previousBestRowId,
            current_best_row_id: rowId,
          },
        }
      );
    },
    chartHover(chartId: string, pointId: string, metadata = {}) {
      return emit(
        'CHART_HOVER',
        {
          chart_id: chartId,
          point_id: pointId,
        },
        {
          targetId: chartId,
          targetType: 'chart',
          metadata,
        }
      );
    },
    submitAttempt(options: SubmitAttemptOptions) {
      const submitTrigger =
        options.submitTrigger ||
        (options.validationStatus === 'timeout'
          ? 'timeout'
          : options.validationStatus === 'auto'
            ? 'auto'
            : options.targetId || 'next_button');
      return emit(
        'SUBMIT_ATTEMPT',
        {
          submit_attempt_id: idFactory.submitAttemptId(),
          validation_status: options.validationStatus,
        },
        {
          targetId: options.targetId || 'next_button',
          targetType: 'button',
          metadata: {
            missing_fields: options.missingFields || [],
            submit_trigger: submitTrigger,
            ...(options.metadata || {}),
          },
        }
      );
    },
    dragStart(options: DragStartOptions) {
      return emit(
        'DRAG_START',
        {
          drag_id: options.dragId,
          item_id: options.itemId,
          value_before: options.valueBefore,
        },
        {
          targetId: options.itemId,
          targetType: 'drag_item',
          metadata: {
            actor: 'student',
            source_instance_id: options.sourceInstanceId,
            ...(options.metadata || {}),
          },
        }
      );
    },
    dragEnd(options: DragEndOptions) {
      return emit(
        'DRAG_END',
        {
          drag_id: options.dragId,
          item_id: options.itemId,
          drag_outcome: options.outcome,
          target_instance_id: options.targetInstanceId,
          drop_zone_id: options.dropZoneId,
          value_before: options.valueBefore,
          value_after: options.valueAfter,
        },
        {
          targetId: options.itemId,
          targetType: 'drag_item',
          metadata: {
            actor: 'student',
            ...(options.metadata || {}),
          },
        }
      );
    },
    taskFinish(metadata = {}) {
      return emit('TASK_FINISH', {}, { targetId: 'task_finish', targetType: 'button', metadata });
    },
  };
}

export type PageTraceLogger = ReturnType<typeof createPageTraceLogger>;

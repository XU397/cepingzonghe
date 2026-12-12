import { useLayoutEffect, useMemo, useRef } from 'react';
import type { PageDeclaration } from '../assembly/types';
import type { TaskContentRegistry, TaskFieldRegistry } from '../assembly/export/taskRegistry';
import { createTaskTraceValidator } from '../assembly/runtime/createTaskTraceValidator';
import { useStandardOperationLogger } from '../services/submission/submoduleAdapter/useStandardOperationLogger';
import {
  createPageIdleCollector,
  createPageTraceLogger,
  PAGE_IDLE_THRESHOLD_MS,
  type L2PageType,
  type L2TraceEventType,
  type TraceEventValue,
  type TraceOperationDraft,
} from '../services/submission/trace';
import type { ShortInquiryProps } from './types';

export function useInquiryTrace(
  { task, flowContext, artifacts, fieldRegistry, contentRegistry }: ShortInquiryProps,
  page: PageDeclaration,
  pageNumber: string,
  restored: TraceOperationDraft[]
) {
  const { moduleName } = task.declaration;
  const flow = useMemo(
    () =>
      flowContext
        ? {
            flowId: flowContext.flowId,
            stepIndex: flowContext.stepIndex,
            submoduleId: flowContext.submoduleId,
            moduleName,
            pageId: page.pageId,
          }
        : null,
    [flowContext?.flowId, flowContext?.stepIndex, flowContext?.submoduleId, moduleName, page.pageId]
  );
  // The keyed parent remounts this logger at each page, student or Flow step boundary.
  const currentPageRef = useRef(page.pageId);
  const flowContextRef = useRef(flow);
  const operations = useStandardOperationLogger<TraceEventValue>({
    currentPageRef,
    flowContextRef,
    moduleName,
  });
  const { logOperation, registerTraceOperationObserver, registerTraceCollectorFlush } = operations;
  const validator = useMemo(
    () =>
      createTaskTraceValidator({
        fieldRegistry: fieldRegistry as TaskFieldRegistry,
        contentRegistry: contentRegistry as TaskContentRegistry,
        schemaVersionLiteral: artifacts.schemaVersionLiteral,
      }),
    [fieldRegistry, contentRegistry, artifacts.schemaVersionLiteral]
  );

  const logger = useMemo(
    () =>
      createPageTraceLogger({
        pageNumber,
        flowContext: flow,
        page: {
          standardPageId: page.pageId,
          legacyPageId: page.pageId,
          pageIndex: page.order,
          // The legacy logger type enumerates only the original 13-page profile.
          pageType: page.pageType as L2PageType,
          lifecycleMode: 'l2-trace',
          requiredFields: page.instances.filter(i => i.required).map(i => i.fieldId),
        },
        registryMetadata: {
          schemaVersion: artifacts.schemaVersionLiteral,
          fieldRegistryVersion: artifacts.fieldRegistryVersion,
          fieldRegistryHash: artifacts.fieldRegistryHash,
          contentRegistryVersion: artifacts.contentRegistryVersion,
          contentRegistryHash: artifacts.contentRegistryHash,
        },
        logOperation(operation) {
          const { value } = operation;
          const field = value.field_id ?? value.question_id ?? value.content_id;
          const source = page.instances.find(i => i.fieldId === field);
          if (source && !value.metadata.source_instance_id) {
            value.metadata = { ...value.metadata, source_instance_id: source.instanceId };
          }
          logOperation(operation);
        },
      }),
    [artifacts, flow, logOperation, page, pageNumber]
  );

  const started = useRef(false);
  useLayoutEffect(() => {
    if (!started.current) {
      if (restored[0]?.eventType === 'START_PAGE') restored.forEach(logOperation);
      else logger.startPage({ actor: 'system' });
      started.current = true;
    }
    const idle = createPageIdleCollector({ logger, thresholdMs: PAGE_IDLE_THRESHOLD_MS });
    idle.start('initial_before_first_action');
    const removeObserver = registerTraceOperationObserver(op => {
      if (op.value.metadata.actor !== 'system') {
        idle.onEffectiveEvent(op.eventType as L2TraceEventType, {
          validationStatus: op.value.validation_status,
        });
      }
    });
    const removeFlush = registerTraceCollectorFlush(idle.flushBoundary);
    const visibility = () => {
      idle.handleVisibilityOrFocusChange();
      logger.emit(
        document.hidden ? 'PAGE_HIDDEN' : 'PAGE_VISIBLE',
        {},
        {
          targetId: 'page',
          targetType: 'page',
          metadata: { actor: 'system' },
        }
      );
    };
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('focus', idle.handleVisibilityOrFocusChange);
    window.addEventListener('blur', idle.handleVisibilityOrFocusChange);
    return () => {
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('focus', idle.handleVisibilityOrFocusChange);
      window.removeEventListener('blur', idle.handleVisibilityOrFocusChange);
      removeObserver();
      removeFlush();
      idle.dispose();
    };
  }, [logOperation, logger, registerTraceCollectorFlush, registerTraceOperationObserver, restored]);

  return { logger, validator, operations, flow };
}

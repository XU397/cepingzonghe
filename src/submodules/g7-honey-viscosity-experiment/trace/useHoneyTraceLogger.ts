import { useMemo } from 'react';
import { createPageTraceLogger, validateTraceMark } from '@shared/services/submission/trace';
import type { TraceFlowContext, TraceOperationDraft } from '@shared/services/submission/trace';
import { getTracePageConfigByLegacyPageId, type PageId } from '../mapping';
import { useG7HoneyViscosityContext } from '../context/G7HoneyViscosityContext';
import type { OperationLog } from '../types';

interface UseHoneyTraceLoggerOptions {
  pageId: PageId;
  pageNumber: string;
  flowContext?: TraceFlowContext | null;
}

const adaptTraceOperation = (operation: TraceOperationDraft): Omit<OperationLog, 'code'> => ({
  targetElement: operation.targetElement,
  eventType: operation.eventType,
  value: { ...operation.value },
  time: operation.time,
  pageId: operation.pageId,
});

export function useHoneyTraceLogger({
  pageId,
  pageNumber,
  flowContext,
}: UseHoneyTraceLoggerOptions) {
  const { logOperation } = useG7HoneyViscosityContext();
  const page = getTracePageConfigByLegacyPageId(pageId);
  const stableFlowContext = useMemo(
    () =>
      flowContext
        ? {
            flowId: flowContext.flowId,
            submoduleId: flowContext.submoduleId,
            stepIndex: flowContext.stepIndex,
            moduleName: flowContext.moduleName,
            pageId: flowContext.pageId,
          }
        : flowContext,
    [
      flowContext?.flowId,
      flowContext?.submoduleId,
      flowContext?.stepIndex,
      flowContext?.moduleName,
      flowContext?.pageId,
    ]
  );

  return useMemo(() => {
    if (!page) {
      return null;
    }
    return createPageTraceLogger({
      page,
      pageNumber,
      flowContext: stableFlowContext,
      logOperation: (operation: TraceOperationDraft) => {
        logOperation(adaptTraceOperation(operation));
      },
    });
  }, [stableFlowContext, logOperation, page, pageNumber]);
}

export { validateTraceMark };

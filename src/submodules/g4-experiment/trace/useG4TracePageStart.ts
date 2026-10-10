import { useEffect, useMemo, useRef } from 'react';
import type { TraceFlowContext } from '@shared/services/submission/trace/logger';
import type { PageId } from '../mapping';
import { useG4TraceLogger } from './useG4TraceLogger';
import { useTraceCaptureHarness } from './traceCaptureContext';

const G4_MODULE_NAME = '4年级火车购票-交互';

interface UseG4TracePageStartOptions {
  pageId: PageId | string;
  pageNumber: string;
  flowContext?: TraceFlowContext | null;
  metadata?: Record<string, unknown>;
}

/**
 * 页面挂载 START_PAGE（HCI-CP-08，形态承接蜂蜜 useTracePageStart）。
 *
 * START_PAGE 是系统呈现事件（合同 actor_convention system_required_events），
 * 由任务级校验器强制 actor=system；每页会话只发一次（startKey 去重，
 * StrictMode 二渲不重复）。
 */
export function useG4TracePageStart({
  pageId,
  pageNumber,
  flowContext,
  metadata = {},
}: UseG4TracePageStartOptions) {
  const captureHarness = useTraceCaptureHarness();

  const effectiveFlowContext = useMemo(
    () =>
      flowContext
        ? {
            flowId: flowContext.flowId,
            submoduleId: flowContext.submoduleId,
            stepIndex: flowContext.stepIndex,
            moduleName: flowContext.moduleName ?? G4_MODULE_NAME,
            pageId: flowContext.pageId ?? pageId,
          }
        : flowContext,
    [flowContext, pageId]
  );

  const traceLogger = useG4TraceLogger({
    pageId,
    pageNumber,
    flowContext: effectiveFlowContext,
    ...(captureHarness?.now ? { now: captureHarness.now } : {}),
    ...(captureHarness?.idFactory ? { idFactory: captureHarness.idFactory } : {}),
  });

  const startKey = `${pageId}:${pageNumber}`;
  const emittedStartKeyRef = useRef<string | null>(null);
  const metadataRef = useRef(metadata);

  useEffect(() => {
    if (!traceLogger || emittedStartKeyRef.current === startKey) {
      return;
    }
    emittedStartKeyRef.current = startKey;
    traceLogger.startPage({ actor: 'system', ...metadataRef.current });
  }, [startKey, traceLogger]);

  return traceLogger;
}

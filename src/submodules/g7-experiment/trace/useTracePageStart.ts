import { useEffect, useMemo, useRef } from 'react';
import type { TraceFlowContext } from '@shared/services/submission/trace';
import type { PageId } from '../mapping';
import { useG7BunContext } from '../context/G7BunContext';
import { useBunTraceLogger } from './useBunTraceLogger';
import { useBunPageIdle } from './useBunPageIdle';
import { useTraceCaptureHarness } from './traceCaptureContext';

const BUN_MODULE_NAME = '7年级蒸馒头科学探究';

const EMPTY_TRACE_METADATA: Record<string, unknown> = {};

const stableStringify = (value: unknown): string => {
  if (Array.isArray(value)) {
    return `[${value.map(stableStringify).join(',')}]`;
  }

  if (value && typeof value === 'object') {
    return `{${Object.keys(value)
      .sort()
      .map(key => `${JSON.stringify(key)}:${stableStringify((value as Record<string, unknown>)[key])}`)
      .join(',')}}`;
  }

  return JSON.stringify(value);
};

interface UseTracePageStartOptions {
  pageId: PageId;
  pageNumber: string;
  flowContext?: TraceFlowContext | null;
  metadata?: Record<string, unknown>;
}

export function useTracePageStart({
  pageId,
  pageNumber,
  flowContext,
  metadata = EMPTY_TRACE_METADATA,
}: UseTracePageStartOptions) {
  const { setPageStartTime, flowContext: contextFlowContext } = useG7BunContext();
  const captureHarness = useTraceCaptureHarness();
  const effectiveFlowContext = useMemo(() => {
    const sourceFlowContext = flowContext === undefined ? contextFlowContext : flowContext;
    if (!sourceFlowContext) {
      return sourceFlowContext;
    }
    return {
      flowId: sourceFlowContext.flowId,
      submoduleId: sourceFlowContext.submoduleId,
      stepIndex: sourceFlowContext.stepIndex,
      moduleName: sourceFlowContext.moduleName ?? BUN_MODULE_NAME,
      pageId: sourceFlowContext.pageId ?? pageId,
    };
  }, [
    contextFlowContext,
    flowContext,
    pageId,
  ]);
  const traceLogger = useBunTraceLogger({
    pageId,
    pageNumber,
    flowContext: effectiveFlowContext,
    ...(captureHarness?.now ? { now: captureHarness.now } : {}),
    ...(captureHarness?.idFactory ? { idFactory: captureHarness.idFactory } : {}),
  });
  const { startInitial } = useBunPageIdle(traceLogger);
  const startKey = `${pageId}:${pageNumber}`;
  const emittedStartKeyRef = useRef<string | null>(null);
  const metadataRef = useRef(metadata);
  const metadataKeyRef = useRef('');
  const metadataKey = stableStringify(metadata);
  if (metadataKeyRef.current !== metadataKey) {
    metadataKeyRef.current = metadataKey;
    metadataRef.current = metadata;
  }

  useEffect(() => {
    if (!traceLogger || emittedStartKeyRef.current === startKey) {
      return;
    }

    emittedStartKeyRef.current = startKey;
    const startedAt = new Date();
    setPageStartTime(startedAt);
    // HCI-CP-07：START_PAGE 为系统呈现事件（合同 actor_convention
    // system_required_events）；任务级校验器强制 actor=system
    traceLogger.startPage({ actor: 'system', ...metadataRef.current });
    startInitial(startedAt);
  }, [setPageStartTime, startInitial, startKey, traceLogger]);

  return traceLogger;
}

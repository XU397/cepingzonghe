import { useCallback, useMemo, useRef, useState } from 'react';
import { formatTimestamp } from '../createMarkObject.js';
import EventTypes from '../eventTypes.js';
import { injectFlowContext, shouldInjectFlowContext, type FlowContextPayload } from './flowContextInjector';
import { createOperationSequence } from './operationSequence';
import type { Operation } from './types';

type OperationInput<Value> = Omit<Operation, 'code' | 'value'> & { value: Value; pageId?: string };
type StandardOperation<Value> = OperationInput<Value | string> & { code: number };
type OperationObserver<Value> = (_operation: OperationInput<Value>) => void;
type LoggerOptions = {
  currentPageRef: Readonly<{ current: string }>;
  flowContextRef: Readonly<{ current: FlowContextPayload | null }>;
  moduleName: string;
};

function isTraceValue(value: unknown): boolean {
  return (
    value !== null &&
    typeof value === 'object' &&
    !Array.isArray(value) &&
    'trace_id' in value &&
    typeof value.trace_id === 'string'
  );
}

function toAdapterOperations<Value>(operations: StandardOperation<Value>[]): Operation[] {
  return operations.map(({ code, targetElement, eventType, value, time }) => ({
    code,
    targetElement,
    eventType,
    value: typeof value === 'string' ? value : JSON.stringify(value),
    time,
  }));
}

export function useStandardOperationLogger<Value>({ currentPageRef, flowContextRef, moduleName }: LoggerOptions) {
  const [operationLogs, setOperationLogs] = useState<StandardOperation<Value>[]>([]);
  const [flowContextInjected, setFlowContextInjected] = useState(false);
  const operationsRef = useRef(operationLogs);
  operationsRef.current = operationLogs;
  const flowContextInjectedRef = useRef(false);
  const sequenceRef = useRef(createOperationSequence());
  const flushersRef = useRef(new Set<() => void>());
  const observersRef = useRef(new Set<OperationObserver<Value>>());

  const appendOperation = useCallback((operation: StandardOperation<Value>) => {
    // Flushers and submit handlers can read the log before React commits the next render.
    operationsRef.current = [...operationsRef.current, operation];
    setOperationLogs(previous => [...previous, operation]);
  }, []);

  const logOperation = useCallback((operation: OperationInput<Value>) => {
    const pageId = operation.pageId || currentPageRef.current;
    const boundary = {
      ...operation,
      pageId,
      time: isTraceValue(operation.value) && operation.time
        ? operation.time
        : formatTimestamp(operation.time ? new Date(operation.time) : new Date()),
    };

    // An observer can record PAGE_IDLE before the operation that ended the idle interval.
    if (boundary.eventType !== 'PAGE_IDLE') {
      observersRef.current.forEach(observer => observer(boundary));
    }

    const previousOperations = operationsRef.current;
    appendOperation({ ...boundary, code: sequenceRef.current.next() });

    const flowContext = flowContextRef.current;
    if (
      boundary.eventType !== EventTypes.PAGE_ENTER ||
      flowContextInjectedRef.current ||
      typeof flowContext?.flowId !== 'string' ||
      typeof flowContext.submoduleId !== 'string' ||
      typeof flowContext.stepIndex !== 'number'
    ) {
      return;
    }

    const payload = {
      flowId: flowContext.flowId,
      submoduleId: flowContext.submoduleId,
      stepIndex: flowContext.stepIndex,
      moduleName,
      pageId,
    };
    if (!shouldInjectFlowContext(toAdapterOperations(previousOperations), payload)) {
      return;
    }

    const injectedOperations = injectFlowContext(
      toAdapterOperations(operationsRef.current),
      payload,
      sequenceRef.current,
      { allowMissingPageEnter: true }
    );
    const flowOperation = injectedOperations.find(
      entry => entry.eventType === EventTypes.FLOW_CONTEXT &&
        !operationsRef.current.some(existing => existing.code === entry.code)
    );
    if (flowOperation) {
      // The legacy flow_context event uses its existing JSON string representation.
      appendOperation({ ...flowOperation, pageId });
    }
    flowContextInjectedRef.current = true;
    setFlowContextInjected(true);
  }, [appendOperation, currentPageRef, flowContextRef, moduleName]);

  const resetForNavigation = useCallback(() => {
    sequenceRef.current.reset();
    flowContextInjectedRef.current = false;
    setFlowContextInjected(false);
    // Reset the immediate snapshot. Direct navigation retains the rendered operation history.
    operationsRef.current = [];
  }, []);

  const clearOperations = useCallback(() => {
    resetForNavigation();
    setOperationLogs(operationsRef.current);
  }, [resetForNavigation]);

  const registerTraceCollectorFlush = useCallback((flush: () => void) => {
    flushersRef.current.add(flush);
    return () => {
      flushersRef.current.delete(flush);
    };
  }, []);

  const registerTraceOperationObserver = useCallback((observer: OperationObserver<Value>) => {
    observersRef.current.add(observer);
    return () => {
      observersRef.current.delete(observer);
    };
  }, []);

  const flushTraceCollectors = useCallback(() => {
    flushersRef.current.forEach(flush => flush());
  }, []);

  const getOperationsSnapshot = useCallback(() => operationsRef.current, []);

  return useMemo(() => ({
    operationLogs,
    flowContextInjected,
    logOperation,
    clearOperations,
    resetForNavigation,
    registerTraceCollectorFlush,
    registerTraceOperationObserver,
    flushTraceCollectors,
    getOperationsSnapshot,
  }), [
    operationLogs,
    flowContextInjected,
    logOperation,
    clearOperations,
    resetForNavigation,
    registerTraceCollectorFlush,
    registerTraceOperationObserver,
    flushTraceCollectors,
    getOperationsSnapshot,
  ]);
}

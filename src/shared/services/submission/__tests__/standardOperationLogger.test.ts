import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import EventTypes from '../eventTypes.js';
import { useStandardOperationLogger } from '../submoduleAdapter/useStandardOperationLogger';

const traceTime = '2026-06-14T10:10:00.123+08:00';

function renderLogger() {
  const currentPageRef = { current: 'first' };
  const flowContextRef = { current: { flowId: 'flow', submoduleId: 'task', stepIndex: 0 } };
  const { result } = renderHook(() => useStandardOperationLogger<string | Record<string, unknown>>({
    currentPageRef,
    flowContextRef,
    moduleName: 'Task',
  }));
  return { result, currentPageRef };
}

describe('useStandardOperationLogger', () => {
  it('observes raw events before assigning codes and exposes collector writes synchronously', () => {
    const { result } = renderLogger();
    const { logOperation, getOperationsSnapshot } = result.current;
    const collectIdle = () => logOperation({
      targetElement: 'page',
      eventType: 'PAGE_IDLE',
      value: { trace_id: 'idle' },
      time: traceTime,
    });
    const observer = vi.fn(collectIdle);
    const stopObserving = result.current.registerTraceOperationObserver(observer);
    const stopFlushing = result.current.registerTraceCollectorFlush(collectIdle);
    const value = { trace_id: 'click' };

    act(() => {
      logOperation({ targetElement: 'button', eventType: 'CLICK', value, time: traceTime });
      result.current.flushTraceCollectors();
      expect(getOperationsSnapshot().map(entry => [entry.code, entry.eventType])).toEqual([
        [1, 'PAGE_IDLE'],
        [2, 'CLICK'],
        [3, 'PAGE_IDLE'],
      ]);
    });

    expect(observer).toHaveBeenCalledExactlyOnceWith({
      targetElement: 'button', eventType: 'CLICK', value, time: traceTime, pageId: 'first',
    });
    expect(getOperationsSnapshot()[1].value).toBe(value);
    expect(getOperationsSnapshot()[1].time).toBe(traceTime);
    expect(result.current.logOperation).toBe(logOperation);
    expect(result.current.operationLogs).toEqual(getOperationsSnapshot());

    stopObserving();
    stopFlushing();
    act(() => {
      logOperation({ targetElement: 'button', eventType: 'CLICK', value, time: traceTime });
      result.current.flushTraceCollectors();
    });
    expect(observer).toHaveBeenCalledTimes(1);
    expect(getOperationsSnapshot()).toHaveLength(4);
  });

  it('starts a fresh sequence and injects legacy flow context once after page entry', () => {
    const { result, currentPageRef } = renderLogger();
    const { logOperation, clearOperations, getOperationsSnapshot } = result.current;
    const enterPage = () => logOperation({
      targetElement: 'page', eventType: EventTypes.PAGE_ENTER, value: 'enter', time: traceTime,
    });

    act(() => {
      enterPage();
      enterPage();
    });
    expect(getOperationsSnapshot().map(entry => entry.eventType)).toEqual([
      EventTypes.PAGE_ENTER, EventTypes.FLOW_CONTEXT, EventTypes.PAGE_ENTER,
    ]);
    expect(result.current.flowContextInjected).toBe(true);

    act(() => {
      clearOperations();
      expect(getOperationsSnapshot()).toEqual([]);
      currentPageRef.current = 'second';
      enterPage();
    });
    expect(getOperationsSnapshot().map(({ code, pageId, eventType }) => [code, pageId, eventType])).toEqual([
      [1, 'second', EventTypes.PAGE_ENTER],
      [2, 'second', EventTypes.FLOW_CONTEXT],
    ]);
    expect(getOperationsSnapshot()[1].value).toBe(JSON.stringify({
      flowId: 'flow', submoduleId: 'task', stepIndex: 0, moduleName: 'Task', pageId: 'second',
    }));
  });
});

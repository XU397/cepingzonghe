import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { PageTraceLogger } from '@shared/services/submission/trace/logger';
import type { PageDeclaration } from '../types';

/**
 * 声明式组装页面上下文（HCI-CP-01）。
 *
 * 页面由实例声明组装：组件按 instanceId 读写值，互不串扰；
 * traceLogger 为任务级 L2 采集器（null 时组件只更新值不采集，
 * 兼容仅预览场景）。值快照与采集器收尾注册由本上下文统一管理。
 */
export interface AssemblyPageContextValue {
  pageDeclaration: PageDeclaration;
  pageNumber: string;
  traceLogger: PageTraceLogger | null;
  getInstanceValue: (instanceId: string) => unknown;
  updateInstanceValue: (instanceId: string, value: unknown) => void;
  getValuesSnapshot: () => Record<string, unknown>;
  registerFlush: (flush: () => void) => () => void;
  flushCollectors: () => void;
}

const AssemblyPageContext = createContext<AssemblyPageContextValue | null>(null);

export interface AssemblyPageProviderProps {
  pageDeclaration: PageDeclaration;
  pageNumber: string;
  traceLogger: PageTraceLogger | null;
  onValueChange?: (instanceId: string, value: unknown) => void;
  children: ReactNode;
}

export function AssemblyPageProvider({
  pageDeclaration,
  pageNumber,
  traceLogger,
  onValueChange,
  children,
}: AssemblyPageProviderProps) {
  const valuesRef = useRef<Record<string, unknown>>({});
  const [values, setValues] = useState<Record<string, unknown>>({});
  const flushHandlersRef = useRef(new Set<() => void>());

  const updateInstanceValue = useCallback(
    (instanceId: string, value: unknown) => {
      valuesRef.current[instanceId] = value;
      setValues(prev => ({ ...prev, [instanceId]: value }));
      onValueChange?.(instanceId, value);
    },
    [onValueChange]
  );

  const getInstanceValue = useCallback(
    (instanceId: string) => values[instanceId],
    [values]
  );

  const registerFlush = useCallback((flush: () => void) => {
    flushHandlersRef.current.add(flush);
    return () => {
      flushHandlersRef.current.delete(flush);
    };
  }, []);

  const flushCollectors = useCallback(() => {
    flushHandlersRef.current.forEach(flush => flush());
  }, []);

  const getValuesSnapshot = useCallback(
    () => ({ ...valuesRef.current }),
    []
  );

  const contextValue = useMemo<AssemblyPageContextValue>(
    () => ({
      pageDeclaration,
      pageNumber,
      traceLogger,
      getInstanceValue,
      updateInstanceValue,
      getValuesSnapshot,
      registerFlush,
      flushCollectors,
    }),
    [
      flushCollectors,
      getInstanceValue,
      getValuesSnapshot,
      pageDeclaration,
      pageNumber,
      registerFlush,
      traceLogger,
      updateInstanceValue,
    ]
  );

  return (
    <AssemblyPageContext.Provider value={contextValue}>
      {children}
    </AssemblyPageContext.Provider>
  );
}

export function useAssemblyPage(): AssemblyPageContextValue {
  const context = useContext(AssemblyPageContext);
  if (!context) {
    throw new Error('useAssemblyPage 必须在 AssemblyPageProvider 内使用');
  }
  return context;
}

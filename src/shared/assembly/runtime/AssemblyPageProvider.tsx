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

  /**
   * R2b：值快照存储按「页面+实例」复合作用域键。同一 Provider 实例被
   * 复用于另一页面（同步换页）时，旧页条目留在旧页键下不可达，新页
   * 实例从全新状态开始——读取（getInstanceValue/getValuesSnapshot）
   * 只按当前 pageId 过滤，不携带旧页历史；换页不伪造 RESET_EXP/清理
   * 事件。约束：pageId/instanceId 不得包含 '::'（validateTaskDeclaration
   * 强制），保证复合键无歧义。
   */
  const scopedKey = useCallback(
    (instanceId: string) => `${pageDeclaration.pageId}::${instanceId}`,
    [pageDeclaration.pageId]
  );
  const scopedPrefix = `${pageDeclaration.pageId}::`;

  const updateInstanceValue = useCallback(
    (instanceId: string, value: unknown) => {
      valuesRef.current[scopedKey(instanceId)] = value;
      setValues(prev => ({ ...prev, [scopedKey(instanceId)]: value }));
      onValueChange?.(instanceId, value);
    },
    [onValueChange, scopedKey]
  );

  const getInstanceValue = useCallback(
    (instanceId: string) => values[scopedKey(instanceId)],
    [scopedKey, values]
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

  const getValuesSnapshot = useCallback(() => {
    const snapshot: Record<string, unknown> = {};
    Object.entries(valuesRef.current).forEach(([key, value]) => {
      if (key.startsWith(scopedPrefix)) {
        snapshot[key.slice(scopedPrefix.length)] = value;
      }
    });
    return snapshot;
  }, [scopedPrefix]);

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

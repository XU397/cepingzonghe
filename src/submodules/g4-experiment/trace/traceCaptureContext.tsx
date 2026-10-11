import React, { createContext, useContext } from 'react';

/**
 * g4 trace 捕获缝隙（HCI-CP-08，形态承接 CP-05/06）：
 * 真实组件操作 fixture 注入固定时钟/ID 工厂后事件字节可复现；
 * 生产路径为 null（真实时间与 ID，行为不变）。
 */

export interface TraceCaptureHarness {
  now?: () => Date;
  idFactory?: {
    traceId?: () => string;
    submitAttemptId?: () => string;
  };
}

const TraceCaptureContext = createContext<TraceCaptureHarness | null>(null);

export function TraceCaptureProvider({
  value,
  children,
}: {
  value: TraceCaptureHarness | null;
  children: React.ReactNode;
}) {
  return <TraceCaptureContext.Provider value={value}>{children}</TraceCaptureContext.Provider>;
}

export function useTraceCaptureHarness() {
  return useContext(TraceCaptureContext);
}

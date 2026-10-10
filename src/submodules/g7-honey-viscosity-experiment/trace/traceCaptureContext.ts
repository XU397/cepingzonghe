import { createContext, useContext } from 'react';

/**
 * fixture 捕获缝隙（HCI-CP-06，形态承接 CP-05 banana）。
 *
 * 真实组件操作 fixture 注入固定时钟与确定性 ID 工厂后，页面事件
 * （SET_EXP_PARAM/EXECUTE_EXP/SELECT_ANSWER/文本事件/SUBMIT_ATTEMPT）
 * 字节可复现。生产路径不提供 provider（null）——logger 使用真实
 * 时间与 ID，行为与迁移前完全一致。
 */
export interface TraceCaptureHarness {
  now?: () => Date;
  idFactory?: { traceId?: () => string; submitAttemptId?: () => string };
}

const TraceCaptureContext = createContext<TraceCaptureHarness | null>(null);

export const TraceCaptureProvider = TraceCaptureContext.Provider;

export function useTraceCaptureHarness(): TraceCaptureHarness | null {
  return useContext(TraceCaptureContext);
}

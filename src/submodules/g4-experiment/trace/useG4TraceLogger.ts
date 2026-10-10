import { useMemo } from 'react';
import { createPageTraceLogger } from '@shared/services/submission/trace/logger';
import type {
  TraceFlowContext,
  TraceOperationDraft,
} from '@shared/services/submission/trace/logger';
import { getTracePageConfigByLegacyPageId, type PageId } from '../mapping';
import { useG4Context } from '../context/G4Context';
import {
  g4FieldRegistry,
  g4ContentRegistry,
  G4_SCHEMA_VERSION_LITERAL,
} from './taskRegistries';

interface UseG4TraceLoggerOptions {
  pageId: PageId | string;
  pageNumber: string;
  flowContext?: TraceFlowContext | null;
  /** fixture 注入缝隙（HCI-CP-08）：固定时钟/ID 工厂后事件字节可复现 */
  now?: () => Date;
  idFactory?: { traceId?: () => string; submitAttemptId?: () => string };
}

const adaptTraceOperation = (operation: TraceOperationDraft) => ({
  targetElement: operation.targetElement,
  eventType: operation.eventType,
  value: { ...(operation.value as Record<string, unknown>) },
  time: operation.time,
  pageId: operation.pageId,
});

/**
 * g4 页面级 L2 trace logger（HCI-CP-08）。
 *
 * registry 元数据从 g4 任务自身的声明同源构建（trace/taskRegistries.ts）
 * 注入——事件携带 g4-experiment registry 身份（与 banana/honey/蒸馒头
 * 各自的 registry 互不混用）。L2 事件经 logOperation 桥接进 G4Context
 * 的 operations 通道（code 由 G4Context 分配，与 legacy 操作同一数组，
 * 提交时按页分流过滤）。
 */
export function useG4TraceLogger({
  pageId,
  pageNumber,
  flowContext,
  now,
  idFactory,
}: UseG4TraceLoggerOptions) {
  const { logOperation } = useG4Context();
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
      registryMetadata: {
        schemaVersion: G4_SCHEMA_VERSION_LITERAL,
        fieldRegistryVersion: g4FieldRegistry.registry_version,
        fieldRegistryHash: g4FieldRegistry.registry_hash,
        contentRegistryVersion: g4ContentRegistry.registry_version,
        contentRegistryHash: g4ContentRegistry.registry_hash,
      },
      ...(now ? { now } : {}),
      ...(idFactory ? { idFactory } : {}),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    page,
    pageNumber,
    stableFlowContext,
    logOperation,
    now,
    idFactory?.traceId,
    idFactory?.submitAttemptId,
  ]);
}

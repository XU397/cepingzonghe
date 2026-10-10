import { useMemo } from 'react';
import { createPageTraceLogger } from '@shared/services/submission/trace';
import type { TraceFlowContext, TraceOperationDraft } from '@shared/services/submission/trace';
import { getTracePageConfigByLegacyPageId, type PageId } from '../mapping';
import { useG7BunContext } from '../context/G7BunContext';
import type { OperationLog } from '../types';
// 运行时合同产物（sync 测试防漂移）；首次导出生成后提交进仓
import runtimeArtifacts from '../generated/task-contract-artifacts.json';

interface UseBunTraceLoggerOptions {
  pageId: PageId;
  pageNumber: string;
  flowContext?: TraceFlowContext | null;
  /**
   * fixture 注入缝隙（HCI-CP-07）：真实组件操作 fixture 注入固定
   * 时钟/ID 工厂后事件字节可复现；生产路径不传（真实时间与 ID）。
   */
  now?: () => Date;
  idFactory?: { traceId?: () => string; submitAttemptId?: () => string };
}

const adaptTraceOperation = (operation: TraceOperationDraft): Omit<OperationLog, 'code'> => ({
  targetElement: operation.targetElement,
  eventType: operation.eventType,
  value: { ...operation.value },
  time: operation.time,
  pageId: operation.pageId,
});

/**
 * HCI-CP-07 迁移要点：registry 元数据字面量从蒸馒头任务自身的同源导出
 * 产物（generated/，sync 测试防漂移）注入——事件携带 g7-experiment 的
 * field/content registry 身份（CP-01 任务级 registry 约定），任务级
 * 校验器（createTaskTraceValidator）消费同一产物。
 */
export function useBunTraceLogger({
  pageId,
  pageNumber,
  flowContext,
  now,
  idFactory,
}: UseBunTraceLoggerOptions) {
  const { logOperation } = useG7BunContext();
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
        schemaVersion: runtimeArtifacts.schemaVersionLiteral,
        fieldRegistryVersion: runtimeArtifacts.fieldRegistryVersion,
        fieldRegistryHash: runtimeArtifacts.fieldRegistryHash,
        contentRegistryVersion: runtimeArtifacts.contentRegistryVersion,
        contentRegistryHash: runtimeArtifacts.contentRegistryHash,
      },
      ...(now ? { now } : {}),
      ...(idFactory ? { idFactory } : {}),
    });
  }, [stableFlowContext, logOperation, page, pageNumber, now, idFactory]);
}

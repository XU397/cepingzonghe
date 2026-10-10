import { useMemo } from 'react';
import { createPageTraceLogger, validateTraceMark } from '@shared/services/submission/trace';
import type { TraceFlowContext, TraceOperationDraft } from '@shared/services/submission/trace';
import { getTracePageConfigByLegacyPageId, type PageId } from '../mapping';
import { useG7HoneyViscosityContext } from '../context/G7HoneyViscosityContext';
import type { OperationLog } from '../types';
import runtimeArtifacts from '../generated/task-contract-artifacts.json';

interface UseHoneyTraceLoggerOptions {
  pageId: PageId;
  pageNumber: string;
  flowContext?: TraceFlowContext | null;
  /**
   * fixture 注入缝隙（HCI-CP-06）：真实组件操作 fixture 注入固定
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
 * HCI-CP-06 迁移要点：registry 元数据字面量从蜂蜜任务自身的同源导出
 * 产物（generated/，sync 测试防漂移）注入——事件携带
 * g7-honey-viscosity-experiment 的 field/content registry 身份，
 * 与香蕉 registry 不再混用（旧骨架借用 banana v2.2 registry 字面量
 * 是多模块 registry 抽象落地前的过渡形态；option_e/f 等 6 选项因素
 * 选择在 banana 绑定校验器下无法合法提交，本迁移补齐该遗留）。
 */
export function useHoneyTraceLogger({
  pageId,
  pageNumber,
  flowContext,
  now,
  idFactory,
}: UseHoneyTraceLoggerOptions) {
  const { logOperation } = useG7HoneyViscosityContext();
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

export { validateTraceMark };

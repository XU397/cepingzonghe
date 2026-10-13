import { useMemo } from 'react';
import { createPageTraceLogger, validateTraceMark } from '@shared/services/submission/trace';
import type { TraceFlowContext, TraceOperationDraft } from '@shared/services/submission/trace';
import { getTracePageConfigByLegacyPageId, type PageId } from '../mapping';
import { useG8BananaBrowningContext } from '../context/G8BananaBrowningContext';
import runtimeArtifacts from '../generated/task-contract-artifacts.json';
import type { OperationLog } from '../types';

interface UseBananaTraceLoggerOptions {
  pageId: PageId;
  pageNumber: string;
  flowContext?: TraceFlowContext | null;
  /**
   * fixture 注入缝隙（HCI-CP-05）：真实组件操作 fixture 注入固定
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

export function useBananaTraceLogger({
  pageId,
  pageNumber,
  flowContext,
  now,
  idFactory,
}: UseBananaTraceLoggerOptions) {
  const { logOperation } = useG8BananaBrowningContext();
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
      // HCI-CP-13：registry 元数据字面量从香蕉任务自身的同源导出产物
      // （generated/，sync 测试防漂移）注入——事件携带 g8-banana 包的
      // field/content registry 身份，对齐 honey/bun/g4 形态（此前缺省
      // 落共享 legacy v2.2 registry 字面量，BE-08 发现 2：Stage1
      // FIELD/CONTENT_REGISTRY_VERSION_MISMATCH、保全以
      // HCI_SAMPLE_NON_HCI_INPUT 拒绝）。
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

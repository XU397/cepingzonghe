import React, { useEffect, useMemo, useRef } from 'react';
import {
  AssemblyPageProvider,
  useAssemblyPage,
} from '@shared/assembly/runtime/AssemblyPageProvider';
import type { InstanceDeclaration } from '@shared/assembly/types';
import type { PageTraceLogger } from '@shared/services/submission/trace/logger';
import {
  DeclarativeContent,
  DeclarativeSingleChoice,
  DeclarativeMultiChoice,
  DeclarativeTextInput,
  DeclarativeExperimentPanel,
} from '@shared/components/interactive';
import { BUILTIN_COMPONENT_DECLARATIONS } from '@shared/assembly/builtinComponentDeclarations';
import { getDeclarationPageByStandardPageId } from '../declaration';
import { resolveExperimentModel } from '../models';
import { useG8BananaBrowningContext } from '../context/G8BananaBrowningContext';
import {
  ANSWER_KEY_BY_INSTANCE_ID,
  adaptAssemblyTraceLogger,
  collectAnswerValueFromInstanceValue,
  restoreInstanceValueFromAnswers,
} from './adapters';

/**
 * banana 声明式组装页上下文（HCI-CP-05）。
 *
 * 页面文件保留 banana 原有布局与专有部件（聊天动画/资料弹层/图表/
 * 动态表格），交互位（文本/选择/实验/内容）从声明渲染共享组件：
 * - AssemblyPageProvider 提供按 instanceId 隔离的值域与 flush 注册
 *   （共享组件状态互不覆盖）；
 * - traceLogger 经 adaptAssemblyTraceLogger 装饰为 banana 迁移前语义；
 * - 共享组件值变化经值转换回写 banana 答案路径（collectAnswer）；
 * - 挂载时按既有答案种子化各实例恢复值（恢复不是学生操作，零事件，
 *   也不向答案路径重复回写）。
 */

const componentById = new Map(BUILTIN_COMPONENT_DECLARATIONS.map(c => [c.componentId, c]));

/** banana 文本实例的多行/字数上限规则（迁移前 textarea 规则原样） */
const TEXT_PRESENTATION_RULES: Record<string, { multiline: true; rows?: number; maxLength?: number }> = {
  inst_input_question_1: { multiline: true, rows: 4, maxLength: 200 },
  inst_input_idea_1: { multiline: true, maxLength: 300 },
  inst_input_idea_2: { multiline: true, maxLength: 300 },
  inst_input_idea_3: { multiline: true, maxLength: 300 },
  inst_reason_text: { multiline: true },
};

export function useBananaDeclarationInstance(
  standardPageId: string,
  instanceId: string
): InstanceDeclaration | undefined {
  return useMemo(
    () =>
      getDeclarationPageByStandardPageId(standardPageId)?.instances.find(
        inst => inst.instanceId === instanceId
      ),
    [standardPageId, instanceId]
  );
}

/**
 * 声明实例渲染器：按组件类型分发到共享交互组件。
 * 专有部件（聊天/弹层/图表/动态表格）由页面布局直接渲染，不经此处。
 */
export function DeclarativeSlot({
  standardPageId,
  instanceId,
}: {
  standardPageId: string;
  instanceId: string;
}) {
  const instance = useBananaDeclarationInstance(standardPageId, instanceId);
  if (!instance) {
    return null;
  }
  const component = componentById.get(instance.componentId);
  const kind = component?.componentKind;

  if (kind === 'text_input') {
    return <DeclarativeTextInput instance={instance} {...(TEXT_PRESENTATION_RULES[instanceId] || {})} />;
  }
  if (kind === 'single_choice') {
    return <DeclarativeSingleChoice instance={instance} />;
  }
  if (kind === 'multi_choice') {
    return <DeclarativeMultiChoice instance={instance} />;
  }
  if (kind === 'experiment') {
    if (!instance.experimentModel) {
      return null;
    }
    return (
      <DeclarativeExperimentPanel
        instance={instance}
        experiment={resolveExperimentModel(instance.experimentModel.modelId)}
      />
    );
  }
  if (kind === 'content') {
    return <DeclarativeContent instance={instance} />;
  }
  return null;
}

export interface BananaAssemblyProviderProps {
  standardPageId: string;
  pageNumber: string;
  /** 页面级 trace logger（useTracePageStart 产物；null = 本页无 L2 采集） */
  traceLogger: PageTraceLogger | null;
  /** banana 既有答案（恢复源） */
  answers: Record<string, unknown>;
  /** 答案回写（context 的 collectAnswer；值已完成 banana 语义转换） */
  onCollectAnswer: (answerKey: string, value: unknown) => void;
  children: React.ReactNode;
}

export function BananaAssemblyProvider({
  standardPageId,
  pageNumber,
  traceLogger,
  answers,
  onCollectAnswer,
  children,
}: BananaAssemblyProviderProps) {
  const pageDeclaration = useMemo(
    () => getDeclarationPageByStandardPageId(standardPageId),
    [standardPageId]
  );
  const adaptedLogger = useMemo(
    () => (traceLogger ? adaptAssemblyTraceLogger(traceLogger, { standardPageId }) : null),
    [traceLogger, standardPageId]
  );

  const seedingRef = useRef(false);

  const handleValueChange = useMemo(
    () => (instanceId: string, value: unknown) => {
      if (seedingRef.current) {
        return;
      }
      const converted = collectAnswerValueFromInstanceValue(standardPageId, instanceId, value);
      const answerKey = ANSWER_KEY_BY_INSTANCE_ID[instanceId];
      if (converted !== undefined && answerKey) {
        onCollectAnswer(answerKey, converted);
      }
    },
    [onCollectAnswer, standardPageId]
  );

  if (!pageDeclaration) {
    return <>{children}</>;
  }

  return (
    <AssemblyPageProvider
      pageDeclaration={pageDeclaration}
      pageNumber={pageNumber}
      traceLogger={adaptedLogger}
      onValueChange={handleValueChange}
    >
      <BananaAssemblyFlushBridge />
      <BananaRestoreSeeder
        standardPageId={standardPageId}
        answers={answers}
        seedingRef={seedingRef}
      />
      {children}
    </AssemblyPageProvider>
  );
}

/**
 * flush 桥接：把共享组件注册到 AssemblyPageProvider 的收尾
 * （collectors 的 flush('submit')）接入 banana 提交管线
 * （context 的 flushTraceCollectors——buildSubmissionMark 在提交前
 * 调用）。缺失时共享文本/实验组件的提交收尾事件会丢失。
 */
function BananaAssemblyFlushBridge() {
  const contextValue = useG8BananaBrowningContext();
  const { flushCollectors } = useAssemblyPage();
  const registerTraceCollectorFlush = contextValue?.registerTraceCollectorFlush;

  useEffect(() => {
    // 测试 harness 可能提供部分 context；无注册通道时跳过（不影响渲染）
    if (typeof registerTraceCollectorFlush !== 'function') {
      return undefined;
    }
    return registerTraceCollectorFlush(flushCollectors);
  }, [flushCollectors, registerTraceCollectorFlush]);

  return null;
}

/**
 * 恢复种子化：挂载时把既有答案解析为共享实例值（与迁移前
 * "回到页面恢复已答内容"一致）。恢复初始化不是学生操作——不产生
 * trace 事件，也不向答案路径重复回写。
 */
function BananaRestoreSeeder({
  standardPageId,
  answers,
  seedingRef,
}: {
  standardPageId: string;
  answers: Record<string, unknown>;
  seedingRef: React.MutableRefObject<boolean>;
}) {
  const { updateInstanceValue } = useAssemblyPage();

  useEffect(() => {
    seedingRef.current = true;
    try {
      const page = getDeclarationPageByStandardPageId(standardPageId);
      page?.instances.forEach(instance => {
        const restored = restoreInstanceValueFromAnswers(standardPageId, instance.instanceId, answers);
        if (restored === undefined) {
          return;
        }
        const isEmpty = restored === '' || (Array.isArray(restored) && restored.length === 0);
        if (isEmpty) {
          return;
        }
        updateInstanceValue(instance.instanceId, restored);
      });
    } finally {
      seedingRef.current = false;
    }
    // 仅挂载时执行一次恢复
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return null;
}

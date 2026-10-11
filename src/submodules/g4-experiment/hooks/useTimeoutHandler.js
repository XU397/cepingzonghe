import { useEffect, useRef, useCallback } from 'react';
import EventTypes from '@shared/services/submission/eventTypes.js';
import { useG4Context } from '../context/G4Context';
import { getTracePageConfigByLegacyPageId, mapMissingFieldsToL2FieldIds } from '../mapping';

const TIMEOUT_PLACEHOLDER = '超时未回答';

/**
 * Hook 监听全局计时器超时，自动提交当前页并跳转到完成页
 * FR-073/074: 完善超时提交流程
 *
 * HCI-CP-08 分流（不引入新计时规则——超时判定/跳转目标不变）：
 * - L2 页（逻辑页 2-6）：经 Frame 的 submitOnTimeout 通道（l2-trace 模式
 *   提交，appendL2TimeoutOperations 补 TIMER_COMPLETE/SUBMIT_ATTEMPT
 *   (timeout, actor=system)），不再发 legacy TIMEOUT/PAGE_EXIT 操作与
 *   占位答案（legacy 事件会被任务校验器拒绝；L2 超时语义经事件
 *   metadata 与 missing_fields 表达）；
 * - legacy 页（注意事项 + 页 7-12）：保持原 handleNextPage 路径
 *   （legacy 超时事件 + 占位答案）。
 *
 * @param {Object} options
 * @param {Function} options.handleNextPage - legacy 导航提交函数
 * @param {Function} options.collectAnswer - 收集答案函数（legacy 路径）
 * @param {Function} [options.submitOnTimeout] - Frame 超时提交通道（L2 路径；
 *   PageRouter 从 usePageSubmissionContext 注入；测试 harness 可不传）
 * @param {Function} [options.onL2TimeoutNavigated] - L2 超时提交成功后的回调
 *   （默认导航 task-completion；测试注入用）
 */
export function useTimeoutHandler({
  handleNextPage,
  collectAnswer,
  submitOnTimeout,
  onL2TimeoutNavigated,
}) {
  const {
    flowContext,
    state,
    logOperation,
    clearOperations,
    navigateToPage,
    getCurrentMissingFields,
  } = useG4Context();
  const hasTriggeredRef = useRef(false);

  const isL2TracePage = Boolean(getTracePageConfigByLegacyPageId(state?.currentPageId));

  const handleTimeout = useCallback(async () => {
    if (hasTriggeredRef.current) return;
    hasTriggeredRef.current = true;

    const currentPageId = state?.currentPageId || 'unknown';

    if (isL2TracePage && typeof submitOnTimeout === 'function') {
      console.warn(`[g4-experiment] 超时处理（L2 通道）：页面 ${currentPageId} 自动提交并跳转到完成页`);
      try {
        // L2 超时 missing_fields：共享合同 registry 不含 g4 页（12 页自有
        // 族），G4Context 页感知必答缺失经 mapping 映射为 L2 fieldId 显式
        // 传入（timeoutOptions 覆盖路径）
        const submitted = await submitOnTimeout({
          timeoutOptions: {
            missingFields: mapMissingFieldsToL2FieldIds(
              currentPageId,
              getCurrentMissingFields?.() || []
            ),
          },
        });
        if (submitted) {
          clearOperations();
          if (typeof onL2TimeoutNavigated === 'function') {
            onL2TimeoutNavigated();
          } else {
            navigateToPage('task-completion');
          }
        }
      } catch (error) {
        console.error('[g4-experiment] 超时提交失败:', error);
        // 即使提交失败也导航到完成页（与 legacy 路径口径一致）
        navigateToPage('task-completion');
      }
      return;
    }

    console.warn(`[g4-experiment] 超时处理：页面 ${currentPageId} 自动提交并跳转到完成页`);

    // FR-073: 记录超时操作事件（legacy 路径）
    logOperation({
      targetElement: 'timeout_handler',
      eventType: EventTypes.TIMEOUT,
      value: `timeout_on_${currentPageId}`,
      time: new Date().toISOString(),
    });

    // FR-074: 记录页面退出事件
    logOperation({
      targetElement: 'page',
      eventType: EventTypes.PAGE_EXIT,
      value: `${currentPageId}_timeout_exit`,
      time: new Date().toISOString(),
    });

    // 记录超时事件到答案
    collectAnswer({
      targetElement: '超时标记',
      value: TIMEOUT_PLACEHOLDER,
    });

    // 提交当前页并导航到完成页
    try {
      await handleNextPage({
        nextPageId: 'task-completion',
        validate: () => true, // 超时时跳过校验
      });
    } catch (error) {
      console.error('[g4-experiment] 超时提交失败:', error);
      // 即使提交失败也导航到完成页
    }
  }, [
    clearOperations,
    collectAnswer,
    getCurrentMissingFields,
    handleNextPage,
    isL2TracePage,
    logOperation,
    navigateToPage,
    onL2TimeoutNavigated,
    state?.currentPageId,
    submitOnTimeout,
  ]);

  useEffect(() => {
    if (!flowContext?.getTimerSnapshot) return undefined;

    const checkTimeout = () => {
      const snapshot = flowContext.getTimerSnapshot();
      if (snapshot && snapshot.remainingTime <= 0 && !hasTriggeredRef.current) {
        handleTimeout();
      }
    };

    // 初始检查
    checkTimeout();

    // 定期检查（每秒）
    const interval = setInterval(checkTimeout, 1000);

    return () => clearInterval(interval);
  }, [flowContext, handleTimeout]);

  // 重置触发标记（用于测试或页面重置）
  const resetTrigger = useCallback(() => {
    hasTriggeredRef.current = false;
  }, []);

  return { resetTrigger, hasTriggered: hasTriggeredRef.current };
}

export default useTimeoutHandler;

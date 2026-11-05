import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  collectAnswers as collectAnswersFromConfig,
  createOperationSequence,
} from '@shared/services/submission/submoduleAdapter';
import { getNextPageId, getSubPageNumByPageId, SUBMODULE_MAPPING_CONFIG } from '../mapping';

/**
 * 场景1 队长回应（Q1 原始选项 id）：供场景2 刷新恢复后仍能匹配首句台词。
 * 仅存选项 id（非自由文本），无敏感信息。
 */
const SCENE1_RESPONSE_STORAGE_KEY = 'g4-campus-experiment:scene1ResponseId';

const CampusContext = createContext(null);

export function useCampusContext() {
  const context = useContext(CampusContext);
  if (!context) {
    throw new Error('useCampusContext must be used within G4CampusProvider');
  }
  return context;
}

function loadScene1ResponseId(storage) {
  try {
    return storage.getItem(SCENE1_RESPONSE_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function G4CampusProvider({ initialPageId, flowContext, children }) {
  const [currentPageId, setCurrentPageId] = useState(initialPageId || 'cover');
  const [pageBeginTime, setPageBeginTime] = useState(() => new Date());
  // answers 按 pageId 分桶保存整段作答草稿（正式模式收集学生真实输入，
  // 不落 localStorage；仅 scene1ResponseId 以 sessionStorage 轻量恢复台词匹配）。
  const answersRef = useRef({});
  const currentPageIdRef = useRef(currentPageId);
  const operationsRef = useRef([]);
  const sequenceRef = useRef(createOperationSequence());
  const flowContextRef = useRef(flowContext);
  const submitBridgeRef = useRef(null);
  const [, bumpAnswersVersion] = useState(0);
  const [scene1ResponseId, setScene1ResponseIdState] = useState(() =>
    typeof window === 'undefined' ? null : loadScene1ResponseId(window.sessionStorage),
  );

  currentPageIdRef.current = currentPageId;
  flowContextRef.current = flowContext;

  const clearOperations = useCallback(() => {
    operationsRef.current = [];
    sequenceRef.current.reset();
  }, []);

  const navigateToPage = useCallback(
    pageId => {
      setCurrentPageId(pageId);
      setPageBeginTime(new Date());
      clearOperations();
    },
    [clearOperations],
  );

  /**
   * 稳定 logOperation：子模块只传裸 targetElement（提交层自动补 `P<pageNumber>_` 前缀）。
   */
  const logOperation = useCallback(
    ({ targetElement, eventType, value, pageId }) => {
      const record = {
        code: sequenceRef.current.next(),
        targetElement,
        eventType,
        value: typeof value === 'string' ? value : JSON.stringify(value),
        time: new Date().toISOString(),
        pageId: pageId ?? currentPageIdRef.current,
      };
      operationsRef.current = [...operationsRef.current, record];
    },
    [],
  );

  const getOperationsSnapshot = useCallback(
    () => operationsRef.current.map(operation => ({ ...operation })),
    [],
  );

  const setAnswer = useCallback(patch => {
    if (!patch || typeof patch !== 'object') return;
    const pageId = currentPageIdRef.current;
    const pageAnswers = { ...(answersRef.current[pageId] ?? {}) };
    Object.entries(patch).forEach(([key, value]) => {
      pageAnswers[key] = value;
    });
    answersRef.current = { ...answersRef.current, [pageId]: pageAnswers };
    bumpAnswersVersion(count => count + 1);
  }, []);

  const setScene1ResponseId = useCallback(responseId => {
    setScene1ResponseIdState(responseId);
    try {
      if (responseId === null || responseId === undefined) {
        window.sessionStorage.removeItem(SCENE1_RESPONSE_STORAGE_KEY);
      } else {
        window.sessionStorage.setItem(SCENE1_RESPONSE_STORAGE_KEY, responseId);
      }
    } catch {
      // 存储不可用时静默降级：仅影响刷新后场景2 首句匹配，不影响提交。
    }
  }, []);

  /** 由 Component 内的 SubmissionBridge 注册（AssessmentPageFrame 的 submitPage）。 */
  const registerSubmitBridge = useCallback(bridge => {
    submitBridgeRef.current = bridge;
  }, []);

  /**
   * 收集当前页答案（经 mapping.formatAnswer 格式化，过滤空值）。
   */
  const collectCurrentAnswers = useCallback(() => {
    const pageId = currentPageIdRef.current;
    const rawAnswers = answersRef.current[pageId] ?? {};
    return collectAnswersFromConfig(pageId, rawAnswers, SUBMODULE_MAPPING_CONFIG).filter(
      answer => typeof answer.value === 'string' && answer.value.trim().length > 0,
    );
  }, []);

  /**
   * 提交当前逻辑页：走 AssessmentPageFrame 的标准 legacy 管道
   * （自动补 page_enter / flow_context / next_click / page_exit、P 前缀与递增 code，
   * 经 validateMarkObject 校验后 POST /stu/saveHcMark）。
   * 返回 boolean：true 表示提交成功。
   */
  const submitCurrentPage = useCallback(async () => {
    const bridge = submitBridgeRef.current;
    if (!bridge || typeof bridge.submitPage !== 'function') {
      console.error('[g4-campus-experiment] submit bridge 未就绪，无法提交当前页');
      return false;
    }
    const answers = collectCurrentAnswers();
    const operations = getOperationsSnapshot();
    return bridge.submitPage({ answers, operations });
  }, [collectCurrentAnswers, getOperationsSnapshot]);

  /**
   * 提交并切换到下一逻辑页；末页（scene-14-ending）提交成功后调用
   * flowContext.onComplete()（无 Flow 上下文时返回 'standalone'，由尾声页展示完成卡）。
   */
  const submitAndAdvance = useCallback(async () => {
    const ok = await submitCurrentPage();
    if (!ok) return false;
    const next = getNextPageId(currentPageIdRef.current);
    if (next) {
      const flow = flowContextRef.current;
      if (typeof flow?.updateModuleProgress === 'function') {
        flow.updateModuleProgress(String(getSubPageNumByPageId(next)));
      }
      navigateToPage(next);
      return true;
    }
    const flow = flowContextRef.current;
    if (typeof flow?.onComplete === 'function') {
      flow.onComplete();
      return true;
    }
    return 'standalone';
  }, [navigateToPage, submitCurrentPage]);

  const value = useMemo(
    () => ({
      currentPageId,
      pageBeginTime,
      flowContext,
      scene1ResponseId,
      setScene1ResponseId,
      logOperation,
      getOperationsSnapshot,
      clearOperations,
      setAnswer,
      collectCurrentAnswers,
      registerSubmitBridge,
      submitCurrentPage,
      submitAndAdvance,
      navigateToPage,
    }),
    [
      clearOperations,
      collectCurrentAnswers,
      currentPageId,
      flowContext,
      getOperationsSnapshot,
      logOperation,
      navigateToPage,
      pageBeginTime,
      registerSubmitBridge,
      scene1ResponseId,
      setAnswer,
      setScene1ResponseId,
      submitAndAdvance,
      submitCurrentPage,
    ],
  );

  return <CampusContext.Provider value={value}>{children}</CampusContext.Provider>;
}

import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useReducer,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  createOperationSequence,
  createPageStateResetter,
  injectFlowContext,
  shouldInjectFlowContext,
} from '@shared/services/submission/submoduleAdapter';
import type { Operation as AdapterOperation } from '@shared/services/submission/submoduleAdapter';
import { encodeCompositePageNum } from '@shared/utils/pageMapping';
import { formatTimestamp } from '@shared/services/submission/createMarkObject.js';
import EventTypes from '@shared/services/submission/eventTypes.js';
import type { SubmoduleProps } from '../types';
import type { AnswerDraft, AnswerEntry, FlowContextData, OperationLog } from '../types';
import { getSubPageNumByPageId, type PageId } from '../mapping';

/**
 * 蒸馒头模块上下文（HCI-CP-07，形态承接蜂蜜 G7HoneyViscosityContext）：
 * 模块内页面路由、按页分桶的答案草稿、操作序列与 L2 trace 的
 * flush/观察者通道。旧链路的 AppContext 全局状态不再进入本模块——
 * Flow 场景由 FlowModule 提供 initialPageId 定位（恢复键经
 * g7-experiment/mapping PAGE_MAPPING 的 13 条映射）。
 *
 * 与蜂蜜的差异：collectAnswer 允许 value=undefined（多选"取消勾选"
 * 的逻辑删除——collectAnswers 对 undefined 跳过，等价旧 record 无键）。
 */

const BUN_MODULE_NAME = '7年级蒸馒头科学探究';

interface G7BunContextState {
  currentPageId: string;
  answerDraft: AnswerDraft;
  operationLogs: OperationLog[];
  answerList: AnswerEntry[];
  pageStartTime: Date | null;
  answerSequence: number;
  flowContext: FlowContextData | null;
  validationError: string;
}

type G7BunAction =
  | { type: 'SET_CURRENT_PAGE'; payload: string }
  | { type: 'ADD_OPERATION'; payload: OperationLog }
  | { type: 'ADD_ANSWER'; payload: Omit<AnswerEntry, 'code'> }
  | { type: 'CLEAR_OPERATIONS' }
  | { type: 'SET_PAGE_START_TIME'; payload: Date }
  | { type: 'RESET_SEQUENCES' }
  | { type: 'SET_FLOW_CONTEXT'; payload: FlowContextData | null }
  | { type: 'SET_VALIDATION_ERROR'; payload: string };

type TraceOperationBoundary = Omit<OperationLog, 'code'> & Partial<Pick<OperationLog, 'code'>>;
type TraceOperationObserver = (_operation: TraceOperationBoundary) => void;

interface G7BunContextValue extends G7BunContextState {
  flowContextInjected: boolean;
  logOperation: (operation: Omit<OperationLog, 'code'>) => void;
  collectAnswer: (answer: Omit<AnswerEntry, 'code'> & { pageId?: string }) => void;
  clearOperations: () => void;
  navigateToPage: (pageId: string) => void;
  setPageStartTime: (time: Date) => void;
  setFlowContext: (flowContext: FlowContextData | null) => void;
  setValidationError: (error: string) => void;
  registerTraceCollectorFlush: (_flush: () => void) => () => void;
  registerTraceOperationObserver: (_observer: TraceOperationObserver) => () => void;
  flushTraceCollectors: () => void;
  getOperationsSnapshot: () => OperationLog[];
  getPagePrefix: () => string;
  operations: OperationLog[];
  answers: Record<string, string | number | boolean | null>;
  taskDurationMinutes: number;
}

const initialAnswerDraft: AnswerDraft = {
  pageAnswers: {},
  metadata: {
    submoduleId: 'g7-experiment',
    version: '1.0.0',
    createdAt: new Date().toISOString(),
    lastSavedAt: new Date().toISOString(),
    totalPages: 13,
    completedPages: [],
  },
};

const initialState: G7BunContextState = {
  currentPageId: 'Page_01_Precautions',
  answerDraft: initialAnswerDraft,
  operationLogs: [],
  answerList: [],
  pageStartTime: null,
  answerSequence: 1,
  flowContext: null,
  validationError: '',
};

function isInjectableFlowContext(
  flowContext: FlowContextData | null
): flowContext is Required<Pick<FlowContextData, 'flowId' | 'submoduleId' | 'stepIndex'>> {
  return Boolean(
    flowContext &&
    typeof flowContext.flowId === 'string' &&
    typeof flowContext.submoduleId === 'string' &&
    typeof flowContext.stepIndex === 'number'
  );
}

function normalizeOperationValueForAdapter(value: OperationLog['value']): string {
  if (typeof value === 'string') {
    return value;
  }

  return JSON.stringify(value);
}

function isL2TraceOperation(operation: Omit<OperationLog, 'code'>): boolean {
  const { value } = operation;
  return Boolean(
    value &&
    typeof value === 'object' &&
    !Array.isArray(value) &&
    typeof value.trace_id === 'string'
  );
}

function normalizeOperationsForAdapter(operations: OperationLog[]): AdapterOperation[] {
  return operations.map(({ code, targetElement, eventType, value, time }) => ({
    code,
    targetElement,
    eventType,
    value: normalizeOperationValueForAdapter(value),
    time,
  }));
}

function toLocalOperationLog(operation: AdapterOperation, pageId?: string): OperationLog {
  return {
    ...operation,
    pageId,
  };
}

function reducer(state: G7BunContextState, action: G7BunAction): G7BunContextState {
  switch (action.type) {
    case 'SET_CURRENT_PAGE': {
      return { ...state, currentPageId: action.payload };
    }
    case 'ADD_OPERATION': {
      return {
        ...state,
        operationLogs: [...state.operationLogs, action.payload],
      };
    }
    case 'ADD_ANSWER': {
      const pageId = action.payload.pageId || state.currentPageId;
      const updatedPageAnswers = {
        ...state.answerDraft.pageAnswers,
        [pageId]: {
          ...(state.answerDraft.pageAnswers[pageId] || {}),
          [action.payload.targetElement]: {
            value: action.payload.value,
            lastModified: new Date().toISOString(),
            isValid: true,
          },
        },
      };

      const newAnswer: AnswerEntry = {
        ...action.payload,
        pageId,
        value: String(action.payload.value ?? ''),
        code: state.answerSequence,
      };

      return {
        ...state,
        answerList: [...state.answerList, newAnswer],
        answerSequence: state.answerSequence + 1,
        answerDraft: {
          ...state.answerDraft,
          pageAnswers: updatedPageAnswers,
          metadata: {
            ...state.answerDraft.metadata,
            lastSavedAt: new Date().toISOString(),
          },
        },
      };
    }
    case 'CLEAR_OPERATIONS': {
      return { ...state, operationLogs: [] };
    }
    case 'SET_PAGE_START_TIME': {
      return { ...state, pageStartTime: action.payload };
    }
    case 'RESET_SEQUENCES': {
      return { ...state, answerSequence: 1 };
    }
    case 'SET_FLOW_CONTEXT': {
      return { ...state, flowContext: action.payload };
    }
    case 'SET_VALIDATION_ERROR': {
      return { ...state, validationError: action.payload };
    }
    default: {
      return state;
    }
  }
}

const G7BunContext = createContext<G7BunContextValue | undefined>(undefined);

interface G7BunProviderProps {
  children: ReactNode;
  initialPageId?: string;
  options?: SubmoduleProps['options'];
  initialFlowContext?: FlowContextData | null;
}

export const G7BunProvider: React.FC<G7BunProviderProps> = ({
  children,
  initialPageId = 'Page_01_Precautions',
  options,
  initialFlowContext = null,
}) => {
  const [state, dispatch] = useReducer(reducer, {
    ...initialState,
    currentPageId: initialPageId,
    flowContext: initialFlowContext,
  });
  const sequenceRef = useRef(createOperationSequence());
  const flowContextRef = useRef<FlowContextData | null>(initialFlowContext);
  const flowContextInjectedRef = useRef(false);
  const [flowContextInjected, setFlowContextInjected] = useState(false);

  const pageResetter = useMemo(
    () =>
      createPageStateResetter(sequenceRef.current, (value: boolean) => {
        flowContextInjectedRef.current = value;
        setFlowContextInjected(value);
      }),
    []
  );

  const currentPageRef = useRef(initialPageId);
  currentPageRef.current = state.currentPageId;

  const operationsRef = useRef<OperationLog[]>([]);
  operationsRef.current = state.operationLogs;
  const traceCollectorFlushersRef = useRef(new Set<() => void>());
  const traceOperationObserversRef = useRef(new Set<TraceOperationObserver>());

  const logOperation = useCallback((operation: Omit<OperationLog, 'code'>) => {
    const pageId = operation.pageId || currentPageRef.current;
    const normalizedTime =
      isL2TraceOperation(operation) && operation.time
        ? operation.time
        : formatTimestamp(operation.time ? new Date(operation.time) : new Date());
    const operationBoundary: TraceOperationBoundary = {
      ...operation,
      pageId,
      time: normalizedTime,
    };

    if (operationBoundary.eventType !== 'PAGE_IDLE') {
      traceOperationObserversRef.current.forEach(observer => observer(operationBoundary));
    }

    const code = sequenceRef.current.next();
    const previousOperations = operationsRef.current;
    const operationWithCode: OperationLog = {
      ...operationBoundary,
      code,
    };
    const nextOperations = [...previousOperations, operationWithCode];
    operationsRef.current = nextOperations;

    dispatch({
      type: 'ADD_OPERATION',
      payload: operationWithCode,
    });

    const isPageEnter = operation.eventType === EventTypes.PAGE_ENTER;
    const currentFlowContext = flowContextRef.current;

    if (
      isPageEnter &&
      isInjectableFlowContext(currentFlowContext) &&
      !flowContextInjectedRef.current
    ) {
      const flowContextPayload = {
        flowId: currentFlowContext.flowId,
        submoduleId: currentFlowContext.submoduleId,
        stepIndex: currentFlowContext.stepIndex,
        moduleName: BUN_MODULE_NAME,
        pageId,
      };

      const normalizedCurrentOperations = normalizeOperationsForAdapter(previousOperations);

      if (!shouldInjectFlowContext(normalizedCurrentOperations, flowContextPayload)) {
        return;
      }

      const normalizedTempOperations = normalizeOperationsForAdapter(nextOperations);
      const injectedOperations = injectFlowContext(
        normalizedTempOperations,
        flowContextPayload,
        sequenceRef.current,
        { allowMissingPageEnter: true }
      );

      const flowContextOp = injectedOperations.find(
        op =>
          op.eventType === EventTypes.FLOW_CONTEXT &&
          !operationsRef.current.some(existing => existing.code === op.code)
      );

      if (flowContextOp) {
        const localFlowContextOperation = toLocalOperationLog(flowContextOp, pageId);
        operationsRef.current = [...operationsRef.current, localFlowContextOperation];
        dispatch({
          type: 'ADD_OPERATION',
          payload: localFlowContextOperation,
        });
      }

      flowContextInjectedRef.current = true;
      setFlowContextInjected(true);
    }
  }, []);

  const collectAnswer = useCallback((answer: Omit<AnswerEntry, 'code'> & { pageId?: string }) => {
    const pageId = answer.pageId || currentPageRef.current;
    dispatch({
      type: 'ADD_ANSWER',
      payload: {
        ...answer,
        pageId,
      },
    });
  }, []);

  const clearOperations = useCallback(() => {
    pageResetter();
    operationsRef.current = [];
    dispatch({ type: 'CLEAR_OPERATIONS' });
  }, [pageResetter]);

  const navigateToPage = useCallback(
    (pageId: string) => {
      pageResetter();
      operationsRef.current = [];
      dispatch({ type: 'SET_CURRENT_PAGE', payload: pageId });
    },
    [pageResetter]
  );

  const setPageStartTime = useCallback((time: Date) => {
    dispatch({ type: 'SET_PAGE_START_TIME', payload: time });
  }, []);

  const setFlowContext = useCallback((flowContext: FlowContextData | null) => {
    flowContextRef.current = flowContext;
    dispatch({ type: 'SET_FLOW_CONTEXT', payload: flowContext });
  }, []);

  const setValidationError = useCallback((error: string) => {
    dispatch({ type: 'SET_VALIDATION_ERROR', payload: error });
  }, []);

  const registerTraceCollectorFlush = useCallback((flush: () => void) => {
    traceCollectorFlushersRef.current.add(flush);
    return () => {
      traceCollectorFlushersRef.current.delete(flush);
    };
  }, []);

  const registerTraceOperationObserver = useCallback((observer: TraceOperationObserver) => {
    traceOperationObserversRef.current.add(observer);
    return () => {
      traceOperationObserversRef.current.delete(observer);
    };
  }, []);

  const flushTraceCollectors = useCallback(() => {
    traceCollectorFlushersRef.current.forEach(flush => flush());
  }, []);

  const getOperationsSnapshot = useCallback(() => operationsRef.current, []);

  const getPagePrefix = useCallback(() => {
    const subPageNum = getSubPageNumByPageId(state.currentPageId as PageId);
    const flowStepIndex = state.flowContext?.stepIndex;
    const safeStep = typeof flowStepIndex === 'number' ? flowStepIndex + 1 : 1;
    const pageNumber = encodeCompositePageNum(safeStep, subPageNum);
    return `P${pageNumber}_`;
  }, [state.currentPageId, state.flowContext?.stepIndex]);

  const answers = useMemo(() => {
    return Object.values(state.answerDraft.pageAnswers).reduce(
      (acc, pageAns) => {
        Object.entries(pageAns).forEach(([key, val]) => {
          acc[key] = val.value;
        });
        return acc;
      },
      {} as Record<string, string | number | boolean | null>
    );
  }, [state.answerDraft.pageAnswers]);

  const taskDurationMinutes = useMemo(() => {
    const taskSeconds = options?.timers?.task ?? 40 * 60;
    return Math.round(taskSeconds / 60);
  }, [options?.timers?.task]);

  const contextValue: G7BunContextValue = useMemo(
    () => ({
      ...state,
      logOperation,
      collectAnswer,
      clearOperations,
      navigateToPage,
      setPageStartTime,
      setFlowContext,
      setValidationError,
      registerTraceCollectorFlush,
      registerTraceOperationObserver,
      flushTraceCollectors,
      getOperationsSnapshot,
      flowContextInjected,
      getPagePrefix,
      operations: state.operationLogs,
      answers,
      taskDurationMinutes,
    }),
    [
      state,
      logOperation,
      collectAnswer,
      clearOperations,
      navigateToPage,
      setPageStartTime,
      setFlowContext,
      setValidationError,
      registerTraceCollectorFlush,
      registerTraceOperationObserver,
      flushTraceCollectors,
      getOperationsSnapshot,
      flowContextInjected,
      getPagePrefix,
      answers,
      taskDurationMinutes,
    ]
  );

  return (
    <G7BunContext.Provider value={contextValue}>
      {children}
    </G7BunContext.Provider>
  );
};

export const useG7BunContext = (): G7BunContextValue => {
  const context = useContext(G7BunContext);
  if (!context) {
    throw new Error('useG7BunContext must be used within a G7BunProvider');
  }
  return context;
};

export const G7_BUN_MODULE_NAME = BUN_MODULE_NAME;

export default G7BunContext;

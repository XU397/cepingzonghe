import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useReducer,
  useRef,
  type ReactNode,
} from 'react';
import { useStandardOperationLogger } from '@shared/services/submission/submoduleAdapter/useStandardOperationLogger';
import { encodeCompositePageNum } from '@shared/utils/pageMapping';
import type { SubmoduleProps } from '../types';
import type { AnswerDraft, AnswerEntry, FlowContextData, OperationLog } from '../types';
import { getSubPageNumByPageId, type PageId } from '../mapping';

const HONEY_MODULE_NAME = '7年级蜂蜜黏度科学探究';

interface G7HoneyViscosityContextState {
  currentPageId: string;
  answerDraft: AnswerDraft;
  answerList: AnswerEntry[];
  pageStartTime: Date | null;
  answerSequence: number;
  flowContext: FlowContextData | null;
  validationError: string;
}

type G7HoneyViscosityAction =
  | { type: 'SET_CURRENT_PAGE'; payload: string }
  | { type: 'ADD_ANSWER'; payload: Omit<AnswerEntry, 'code'> }
  | { type: 'SET_PAGE_START_TIME'; payload: Date }
  | { type: 'RESET_SEQUENCES' }
  | { type: 'SET_FLOW_CONTEXT'; payload: FlowContextData | null }
  | { type: 'SET_VALIDATION_ERROR'; payload: string };

type OperationLogger = ReturnType<typeof useStandardOperationLogger<OperationLog['value']>>;

interface G7HoneyViscosityContextValue extends G7HoneyViscosityContextState, OperationLogger {
  collectAnswer: (answer: Omit<AnswerEntry, 'code'> & { pageId?: string }) => void;
  navigateToPage: (pageId: string) => void;
  setPageStartTime: (time: Date) => void;
  setFlowContext: (flowContext: FlowContextData | null) => void;
  setValidationError: (error: string) => void;
  getPagePrefix: () => string;
  operations: OperationLog[];
  answers: Record<string, string | number | boolean | null>;
  taskDurationMinutes: number;
}

const initialAnswerDraft: AnswerDraft = {
  pageAnswers: {},
  metadata: {
    submoduleId: 'g7-honey-viscosity-experiment',
    version: '1.0.0',
    createdAt: new Date().toISOString(),
    lastSavedAt: new Date().toISOString(),
    totalPages: 14,
    completedPages: [],
  },
};

const initialState: G7HoneyViscosityContextState = {
  currentPageId: 'intro_notice',
  answerDraft: initialAnswerDraft,
  answerList: [],
  pageStartTime: null,
  answerSequence: 1,
  flowContext: null,
  validationError: '',
};

function reducer(
  state: G7HoneyViscosityContextState,
  action: G7HoneyViscosityAction
): G7HoneyViscosityContextState {
  switch (action.type) {
    case 'SET_CURRENT_PAGE': {
      return { ...state, currentPageId: action.payload };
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

const G7HoneyViscosityContext = createContext<G7HoneyViscosityContextValue | undefined>(undefined);

interface G7HoneyViscosityProviderProps {
  children: ReactNode;
  initialPageId?: string;
  options?: SubmoduleProps['options'];
  initialFlowContext?: FlowContextData | null;
}

export const G7HoneyViscosityProvider: React.FC<G7HoneyViscosityProviderProps> = ({
  children,
  initialPageId = 'intro_notice',
  options,
  initialFlowContext = null,
}) => {
  const [state, dispatch] = useReducer(reducer, {
    ...initialState,
    currentPageId: initialPageId,
    flowContext: initialFlowContext,
  });
  const flowContextRef = useRef<FlowContextData | null>(initialFlowContext);
  const currentPageRef = useRef(initialPageId);
  currentPageRef.current = state.currentPageId;
  const operationLogger = useStandardOperationLogger<OperationLog['value']>({
    currentPageRef,
    flowContextRef,
    moduleName: HONEY_MODULE_NAME,
  });
  const { resetForNavigation } = operationLogger;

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

  const navigateToPage = useCallback(
    (pageId: string) => {
      resetForNavigation();
      dispatch({ type: 'SET_CURRENT_PAGE', payload: pageId });
    },
    [resetForNavigation]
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

  const contextValue: G7HoneyViscosityContextValue = useMemo(
    () => ({
      ...state,
      ...operationLogger,
      collectAnswer,
      navigateToPage,
      setPageStartTime,
      setFlowContext,
      setValidationError,
      getPagePrefix,
      operations: operationLogger.operationLogs,
      answers,
      taskDurationMinutes,
    }),
    [
      state,
      operationLogger,
      collectAnswer,
      navigateToPage,
      setPageStartTime,
      setFlowContext,
      setValidationError,
      getPagePrefix,
      answers,
      taskDurationMinutes,
    ]
  );

  return (
    <G7HoneyViscosityContext.Provider value={contextValue}>
      {children}
    </G7HoneyViscosityContext.Provider>
  );
};

export const useG7HoneyViscosityContext = (): G7HoneyViscosityContextValue => {
  const context = useContext(G7HoneyViscosityContext);
  if (!context) {
    throw new Error('useG7HoneyViscosityContext must be used within a G7HoneyViscosityProvider');
  }
  return context;
};

export default G7HoneyViscosityContext;

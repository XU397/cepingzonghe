import { createContext, useCallback, useContext, useMemo, useReducer, useRef, useState } from 'react';
import { encodeCompositePageNum } from '@shared/utils/pageMapping';
import { getPageNumByPageId } from '../mapping';

const ACTIONS = {
  NAVIGATE: 'NAVIGATE',
  LOG_OPERATION: 'LOG_OPERATION',
  COLLECT_ANSWER: 'COLLECT_ANSWER',
  CLEAR_OPERATIONS: 'CLEAR_OPERATIONS',
  SET_NOTICE_CONFIRMED: 'SET_NOTICE_CONFIRMED',
  TICK_NOTICE_COUNTDOWN: 'TICK_NOTICE_COUNTDOWN',
  TOGGLE_FACTOR: 'TOGGLE_FACTOR',
  SET_FACTORS: 'SET_FACTORS',
  UPDATE_ROUTE_INPUT: 'UPDATE_ROUTE_INPUT',
  SET_SELECTED_STATION: 'SET_SELECTED_STATION',
  SET_STATION_REASON: 'SET_STATION_REASON',
  UPDATE_SOLUTION: 'UPDATE_SOLUTION',
  SET_SOLUTION_TIME: 'SET_SOLUTION_TIME',
  // HCI-CP-09：声明式时间线方案（页 8 双方案/页 9 改进方案）的回写通道
  SET_SOLUTION_PLAN: 'SET_SOLUTION_PLAN',
  SET_SOLUTION_INPUT_TIME: 'SET_SOLUTION_INPUT_TIME',
  SET_IS_OPTIMAL: 'SET_IS_OPTIMAL',
  TOGGLE_TRAIN_SELECTION: 'TOGGLE_TRAIN_SELECTION',
  // HCI-CP-10：声明式筛选实例（页 10 多选）的整组值回写通道（与
  // TOGGLE_FACTOR/SET_FACTORS 同款并存模式：单项 toggle 保留 legacy 语义，
  // 声明页快照 selectedItemIds[] 整组同步）
  SET_SELECTED_TRAINS: 'SET_SELECTED_TRAINS',
  SET_RECOMMENDED_TRAIN: 'SET_RECOMMENDED_TRAIN',
  SET_RECOMMEND_REASON: 'SET_RECOMMEND_REASON',
  SET_CALCULATION_PROCESS: 'SET_CALCULATION_PROCESS',
  SET_TOTAL_PRICE: 'SET_TOTAL_PRICE',
  SET_PROBLEM_ANSWER: 'SET_PROBLEM_ANSWER',
  PLAY_DIALOGUE: 'PLAY_DIALOGUE',
  RESET_DIALOGUE: 'RESET_DIALOGUE',
};

const timestamp = () => new Date().toISOString();

const isPositiveNumber = value => {
  const text = String(value ?? '').trim();
  if (!text) return false;
  const parsed = Number(text);
  return Number.isFinite(parsed) && parsed > 0;
};

const NOTICE_COUNTDOWN_SECONDS = 40;

const createEmptySolution = id => ({
  id,
  tasks: [],
  userInputTime: null,
});

const createInitialState = (initialPageId = 'notices') => {
  const pageNum = parseInt(getPageNumByPageId(initialPageId) || '1', 10);
  return {
    currentPageId: initialPageId,
    currentPageNum: Number.isNaN(pageNum) ? 1 : pageNum,
    operations: [],
    answers: [],
    pageBeginTime: timestamp(),
    noticeConfirmed: false,
    noticeCountdown: NOTICE_COUNTDOWN_SECONDS,
    selectedFactors: [],
    routeInputs: { route1: '', route5: '' },
    selectedStation: null,
    stationReason: '',
    solutions: {
      solution1: createEmptySolution('solution-1'),
      solution2: createEmptySolution('solution-2'),
    },
    improvedSolution: null,
    isOptimal: null,
    selectedTrains: [],
    recommendedTrain: null,
    recommendReason: '',
    calculationProcess: '',
    totalPrice: '',
    problemAnswer: '',
    dialogueIndex: 0,
    isDialoguePlaying: false,
  };
};

function g4Reducer(state, action) {
  switch (action.type) {
    case ACTIONS.NAVIGATE: {
      const nextPageId = action.pageId;
      if (!nextPageId) return state;
      const nextPageNum = parseInt(
        getPageNumByPageId(nextPageId) || String(state.currentPageNum),
        10
      );
      return {
        ...state,
        currentPageId: nextPageId,
        currentPageNum: Number.isNaN(nextPageNum) ? state.currentPageNum : nextPageNum,
        pageBeginTime: timestamp(),
      };
    }

    case ACTIONS.LOG_OPERATION: {
      const operation = action.operation || {};
      const code = state.operations.length + 1;
      return {
        ...state,
        operations: [
          ...state.operations,
          {
            ...operation,
            code,
            time: operation.time || timestamp(),
          },
        ],
      };
    }

    case ACTIONS.COLLECT_ANSWER: {
      const answer = action.answer || {};
      const code = state.answers.length + 1;
      return {
        ...state,
        answers: [
          ...state.answers,
          {
            ...answer,
            code,
          },
        ],
      };
    }

    case ACTIONS.CLEAR_OPERATIONS:
      return {
        ...state,
        operations: [],
        answers: [],
        pageBeginTime: timestamp(),
        noticeCountdown: NOTICE_COUNTDOWN_SECONDS,
      };

    case ACTIONS.SET_NOTICE_CONFIRMED:
      return { ...state, noticeConfirmed: Boolean(action.confirmed) };

    case ACTIONS.TICK_NOTICE_COUNTDOWN:
      return {
        ...state,
        noticeCountdown: Math.max(0, state.noticeCountdown - 1),
      };

    case ACTIONS.TOGGLE_FACTOR: {
      const factor = action.factor;
      if (!factor) return state;
      const exists = state.selectedFactors.includes(factor);
      const updated = exists
        ? state.selectedFactors.filter(item => item !== factor)
        : [...state.selectedFactors, factor];
      return { ...state, selectedFactors: updated };
    }

    // HCI-CP-08：声明式骨架页（因素多选）的整组值回写通道。
    // 与 TOGGLE_FACTOR 单项切换并存：TOGGLE_FACTOR 仍由 legacy 语义使用
    // （本票后旧 Page04 不再可达，但 reducer 语义保持不变）；声明页的
    // 共享组件值快照是 optionId[]，经本 action 整组同步到 selectedFactors。
    case ACTIONS.SET_FACTORS: {
      const factors = Array.isArray(action.factors) ? action.factors : [];
      return { ...state, selectedFactors: factors };
    }

    case ACTIONS.UPDATE_ROUTE_INPUT: {
      const { routeId, value } = action.payload || {};
      if (!routeId || !['route1', 'route5'].includes(routeId)) return state;
      return {
        ...state,
        routeInputs: {
          ...state.routeInputs,
          [routeId]: value ?? '',
        },
      };
    }

    case ACTIONS.SET_SELECTED_STATION:
      return { ...state, selectedStation: action.station ?? null };

    case ACTIONS.SET_STATION_REASON:
      return { ...state, stationReason: action.reason ?? '' };

    case ACTIONS.UPDATE_SOLUTION: {
      const { solutionId, tasks } = action.payload || {};
      if (!solutionId) return state;
      const normalizedTasks = Array.isArray(tasks) ? tasks : [];
      if (solutionId === 'solution-improved') {
        const base = state.improvedSolution || createEmptySolution('solution-improved');
        return { ...state, improvedSolution: { ...base, tasks: normalizedTasks } };
      }
      const current = state.solutions[solutionId] || createEmptySolution(solutionId);
      return {
        ...state,
        solutions: {
          ...state.solutions,
          [solutionId]: { ...current, tasks: normalizedTasks },
        },
      };
    }

    case ACTIONS.SET_SOLUTION_TIME: {
      const { solutionId, time } = action.payload || {};
      if (!solutionId) return state;
      const parsedTime = typeof time === 'number' ? time : Number(time);
      const normalizedTime = Number.isFinite(parsedTime) ? parsedTime : null;
      if (solutionId === 'solution-improved') {
        const base = state.improvedSolution || createEmptySolution('solution-improved');
        return { ...state, improvedSolution: { ...base, userInputTime: normalizedTime } };
      }
      const current = state.solutions[solutionId] || createEmptySolution(solutionId);
      return {
        ...state,
        solutions: {
          ...state.solutions,
          [solutionId]: { ...current, userInputTime: normalizedTime },
        },
      };
    }

    // HCI-CP-09：共享时间线编排板的结构化方案快照回写（E1 修复通道）：
    // 页面局部放置状态经适配层整组写入 context（tasks=placement 数组，
    // relationships=串行/并行事实派生），answerList 的 方案一/方案二/
    // 改进方案（derivedAnswerSource）与画面自此同源。userInputTime 不在此
    // 通道（由 SET_SOLUTION_INPUT_TIME 维护，回写保留既有值）。
    case ACTIONS.SET_SOLUTION_PLAN: {
      const { solutionId, tasks, relationships } = action.payload || {};
      if (!solutionId) return state;
      const normalizedTasks = Array.isArray(tasks) ? tasks : [];
      const normalizedRelationships = Array.isArray(relationships) ? relationships : [];
      if (solutionId === 'solution-improved') {
        const base = state.improvedSolution || createEmptySolution('solution-improved');
        return {
          ...state,
          improvedSolution: {
            ...base,
            tasks: normalizedTasks,
            relationships: normalizedRelationships,
          },
        };
      }
      const current = state.solutions[solutionId] || createEmptySolution(solutionId);
      return {
        ...state,
        solutions: {
          ...state.solutions,
          [solutionId]: {
            ...current,
            tasks: normalizedTasks,
            relationships: normalizedRelationships,
          },
        },
      };
    }

    // HCI-CP-09：方案总用时输入回写——保留学生输入原文（字符串），
    // 与画面/局部状态一致（AC03：局部=context=提交派生一致）；不沿用
    // SET_SOLUTION_TIME 的数字解析（旧行为会把非数字静默归 null，造成
    // 画面与答案失联——修复口径见票报告）。
    case ACTIONS.SET_SOLUTION_INPUT_TIME: {
      const { solutionId, time } = action.payload || {};
      if (!solutionId) return state;
      const timeText = typeof time === 'string' ? time.slice(0, 3) : '';
      if (solutionId === 'solution-improved') {
        const base = state.improvedSolution || createEmptySolution('solution-improved');
        return { ...state, improvedSolution: { ...base, userInputTime: timeText } };
      }
      const current = state.solutions[solutionId] || createEmptySolution(solutionId);
      return {
        ...state,
        solutions: {
          ...state.solutions,
          [solutionId]: { ...current, userInputTime: timeText },
        },
      };
    }

    case ACTIONS.SET_IS_OPTIMAL: {
      const isOptimal = action.isOptimal ?? null;
      return {
        ...state,
        isOptimal,
        improvedSolution: isOptimal === true ? null : state.improvedSolution,
      };
    }

    case ACTIONS.TOGGLE_TRAIN_SELECTION: {
      const trainNo = action.trainNo;
      if (!trainNo) return state;
      const exists = state.selectedTrains.includes(trainNo);
      const nextList = exists
        ? state.selectedTrains.filter(item => item !== trainNo)
        : [...state.selectedTrains, trainNo];
      return { ...state, selectedTrains: nextList };
    }

    // HCI-CP-10：声明式筛选实例整组回写（selectedTrains=快照数组）
    case ACTIONS.SET_SELECTED_TRAINS: {
      const trains = Array.isArray(action.trains) ? action.trains : [];
      return { ...state, selectedTrains: trains };
    }

    case ACTIONS.SET_RECOMMENDED_TRAIN:
      return { ...state, recommendedTrain: action.trainNo ?? null };

    case ACTIONS.SET_RECOMMEND_REASON:
      return { ...state, recommendReason: action.reason ?? '' };

    case ACTIONS.SET_CALCULATION_PROCESS:
      return { ...state, calculationProcess: action.process ?? '' };

    case ACTIONS.SET_TOTAL_PRICE:
      return { ...state, totalPrice: action.price ?? '' };

    case ACTIONS.SET_PROBLEM_ANSWER:
      return { ...state, problemAnswer: action.answer ?? '' };

    case ACTIONS.PLAY_DIALOGUE:
      return {
        ...state,
        isDialoguePlaying: true,
        dialogueIndex: state.dialogueIndex + 1,
      };

    case ACTIONS.RESET_DIALOGUE:
      return { ...state, isDialoguePlaying: false, dialogueIndex: 0 };

    default:
      return state;
  }
}

const G4Context = createContext(null);

export function G4Provider({ children, initialPageId = 'notices', userContext = {}, flowContext }) {
  const [state, dispatch] = useReducer(g4Reducer, null, () => createInitialState(initialPageId));

  // HCI-CP-08 C8R1：操作同步快照（ref 镜像）。React dispatch 是异步批处理：
  // 提交管线的 flushTraceCollectors() 产生的 TEXT_CHANGE/TEXT_BLUR 收尾事件
  // 经 logOperation dispatch 后，同一同步段内读 state.operations 拿到的仍是
  // 旧渲染闭包——收尾事件静默丢失。logOperation 在 dispatch 前同步写入本 ref
  //（code/time 补齐口径与 reducer 一致），getOperationsSnapshot() 提交链路消费，
  // 保证 flush 与 mark 构造同源不漂移（审查 C8R1 修复）。
  const operationsRef = useRef([]);
  const logOperation = useCallback(operation => {
    const complete = {
      ...operation,
      code: operationsRef.current.length + 1,
      time: operation.time || timestamp(),
    };
    operationsRef.current = [...operationsRef.current, complete];
    dispatch({ type: ACTIONS.LOG_OPERATION, operation: complete });
  }, []);
  const getOperationsSnapshot = useCallback(() => operationsRef.current, []);
  const clearOperationsWithRef = useCallback(() => {
    operationsRef.current = [];
    dispatch({ type: ACTIONS.CLEAR_OPERATIONS });
  }, []);

  // HCI-CP-08：声明式骨架页（逻辑页 2-6）的共享组件 collector 收尾通道。
  // 页面内 FlushBridge 把 AssemblyPageProvider 的 flushCollectors 注册进来；
  // Component 提交管线在组装 mark 前统一调用（缺失时共享文本/地图组件的
  // 提交收尾事件会丢失——CP-05 D1 教训）。legacy 页不注册，行为不变。
  const traceCollectorFlushersRef = useRef(new Set());
  const registerTraceCollectorFlush = useCallback(flush => {
    traceCollectorFlushersRef.current.add(flush);
    return () => {
      traceCollectorFlushersRef.current.delete(flush);
    };
  }, []);
  const flushTraceCollectors = useCallback(() => {
    traceCollectorFlushersRef.current.forEach(flush => {
      flush();
    });
  }, []);

  // HCI-CP-08：L2 页的 blocked 提示（Frame 层校验拦截后写入，footerSlot 显示；
  // legacy 页（仅注意事项）由页面自身管理错误提示，不消费此状态）
  const [validationError, setValidationError] = useState('');

  const navigateToPage = useCallback(
    pageId => dispatch({ type: ACTIONS.NAVIGATE, pageId }),
    [dispatch]
  );
  // logOperation/clearOperations 的实现已前移至 operationsRef 同步快照段
  //（C8R1）：logOperation 同步写 ref 后 dispatch；clearOperations 同步清 ref。
  const clearOperations = clearOperationsWithRef;
  const collectAnswer = useCallback(
    answer => dispatch({ type: ACTIONS.COLLECT_ANSWER, answer }),
    [dispatch]
  );
  const setNoticeConfirmed = useCallback(
    confirmed => dispatch({ type: ACTIONS.SET_NOTICE_CONFIRMED, confirmed }),
    [dispatch]
  );
  const tickNoticeCountdown = useCallback(
    () => dispatch({ type: ACTIONS.TICK_NOTICE_COUNTDOWN }),
    [dispatch]
  );
  const confirmNotice = useCallback(
    confirmed => dispatch({ type: ACTIONS.SET_NOTICE_CONFIRMED, confirmed }),
    [dispatch]
  );
  const toggleFactor = useCallback(
    factor => dispatch({ type: ACTIONS.TOGGLE_FACTOR, factor }),
    [dispatch]
  );
  const setSelectedFactorsBatch = useCallback(
    factors => dispatch({ type: ACTIONS.SET_FACTORS, factors }),
    [dispatch]
  );
  const updateRouteInput = useCallback(
    (routeId, value) => dispatch({ type: ACTIONS.UPDATE_ROUTE_INPUT, payload: { routeId, value } }),
    [dispatch]
  );
  const setSelectedStation = useCallback(
    station => dispatch({ type: ACTIONS.SET_SELECTED_STATION, station }),
    [dispatch]
  );
  const setStationReason = useCallback(
    reason => dispatch({ type: ACTIONS.SET_STATION_REASON, reason }),
    [dispatch]
  );
  const updateSolution = useCallback(
    (solutionId, tasks) =>
      dispatch({ type: ACTIONS.UPDATE_SOLUTION, payload: { solutionId, tasks } }),
    [dispatch]
  );
  const setSolutionTime = useCallback(
    (solutionId, time) =>
      dispatch({ type: ACTIONS.SET_SOLUTION_TIME, payload: { solutionId, time } }),
    [dispatch]
  );
  // HCI-CP-09：时间线方案快照/总用时文本回写（声明式页 8/9 适配层消费）
  const setSolutionPlan = useCallback(
    (solutionId, tasks, relationships) =>
      dispatch({
        type: ACTIONS.SET_SOLUTION_PLAN,
        payload: { solutionId, tasks, relationships },
      }),
    [dispatch]
  );
  const setSolutionInputTime = useCallback(
    (solutionId, time) =>
      dispatch({ type: ACTIONS.SET_SOLUTION_INPUT_TIME, payload: { solutionId, time } }),
    [dispatch]
  );
  const setIsOptimal = useCallback(
    isOptimal => dispatch({ type: ACTIONS.SET_IS_OPTIMAL, isOptimal }),
    [dispatch]
  );
  const toggleTrainSelection = useCallback(
    trainNo => dispatch({ type: ACTIONS.TOGGLE_TRAIN_SELECTION, trainNo }),
    [dispatch]
  );
  // HCI-CP-10：声明式筛选实例（页 10）整组回写
  const setSelectedTrainsBatch = useCallback(
    trains => dispatch({ type: ACTIONS.SET_SELECTED_TRAINS, trains }),
    [dispatch]
  );
  const setRecommendedTrain = useCallback(
    trainNo => dispatch({ type: ACTIONS.SET_RECOMMENDED_TRAIN, trainNo }),
    [dispatch]
  );
  const setRecommendReason = useCallback(
    reason => dispatch({ type: ACTIONS.SET_RECOMMEND_REASON, reason }),
    [dispatch]
  );
  const setCalculationProcess = useCallback(
    process => dispatch({ type: ACTIONS.SET_CALCULATION_PROCESS, process }),
    [dispatch]
  );
  const setTotalPrice = useCallback(
    price => dispatch({ type: ACTIONS.SET_TOTAL_PRICE, price }),
    [dispatch]
  );
  const setProblemAnswer = useCallback(
    answer => dispatch({ type: ACTIONS.SET_PROBLEM_ANSWER, answer }),
    [dispatch]
  );
  const playDialogue = useCallback(() => dispatch({ type: ACTIONS.PLAY_DIALOGUE }), [dispatch]);
  const resetDialogue = useCallback(() => dispatch({ type: ACTIONS.RESET_DIALOGUE }), [dispatch]);

  const subPageNum = useMemo(
    () =>
      parseInt(getPageNumByPageId(state.currentPageId) || String(state.currentPageNum), 10) || 1,
    [state.currentPageId, state.currentPageNum]
  );
  const pageNumber = useMemo(() => {
    const stepIndex = typeof flowContext?.stepIndex === 'number' ? flowContext.stepIndex : 0;
    return encodeCompositePageNum(stepIndex + 1, subPageNum);
  }, [flowContext?.stepIndex, subPageNum]);
  const targetPrefix = useMemo(() => (pageNumber ? `P${pageNumber}_` : ''), [pageNumber]);

  const validateCurrentPage = useCallback(() => {
    switch (state.currentPageId) {
      case 'notices':
        return state.noticeCountdown <= 0 && state.noticeConfirmed;
      case 'problem-identification':
        // HCI-CP-08 缺陷修复（前证据 baseBehaviorEvidence E-A）：旧链路页面级
        // 必答检查经隐藏 next-button 触发，但 Frame 在 validateCurrentPage
        // 放行时直通提交——空答案可跳页（与注意事项第 3 条矛盾）。迁移后
        // 拦截在 Frame 统一生效。
        return String(state.problemAnswer || '').trim().length > 0;
      case 'factor-analysis':
        // 同上（前证据 E-B）：至少选择一项因素。
        return Array.isArray(state.selectedFactors) && state.selectedFactors.length > 0;
      case 'route-analysis': {
        const route1 = state.routeInputs?.route1;
        const route5 = state.routeInputs?.route5;
        return isPositiveNumber(route1) && isPositiveNumber(route5);
      }
      case 'station-recommendation': {
        const reasonFilled = String(state.stationReason || '').trim().length > 0;
        return Boolean(state.selectedStation) && reasonFilled;
      }
      case 'ticket-filter': {
        return state.selectedTrains?.length > 0;
      }
      case 'ticket-pricing': {
        const hasRecommendedTrain = Boolean(state.recommendedTrain);
        const hasRecommendReason = String(state.recommendReason || '').trim().length > 0;
        const hasCalculationProcess = String(state.calculationProcess || '').trim().length > 0;
        const priceText = String(state.totalPrice || '').trim();
        const priceValue = parseInt(priceText, 10);
        const hasValidTotalPrice =
          priceText && !Number.isNaN(priceValue) && priceValue > 0 && Number.isInteger(priceValue);
        return (
          hasRecommendedTrain && hasRecommendReason && hasCalculationProcess && hasValidTotalPrice
        );
      }
      default:
        return true;
    }
  }, [
    state.currentPageId,
    state.noticeCountdown,
    state.noticeConfirmed,
    state.problemAnswer,
    state.selectedFactors,
    state.routeInputs?.route1,
    state.routeInputs?.route5,
    state.selectedStation,
    state.stationReason,
    state.selectedTrains,
    state.recommendedTrain,
    state.recommendReason,
    state.calculationProcess,
    state.totalPrice,
  ]);

  const getCurrentMissingFields = useCallback(() => {
    switch (state.currentPageId) {
      case 'notices': {
        const missing = [];
        if (state.noticeCountdown > 0) missing.push('阅读倒计时未结束');
        if (!state.noticeConfirmed) missing.push('注意事项确认');
        return missing;
      }
      case 'problem-identification': {
        const missing = [];
        if (String(state.problemAnswer || '').trim().length === 0) missing.push('问题输入框');
        return missing;
      }
      case 'factor-analysis': {
        const missing = [];
        if (!state.selectedFactors?.length) missing.push('选中因素');
        return missing;
      }
      case 'route-analysis': {
        const missing = [];
        if (!isPositiveNumber(state.routeInputs?.route1)) missing.push('路线1路程');
        if (!isPositiveNumber(state.routeInputs?.route5)) missing.push('路线5路程');
        return missing;
      }
      case 'station-recommendation': {
        const missing = [];
        if (!state.selectedStation) missing.push('推荐出发站');
        if (String(state.stationReason || '').trim().length === 0) missing.push('推荐理由');
        return missing;
      }
      case 'ticket-filter': {
        const missing = [];
        if (!state.selectedTrains?.length) missing.push('车次选择');
        return missing;
      }
      case 'ticket-pricing': {
        const missing = [];
        if (!state.recommendedTrain) missing.push('推荐车次');
        if (String(state.recommendReason || '').trim().length === 0) missing.push('推荐理由');
        if (String(state.calculationProcess || '').trim().length === 0) missing.push('计算过程');
        const priceText = String(state.totalPrice || '').trim();
        const priceValue = parseInt(priceText, 10);
        if (
          !priceText ||
          Number.isNaN(priceValue) ||
          priceValue <= 0 ||
          !Number.isInteger(priceValue)
        ) {
          missing.push('总票价');
        }
        return missing;
      }
      default:
        return [];
    }
  }, [
    state.currentPageId,
    state.noticeCountdown,
    state.noticeConfirmed,
    state.problemAnswer,
    state.selectedFactors,
    state.routeInputs?.route1,
    state.routeInputs?.route5,
    state.selectedStation,
    state.stationReason,
    state.selectedTrains,
    state.recommendedTrain,
    state.recommendReason,
    state.calculationProcess,
    state.totalPrice,
  ]);

  const value = useMemo(
    () => ({
      state,
      userContext,
      flowContext,
      navigateToPage,
      logOperation,
      collectAnswer,
      clearOperations,
      setNoticeConfirmed,
      confirmNotice,
      tickNoticeCountdown,
      toggleFactor,
      setSelectedFactorsBatch,
      updateRouteInput,
      setSelectedStation,
      setStationReason,
      updateSolution,
      setSolutionTime,
      setSolutionPlan,
      setSolutionInputTime,
      setIsOptimal,
      toggleTrainSelection,
      setSelectedTrainsBatch,
      setRecommendedTrain,
      setRecommendReason,
      setCalculationProcess,
      setTotalPrice,
      setProblemAnswer,
      playDialogue,
      resetDialogue,
      subPageNum,
      pageNumber,
      targetPrefix,
      validateCurrentPage,
      getCurrentMissingFields,
      registerTraceCollectorFlush,
      flushTraceCollectors,
      getOperationsSnapshot,
      validationError,
      setValidationError,
    }),
    [
      state,
      userContext,
      flowContext,
      navigateToPage,
      logOperation,
      collectAnswer,
      clearOperations,
      setNoticeConfirmed,
      confirmNotice,
      tickNoticeCountdown,
      toggleFactor,
      setSelectedFactorsBatch,
      updateRouteInput,
      setSelectedStation,
      setStationReason,
      updateSolution,
      setSolutionTime,
      setSolutionPlan,
      setSolutionInputTime,
      setIsOptimal,
      toggleTrainSelection,
      setSelectedTrainsBatch,
      setRecommendedTrain,
      setRecommendReason,
      setCalculationProcess,
      setTotalPrice,
      setProblemAnswer,
      playDialogue,
      resetDialogue,
      subPageNum,
      pageNumber,
      targetPrefix,
      validateCurrentPage,
      getCurrentMissingFields,
      registerTraceCollectorFlush,
      flushTraceCollectors,
      getOperationsSnapshot,
      validationError,
    ]
  );

  return <G4Context.Provider value={value}>{children}</G4Context.Provider>;
}

export function useG4Context() {
  const context = useContext(G4Context);
  if (!context) {
    throw new Error('useG4Context must be used within G4Provider');
  }
  return context;
}

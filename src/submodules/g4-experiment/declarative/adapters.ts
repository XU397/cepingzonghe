/**
 * g4 声明式骨架适配层值转换（HCI-CP-08；HCI-CP-09 扩展时间线方案实例；
 * HCI-CP-10 扩展车票筛选/计价实例）。
 *
 * 共享组件值（optionId/optionId[]/string/地图快照/时间线方案快照/筛选
 * 快照/计价快照）↔ G4Context 既有 state 字段（旧答案键形态）双向转换：
 * - 回写方向（onValueChange）：共享值 → 旧 state 字段——Component 的
 *   answerList（derivedAnswerSource）与 validateCurrentPage 管线零改动，
 *   answerList 输出与迁移前语义一致；
 * - 恢复方向（离页回页/重挂）：state 字段 → 共享实例值（RestoreSeeder
 *   与 initialText 消费，恢复不是学生操作、零事件）。
 *
 * HCI-CP-09（E1 修复）：时间线编排板发布的结构化快照
 * {placements, relationships} 经本层写入 state.solutions/improvedSolution
 * （tasks=placements）——方案答案自此与画面同源；是否最优单选经声明
 * 选项序派生 boolean。
 *
 * HCI-CP-10：车票筛选条目 itemId=车次号（与旧 state.selectedTrains/
 * recommendedTrain 答案值同源，无转换层）；计价键盘快照
 * {calculationProcess, totalPrice} 整组回写既有 state 字段。
 *
 * C8R2（延续）：选项业务值（factor id/站名）与 optionId 的映射从任务
 * 声明同源派生（调用时读取，不维护第二份字面副本）——声明选项标签
 * 变化时 DOM、事件 metadata 与最终答案一致变化，不静默分叉。
 */
import { getDeclarationPage } from '../declaration';

interface TimelinePlanSnapshotLike {
  placements?: Array<Record<string, unknown>>;
  relationships?: Array<Record<string, unknown>>;
}

interface ConditionFilterSnapshotLike {
  selectedItemIds?: unknown[];
}

interface PricingKeyboardSnapshotLike {
  calculationProcess?: unknown;
  totalPrice?: unknown;
}

const asPlanSnapshot = (value: unknown): TimelinePlanSnapshotLike | null =>
  value && typeof value === 'object' && !Array.isArray(value)
    ? (value as TimelinePlanSnapshotLike)
    : null;

const asFilterSnapshot = (value: unknown): ConditionFilterSnapshotLike | null =>
  value && typeof value === 'object' && !Array.isArray(value)
    ? (value as ConditionFilterSnapshotLike)
    : null;

const asPricingSnapshot = (value: unknown): PricingKeyboardSnapshotLike | null =>
  value && typeof value === 'object' && !Array.isArray(value)
    ? (value as PricingKeyboardSnapshotLike)
    : null;

const asStringList = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];

const instanceOptionsOf = (pageId: string, instanceId: string) =>
  getDeclarationPage(pageId)?.instances.find(
    instance => instance.instanceId === instanceId
  )?.options ?? [];

/** 页 4 因素多选：optionId↔factor 业务 id 从声明 factor_selection 选项顺序派生（factor 业务 id 取 factorOptions 常量序） */
const deriveFactorMaps = () => {
  const options = instanceOptionsOf('factor-analysis', 'inst_factor_selection');
  const idByOption: Record<string, string> = {};
  const optionById: Record<string, string> = {};
  options.forEach((option, index) => {
    const factorId = FACTOR_BUSINESS_IDS[index];
    if (factorId) {
      idByOption[option.optionId] = factorId;
      optionById[factorId] = option.optionId;
    }
  });
  return { idByOption, optionById };
};

/** factor 业务 id 序（factorOptions 常量的 id 序——state.selectedFactors 旧形态的取值域） */
const FACTOR_BUSINESS_IDS = [
  'departure-distance',
  'carriage-count',
  'arrival-distance',
  'arrival-time',
  'remaining-tickets',
  'train-history',
] as const;

/** 页 6 出发站单选：optionId↔站名（旧答案值形态）从声明 station_selection 选项派生 */
const deriveStationMaps = () => {
  const options = instanceOptionsOf('station-recommendation', 'inst_station_selection');
  const nameByOption: Record<string, string> = {};
  const optionByName: Record<string, string> = {};
  options.forEach(option => {
    nameByOption[option.optionId] = option.label;
    optionByName[option.label] = option.optionId;
  });
  return { nameByOption, optionByName };
};

export const stationNameByOption = (optionId: string): string | undefined =>
  deriveStationMaps().nameByOption[optionId];

export const stationOptionByName = (name: string): string | undefined =>
  deriveStationMaps().optionByName[name];

/** 地图里程快照键（routeId）→ G4Context routeInputs 键 */
const MILEAGE_STATE_KEY_BY_ROUTE: Record<string, 'route1' | 'route5'> = {
  route_1: 'route1',
  route_5: 'route5',
};

/** 时间线方案实例 → G4Context solutionId（页 8 双方案/页 9 改进方案） */
const SOLUTION_ID_BY_PLAN_INSTANCE: Record<string, string> = {
  inst_solution_plan_one: 'solution1',
  inst_solution_plan_two: 'solution2',
  inst_improved_plan: 'solution-improved',
};

/** 总用时输入实例 → G4Context solutionId */
const SOLUTION_ID_BY_TIME_INSTANCE: Record<string, string> = {
  inst_solution_one_time: 'solution1',
  inst_solution_two_time: 'solution2',
  inst_improved_time: 'solution-improved',
};

/** 页 9 是否最优单选：optionId ↔ boolean 从声明 inst_plan_optimal 选项序派生（首项=是） */
const deriveOptimalMaps = () => {
  const options = instanceOptionsOf('plan-optimization', 'inst_plan_optimal');
  return {
    booleanByOption: {
      [options[0]?.optionId ?? 'option_a']: true,
      [options[1]?.optionId ?? 'option_b']: false,
    } as Record<string, boolean>,
    optionByBoolean: {
      true: options[0]?.optionId ?? 'option_a',
      false: options[1]?.optionId ?? 'option_b',
    } as Record<string, string>,
  };
};

interface RouteMapSnapshotLike {
  selectedRouteId?: string | null;
  mileages?: Record<string, string>;
}

/**
 * 共享实例值 → G4Context 字段更新描述。
 * 返回 null 表示该实例值不回写答案路径（如页 6 复查地图的查看快照——
 * 仅采集，答案语义在出发站选择/理由实例上）。
 */
export function deriveStatePatchFromInstanceValue(
  pageId: string,
  instanceId: string,
  value: unknown
): Record<string, unknown> | null {
  switch (instanceId) {
    case 'inst_input_question_1':
      return { problemAnswer: typeof value === 'string' ? value : '' };
    case 'inst_factor_selection':
      return {
        selectedFactors: Array.isArray(value)
          ? (value as string[]).map(optionId => deriveFactorMaps().idByOption[optionId] ?? optionId)
          : [],
      };
    case 'inst_station_selection':
      return {
        selectedStation:
          typeof value === 'string' ? (stationNameByOption(value) ?? null) : null,
      };
    case 'inst_station_reason':
      return { stationReason: typeof value === 'string' ? value : '' };
    case 'inst_route_map_analysis': {
      if (!value || typeof value !== 'object') {
        return null;
      }
      const snapshot = value as RouteMapSnapshotLike;
      const patch: Record<string, unknown> = {};
      Object.entries(MILEAGE_STATE_KEY_BY_ROUTE).forEach(([routeId, stateKey]) => {
        const mileage = snapshot.mileages?.[routeId];
        patch[stateKey] = typeof mileage === 'string' ? mileage : '';
      });
      return patch;
    }
    // HCI-CP-09：时间线方案快照 → state.solutions/improvedSolution
    //（E1 修复：放置整组进 context，answerList 与画面同源）
    case 'inst_solution_plan_one':
    case 'inst_solution_plan_two':
    case 'inst_improved_plan': {
      const solutionId = SOLUTION_ID_BY_PLAN_INSTANCE[instanceId];
      const snapshot = asPlanSnapshot(value);
      if (!snapshot) {
        return null;
      }
      return {
        solutionPlan: {
          solutionId,
          tasks: Array.isArray(snapshot.placements) ? snapshot.placements : [],
          relationships: Array.isArray(snapshot.relationships) ? snapshot.relationships : [],
        },
      };
    }
    // 方案总用时输入：保留学生输入原文（AC03 一致性；旧行为的数字
    // 归一在票报告披露），长度沿旧规则截 3 位
    case 'inst_solution_one_time':
    case 'inst_solution_two_time':
    case 'inst_improved_time':
      return {
        solutionInputTime: {
          solutionId: SOLUTION_ID_BY_TIME_INSTANCE[instanceId],
          time: typeof value === 'string' ? value.slice(0, 3) : '',
        },
      };
    // 页 9 是否最优：optionId → boolean（选项序从声明派生）
    case 'inst_plan_optimal': {
      if (typeof value !== 'string' || !value) {
        return { isOptimal: null };
      }
      const derived = deriveOptimalMaps().booleanByOption[value];
      return { isOptimal: typeof derived === 'boolean' ? derived : null };
    }
    // HCI-CP-10：页 10 车票筛选多选——selectedItemIds（车次号数组）→
    // state.selectedTrains（旧答案值形态同源，无转换）
    case 'inst_page10_filter': {
      const snapshot = asFilterSnapshot(value);
      if (!snapshot) {
        return null;
      }
      return { selectedTrains: asStringList(snapshot.selectedItemIds) };
    }
    // 页 11 推荐车次单选——数组至多一项，空数组=未选择
    case 'inst_page11_filter': {
      const snapshot = asFilterSnapshot(value);
      if (!snapshot) {
        return null;
      }
      const selected = asStringList(snapshot.selectedItemIds);
      return { recommendedTrain: selected.length > 0 ? selected[0] : null };
    }
    case 'inst_page11_recommend_reason':
      return { recommendReason: typeof value === 'string' ? value : '' };
    // 页 11 计价键盘快照——计算过程与总票价整组回写既有 state 字段
    case 'inst_page11_pricing': {
      const snapshot = asPricingSnapshot(value);
      if (!snapshot) {
        return null;
      }
      return {
        pricingSnapshot: {
          calculationProcess:
            typeof snapshot.calculationProcess === 'string' ? snapshot.calculationProcess : '',
          totalPrice: typeof snapshot.totalPrice === 'string' ? snapshot.totalPrice : '',
        },
      };
    }
    default:
      return null;
  }
}

/**
 * G4Context state 字段 → 共享实例值（恢复方向）。
 * 返回 undefined 表示无可恢复值（实例保持默认初始态）。
 */
export function restoreInstanceValueFromState(
  pageId: string,
  instanceId: string,
  state: Record<string, unknown>
): unknown {
  const routeInputs = (state.routeInputs as Record<string, string> | undefined) || {};
  switch (instanceId) {
    case 'inst_input_question_1': {
      const text = String(state.problemAnswer ?? '');
      return text.length > 0 ? text : undefined;
    }
    case 'inst_factor_selection': {
      const factors = state.selectedFactors;
      if (!Array.isArray(factors) || factors.length === 0) {
        return undefined;
      }
      return factors.map(factorId => deriveFactorMaps().optionById[factorId] ?? factorId);
    }
    case 'inst_station_selection': {
      const station = state.selectedStation;
      if (typeof station !== 'string' || !station) return undefined;
      const optionId = stationOptionByName(station);
      return optionId || undefined;
    }
    case 'inst_station_reason': {
      const text = String(state.stationReason ?? '');
      return text.length > 0 ? text : undefined;
    }
    case 'inst_route_map_analysis': {
      const mileages: Record<string, string> = {};
      let hasAny = false;
      Object.entries(MILEAGE_STATE_KEY_BY_ROUTE).forEach(([routeId, stateKey]) => {
        const value = routeInputs[stateKey];
        if (typeof value === 'string' && value.length > 0) {
          mileages[routeId] = value;
          hasAny = true;
        }
      });
      // 旧页面行为：每次进入页面初始选中第一条路线（selectedRouteId 不恢复）
      return hasAny
        ? { selectedRouteId: null, mileages: { ...mileages } }
        : undefined;
    }
    // HCI-CP-09：时间线方案恢复——context 中的 placements/relationships
    // 回填为共享实例值（编排板经 initialPlacements 消费，恢复零事件）
    case 'inst_solution_plan_one':
    case 'inst_solution_plan_two': {
      const solution =
        (state.solutions as Record<string, { tasks?: unknown[]; relationships?: unknown[] }> | undefined)?.[
          SOLUTION_ID_BY_PLAN_INSTANCE[instanceId]
        ];
      if (!solution || !Array.isArray(solution.tasks) || solution.tasks.length === 0) {
        return undefined;
      }
      return {
        placements: solution.tasks,
        relationships: Array.isArray(solution.relationships) ? solution.relationships : [],
      };
    }
    case 'inst_improved_plan': {
      const improved = state.improvedSolution as
        | { tasks?: unknown[]; relationships?: unknown[] }
        | null
        | undefined;
      if (!improved || !Array.isArray(improved.tasks) || improved.tasks.length === 0) {
        return undefined;
      }
      return {
        placements: improved.tasks,
        relationships: Array.isArray(improved.relationships) ? improved.relationships : [],
      };
    }
    // 总用时输入恢复（initialText 路径）
    case 'inst_solution_one_time':
    case 'inst_solution_two_time': {
      const solution = (
        state.solutions as Record<string, { userInputTime?: unknown }> | undefined
      )?.[SOLUTION_ID_BY_TIME_INSTANCE[instanceId]];
      const time = solution?.userInputTime;
      return typeof time === 'string' && time.length > 0 ? time : undefined;
    }
    case 'inst_improved_time': {
      const time = (state.improvedSolution as { userInputTime?: unknown } | null | undefined)
        ?.userInputTime;
      return typeof time === 'string' && time.length > 0 ? time : undefined;
    }
    // 页 9 是否最优恢复（受控读取，选项序从声明派生）
    case 'inst_plan_optimal': {
      const isOptimal = state.isOptimal;
      if (typeof isOptimal !== 'boolean') return undefined;
      return deriveOptimalMaps().optionByBoolean[String(isOptimal)];
    }
    // HCI-CP-10：页 10/11 车票筛选与页 11 计价恢复（重挂三一致路径）
    case 'inst_page10_filter': {
      const trains = state.selectedTrains;
      const selected = Array.isArray(trains) ? asStringList(trains) : [];
      return selected.length > 0 ? { selectedItemIds: [...selected] } : undefined;
    }
    case 'inst_page11_filter': {
      const recommended = state.recommendedTrain;
      return typeof recommended === 'string' && recommended
        ? { selectedItemIds: [recommended] }
        : undefined;
    }
    case 'inst_page11_recommend_reason': {
      const text = String(state.recommendReason ?? '');
      return text.length > 0 ? text : undefined;
    }
    case 'inst_page11_pricing': {
      const calculationProcess = String(state.calculationProcess ?? '');
      const totalPrice = String(state.totalPrice ?? '');
      if (calculationProcess.length === 0 && totalPrice.length === 0) {
        return undefined;
      }
      return { calculationProcess, totalPrice };
    }
    default:
      return undefined;
  }
}

export default {
  deriveStatePatchFromInstanceValue,
  restoreInstanceValueFromState,
  stationNameByOption,
  stationOptionByName,
};

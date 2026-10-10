/**
 * g4 声明式骨架适配层值转换（HCI-CP-08）。
 *
 * 共享组件值（optionId/optionId[]/string/地图快照）↔ G4Context 既有
 * state 字段（旧答案键形态）双向转换：
 * - 回写方向（onValueChange）：共享值 → 旧 state 字段——Component 的
 *   answerList（derivedAnswerSource）与 validateCurrentPage 管线零改动，
 *   answerList 输出与迁移前语义一致；
 * - 恢复方向（离页回页/重挂）：state 字段 → 共享实例值（RestoreSeeder
 *   与 initialText 消费，恢复不是学生操作、零事件）。
 */

/** 页 4 因素多选：声明 optionId（option_a..f）↔ factor 业务 id（state.selectedFactors 旧形态） */
const FACTOR_ID_BY_OPTION: Record<string, string> = {
  option_a: 'departure-distance',
  option_b: 'carriage-count',
  option_c: 'arrival-distance',
  option_d: 'arrival-time',
  option_e: 'remaining-tickets',
  option_f: 'train-history',
};

const FACTOR_OPTION_BY_ID: Record<string, string> = Object.fromEntries(
  Object.entries(FACTOR_ID_BY_OPTION).map(([optionId, factorId]) => [factorId, optionId])
);

/** 页 6 出发站单选：声明 optionId（option_a/b）↔ 站名（旧答案值形态） */
export const STATION_OPTION_BY_NAME: Record<string, string> = {
  南充北站: 'option_a',
  南充站: 'option_b',
};

export const STATION_NAME_BY_OPTION: Record<string, string> = {
  option_a: '南充北站',
  option_b: '南充站',
};

/** 地图里程快照键（routeId）→ G4Context routeInputs 键 */
const MILEAGE_STATE_KEY_BY_ROUTE: Record<string, 'route1' | 'route5'> = {
  route_1: 'route1',
  route_5: 'route5',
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
          ? (value as string[]).map(optionId => FACTOR_ID_BY_OPTION[optionId] ?? optionId)
          : [],
      };
    case 'inst_station_selection':
      return {
        selectedStation:
          typeof value === 'string' ? (STATION_NAME_BY_OPTION[value] ?? null) : null,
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
      return factors.map(factorId => FACTOR_OPTION_BY_ID[factorId] ?? factorId);
    }
    case 'inst_station_selection': {
      const station = state.selectedStation;
      if (typeof station !== 'string' || !station) return undefined;
      const optionId = STATION_OPTION_BY_NAME[station];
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
    default:
      return undefined;
  }
}

export default {
  deriveStatePatchFromInstanceValue,
  restoreInstanceValueFromState,
  STATION_OPTION_BY_NAME,
  STATION_NAME_BY_OPTION,
};

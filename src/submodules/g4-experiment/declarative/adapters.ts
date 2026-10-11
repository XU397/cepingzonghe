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
 *
 * C8R2：选项业务值（factor id/站名）与 optionId 的映射**从任务声明同源
 * 派生**（调用时读取，不在本文件维护第二份字面副本）——声明选项标签
 * 变化时 DOM、事件 metadata 与最终答案一致变化，不静默分叉。
 */
import { getDeclarationPage } from '../declaration';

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

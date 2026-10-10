import type { ExperimentModel } from '@shared/experiment/types';
import bunFermentationModel from './bunFermentationModel.tsx';

/**
 * 蒸馒头任务模型目录：声明中的 experimentModel.modelId 在此解析为
 * 任务侧实现（参数定义/计算/结果渲染）。未知 modelId 显式失败，
 * 不静默回落到其他模型（HCI-CP-02 接入约定；不串用 banana/蜂蜜模型）。
 */
export const G7_BUN_EXPERIMENT_MODELS: Record<string, ExperimentModel> = {
  [bunFermentationModel.modelId]: bunFermentationModel,
};

export function resolveExperimentModel(modelId: string): ExperimentModel {
  const model = G7_BUN_EXPERIMENT_MODELS[modelId];
  if (!model) {
    throw new Error(
      `[g7-experiment] 未知实验模型 "${modelId}"：任务模型目录未登记该 modelId`
    );
  }
  return model;
}

export { default as bunFermentationModel } from './bunFermentationModel.tsx';
export {
  RUN_ANIMATION_MS,
  INITIAL_VOLUME_ML,
  CYLINDER_MAX_VOLUME_ML,
  TEMPERATURES,
  VOLUME_DATA,
} from './bunFermentationModel.tsx';

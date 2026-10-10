import type { ExperimentModel } from '@shared/experiment/types';
import kettleHeatingModel from './kettleHeatingModel.tsx';
import rampSlideModel from './rampSlideModel.tsx';

/**
 * 实验代表页的任务模型目录：声明中的 experimentModel.modelId 在此解析为
 * 任务侧实现（参数定义/计算/结果渲染）。未知 modelId 必须显式失败，
 * 不得静默回落到其他模型。
 */
export const EXPERIMENT_MODELS: Record<string, ExperimentModel> = {
  [kettleHeatingModel.modelId]: kettleHeatingModel,
  [rampSlideModel.modelId]: rampSlideModel,
};

export function resolveExperimentModel(modelId: string): ExperimentModel {
  const model = EXPERIMENT_MODELS[modelId];
  if (!model) {
    throw new Error(
      `[hci-experiment-representative] 未知实验模型 "${modelId}"：任务模型目录未登记该 modelId`
    );
  }
  return model;
}

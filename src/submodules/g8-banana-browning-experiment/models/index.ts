import type { ExperimentModel } from '@shared/experiment/types';
import bananaBrowningModel from './bananaBrowningModel.tsx';

/**
 * banana 任务模型目录：声明中的 experimentModel.modelId 在此解析为
 * 任务侧实现（参数定义/计算/结果渲染）。未知 modelId 显式失败，
 * 不静默回落到其他模型（HCI-CP-02 接入约定）。
 */
export const BANANA_EXPERIMENT_MODELS: Record<string, ExperimentModel> = {
  [bananaBrowningModel.modelId]: bananaBrowningModel,
};

export function resolveExperimentModel(modelId: string): ExperimentModel {
  const model = BANANA_EXPERIMENT_MODELS[modelId];
  if (!model) {
    throw new Error(
      `[g8-banana-browning-experiment] 未知实验模型 "${modelId}"：任务模型目录未登记该 modelId`
    );
  }
  return model;
}

export { default as bananaBrowningModel } from './bananaBrowningModel.tsx';

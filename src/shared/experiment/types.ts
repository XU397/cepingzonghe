import type { ReactNode } from 'react';

/**
 * HCI 共享实验流程的任务模型接入接口（HCI-CP-02）。
 *
 * 边界（票据 AC01）：
 * - 任务侧通过本接口提供参数定义、计算与结果渲染（task-provided）；
 * - 共享流程（DeclarativeExperimentPanel）只编排"修改参数 → 运行 →
 *   比较结果 → 重置"的操作与 L2 采集，不复制任务计算模型；
 * - 本文件不创建万能实验引擎：没有参数域之外的通用计算或通用结果画面。
 */

/** 离散参数域（档位/选项） */
export interface DiscreteParamDomain {
  kind: 'discrete';
  options: Array<{ value: string; label: string }>;
}

/** 连续区间参数域（步进调节，含上下界钳制） */
export interface RangeParamDomain {
  kind: 'range';
  min: number;
  max: number;
  step: number;
  unit?: string;
}

export type ExperimentParamDomain = DiscreteParamDomain | RangeParamDomain;

export interface ExperimentParamDefinition {
  /** 稳定参数 ID（SET_EXP_PARAM value.param_id） */
  paramId: string;
  /** 参数名（SET_EXP_PARAM value.param_name；param_snapshot 键） */
  paramName: string;
  /** 展示标签（任务内容） */
  label: string;
  domain: ExperimentParamDomain;
  initialValue: string | number;
}

/** 一次实验运行记录：与 EXECUTE_EXP 事件一一对应 */
export interface ExperimentRunRecord {
  /** 运行编号（= EXECUTE_EXP metadata.run_seq，实例内从 1 递增） */
  runIndex: number;
  /** 运行 ID（= EXECUTE_EXP value.exp_run_id，实例内唯一） */
  expRunId: string;
  /** 本次运行实际使用的参数（paramName → 取值） */
  params: Record<string, unknown>;
  /** 任务 compute 的实际结果快照（= EXECUTE_EXP metadata.result_snapshot） */
  result: Record<string, unknown>;
}

/** 任务结果渲染上下文：比较结果所需的最小状态 */
export interface ExperimentResultRenderContext {
  /** 当前参数取值（未运行时的初始呈现也使用） */
  params: Record<string, unknown>;
  /** 最近一次运行（null = 尚未运行） */
  current: ExperimentRunRecord | null;
  /** 上一次运行（null = 无对比对象） */
  previous: ExperimentRunRecord | null;
  /** 实例累计运行次数（重置清零） */
  runCount: number;
}

/** 任务实验模型（task-provided） */
export interface ExperimentModel {
  modelId: string;
  modelVersion: string;
  displayName: string;
  params: ExperimentParamDefinition[];
  /** 任务提供的计算：参数取值 → 实际结果快照（应为纯函数） */
  compute(paramValues: Record<string, unknown>): Record<string, unknown>;
  /** 任务提供的结果画面渲染 */
  renderResult(context: ExperimentResultRenderContext): ReactNode;
}

import React from 'react';
import type { ExperimentModel } from '@shared/experiment/types';
import { calculateFallTime } from '../components/physicsModel';
import HoneyViscosity3DResult from '../components/HoneyViscosity3DResult';
import type { HoneyBeakerVisual } from '../components/HoneyViscosityResultDom';

/**
 * 蜂蜜黏度专属实验模型（HCI-CP-06 迁移）。
 *
 * 参数域、落球时间表与量筒画面均取自本任务原有实现
 * （g7-honey IntegratedExperimentPanel + physicsModel 的
 * WATER_CONTENT_OPTIONS/TEMPERATURE_OPTIONS/FALL_TIME_DATA 基线），
 * 仅把"操作编排与 L2 采集"交给共享实验流程
 * （DeclarativeExperimentPanel + createExperimentEventCollector）：
 * - SET_EXP_PARAM param_id=exp_param_temperature / param_name=温度
 *   （与迁移前页面 handleTemperatureChange 的采集一致）；
 * - EXECUTE_EXP metadata.result_snapshot = compute 输出
 *   { water_content_options, temperature, fall_times }（与迁移前
 *   handleExperimentComplete 的 metadata 载荷同构）；
 * - expRunId 前缀 honey_viscosity（实例 instanceId），共享约定形态
 *   honey_viscosity_exp_run_N（迁移前为页面拼接的 `25C_run` 形态，
 *   迁移后统一为共享实例前缀——实例归属语义增强）。
 *
 * 呈现说明：结果画面由 HoneyViscosity3DResult 承担（3D 落球实验室
 * 呈现；原 DOM 四量筒结果为加载占位与全部失败回退——自本模型原样
 * 提取到 components/HoneyViscosityResultDom.tsx，不维护第二份）。
 * 时间轴由 current.expRunId 驱动；旋转/俯仰为本地视图状态，不进入
 * 采集。未运行（含重置后）仍只呈现初始零结果（时间框 0.0、小球在
 * 顶部），调整温度不点"计时开始"不推算结果；运行后呈现该次运行
 * 快照，读数在该次运行最长下落时间后统一显示；锁定窗口仍由蜂蜜
 * 接入层的 ExperimentSlotWithFallLock 承担（时长=该次运行最长下落
 * 时间），重置语义（preserveParamsOnReset）不变。
 */

export const WATER_CONTENT_OPTIONS = [15, 17, 19, 21];
export const TEMPERATURE_OPTIONS = [25, 30, 35, 40, 45];

interface HoneyRunResult {
  water_content_options: number[];
  temperature: number;
  fall_times: number[];
}

const buildFallResult = (temperature: number): HoneyRunResult => ({
  water_content_options: [...WATER_CONTENT_OPTIONS],
  temperature,
  fall_times: WATER_CONTENT_OPTIONS.map(waterContent => calculateFallTime(waterContent, temperature)),
});

const honeyViscosityModel: ExperimentModel = {
  modelId: 'model.honey-viscosity',
  modelVersion: '1.0.0',
  displayName: '蜂蜜黏度模拟实验',
  params: [
    {
      paramId: 'exp_param_temperature',
      paramName: '温度',
      label: '温度',
      domain: { kind: 'range', min: 25, max: 45, step: 5, unit: '℃' },
      initialValue: 25,
    },
  ],
  compute: values => {
    const temperature = Number(values['温度']);
    return buildFallResult(TEMPERATURE_OPTIONS.includes(temperature) ? temperature : TEMPERATURE_OPTIONS[0]);
  },
  renderResult: ({ params, current }) => {
    // 未运行（含重置后）只呈现零结果：时间框 0.0、小球在量筒顶部；
    // 运行后呈现该次运行快照（不按当前参数即时推算——F2 纪律）。
    // 结果画面（3D/原 DOM 回退、落球时间轴、视角）由
    // HoneyViscosity3DResult 承担，本模型只做呈现数据接线。
    void params;
    const result = current?.result as HoneyRunResult | undefined;
    const beakers: HoneyBeakerVisual[] = result
      ? result.water_content_options.map((waterContent, index) => ({
          waterContent,
          fallTime: result.fall_times[index] ?? 0,
        }))
      : WATER_CONTENT_OPTIONS.map(waterContent => ({ waterContent, fallTime: 0 }));
    // 恒温环境标签取该次运行温度（未运行=初始档），不按当前参数即时推算
    const temperature = result?.temperature ?? TEMPERATURE_OPTIONS[0];

    return (
      <HoneyViscosity3DResult current={current} beakers={beakers} temperature={temperature} />
    );
  },
};

export default honeyViscosityModel;

import React from 'react';
import type { ExperimentModel } from '@shared/experiment/types';

/**
 * 任务模型二：斜面小车下滑（HCI-CP-02 代表页）。
 *
 * 与模型一参数域、计算与画面形态均不同，验证共享流程的复用边界：
 * - 参数：斜面角度（区间 10–40° 步进 10）+ 小车质量（区间 50–250g 步进 50）；
 * - 计算：忽略摩擦的教学近似——加速度 a = g·sin(θ)，
 *   滑行距离 s = a·t²/2（t=2s 固定观察时长），末速 v = a·t；
 * - 结果画面：距离条 + 当前/上次对比（比较结果由任务呈现）。
 */
const GRAVITY = 9.8;
const OBSERVE_SECONDS = 2;

const round1 = (value: number) => Math.round(value * 10) / 10;

const rampSlideModel: ExperimentModel = {
  modelId: 'model.ramp-slide',
  modelVersion: '1.0.0',
  displayName: '斜面小车下滑',
  params: [
    {
      paramId: 'exp_param_angle',
      paramName: 'angle',
      label: '斜面角度',
      domain: { kind: 'range', min: 10, max: 40, step: 10, unit: '°' },
      initialValue: 20,
    },
    {
      paramId: 'exp_param_mass',
      paramName: 'mass',
      label: '小车质量',
      domain: { kind: 'range', min: 50, max: 250, step: 50, unit: 'g' },
      initialValue: 100,
    },
  ],
  compute: values => {
    const angle = Number(values.angle);
    const acceleration = GRAVITY * Math.sin((angle * Math.PI) / 180);
    return {
      acceleration_ms2: round1(acceleration),
      distance_cm: round1((acceleration * OBSERVE_SECONDS ** 2) / 2) * 100,
      final_velocity_ms: round1(acceleration * OBSERVE_SECONDS),
    };
  },
  renderResult: ({ params, current, previous, runCount }) => (
    <div data-testid="ramp-result-panel">
      <h4>实验二结果（共运行 {runCount} 次）</h4>
      {current ? (
        <div>
          <div
            data-testid="ramp-distance-bar"
            style={{
              width: `${Math.min(100, Number(current.result.distance_cm) / 3)}px`,
              height: '12px',
              background: '#0f766e',
            }}
          />
          <p data-testid="ramp-current-line">
            第 {current.runIndex} 次：角度 {String(current.params.angle)}° / 质量{' '}
            {String(current.params.mass)}g → 滑行 {current.result.distance_cm}cm，末速{' '}
            {current.result.final_velocity_ms}m/s
          </p>
          <p data-testid="ramp-previous-line">
            {previous
              ? `上次（第 ${previous.runIndex} 次）滑行 ${previous.result.distance_cm}cm`
              : '尚无对比'}
          </p>
        </div>
      ) : (
        <p data-testid="ramp-idle">
          尚未运行：当前参数 角度 {String(params.angle)}° / 质量 {String(params.mass)}g。
        </p>
      )}
    </div>
  ),
};

export default rampSlideModel;

import React from 'react';
import type { ExperimentModel } from '@shared/experiment/types';

/**
 * 任务模型一：电热水壶加热（HCI-CP-02 代表页）。
 *
 * 任务侧提供参数定义、计算与结果画面（task-provided）：
 * - 参数：加热档位（离散 800W/1500W）+ 水量（区间 200–1000ml 步进 200）；
 * - 计算：Q = c·m·ΔT（c=4.2 J/(g·℃)，ΔT=80℃），
 *   烧开时间 = Q / 功率，能耗 = Q / 3600（Wh，保留两位）；
 * - 结果画面：当前 vs 上一次运行的对比表（比较结果由任务呈现）。
 */
const SPECIFIC_HEAT = 4.2;
const TEMPERATURE_RISE = 80;

const formatEnergy = (energyWh: number) => Math.round(energyWh * 100) / 100;

const kettleHeatingModel: ExperimentModel = {
  modelId: 'model.kettle-heating',
  modelVersion: '1.0.0',
  displayName: '电热水壶加热',
  params: [
    {
      paramId: 'exp_param_power',
      paramName: 'power',
      label: '加热档位',
      domain: {
        kind: 'discrete',
        options: [
          { value: '800', label: '800W 低档' },
          { value: '1500', label: '1500W 高档' },
        ],
      },
      initialValue: '800',
    },
    {
      paramId: 'exp_param_volume',
      paramName: 'volume',
      label: '水量',
      domain: { kind: 'range', min: 200, max: 1000, step: 200, unit: 'ml' },
      initialValue: 400,
    },
  ],
  compute: values => {
    const power = Number(values.power);
    const volume = Number(values.volume);
    const energyJ = volume * SPECIFIC_HEAT * TEMPERATURE_RISE;
    return {
      time_to_boil_seconds: Math.round(energyJ / power),
      energy_wh: formatEnergy(energyJ / 3600),
    };
  },
  renderResult: ({ params, current, previous, runCount }) => (
    <div data-testid="kettle-result-panel">
      <h4>实验一结果（共运行 {runCount} 次）</h4>
      {current ? (
        <table data-testid="kettle-compare-table">
          <thead>
            <tr>
              <th>对比</th>
              <th>档位</th>
              <th>水量</th>
              <th>烧开时间</th>
              <th>能耗</th>
            </tr>
          </thead>
          <tbody>
            <tr data-testid="kettle-current-row">
              <td>第 {current.runIndex} 次（本次）</td>
              <td>{String(current.params.power)}W</td>
              <td>{String(current.params.volume)}ml</td>
              <td>{current.result.time_to_boil_seconds}s</td>
              <td>{current.result.energy_wh}Wh</td>
            </tr>
            <tr data-testid="kettle-previous-row">
              <td>{previous ? `第 ${previous.runIndex} 次（上次）` : '（尚无对比）'}</td>
              <td>{previous ? `${String(previous.params.power)}W` : '-'}</td>
              <td>{previous ? `${String(previous.params.volume)}ml` : '-'}</td>
              <td>{previous ? `${previous.result.time_to_boil_seconds}s` : '-'}</td>
              <td>{previous ? `${previous.result.energy_wh}Wh` : '-'}</td>
            </tr>
          </tbody>
        </table>
      ) : (
        <p data-testid="kettle-idle">
          尚未运行：当前参数 档位 {String(params.power)}W / 水量 {String(params.volume)}ml。
          点击"开始实验"后呈现结果。
        </p>
      )}
    </div>
  ),
};

export default kettleHeatingModel;

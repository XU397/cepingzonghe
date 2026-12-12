import React from 'react';
import type { ExperimentModel } from '@shared/experiment/types';
import bananaStyles from '../components/SimulationPanel.module.css';
import BananaBrowning3DResult from '../components/BananaBrowning3DResult';
import type { BrowningResultRow } from '../components/BananaConditionCards';
import bananaData, { buildSimulationResults } from './bananaData';

/**
 * 香蕉变黑专属实验模型（HCI-CP-05 迁移）。
 *
 * 参数域、结果表与香蕉画面均取自本任务原有实现（g8-banana
 * SimulationPanel 的 DAYS/CONDITIONS/RESULT_TABLE 基线），仅把
 * "操作编排与 L2 采集"交给共享实验流程
 * （DeclarativeExperimentPanel + createExperimentEventCollector）：
 * - SET_EXP_PARAM param_id=exp_param_days / param_name=days（与迁移前一致）；
 * - EXECUTE_EXP metadata.result_snapshot = compute 输出
 *   { day, results }（与迁移前 handleStart 的 resultSnapshot 同构）；
 * - expRunId 前缀 banana_browning（实例 instanceId），与迁移前
 *   banana_browning_exp_run_N 语义一致。
 *
 * 呈现说明：结果画面由 BananaBrowning3DResult 承担（3D 实验室呈现，
 * SVG 与 3D 共用同一套观察帧；时间轴由 current.expRunId 驱动，
 * 旋转/俯仰/时钟/昼夜为本地视图状态，不进入采集）。未运行（含重置后）
 * 仍只呈现初始零结果，调整天数不点"开始实验"不推算结果；运行后呈现
 * 该次运行快照，不按当前参数即时推算。
 */

const bananaBrowningModel: ExperimentModel = {
  modelId: 'model.banana-browning',
  modelVersion: '1.0.0',
  displayName: '香蕉变黑模拟实验',
  ...bananaData,
  renderResult: ({ params, current, runCount }) => {
    // C2R1-F2：未运行（含重置后）只呈现初始零结果——旧面板 displayedResults
    // 初始为 RESULT_TABLE[0]（全 0），调整天数不点"开始实验"不推算结果；
    // 运行后呈现该次运行快照（current.result），不按当前参数即时推算。
    // 结果画面（3D/SVG 回退、时间轴、视角）由 BananaBrowning3DResult 承担，
    // 本模型只做接线：banana-browning-result / banana-run-count 语义不变。
    void params;
    const runResult = current?.result as { day?: number; results?: BrowningResultRow[] } | undefined;
    const snapshot = {
      day: runResult?.day ?? 0,
      results: runResult?.results ?? buildSimulationResults(0),
    };

    return (
      <div data-testid="banana-browning-result">
        {runCount > 0 && (
          <p className={bananaStyles.resultRunCount} data-testid="banana-run-count">
            已运行 {runCount} 次
          </p>
        )}
        <BananaBrowning3DResult current={current} snapshot={snapshot} />
      </div>
    );
  },
};

export default bananaBrowningModel;

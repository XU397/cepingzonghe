import React, { useEffect, useState } from 'react';
import type { ExperimentModel } from '@shared/experiment/types';
import panelStyles from '../styles/ExperimentPanel.module.css';

/**
 * 蒸馒头发酵专属实验模型（HCI-CP-07 迁移）。
 *
 * 参数域、五恒温箱量筒体积表与呈现均取自本任务原有实现
 * （src/utils/simulationData.js 的 simulationTableData 基线：
 * initialVolume 70ml、20-40°C 五档、1-8 小时逐档体积表），
 * 仅把"操作编排与 L2 采集"交给共享实验流程
 * （DeclarativeExperimentPanel + createExperimentEventCollector）：
 * - SET_EXP_PARAM param_id=exp_param_fermentation_time /
 *   param_name=发酵时长（迁移前 time_selector adjust_time 的参数语义）；
 * - EXECUTE_EXP metadata.result_snapshot = compute 输出
 *   { fermentation_time, temperatures, volumes }（与迁移前
 *   simulation_run_result 的 Results 载荷同构：每温度一体积）；
 * - expRunId 前缀 bun_fermentation（实例 instanceId），共享约定形态
 *   bun_fermentation_exp_run_N（迁移前 Run_ID 为页面 ID 拼接
 *   `run_Page_14_...` 形态，两真实页各含自身 PageId、跨页不重复【复审负对照证实；主控订正原「可重复」误述】，迁移后统一为实例前缀+运行序号）。
 *
 * 呈现说明（迁移前 InteractiveSimulationEnvironment + MeasuringCylinder）：
 * 一次运行 = 五量筒面团高度按各自目标体积以 CSS 过渡（1.5s）膨胀，
 * 计时/调整/重置在动画窗口（1500ms）内全部禁用（重置不豁免——原
 * isTiming 语义，与蜂蜜同款锁窗）；体积读数即时显示目标值。未运行/
 * 重置后呈现零态（全部 70ml 初始高度）。连续运行按运行身份重挂呈现
 * 子树（CP-06 C6R3 先例：上一轮动画/读数不残留，CSS 过渡按新运行
 * 重播）。
 */

export const INITIAL_VOLUME_ML = 70;
export const CYLINDER_MAX_VOLUME_ML = 250;
/** 迁移前 simulationTableData.volumeData 原值逐格迁移（时间→温度→体积 ml） */
export const VOLUME_DATA: Record<number, Record<number, number>> = {
  0: { 20: 70, 25: 70, 30: 70, 35: 70, 40: 70 },
  1: { 20: 70, 25: 70, 30: 70, 35: 70, 40: 70 },
  2: { 20: 70, 25: 82, 30: 80, 35: 75, 40: 70 },
  3: { 20: 75, 25: 105, 30: 98, 35: 95, 40: 70 },
  4: { 20: 85, 25: 110, 30: 112, 35: 105, 40: 72 },
  5: { 20: 92, 25: 115, 30: 118, 35: 112, 40: 74 },
  6: { 20: 105, 25: 120, 30: 122, 35: 115, 40: 74 },
  7: { 20: 110, 25: 120, 30: 123, 35: 120, 40: 74 },
  8: { 20: 115, 25: 123, 30: 125, 35: 122, 40: 74 },
};
export const TEMPERATURES = [20, 25, 30, 35, 40];
export const TIME_MIN_HOURS = 1;
export const TIME_MAX_HOURS = 8;
/** 迁移前 ANIMATION_DURATION（MeasuringCylinder transition 1.5s） */
export const RUN_ANIMATION_MS = 1500;

interface BunRunResult {
  fermentation_time: number;
  temperatures: number[];
  volumes: Record<string, number>;
}

const buildRunResult = (hours: number): BunRunResult => {
  const timeKey = Math.min(TIME_MAX_HOURS, Math.max(TIME_MIN_HOURS, Math.round(hours)));
  const table = VOLUME_DATA[timeKey] || VOLUME_DATA[TIME_MIN_HOURS];
  const volumes: Record<string, number> = {};
  TEMPERATURES.forEach(temp => {
    volumes[String(temp)] = table[temp] ?? INITIAL_VOLUME_ML;
  });
  return { fermentation_time: timeKey, temperatures: [...TEMPERATURES], volumes };
};

interface CylinderVisual {
  temperature: number;
  volume: number;
}

/**
 * 单量筒（C7R8：动画从起始高度真实过渡到目标高度）。
 *
 * key 重挂（runKey=expRunId，C6R3 先例）后组件是全新实例：首渲染
 * height=startHeightPercent（上一运行或初始 70ml 的高度），下一帧
 * （rAF）切换到目标高度——CSS transition（1.5s）从起始态开始播放，
 * 面团"膨胀"可观察（此前 key 重挂直接渲染最终高度，transition 无
 * 起始态不发生）。
 */
const MeasuringCylinder: React.FC<
  CylinderVisual & { animating: boolean; startHeightPercent: number }
> = ({ temperature, volume, animating, startHeightPercent }) => {
  // 取整：70/250*100 的浮点尾差（28.000000000000004）会让高度值不稳定
  const targetHeightPercent = Math.round(
    Math.min(100, (Math.max(0, volume) / CYLINDER_MAX_VOLUME_ML) * 100)
  );
  const [heightPercent, setHeightPercent] = useState(startHeightPercent);

  useEffect(() => {
    if (!animating) {
      setHeightPercent(targetHeightPercent);
      return;
    }
    // 起始态先上屏，下一帧切目标高度触发 transition（渐变动画）
    setHeightPercent(startHeightPercent);
    const raf = requestAnimationFrame(() => {
      setHeightPercent(targetHeightPercent);
    });
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetHeightPercent, startHeightPercent]);

  return (
    <div className={panelStyles.cylinderContainer}>
      <div className={panelStyles.temperatureLabel}>{temperature}°C</div>
      <div className={panelStyles.cylinderVisual}>
        <div className={panelStyles.cylinderMarkings}>
          {[0, 1, 2, 3, 4].map(i => (
            <div
              key={i}
              className={panelStyles.markingLine}
              style={{ bottom: `${(i + 1) * (100 / 5)}%` }}
            />
          ))}
        </div>
        {/* 面团高度=体积/250 占比；运行时 CSS 过渡 1.5s（原 doughVisual 行为） */}
        <div
          className={`${panelStyles.doughVisual} ${animating ? panelStyles.doughRising : panelStyles.doughIdle}`}
          style={{ height: `${heightPercent}%` }}
          data-testid={`bun-cylinder-dough-${temperature}`}
        />
      </div>
      <div className={panelStyles.volumeReading} data-testid={`bun-cylinder-volume-${temperature}`}>
        {volume.toFixed(1)} ml
      </div>
    </div>
  );
};

const BunFermentationModelResult: React.FC<{
  cylinders: CylinderVisual[];
  animating: boolean;
  /** 运行身份（expRunId；零态 idle）：变化即呈现子树重挂（动画重播） */
  runKey: string;
  /** 动画起始高度（上一运行的各温度体积；无上一运行=初始 70ml） */
  startVolumes: Record<string, number>;
}> = ({ cylinders, animating, runKey, startVolumes }) => (
  <div key={runKey} className={panelStyles.cylindersArea} data-testid="bun-fermentation-result">
    {cylinders.map(cylinder => (
      <MeasuringCylinder
        key={cylinder.temperature}
        temperature={cylinder.temperature}
        volume={cylinder.volume}
        animating={animating}
        startHeightPercent={Math.round(
          Math.min(
            100,
            (Math.max(0, startVolumes[String(cylinder.temperature)] ?? INITIAL_VOLUME_ML) /
              CYLINDER_MAX_VOLUME_ML) *
              100
          )
        )}
      />
    ))}
  </div>
);

const bunFermentationModel: ExperimentModel = {
  modelId: 'model.bun-fermentation',
  modelVersion: '1.0.0',
  displayName: '蒸馒头发酵模拟实验',
  params: [
    {
      paramId: 'exp_param_fermentation_time',
      paramName: '发酵时长',
      label: '发酵时长',
      domain: { kind: 'range', min: TIME_MIN_HOURS, max: TIME_MAX_HOURS, step: 1, unit: '小时' },
      initialValue: TIME_MIN_HOURS,
    },
  ],
  compute: values => {
    const hours = Number(values['发酵时长']);
    return buildRunResult(Number.isFinite(hours) ? hours : TIME_MIN_HOURS);
  },
  renderResult: ({ params, current, previous }) => {
    // 未运行（含重置后）只呈现零态：五量筒均为初始 70ml；
    // 运行后呈现该次运行快照（不按当前参数即时推算——CP-05 F2 纪律）。
    void params;
    if (!current) {
      return (
        <BunFermentationModelResult
          cylinders={TEMPERATURES.map(temp => ({ temperature: temp, volume: INITIAL_VOLUME_ML }))}
          animating={false}
          runKey="idle"
          startVolumes={{}}
        />
      );
    }

    const result = current.result as BunRunResult;
    const cylinders = result.temperatures.map(temp => ({
      temperature: temp,
      volume: result.volumes[String(temp)] ?? INITIAL_VOLUME_ML,
    }));
    // C7R8：起始高度=上一运行快照（无上一运行=初始 70ml）——动画从
    // 旧高度过渡到新高度（重挂首渲染起始态，rAF 后切目标高度）
    const previousResult = previous?.result as BunRunResult | undefined;
    const startVolumes: Record<string, number> = {};
    TEMPERATURES.forEach(temp => {
      startVolumes[String(temp)] =
        previousResult?.volumes?.[String(temp)] ?? INITIAL_VOLUME_ML;
    });

    return (
      <BunFermentationModelResult
        cylinders={cylinders}
        animating
        runKey={current.expRunId}
        startVolumes={startVolumes}
      />
    );
  },
};

export default bunFermentationModel;

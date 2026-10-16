import React from 'react';
import type { ExperimentModel } from '@shared/experiment/types';
import { calculateFallTime } from '../components/physicsModel';
import panelStyles from '../styles/IntegratedExperimentPanel.module.css';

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
 * 呈现说明：迁移前一次运行动画 = 各量筒小球按各自下落时间下落，
 * 最长下落时间后四个时间值一起显示，动画期间温度/计时/重置全部
 * 禁用；迁移后动画改为 CSS 过渡（每球 duration=其下落时间，时间值
 * 在最长下落时间后经 CSS 动画显示），锁定窗口由蜂蜜接入层的
 * ExperimentSlotWithFallLock 承担（时长=该次运行最长下落时间）。
 * 未运行/重置后呈现零结果（时间框 0.0、小球在顶部）。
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

/** 根据含水量计算蜂蜜颜色（迁移前 getHoneyColor 原样迁移） */
const getHoneyColor = (waterContent: number): string => {
  const colorMap: Record<number, string> = {
    15: 'linear-gradient(180deg, #F0C05A 0%, #E5A839 100%)',
    17: 'linear-gradient(180deg, #F5D76E 0%, #EFBC47 100%)',
    19: 'linear-gradient(180deg, #FFE082 0%, #FFD54F 100%)',
    21: 'linear-gradient(180deg, #FFEB99 0%, #FFE066 100%)',
  };
  return colorMap[waterContent] || 'linear-gradient(180deg, #F5D76E 0%, #EFBC47 100%)';
};

interface BeakerFallVisual {
  waterContent: number;
  fallTime: number;
}

/**
 * 单个量筒（迁移前 BeakerWithBall 的呈现迁移）：
 * 运行后小球以 CSS 动画按其实际下落时间从顶部落到底部。
 */
const BeakerWithBall: React.FC<BeakerFallVisual & { animating: boolean }> = ({
  waterContent,
  fallTime,
  animating,
}) => (
  <div className={panelStyles.beakerContainer}>
    {/* 夹子 - 挂在横管上，夹着小球 */}
    <div className={panelStyles.clipper}>
      <div className={panelStyles.clipperBody}></div>
    </div>

    {/* 量筒外框 */}
    <div className={panelStyles.beaker}>
      {/* 刻度线 */}
      <div className={panelStyles.scales}>
        {[200, 150, 100, 50].map(mark => (
          <div key={mark} className={panelStyles.scaleLine}>
            <span className={panelStyles.scaleLabel}>{mark}</span>
          </div>
        ))}
      </div>

      {/* 蜂蜜液体（按含水量显示不同深度的黄色） */}
      <div
        className={panelStyles.honeyLiquid}
        style={{
          height: '90%',
          background: getHoneyColor(waterContent),
        }}
      />

      {/* 小球：未运行/重置后被夹子夹持在量筒顶部（C6R4：显式零态位置=
          原 BeakerWithBall 顶部夹持公式）；运行后按实际下落时间下落
          （CSS 动画=原 rAF 动画） */}
      <div
        className={`${panelStyles.ball} ${animating ? panelStyles.ballFalling : panelStyles.ballIdle}`}
        style={animating ? { animationDuration: `${fallTime}s` } : undefined}
        data-testid={`honey-beaker-ball-${waterContent}`}
      />
    </div>

    {/* 浓度标签 */}
    <div className={panelStyles.concentrationLabel}>{waterContent}%</div>
  </div>
);

const HoneyViscosityModelResult: React.FC<{
  beakers: BeakerFallVisual[];
  animating: boolean;
  revealDelayMs: number;
  /** 运行身份（expRunId；零态为 idle）：变化即整棵呈现子树重挂——
   * C6R3：连续运行时上一轮的完成态 DOM/动画不残留，CSS 动画按新
   * 运行重播（key 重建是 React 惯用的动画重启机制） */
  runKey: string;
}> = ({ beakers, animating, revealDelayMs, runKey }) => (
  <div key={runKey} className={panelStyles.container} data-testid="honey-viscosity-result">
    {/* 4 个量筒横向排列 */}
    <div className={panelStyles.beakersRow}>
      {/* 横向管子 - 贯穿所有量筒上方 */}
      <div className={panelStyles.horizontalBar}></div>

      {beakers.map(beaker => (
        <BeakerWithBall
          key={beaker.waterContent}
          waterContent={beaker.waterContent}
          fallTime={beaker.fallTime}
          animating={animating}
        />
      ))}
    </div>

    {/* 绿色时间显示条：时间值在最长下落时间后一起显示（原 hasCompleted 语义） */}
    <div className={panelStyles.timeBar}>
      <div className={panelStyles.timeLabel}>时间</div>
      <div className={panelStyles.timeValues}>
        {beakers.map(beaker => (
          <div
            key={beaker.waterContent}
            className={`${panelStyles.timeValue} ${animating ? panelStyles.timeValueReveal : ''}`}
            data-testid={`honey-beaker-time-${beaker.waterContent}`}
            style={
              animating
                ? ({ '--honey-reveal-delay': `${revealDelayMs}ms` } as React.CSSProperties)
                : undefined
            }
          >
            {animating ? beaker.fallTime.toFixed(1) : '0.0'}
          </div>
        ))}
      </div>
    </div>
  </div>
);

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
    void params;
    if (!current) {
      return (
        <HoneyViscosityModelResult
          beakers={WATER_CONTENT_OPTIONS.map(waterContent => ({ waterContent, fallTime: 0 }))}
          animating={false}
          revealDelayMs={0}
          runKey="idle"
        />
      );
    }

    const result = current.result as HoneyRunResult;
    const beakers: BeakerFallVisual[] = result.water_content_options.map((waterContent, index) => ({
      waterContent,
      fallTime: result.fall_times[index] ?? 0,
    }));
    const maxFallTime = Math.max(...beakers.map(beaker => beaker.fallTime));

    return (
      <HoneyViscosityModelResult
        beakers={beakers}
        animating
        revealDelayMs={maxFallTime * 1000}
        runKey={current.expRunId}
      />
    );
  },
};

export default honeyViscosityModel;

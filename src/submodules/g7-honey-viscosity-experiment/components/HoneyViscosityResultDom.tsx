import React from 'react';
import panelStyles from '../styles/IntegratedExperimentPanel.module.css';

/**
 * 蜂蜜落球结果 DOM（自 models/honeyViscosityModel.tsx 原样提取，
 * 2026-11 蜂蜜 3D 呈现集成）。
 *
 * DOM 结构、testid（honey-viscosity-result / honey-beaker-ball-* /
 * honey-beaker-time-*）、样式类与结果语义与迁移前完全一致：
 * 运行后小球以 CSS 动画按其实际下落时间从顶部落到底部，时间值在
 * 最长下落时间后经 --honey-reveal-delay 统一显示（原 hasCompleted
 * 语义）；未运行/重置后呈现零结果（时间框 0.0、小球在顶部）。
 *
 * 在本任务中的角色：3D 呈现（HoneyViscosity3DResult）的加载占位与
 * 全部失败（无 WebGL / chunk / 资产 / 渲染异常）回退画面；runKey
 * 变化即整棵子树重挂（C6R3：连续运行上一轮完成态 DOM 不残留）。
 */

export interface HoneyBeakerVisual {
  waterContent: number;
  fallTime: number;
}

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

/**
 * 单个量筒（迁移前 BeakerWithBall 的呈现迁移）：
 * 运行后小球以 CSS 动画按其实际下落时间从顶部落到底部。
 */
const BeakerWithBall: React.FC<HoneyBeakerVisual & { animating: boolean }> = ({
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

const HoneyViscosityResultDom: React.FC<{
  beakers: HoneyBeakerVisual[];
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

export default HoneyViscosityResultDom;

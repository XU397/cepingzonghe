import React, { useEffect, useState } from 'react';
import panelStyles from '../styles/ExperimentPanel.module.css';

/**
 * 蒸馒头五量筒结果 DOM（自 models/bunFermentationModel.tsx 原样提取，
 * 2026-11 馒头 3D 呈现集成）。
 *
 * DOM 结构、testid（bun-fermentation-result / bun-cylinder-dough-* /
 * bun-cylinder-volume-*）、样式类与结果语义与迁移前完全一致：
 * 一次运行 = 五量筒面团高度按各自目标体积以 CSS 过渡（1.5s）膨胀，
 * 体积读数即时显示目标值；未运行/重置后呈现零态（全部 70ml 初始高度）。
 *
 * C7R8：key 重挂（runKey=expRunId）后组件是全新实例——首渲染
 * height=startHeightPercent（上一运行或初始 70ml 的高度），下一帧
 * （rAF）切换到目标高度，CSS transition 从起始态播放，面团"膨胀"
 * 可观察。
 *
 * 在本任务中的角色：3D 呈现（BunFermentation3DResult）的加载占位与
 * 全部失败（无 WebGL / chunk / 资产 / 渲染异常）回退画面。
 */

export interface BunCylinderVisual {
  temperature: number;
  volume: number;
}

/** 量筒可用高度内面团高度百分比（70/250=28，取整消除浮点尾差） */
export const bunHeightPercent = (volume: number, maxVolumeMl: number): number =>
  Math.round(Math.min(100, (Math.max(0, volume) / maxVolumeMl) * 100));

/**
 * 单量筒（C7R8：动画从起始高度真实过渡到目标高度）。
 */
const MeasuringCylinder: React.FC<
  BunCylinderVisual & { animating: boolean; startHeightPercent: number; maxVolumeMl: number }
> = ({ temperature, volume, animating, startHeightPercent, maxVolumeMl }) => {
  const targetHeightPercent = bunHeightPercent(volume, maxVolumeMl);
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
        {/* 面团高度=体积占比；运行时 CSS 过渡 1.5s（原 doughVisual 行为） */}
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

const BunCylindersResult: React.FC<{
  cylinders: BunCylinderVisual[];
  animating: boolean;
  /** 运行身份（expRunId；零态 idle）：变化即呈现子树重挂（动画重播） */
  runKey: string;
  /** 动画起始高度（上一运行的各温度体积；无上一运行=初始 70ml） */
  startVolumes: Record<string, number>;
  maxVolumeMl: number;
}> = ({ cylinders, animating, runKey, startVolumes, maxVolumeMl }) => (
  <div key={runKey} className={panelStyles.cylindersArea} data-testid="bun-fermentation-result">
    {cylinders.map(cylinder => (
      <MeasuringCylinder
        key={cylinder.temperature}
        temperature={cylinder.temperature}
        volume={cylinder.volume}
        animating={animating}
        startHeightPercent={bunHeightPercent(
          startVolumes[String(cylinder.temperature)] ?? 70,
          maxVolumeMl
        )}
        maxVolumeMl={maxVolumeMl}
      />
    ))}
  </div>
);

export default BunCylindersResult;

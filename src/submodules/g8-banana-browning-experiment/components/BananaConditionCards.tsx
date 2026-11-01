import React from 'react';
import bananaStyles from './SimulationPanel.module.css';

/**
 * 香蕉结果 SVG 卡片（自 models/bananaBrowningModel.tsx 原样提取，
 * 2026-11 香蕉 3D 呈现集成）。
 *
 * DOM 结构、aria-label、testid 无、样式类与结果语义与迁移前完全一致：
 * aria-label 保持 `${label}香蕉黑变比例${formatPercent(browning)}`，
 * 恒温箱温度标签与黑变比例读数结构不变（回归口径：
 * getAllByLabelText(/香蕉黑变比例\d+%/)，长度 6）。
 *
 * 在本任务中的角色：3D 呈现（BananaBrowning3DResult）的加载占位与
 * 全部失败（无 WebGL / chunk / 资产 / 渲染异常）回退画面；SVG 状态下
 * 直接呈现运行快照（不播放时间轴）。
 */

interface ConditionConfig {
  id: string;
  origin: string;
  temperature: string;
}

const CONDITIONS: ConditionConfig[] = [
  { id: 'hainan-2', origin: '海南', temperature: '2℃' },
  { id: 'hainan-10', origin: '海南', temperature: '10℃' },
  { id: 'hainan-18', origin: '海南', temperature: '18℃' },
  { id: 'philippines-2', origin: '菲律宾', temperature: '2℃' },
  { id: 'philippines-10', origin: '菲律宾', temperature: '10℃' },
  { id: 'philippines-18', origin: '菲律宾', temperature: '18℃' },
];

export interface BrowningResultRow {
  origin: string;
  temperature: string;
  browning: number;
}

const formatPercent = (value: number) => `${Math.round(value * 100)}%`;

interface BrowningSpot {
  cx: number;
  cy: number;
  maxR: number;
  fill: string;
  threshold: number;
}

const BROWNING_SPOTS: BrowningSpot[] = [
  { cx: 280, cy: 440, maxR: 18, fill: '#3E2723', threshold: 0.02 },
  { cx: 350, cy: 480, maxR: 20, fill: '#3E2723', threshold: 0.03 },
  { cx: 480, cy: 400, maxR: 16, fill: '#3E2723', threshold: 0.04 },
  { cx: 220, cy: 380, maxR: 16, fill: '#3E2723', threshold: 0.05 },
  { cx: 550, cy: 320, maxR: 18, fill: '#3E2723', threshold: 0.06 },
  { cx: 400, cy: 450, maxR: 16, fill: '#3E2723', threshold: 0.07 },
  { cx: 320, cy: 510, maxR: 16, fill: '#3E2723', threshold: 0.08 },
  { cx: 440, cy: 430, maxR: 16, fill: '#3E2723', threshold: 0.09 },
  { cx: 300, cy: 460, maxR: 18, fill: '#3E2723', threshold: 0.1 },
  { cx: 510, cy: 370, maxR: 16, fill: '#3E2723', threshold: 0.11 },
  { cx: 250, cy: 420, maxR: 16, fill: '#3E2723', threshold: 0.12 },

  { cx: 260, cy: 445, maxR: 34, fill: '#3E2723', threshold: 0.13 },
  { cx: 370, cy: 490, maxR: 38, fill: '#3E2723', threshold: 0.16 },
  { cx: 490, cy: 410, maxR: 30, fill: '#3E2723', threshold: 0.19 },
  { cx: 340, cy: 465, maxR: 40, fill: '#3E2723', threshold: 0.22 },
  { cx: 430, cy: 445, maxR: 34, fill: '#3E2723', threshold: 0.25 },
  { cx: 560, cy: 340, maxR: 30, fill: '#3E2723', threshold: 0.28 },
  { cx: 310, cy: 480, maxR: 38, fill: '#3E2723', threshold: 0.31 },
  { cx: 470, cy: 455, maxR: 34, fill: '#3E2723', threshold: 0.34 },

  { cx: 290, cy: 460, maxR: 50, fill: '#3E2723', threshold: 0.38 },
  { cx: 400, cy: 475, maxR: 55, fill: '#1C1917', threshold: 0.42 },
  { cx: 520, cy: 385, maxR: 44, fill: '#3E2723', threshold: 0.46 },
  { cx: 350, cy: 500, maxR: 52, fill: '#1C1917', threshold: 0.5 },
  { cx: 450, cy: 440, maxR: 58, fill: '#1C1917', threshold: 0.54 },
  { cx: 240, cy: 430, maxR: 42, fill: '#3E2723', threshold: 0.58 },
  { cx: 570, cy: 335, maxR: 46, fill: '#1C1917', threshold: 0.62 },

  { cx: 330, cy: 485, maxR: 68, fill: '#1C1917', threshold: 0.68 },
  { cx: 440, cy: 455, maxR: 74, fill: '#1C1917', threshold: 0.73 },
  { cx: 500, cy: 405, maxR: 62, fill: '#1C1917', threshold: 0.78 },
  { cx: 270, cy: 445, maxR: 66, fill: '#1C1917', threshold: 0.83 },
  { cx: 380, cy: 505, maxR: 72, fill: '#1C1917', threshold: 0.88 },
  { cx: 560, cy: 350, maxR: 56, fill: '#1C1917', threshold: 0.93 },
];

const OVERLAY_START = 0.85;
const OVERLAY_MAX = 0.85;

const spotRadius = (spot: BrowningSpot, browning: number): number => {
  if (browning < spot.threshold) return 0;
  const progress = Math.min(1, (browning - spot.threshold) / 0.12);
  return spot.maxR * (0.45 + progress * 0.55);
};

const spotOpacity = (spot: BrowningSpot, browning: number): number => {
  if (browning < spot.threshold) return 0;
  const progress = Math.min(1, (browning - spot.threshold) / 0.15);
  return 0.65 + progress * 0.35;
};

const overlayOpacity = (browning: number): number => {
  if (browning < OVERLAY_START) return 0;
  return OVERLAY_MAX * Math.min(1, (browning - OVERLAY_START) / (1 - OVERLAY_START));
};

export const BananaSvg: React.FC<{ browning: number; label: string }> = ({ browning, label }) => {
  const skinGradId = `skin-${label}`;
  const clipId = `clip-${label}`;
  const shadowFilterId = `shblur-${label}`;

  return (
    <svg
      className={bananaStyles.bananaSvg}
      viewBox="270 -25 425 660"
      role="img"
      aria-label={`${label}香蕉黑变比例${formatPercent(browning)}`}
    >
      <defs>
        <filter id={shadowFilterId} x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="15" />
        </filter>

        <linearGradient id={skinGradId} x1="0%" y1="0%" x2="80%" y2="100%">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="40%" stopColor="#FACC15" />
          <stop offset="90%" stopColor="#CA8A04" />
        </linearGradient>

        <clipPath id={clipId}>
          <path d="M 150,370 C 280,600 540,560 650,300 Q 655,250 620,220 C 480,410 300,420 160,330 Q 140,350 150,370 Z" />
        </clipPath>
      </defs>

      <ellipse
        cx="400"
        cy="580"
        rx="120"
        ry="18"
        fill="#D97706"
        opacity={0.12 + browning * 0.13}
        filter={`url(#${shadowFilterId})`}
      />
      <ellipse
        cx="395"
        cy="580"
        rx="70"
        ry="10"
        fill="#92400E"
        opacity={0.15 + browning * 0.15}
        filter={`url(#${shadowFilterId})`}
      />

      <g transform="translate(0, 20) rotate(-75 400 300)">
        <path d="M 620,220 Q 645,160 665,140 L 700,155 Q 680,210 645,295 Z" fill="#84CC16" />
        <path
          d="M 620,220 Q 645,160 665,140 L 700,155 Q 680,210 645,295 Z"
          fill="#65A30D"
          opacity="0.6"
        />
        <polygon points="665,140 700,155 695,165 655,150" fill="#3F2723" />

        <path d="M 150,370 L 125,375 L 130,325 L 160,330 Z" fill="#3F2723" />

        <g clipPath={`url(#${clipId})`}>
          <rect x="0" y="0" width="800" height="600" fill={`url(#${skinGradId})`} />

          <path
            d="M 155,360 C 300,530 530,510 645,280"
            fill="none"
            stroke="#A16207"
            strokeWidth="4"
            opacity="0.6"
          />
          <path
            d="M 160,345 C 310,440 500,430 635,240"
            fill="none"
            stroke="#FEF08A"
            strokeWidth="6"
            opacity="0.7"
          />

          {BROWNING_SPOTS.map(s => (
            <circle
              key={`s-${label}-${s.cx}-${s.cy}-${s.maxR}`}
              cx={s.cx}
              cy={s.cy}
              r={spotRadius(s, browning)}
              fill={s.fill}
              opacity={spotOpacity(s, browning)}
            />
          ))}

          <rect
            x="0"
            y="0"
            width="800"
            height="600"
            fill="#151312"
            opacity={overlayOpacity(browning)}
          />
        </g>
      </g>
    </svg>
  );
};

export const BananaConditionCards: React.FC<{
  results: BrowningResultRow[];
  day: number;
}> = ({ results, day }) => (
  <section className={bananaStyles.groupsRow} aria-label={`第 ${day} 天香蕉黑变结果`}>
    {[
      { label: '海南香蕉', start: 0 },
      { label: '菲律宾香蕉', start: 3 },
    ].map(group => (
      <div key={group.label} className={bananaStyles.originGroup}>
        <h3 className={bananaStyles.groupTitle}>{group.label}</h3>
        <div className={bananaStyles.groupCards}>
          {CONDITIONS.slice(group.start, group.start + 3).map((condition, i) => {
            const index = group.start + i;
            const browning = results[index]?.browning ?? 0;
            return (
              <article key={condition.id} className={bananaStyles.conditionCard}>
                <span className={bananaStyles.tempLabel}>恒温箱温度</span>
                <span className={bananaStyles.temp}>{condition.temperature}</span>
                <div className={bananaStyles.visualArea}>
                  <BananaSvg
                    browning={browning}
                    label={`${condition.origin}${condition.temperature}`}
                  />
                </div>
                <div className={bananaStyles.percentageFrame}>
                  <span className={bananaStyles.percentageDisplay}>{formatPercent(browning)}</span>
                  <span className={bananaStyles.percentageCaption}>黑变比例</span>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    ))}
  </section>
);

export default BananaConditionCards;

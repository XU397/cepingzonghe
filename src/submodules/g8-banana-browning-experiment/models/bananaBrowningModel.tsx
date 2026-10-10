import React from 'react';
import type { ExperimentModel } from '@shared/experiment/types';
import bananaStyles from '../components/SimulationPanel.module.css';

/**
 * 香蕉变黑专属实验模型（HCI-CP-05 迁移）。
 *
 * 参数域、结果表与香蕉画面均取自本任务原有实现（g8-banana
 * SimulationPanel 的 DAYS/CONDITIONS/RESULT_TABLE/BROWNING_SPOTS 基线），
 * 仅把"操作编排与 L2 采集"交给共享实验流程
 * （DeclarativeExperimentPanel + createExperimentEventCollector）：
 * - SET_EXP_PARAM param_id=exp_param_days / param_name=days（与迁移前一致）；
 * - EXECUTE_EXP metadata.result_snapshot = compute 输出
 *   { day, results }（与迁移前 handleStart 的 resultSnapshot 同构）；
 * - expRunId 前缀 banana_browning（实例 instanceId），与迁移前
 *   banana_browning_exp_run_N 语义一致。
 *
 * 呈现说明：迁移前结果以 1200ms requestAnimationFrame 渐显并锁定控件；
 * 共享流程的运行已带防双击抑制（expRunDebounceMs），黑变卡渐显改为
 * CSS 过渡的呈现优化，不改变采集与答案语义。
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

const RESULT_TABLE: Record<number, number[]> = {
  0: [0, 0, 0, 0, 0, 0],
  3: [0.05, 0.03, 0.04, 0.03, 0.02, 0.03],
  6: [0.35, 0.04, 0.06, 0.65, 0.03, 0.05],
  9: [0.8, 0.05, 0.08, 0.9, 0.04, 0.07],
  12: [1, 0.23, 0.4, 1, 0.1, 0.2],
  15: [1, 0.33, 0.46, 1, 0.25, 0.27],
};

const formatPercent = (value: number) => `${Math.round(value * 100)}%`;

const buildSimulationResults = (day: number) =>
  CONDITIONS.map((condition, index) => ({
    origin: condition.origin,
    temperature: condition.temperature,
    browning: RESULT_TABLE[day]?.[index] ?? 0,
  }));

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

const BananaSvg: React.FC<{ browning: number; label: string }> = ({ browning, label }) => {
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

          {BROWNING_SPOTS.filter(s => spotRadius(s, browning) > 0).map(s => (
            <circle
              key={`s-${label}-${s.cx}-${s.cy}-${s.maxR}`}
              cx={s.cx}
              cy={s.cy}
              r={spotRadius(s, browning)}
              fill={s.fill}
              opacity={spotOpacity(s, browning)}
            />
          ))}

          {browning >= OVERLAY_START && (
            <rect
              x="0"
              y="0"
              width="800"
              height="600"
              fill="#151312"
              opacity={overlayOpacity(browning)}
            />
          )}
        </g>
      </g>
    </svg>
  );
};

interface BrowningResultRow {
  origin: string;
  temperature: string;
  browning: number;
}

const BananaConditionCards: React.FC<{ results: BrowningResultRow[]; day: number }> = ({
  results,
  day,
}) => (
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
                  <span className={bananaStyles.percentageDisplay}>
                    {formatPercent(browning)}
                  </span>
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

const bananaBrowningModel: ExperimentModel = {
  modelId: 'model.banana-browning',
  modelVersion: '1.0.0',
  displayName: '香蕉变黑模拟实验',
  params: [
    {
      paramId: 'exp_param_days',
      paramName: 'days',
      label: '储存天数',
      domain: { kind: 'range', min: 0, max: 15, step: 3, unit: '天' },
      initialValue: 0,
    },
  ],
  compute: values => {
    const day = Number(values.days);
    return {
      day,
      results: buildSimulationResults(day),
    };
  },
  renderResult: ({ params, current, runCount }) => {
    // C2R1-F2：未运行（含重置后）只呈现初始零结果——旧面板 displayedResults
    // 初始为 RESULT_TABLE[0]（全 0），调整天数不点"开始实验"不推算结果；
    // 运行后呈现该次运行快照（current.result），不按当前参数即时推算。
    void params;
    const day = current ? (current.result as { day: number }).day : 0;
    const results: BrowningResultRow[] = current
      ? (current.result as { results: BrowningResultRow[] }).results
      : buildSimulationResults(0);

    return (
      <div data-testid="banana-browning-result">
        {runCount > 0 && (
          <p className={bananaStyles.resultRunCount} data-testid="banana-run-count">
            已运行 {runCount} 次
          </p>
        )}
        <BananaConditionCards results={results} day={day} />
      </div>
    );
  },
};

export default bananaBrowningModel;

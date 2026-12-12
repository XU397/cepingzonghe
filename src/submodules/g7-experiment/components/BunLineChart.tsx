import React, { useState } from 'react';
import { TEMPERATURES, VOLUME_DATA } from '../models';
import { useBunDeclarationInstance } from '../declarative/BunAssemblyPage';
import card from '../styles/Inquiry.module.css';
import s from '../styles/LineChart.module.css';

interface BunLineChartProps {
  onFocusPoint?: (
    _pointId: string,
    _data: { temperature: number; time: number; volume: number }
  ) => void;
}

const hours = Array.from({ length: 8 }, (_, i) => i + 1);
const ticks = [65, 70, 80, 90, 95, 105, 110, 120, 130];
const color = ['#2d71cb', '#8057cb', '#0c899d', '#c37802', '#d64c38'];
const markers = [
  'M-4 0a4 4 0 1 0 8 0a4 4 0 1 0 -8 0',
  'M-4 -4H4V4H-4Z',
  'M0 -5L5 4H-5Z',
  'M0 -5L5 0L0 5L-5 0Z',
  'M0 -5V5M-5 0H5',
];
const x = (h: number) => 53 + 72 * (h - 1),
  y = (v: number) => 328 - (v - 65) * 4.25;
export default function BunLineChart({ onFocusPoint }: BunLineChartProps) {
  const title = useBunDeclarationInstance('page_12_solution_selection', 'inst_solution_chart')
    ?.content?.title;
  const [pick, choose] = useState(-1),
    [point, show] = useState<{ label: string; x: number; y: number } | null>(null);
  return (
    <div className={[card.paper, card.plot].join(' ')}>
      <h2>{title}</h2>
      <div className={s.legend} aria-label="温度图例">
        {TEMPERATURES.map((t, i) => (
          <button
            type="button"
            key={t}
            onClick={() => {
              show(null);
              choose(pick === i ? -1 : i);
            }}
            aria-pressed={pick === i}
            aria-label={`${t}°C`}
            style={{ '--series': color[i] } as React.CSSProperties}
          >
            <svg width="20" height="20" viewBox="0 0 20 20">
              <path
                d={markers[i]}
                transform="translate(10 10)"
                stroke={color[i]}
                fill={color[i]}
                strokeWidth="2"
              />
            </svg>
            {t}°C
          </button>
        ))}
      </div>
      <svg
        viewBox="0 0 590 384"
        aria-label="各温度下的发酵时间与面团体积折线图"
        className={s.graph}
        role="group"
        data-testid="bun-solution-chart"
        onPointerLeave={() => show(null)}
      >
        <text x="9" y="23">
          面团体积（mL）
        </text>
        {ticks.map(v => (
          <g key={v} transform={'translate(0 ' + y(v) + ')'}>
            <line
              x1="53"
              x2="560"
              stroke={v === 105 ? '#44786f' : '#dce9ee'}
              strokeWidth={v === 105 ? 1.6 : 1}
              strokeDasharray={v === 105 ? '5 4' : undefined}
            />
            <text x="42" y="5" textAnchor="end" fontWeight={v === 105 ? 700 : 400}>
              {v}
            </text>
          </g>
        ))}
        <path d="M53 44V328H563" stroke="#7f99a6" strokeWidth="1.6" fill="none" />
        {hours.map(h => (
          <text x={x(h)} y="350" textAnchor="middle" key={h}>
            {h}
          </text>
        ))}
        <text x="310" y="379" textAnchor="middle">
          发酵时间（小时）
        </text>
        {TEMPERATURES.map((t, i) => {
          const dim = pick >= 0 && pick !== i;
          return (
            <g
              key={t}
              stroke={color[i]}
              strokeWidth="2.5"
              fill="none"
              opacity={dim ? 0.12 : 1}
              pointerEvents={dim ? 'none' : 'auto'}
            >
              <polyline points={hours.map(h => x(h) + ',' + y(VOLUME_DATA[h][t])).join(' ')} />
              {hours.map(h => {
                const v = VOLUME_DATA[h][t],
                  label = t + '°C · ' + h + ' 小时 · ' + v + ' mL';
                const reading = `${t}°C ${h}h: ${v} ml`;
                const inspect = () => {
                  show({ label, x: x(h), y: y(v) });
                  onFocusPoint?.(`temp_${t}_time_${h}`, { temperature: t, time: h, volume: v });
                };
                return (
                  <g
                    key={h}
                    transform={'translate(' + x(h) + ' ' + y(v) + ')'}
                    tabIndex={dim ? -1 : 0}
                    aria-label={reading}
                    data-testid={`chart-point-${t}-${h}`}
                    role="img"
                    onMouseEnter={inspect}
                    onFocus={inspect}
                    onBlur={() => show(null)}
                    onClick={e => e.currentTarget.focus()}
                  >
                    <title>{reading}</title>
                    <path d={markers[i]} fill="white" />
                    <circle r="9" fill="transparent" stroke="none" />
                  </g>
                );
              })}
            </g>
          );
        })}
        {point && (
          <g
            pointerEvents="none"
            transform={
              'translate(' + Math.min(368, Math.max(20, point.x - 102)) + ' ' + (point.y - 47) + ')'
            }
          >
            <rect width="208" height="33" rx="8" fill="#143c51" />
            <text x="104" y="22" fill="white" textAnchor="middle">
              {point.label}
            </text>
          </g>
        )}
      </svg>
      <p className={s.note}>点温度可突出一条曲线，再点一次显示全部。</p>
    </div>
  );
}

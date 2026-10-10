import React from 'react';
import { TEMPERATURES, VOLUME_DATA } from '../models';

/**
 * 蒸馒头温度-时间-体积折线图（HCI-CP-07，SVG 自研呈现）。
 *
 * 数据与旧 chart.js Line 完全同源（simulationTableData：五温度系列 ×
 * 1-8 小时，体积 65-130ml）；呈现从 chart.js canvas 换为轻量 SVG
 * （jsdom 无 canvas，呈现差异在报告披露）。悬停经 onFocus/onMouseOver
 * 回调记 CHART_HOVER（chart_id=solution_chart_bun 与声明同源）。
 */

const WIDTH = 520;
const HEIGHT = 320;
const PADDING = { top: 24, right: 16, bottom: 36, left: 44 };
const X_MIN = 1;
const X_MAX = 8;
const Y_MIN = 65;
const Y_MAX = 130;

const SERIES_COLORS: Record<number, string> = {
  20: '#FF6384',
  25: '#36A2EB',
  30: '#FFCE56',
  35: '#4BC0C0',
  40: '#9966FF',
};

interface BunLineChartProps {
  onFocusPoint?: (pointId: string, data: { temperature: number; time: number; volume: number }) => void;
}

const xOf = (time: number) =>
  PADDING.left + ((time - X_MIN) / (X_MAX - X_MIN)) * (WIDTH - PADDING.left - PADDING.right);
const yOf = (volume: number) =>
  HEIGHT - PADDING.bottom - ((volume - Y_MIN) / (Y_MAX - Y_MIN)) * (HEIGHT - PADDING.top - PADDING.bottom);

const BunLineChart: React.FC<BunLineChartProps> = ({ onFocusPoint }) => {
  const times = [1, 2, 3, 4, 5, 6, 7, 8];

  return (
    <svg
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      style={{ width: '100%', height: 'auto' }}
      role="img"
      aria-label="温度、时间与面团体积关系图"
      data-testid="bun-solution-chart"
    >
      <text x={WIDTH / 2} y={14} textAnchor="middle" fontSize="13" fontWeight="bold" fill="#333">
        温度、时间与面团体积关系图
      </text>
      {/* 网格与坐标 */}
      {[65, 80, 95, 105, 120, 130].map(volume => (
        <g key={volume}>
          <line
            x1={PADDING.left}
            y1={yOf(volume)}
            x2={WIDTH - PADDING.right}
            y2={yOf(volume)}
            stroke={volume === 105 ? '#81c784' : '#e0e0e0'}
            strokeWidth={volume === 105 ? 1.5 : 1}
          />
          <text
            x={PADDING.left - 6}
            y={yOf(volume) + 3}
            textAnchor="end"
            fontSize="10"
            fill={volume === 105 ? '#2e7d32' : '#666'}
            fontWeight={volume === 105 ? 'bold' : 'normal'}
          >
            {volume}
          </text>
        </g>
      ))}
      {times.map(time => (
        <text key={time} x={xOf(time)} y={HEIGHT - PADDING.bottom + 14} textAnchor="middle" fontSize="10" fill="#666">
          {time}
        </text>
      ))}
      <text x={WIDTH / 2} y={HEIGHT - 4} textAnchor="middle" fontSize="11" fill="#333">
        时间 (h)
      </text>
      <text x={12} y={HEIGHT / 2} textAnchor="middle" fontSize="11" fill="#333" transform={`rotate(-90 12 ${HEIGHT / 2})`}>
        面团体积 (ml)
      </text>
      {/* 五温度系列 */}
      {TEMPERATURES.map(temp => {
        const points = times.map(time => `${xOf(time)},${yOf(VOLUME_DATA[time]?.[temp] ?? 70)}`).join(' ');
        return (
          <g key={temp}>
            <polyline points={points} fill="none" stroke={SERIES_COLORS[temp]} strokeWidth="2" />
            {times.map(time => {
              const volume = VOLUME_DATA[time]?.[temp] ?? 70;
              const reading = `${temp}°C ${time}h: ${volume} ml`;
              return (
                <circle
                  key={time}
                  cx={xOf(time)}
                  cy={yOf(volume)}
                  r="3.5"
                  fill={SERIES_COLORS[temp]}
                  tabIndex={0}
                  data-testid={`chart-point-${temp}-${time}`}
                  role="img"
                  aria-label={reading}
                  onFocus={() => onFocusPoint?.(`temp_${temp}_time_${time}`, { temperature: temp, time, volume })}
                  onMouseOver={() => onFocusPoint?.(`temp_${temp}_time_${time}`, { temperature: temp, time, volume })}
                >
                  {/* C7R7：SVG 原生 tooltip——hover/键盘 focus 显示精确读数
                      （70×1.5=105ml 是解题条件，读数必须可达） */}
                  <title>{reading}</title>
                </circle>
              );
            })}
          </g>
        );
      })}
      {/* 图例 */}
      {TEMPERATURES.map((temp, index) => (
        <g key={`legend-${temp}`}>
          <rect x={PADDING.left + index * 92} y={HEIGHT - PADDING.bottom - 12} width="10" height="4" fill={SERIES_COLORS[temp]} />
          <text x={PADDING.left + index * 92 + 14} y={HEIGHT - PADDING.bottom - 7} fontSize="10" fill="#333">
            {temp}°C
          </text>
        </g>
      ))}
    </svg>
  );
};

export default BunLineChart;

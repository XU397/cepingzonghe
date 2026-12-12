import React from 'react';
import originalImage from '../assets/images/p01.jpg';
import { chartData, heights } from '../model';
import styles from '../styles/Flight.module.css';

export function AerialPhoto() {
  return <img className={styles.original} src={originalImage} alt="无人机航拍示意图" />;
}

const colors = ['#066f7d', '#af490e', '#5049a1'];
const dashes = ['', '10 4', '3 4'];
const x = (mm: number) => 108 + (mm - 8) * 8.5;
const y = (gsd: number) => 252 - 20.4 * gsd;

export function ReferenceGraph() {
  return (
    <svg
      className={styles.graph}
      role="img"
      aria-label="飞行高度、镜头焦距与地面采样距离关系曲线"
      viewBox="0 0 520 414"
      fontSize={17}
      fill="#233850"
    >
      <text x={16} y={26} fontWeight="600">
        地面采样距离（厘米/像素）
      </text>
      {[0, 2, 4, 6, 8, 10].map(tick => (
        <g key={tick}>
          <path d={`M60 ${y(tick)}H501`} stroke="#cedbe2" />
          <text x={47} y={y(tick) + 6} textAnchor="end">
            {tick}
          </text>
        </g>
      ))}
      <path d="M60 44V252H501" fill="none" stroke="#5b7184" strokeWidth={1.6} />
      {chartData.map(({ focalLength }) => (
        <text key={focalLength} x={x(focalLength)} y={277} textAnchor="middle">
          {focalLength}
        </text>
      ))}
      <text x={280} y={301} textAnchor="middle">
        镜头焦距（毫米）
      </text>
      {heights.map((height, i) => {
        const label = height + '米';
        const row = 330 + i * 32;
        const points = chartData.map(d => [x(d.focalLength), y(d[label])].join(','));
        return (
          <g key={height} fill={colors[i]} fontWeight="600">
            <g stroke={colors[i]} strokeWidth={3} strokeDasharray={dashes[i]} fill="none">
              <polyline points={points.join(' ')} strokeLinejoin="round" />
              <path d={`M4 ${row - 5}h23`} />
            </g>
            <text x={27} y={row}>
              {label}
            </text>
            {chartData.map(d => (
              <g key={d.focalLength}>
                <circle
                  cx={x(d.focalLength)}
                  cy={y(d[label])}
                  r={4.6}
                  stroke="white"
                  strokeWidth={1.5}
                />
                <text x={x(d.focalLength)} y={row} textAnchor="middle">
                  {d[label].toFixed(2)}
                </text>
              </g>
            ))}
          </g>
        );
      })}
    </svg>
  );
}

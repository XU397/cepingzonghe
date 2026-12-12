import React from 'react';
import { HEIGHT_LEVELS, WIND_SPEED_DATA } from './constants/windSpeedData';

const lines = [
  { key: 'withPanel', name: '有板区', color: '#185483' },
  { key: 'noPanel', name: '无板区', color: '#a54a14' },
] as const;
const x = (height: number) => 66 + height * 4.25;
const y = (speed: number) => 320 - speed * 89;

export function WindChart() {
  return <svg viewBox="0 0 550 390" width="100%" role="img" aria-label="两个区域在不同测量高度的风速折线图"
    fontSize="17" fill="#334b5b">
    <text x="22" y="25">风速（米/秒）</text>
    {[0, 0.5, 1, 1.5, 2, 2.5, 3].map(speed => <g key={speed}>
      <path d={'M66 ' + y(speed) + 'h460'} stroke="#d3dfe5" strokeDasharray="5 4" />
      <text x="53" y={y(speed) + 6} textAnchor="end">{speed}</text>
    </g>)}
    <path d="M66 46V320H526" fill="none" stroke="#446276" strokeWidth="2" />
    {HEIGHT_LEVELS.map(height => <text x={x(height)} y="345" key={height} textAnchor="middle">{height}</text>)}
    <text x="296" y="378" textAnchor="middle">测量高度（厘米）</text>
    {lines.map(({ key, name, color }, i) => {
      const points = HEIGHT_LEVELS.map(height => ({ height, speed: WIND_SPEED_DATA[height][key] }));
      return <g key={key} fill={color} fontWeight="600">
        <g transform={'translate(' + (280 + 125 * i) + ' 19)'}>
          <path d="M0 0H32" stroke={color} strokeWidth="3" strokeDasharray={i ? '8 4' : undefined} />
          <text x="40" y="6">{name}</text>
        </g>
        <polyline points={points.map(({ height, speed }) => x(height) + ',' + y(speed)).join(' ')}
          stroke={color} strokeWidth="3" strokeDasharray={i ? '8 4' : undefined} fill="none" />
        {points.map(({ height, speed }) => <g key={height} transform={'translate(' + x(height) + ' ' + y(speed) + ')'}>
          {i ? <rect x="-5" y="-5" width="10" height="10" /> : <circle r="5" />}
          <text y={i ? -12 : 24} textAnchor="middle" fontSize="19">{speed.toFixed(2)}</text>
        </g>)}
      </g>;
    })}
  </svg>;
}

import React, { memo } from 'react';
import { randomSource, ballY, ballRadius, releaseY, jawTravel, marks, tickY } from './drop';
function Gradient({ id, colors }) {
  return (
    <linearGradient id={id}>
      {colors.map(([offset, stopColor]) => (
        <stop key={offset} {...{ offset, stopColor }} />
      ))}
    </linearGradient>
  );
}
const glassColors = [
  [0, '#8fbed6'],
  [0.035, '#d4f1ff'],
  [0.07, '#fff'],
  [0.22, '#b7d8e9'],
  [0.48, '#f4fcff'],
  [0.81, '#c1dff1'],
  [0.92, '#fff'],
  [1, '#7daecb'],
];
const syrup = [
  [0, '#a84907'],
  [0.06, '#eb8504'],
  [0.16, '#ffcd42'],
  [0.35, '#fdb122'],
  [0.69, '#ffba21'],
  [0.88, '#ef8c00'],
  [0.96, '#ce6401'],
  [1, '#a94b07'],
];
const Tube = memo(function Tube({ index }) {
  const id = 'tube' + index,
    glass = 'url(#' + id + ')';
  const bubbles = randomSource(index);
  return (
    <>
      <defs>
        <Gradient id={id} colors={glassColors} />
        <Gradient id={id + 'h'} colors={syrup} />
        <radialGradient id={id + 's'} cx=".34" cy=".26" r=".78">
          <stop stopColor="#fff" />
          <stop offset=".17" stopColor="#f9fcff" />
          <stop offset=".42" stopColor="#b8d0e4" />
          <stop offset=".55" stopColor="#7a94ac" />
          <stop offset=".61" stopColor="#354251" />
          <stop offset=".83" stopColor="#586774" />
          <stop offset="1" stopColor="#f4f7f9" />
        </radialGradient>
      </defs>
      <path
        d="M18 335Q19 330 80 327Q141 330 142 335V343Q142 350 80 350T18 343Z"
        fill={glass}
        stroke="#6699b7"
        strokeWidth="1.5"
      />
      <ellipse cx="80" cy="335" rx="62" ry="7" fill="#d5ebf8" stroke="#92b8ce" strokeWidth="1.5" />
      <path
        d="M31 29L31 324Q31 336 80 336T129 324V29Z"
        fill={glass}
        stroke="#6598b8"
        strokeWidth="2"
        fillOpacity=".63"
      />
      <path
        d="M35 106V318Q35 327 80 327T125 318V106Z"
        fill={'url(#' + id + 'h)'}
        stroke="#ae600d"
      />
      <ellipse cx="80" cy="106" rx="45" ry="5" stroke="#c8780c" strokeWidth="1.4" fill="#ffda50" />
      <path
        d="M42 105Q74 99 107 104"
        fill="none"
        stroke="#fff7b4"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      {Array.from({ length: 26 }, (_, i) => (
        <circle
          key={i}
          cx={41 + bubbles() * 78}
          cy={116 + bubbles() * 196}
          r={0.45 + bubbles() * 1.6}
          fill="#ffee92"
          stroke="#bf7214"
          strokeWidth=".5"
          opacity=".65"
        />
      ))}
      <ellipse cx="80" cy="29" rx="52" ry="6.6" fill={glass} stroke="#729cb8" strokeWidth="1.7" />
      <ellipse cx="80" cy="28" rx="47" ry="4.5" fill="#e9f7ff" stroke="#b0cedd" strokeWidth="1.3" />
      <path
        d="M38 37v281M119 39v279"
        stroke="#fff"
        strokeWidth="3.5"
        opacity=".66"
        strokeLinecap="round"
      />
      <path d="M112 39v279" stroke="#fff" strokeWidth="1.6" opacity=".43" strokeLinecap="round" />
      <g fill="#4a3923" fontFamily="Arial,sans-serif" fontWeight="600" fontSize="11.5">
        <text x="73" y="53">
          mL
        </text>
        {marks.map(ml => (
          <g key={ml} transform={'translate(0 ' + tickY(ml) + ')'}>
            <path
              d={ml % 50 ? 'M41 0h8' : 'M41 0h18'}
              fill="none"
              stroke="#674626"
              strokeWidth={ml % 50 ? 1 : 1.65}
            />
            {ml % 50 === 0 && (
              <text x="43" y="-3">
                {ml}
              </text>
            )}
          </g>
        ))}
      </g>
    </>
  );
});
// 左右对称的夹座扣在玻璃卷边上，银色滑杆带动内侧弧形夹垫。
function ReleaseClip({ index, value }) {
  const id = 'clip' + index;
  return (
    <g transform={'translate(80 ' + releaseY + ')'}>
      <defs>
        <linearGradient id={id} x2="0" y2="1">
          <stop stopColor="#67b5ed" />
          <stop offset=".25" stopColor="#3387cd" />
          <stop offset=".72" stopColor="#2568a6" />
          <stop offset="1" stopColor="#224b7a" />
        </linearGradient>
        <linearGradient id={id + 'rail'} x2="0" y2="1">
          <stop stopColor="#667d8b" />
          <stop offset=".28" stopColor="#fff" />
          <stop offset=".66" stopColor="#b7c9da" />
          <stop offset="1" stopColor="#5b7389" />
        </linearGradient>
      </defs>
      {[-1, 1].map(side => (
        <g key={side} transform={'scale(' + side + ' 1)'}>
          <g transform={'translate(' + jawTravel(value) + ' 0)'}>
            <rect
              x="21"
              y="-3.6"
              width="23"
              height="7.2"
              rx="1.2"
              fill={'url(#' + id + 'rail)'}
              stroke="#52697c"
              strokeWidth=".85"
            />
            <path
              d="M14 -9 Q19 0 14 9 H20 L24 5 V-5 L20 -9Z"
              fill="#31475c"
              stroke="#203445"
              strokeWidth=".9"
              strokeLinejoin="round"
            />
            <path d="M17 -7Q21 0 17 7" fill="none" stroke="#8097a6" strokeWidth="1.5" />
          </g>
          <path d="M41 -7H55V26H52V16H41Z" fill="#344f67" stroke="#233e55" />
          <rect x="44" y="4" width="10" height="10" fill={'url(#' + id + 'rail)'} />
          <rect
            x="39"
            y="-9"
            width="19"
            height="18"
            rx="4"
            fill={'url(#' + id + ')'}
            stroke="#204e76"
            strokeWidth="1.3"
          />
          <path
            d="M39 13H57V26H52V17H39Z"
            fill={'url(#' + id + ')'}
            stroke="#1d527f"
            strokeWidth="1.1"
            strokeLinejoin="round"
          />
          <circle cx="48.5" cy="0" r="4.6" stroke="#143b5e" fill={'url(#' + id + 'rail)'} />
          <path d="M47 1.6L50 -1.6" stroke="#314a60" strokeWidth="1.4" strokeLinecap="round" />
        </g>
      ))}
    </g>
  );
}
export function Glass({ value, index }) {
  const cy = ballY(value);
  return (
    <svg viewBox="0 -24 160 384" aria-hidden="true">
      <Tube index={index} />
      <g transform={'translate(80 ' + cy + ')'}>
        <circle
          r={ballRadius}
          fill={'url(#tube' + index + 's)'}
          stroke="#394754"
          strokeWidth="1.3"
        />
        <ellipse cx="-5" cy="-7" rx="5" ry="3.4" fill="white" />
        <path
          d="M-10 10q10 7 20 0"
          stroke={value ? '#ffeab8' : '#fff'}
          strokeWidth="1.6"
          strokeLinecap="round"
          opacity=".78"
          fill="none"
        />
      </g>
      <ReleaseClip index={index} value={value} />
    </svg>
  );
}

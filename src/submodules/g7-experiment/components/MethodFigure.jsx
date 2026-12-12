import s from '../styles/Inquiry.module.css';
import marking from '../assets/method-marking.webp';
import displacement from '../assets/method-displacement.webp';
import beaker from '../assets/method-beaker.webp';

const photos = [
  [marking, '面团放在案板上，横向标出长，前后方向标出宽，从案板到面团最高处标出高。'],
  [displacement, '面团浸在装满水的玻璃杯中，水从杯口溢出，流进杯子下方的水盆。'],
  [beaker, '相同刻度的烧杯，左边是发酵前的面团，右边是发酵后的面团。'],
];

// 图示按原图坐标绘制，缩略图与放大图共用标记。
function Dimension({ from, to, color, guides, label, at }) {
  const dx = to[0] - from[0],
    dy = to[1] - from[1];
  const length = Math.hypot(dx, dy);
  return (
    <g fill={color}>
      <path d={guides} stroke={color} fill="none" strokeWidth="7" strokeDasharray="18 12" />
      <g transform={`translate(${from.join(' ')}) rotate(${(Math.atan2(dy, dx) * 180) / Math.PI})`}>
        <path d={`M24 0 H${length - 24}`} stroke={color} strokeWidth="12" />
        <path d={`M0 0L44 -23V23Z M${length} 0l-44 -23v46Z`} />
      </g>
      <text
        x={at[0]}
        y={at[1]}
        textAnchor="middle"
        dominantBaseline="central"
        stroke="#fff"
        strokeWidth="12"
        paintOrder="stroke"
        fontSize="90"
        fontWeight="700"
      >
        {label}
      </text>
    </g>
  );
}
function Dimensions() {
  return (
    <>
      <Dimension
        from={[244, 798]}
        to={[1218, 798]}
        color="#105da7"
        guides="M244 566V830M1218 499V830"
        label="长"
        at={[731, 866]}
      />
      <Dimension
        from={[131, 711]}
        to={[305, 354]}
        color="#af430e"
        guides="M90 711H552M238 354H357"
        label="宽"
        at={[112, 488]}
      />
      <Dimension
        from={[1330, 168]}
        to={[1330, 542]}
        color="#653c9c"
        guides="M822 168H1374M1198 542H1374"
        label="高"
        at={[1443, 353]}
      />
    </>
  );
}

function Overflow() {
  return (
    <g fill="#163e5d">
      <path d="M1125 350L1255 220" stroke="white" strokeWidth="18" />
      <path d="M1125 350L1255 220" stroke="#246ca9" strokeWidth="9" />
      <circle cx="1125" cy="350" r="16" fill="#246ca9" stroke="white" strokeWidth="7" />
      <rect x="1200" y="135" width="328" height="100" rx="18" fill="#fffffff2" />
      <text
        x="1364"
        y="185"
        textAnchor="middle"
        dominantBaseline="central"
        fontSize="68"
        fontWeight="700"
      >
        溢出的水
      </text>
    </g>
  );
}

// 两个同规格烧杯使用同一条刻度轴，沿用题图每 40 mL 一个标记值。
function Graduation({ x, label }) {
  return (
    <g transform={`translate(${x} 0)`} fill="#163e5d">
      <text x="49" y="164" fontSize="56" fontWeight="600" textAnchor="middle">
        mL
      </text>
      {Array.from({ length: 17 }, (_, i) => {
        const value = 40 + i * 10;
        const major = value % 40 === 0;
        return (
          <g key={value} transform={`translate(0 ${820 - 3 * value})`}>
            <path d={`M0 0H${major ? 103 : 48}`} stroke="#193f5e" strokeWidth={major ? 9 : 6} />
            {major && (
              <text
                x="121"
                y="0"
                dominantBaseline="central"
                fontWeight="600"
                fontSize="60"
                stroke="#ffffffa8"
                strokeWidth="6"
                paintOrder="stroke"
              >
                {value}
              </text>
            )}
          </g>
        );
      })}
      <rect x="246" y="109" rx="16" width="226" height="90" fill="#ffffffed" />
      <text
        x="359"
        y="154"
        dominantBaseline="central"
        textAnchor="middle"
        fontSize="62"
        fontWeight="700"
      >
        {label}
      </text>
    </g>
  );
}
export default function MethodFigure({ index }) {
  const [src, label] = photos[index];
  return (
    <span className={s.methodFigure} role="img" aria-label={label}>
      <img src={src} alt="" />
      <svg viewBox="0 0 1672 941" aria-hidden="true">
        {index === 0 && <Dimensions />}
        {index === 1 && <Overflow />}
        {index === 2 && (
          <>
            <Graduation x={252} label="发酵前" />
            <Graduation x={988} label="发酵后" />
          </>
        )}
      </svg>
    </span>
  );
}

import { memo, useMemo } from 'react';
import {
  profile,
  skin,
  W,
  H,
  randomSource,
  ballY,
  ballRadius,
  releaseY,
  jawTravel,
  marks,
  tickY,
} from './profile';

const curve = Array.from({ length: 177 }, (_, i) => profile(i / 176));
function point({ x, y, r, dx, dy }, k) {
  return (x + dy * r * k).toFixed(1) + ' ' + (y - dx * r * k).toFixed(1);
}
function line(k, from = 0, to = 176) {
  const pts = curve.slice(from, to + 1).map(p => point(p, k));
  return pts;
}
function band(a, b, from, to) {
  return 'M' + line(a, from, to).join('L') + 'L' + line(b, from, to).reverse().join('L') + 'Z';
}
const outline = band(1, -1);
const projected = Array.from({ length: 301 }, (_, i) => profile(i / 300));
function patches(index, amount) {
  if (!amount) return '';
  if (amount >= 100) return outline;
  const { rank } = skin(index);
  // 在果皮正面追踪黑斑轮廓。相邻边的中点以二次曲线相连，放大时仍保留平滑的边缘。
  const nx = 300,
    ny = 72,
    stride = nx + 1;
  const links = new Map();
  const add = (a, b) => {
    if (!links.has(a)) links.set(a, []);
    links.get(a).push(b);
  };
  const rows = Array.from(
    { length: ny },
    (_, j) => W * Math.floor(H * (0.5 + Math.asin((2 * j + 1) / ny - 1) / (2 * Math.PI)))
  );
  const filled = (i, j) =>
    i >= 0 &&
    i < nx &&
    j >= 0 &&
    j < ny &&
    rank[rows[j] + Math.floor((W * (i + 0.5)) / nx)] < amount;
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      if (!filled(i, j)) continue;
      const a = j * stride + i,
        b = a + stride;
      if (!filled(i, j - 1)) add(a, a + 1);
      if (!filled(i + 1, j)) add(a + 1, b + 1);
      if (!filled(i, j + 1)) add(b + 1, b);
      if (!filled(i - 1, j)) add(b, a);
    }
  }
  function position(key) {
    const { x, y, dx, dy, r } = projected[key % stride];
    const h = ((Math.floor(key / stride) * 2) / ny - 1) * r;
    return [x + dy * h, y - dx * h];
  }
  const coord = ([x, y]) => x.toFixed(2) + ' ' + y.toFixed(2);
  const mid = (a, b) => coord([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]);
  let path = '';
  while (links.size) {
    const start = links.keys().next().value;
    let loop = [];
    let next = start;
    do {
      const edge = links.get(next);
      loop.push(position(next));
      const to = edge.pop();
      if (!edge.length) links.delete(next);
      next = to;
    } while (next !== start);
    if (loop.length > 9) {
      const points = [];
      for (let i = 0; i < loop.length; i += 3) {
        const a = loop[i],
          b = loop[(i + 1) % loop.length],
          c = loop[(i + 2) % loop.length];
        points.push([(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3]);
      }
      loop = points;
    }
    path += 'M' + mid(loop[loop.length - 1], loop[0]);
    for (let j = 0; j < loop.length; j++)
      path += 'Q' + coord(loop[j]) + ' ' + mid(loop[j], loop[(j + 1) % loop.length]);
    path += 'Z';
  }
  return path;
}
const Banana = memo(function Banana({ index, amount }) {
  const id = 'peel' + index;
  const spots = useMemo(() => patches(index, amount), [index, amount]);
  const flecks = useMemo(() => {
    const rand = randomSource(index);
    return Array.from({ length: 80 }, (_, n) => {
      const [x, y] = point(curve[40 + Math.floor(rand() * 118)], rand() * 1.8 - 0.9).split(' ');
      return <ellipse key={n} cx={x} cy={y} rx={0.2 + rand() * 1.25} ry={0.2 + rand() * 0.55} />;
    });
  }, [index]);
  return (
    <svg viewBox="0 0 300 150" aria-hidden="true">
      <defs>
        <linearGradient id={id}>
          <stop stopColor="#878128" />
          <stop offset=".14" stopColor="#ebba29" />
          <stop offset=".32" stopColor="#ffe044" />
          <stop offset=".72" stopColor="#ffda2b" />
          <stop offset="1" stopColor="#f3ac21" />
        </linearGradient>
        <linearGradient id={id + 'd'} x1=".25" y1="0" x2=".4" y2="1">
          <stop stopColor="#764629" />
          <stop offset=".65" stopColor="#58341e" />
          <stop offset="1" stopColor="#36221a" />
        </linearGradient>
        <clipPath id={id + 'c'}>
          <path d={outline} />
        </clipPath>
      </defs>
      <path
        d={outline}
        fill={'url(#' + id + ')'}
        stroke="#a06011"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <g clipPath={'url(#' + id + 'c)'}>
        <path d={band(0.7, 0.1)} fill="#ffef83" opacity=".68" />
        <path d={band(-0.25, -1)} fill="#ec9515" opacity=".58" />
        <path
          d={spots}
          fill={'url(#' + id + 'd)'}
          fillRule="evenodd"
          stroke="#412215"
          strokeWidth=".21"
          strokeLinejoin="round"
        />
        <path d={band(0.94, 0.73)} fill="#fffbde" opacity=".18" />
        <path d={band(0.57, 0.43, 30, 159)} fill="#fff" opacity=".24" />
        <path d={band(-0.65, -1)} fill="#7f3914" opacity=".24" />
        <path
          d={'M' + line(-0.29, 17, 166).join('L')}
          fill="none"
          stroke="#793b0c"
          strokeWidth="1.1"
          opacity=".36"
        />
        <path
          d={'M' + line(-0.23, 28, 162).join('L')}
          fill="none"
          stroke="#fff3b8"
          strokeWidth="1"
          opacity=".46"
        />
        <g fill="#804713" opacity=".54">
          {flecks}
        </g>
        <path d={band(1, -1, 0, 6) + band(1, -1, 169, 176)} fill="#59351c" />
      </g>
      <path d="M12 17L10 12Q10 8 17 8L21 11L17 16Z M272 45l3-5 5-3 4 3-3 7-4 2z" fill="#54351d" />
      <path d="M19 21l7 7M275 45l3-4" stroke="#ffed8c" strokeLinecap="round" strokeWidth="1.7" />
    </svg>
  );
});
export function Fruit({ index, value }) {
  return <Banana index={index} amount={Math.round(value * 100)} />;
}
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
export function Glass({ value, index, detail }) {
  const cy = ballY(value);
  const top = Math.max(-24, Math.min(140, cy - 110));
  return (
    <svg viewBox={detail ? '0 ' + top + ' 160 220' : '0 -24 160 384'} aria-hidden="true">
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

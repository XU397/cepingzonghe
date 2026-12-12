import React, { memo, useMemo } from 'react';
import { profile, skin, W, H } from './peel';
import { randomSource } from '@shared/experiment/observation/randomSource';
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

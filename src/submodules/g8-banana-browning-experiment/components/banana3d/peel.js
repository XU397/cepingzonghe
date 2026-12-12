import { randomSource } from '@shared/experiment/observation/randomSource';
// 两种视图共享香蕉的中心线、横截面与每个样品固定的斑块分布。
const spine = [
  [17, 14, 6],
  [20, 20, 6.5],
  [29, 29, 5.5],
  [40, 44, 8],
  [54, 62, 16],
  [77, 82, 22],
  [105, 96, 25],
  [138, 105, 26],
  [173, 106, 26],
  [207, 100, 25],
  [235, 88, 22],
  [254, 73, 17],
  [268, 56, 10],
  [274, 47, 5],
  [278, 42, 3.5],
];
const lerp = (a, b, t) => a + (b - a) * t;
function section(u) {
  const t = Math.max(0, Math.min(1, u)) * (spine.length - 1),
    i = Math.min(spine.length - 2, Math.floor(t)),
    f = t - i;
  const a = spine[Math.max(0, i - 1)],
    b = spine[i],
    c = spine[i + 1],
    d = spine[Math.min(spine.length - 1, i + 2)];
  return b.map(
    (v, j) =>
      v +
      0.5 *
        f *
        (c[j] -
          a[j] +
          f * (2 * a[j] - 5 * v + 4 * c[j] - d[j] + f * (3 * (v - c[j]) + d[j] - a[j])))
  );
}
export function profile(u) {
  const [x, y, r] = section(u),
    [ax, ay] = section(u - 0.001),
    [bx, by] = section(u + 0.001);
  const length = Math.hypot(bx - ax, by - ay);
  return { x, y, r, dx: (bx - ax) / length, dy: (by - ay) / length };
}
export const W = 448,
  H = 192;
const fields = new Map();
export function skin(index) {
  if (fields.has(index)) return fields.get(index);
  // 固定六种纹理，让低比例斑点在正面也能看见。
  const rand = randomSource([49, 106, 29, 120, 90, 53][index]);
  const scales = [4, 9, 18, 36, 72, 144].map(n => {
    const pitch = n * 3 + 1,
      grid = Float32Array.from({ length: n * pitch }, rand);
    return (u, v) => {
      const x = u * n * 3,
        y = v * n,
        i = Math.floor(x),
        j = Math.floor(y);
      const p = j * pitch + i,
        q = ((j + 1) % n) * pitch + i;
      const smooth = t => t * t * (3 - 2 * t);
      const row = k => lerp(grid[k], grid[k + 1], smooth(x - i));
      return lerp(row(p), row(q), smooth(y - j));
    };
  });
  const size = W * H,
    rank = new Uint16Array(size),
    bins = new Float64Array(1024);
  const gold = new Uint8ClampedArray(4 * size),
    dark = new Uint8ClampedArray(4 * size);
  let total = 0;
  for (let x = 0; x < W; x++) {
    const u = (x + 0.5) / W,
      { r } = profile(u);
    const weight = r * Math.max(6, Math.min(30, r * 1.25));
    const stem = Math.max(0, 1 - u / 0.27),
      tip = u < 0.033 || u > 0.966;
    for (let y = 0; y < H; y++) {
      const v = (y + 0.5) / H,
        i = y * W + x;
      const [a, b, c, d, e, f] = scales.map(fn => fn(u, v));
      const s = a * 0.34 + b * 0.23 + c * 0.16 + d * 0.13 + e * 0.09 + f * 0.05;
      const k = Math.floor(s * 1023);
      bins[k] += weight;
      total += weight;
      rank[i] = k;
      const grain = (rand() - 0.5) * 9 + (f - 0.5) * 12 + (e - 0.5) * 12 + (a - 0.5) * 10;
      const vein = 6 * Math.cos(10 * Math.PI * v + u * 3) + 2 * Math.cos(v * 172 + u * 5);
      const light = grain + vein - (rand() < 0.002 ? 62 : 0);
      const shade = grain + vein + 23 * (f - 0.5) + 34 * (b - 0.5) + 15 * (a - 0.5);
      const color = tip
        ? [85 + shade, 51 + shade, 22 + shade]
        : [255 + light - 120 * stem, 205 + light - 73 * stem, 28 + light];
      gold[4 * i] = color[0];
      gold[4 * i + 1] = color[1];
      gold[4 * i + 2] = color[2];
      gold[4 * i + 3] = 255;
      dark[4 * i] = 75 + shade;
      dark[4 * i + 1] = 42 + shade * 0.8;
      dark[4 * i + 2] = 26 + shade * 0.6;
      dark[4 * i + 3] = 255;
    }
  }
  // 将噪声按表面积加权排序，让同一位置随时间逐渐变黑。读数始终取自原模型。
  let sum = 0;
  for (let k = 0; k < bins.length; k++) {
    const amount = bins[k];
    bins[k] = Math.floor((100 * (sum + amount / 2)) / total);
    sum += amount;
  }
  for (let i = 0; i < size; i++) rank[i] = bins[rank[i]];
  const data = { rank, gold, dark };
  fields.set(index, data);
  return data;
}

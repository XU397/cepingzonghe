// 固定种子让同一样品在 SVG、3D 与回看时保持相同纹理。
export function randomSource(i) {
  let seed = 8353 + 2749 * i;
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

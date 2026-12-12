import React from 'react';
import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { Reading } from '@shared/shortInquiry/types';
import { task } from '../task';
import {
  cottage,
  droneY,
  fieldWidth,
  project,
  projection,
  trees,
} from '../components/flightGeometry';

afterEach(cleanup);
const model = task.experiment;
const Scene = model.Svg;
const scene = {
  params: { height: 100, focalLength: 24 },
  running: false,
  progress: 1,
  reducedMotion: true,
};

it('地面及调参后无照片和读数，拍摄后立即显示照片、读数和单位', () => {
  const display = (result: null | Reading) => {
    const props = { ...scene, result };
    return (
      <>
        <Scene {...props} />
        {model.renderReading(props)}
      </>
    );
  };
  const view = render(display(null));
  expect(view.container).toHaveTextContent('未测量');
  expect(view.queryByLabelText('航拍照片')).toBeNull();
  view.rerender(display(model.compute(scene.params)));
  expect(view.getByLabelText('航拍照片')).toBeInTheDocument();
  expect(view.container).toHaveTextContent('1.00 厘米/像素');
  view.rerender(display(null));
  expect(view.container).not.toHaveTextContent('1.00');
  expect(view.queryByLabelText('航拍照片')).toBeNull();
});

it('相同高度下长焦缩小取景范围，相同焦距下升高扩大取景范围', () => {
  const width = (height: number, focalLength: number) => fieldWidth({ height, focalLength });
  expect(width(0, 24)).toBe(0);
  expect(width(100, 8)).toBeGreaterThan(width(100, 24));
  expect(width(100, 50)).toBeLessThan(width(100, 24));
  expect(width(300, 50)).toBeGreaterThan(width(200, 50));
  expect(width(300, 24)).toBeCloseTo(width(100, 8));
});

it('初始素材及完整九点参考图均可访问', () => {
  const Background = task.media![2]!;
  const Graph = task.media![7]!;
  const view = render(
    <>
      <Background />
      <Graph />
    </>
  );
  expect(view.getByAltText('无人机航拍示意图')).toBeInTheDocument();
  const chart = view.getByRole('img', { name: /地面采样距离关系曲线/ });
  expect(chart.querySelectorAll('circle')).toHaveLength(9);
  expect(chart).toHaveTextContent('9.04');
  expect(chart).toHaveTextContent('0.48');
});

it('WebGL2 无法创建时回退一次，仍保留当前照片，不误报首帧就绪', async () => {
  const Loaded = (await model.loadScene()).default;
  const onReady = vi.fn();
  const onFallback = vi.fn();
  const noContext = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  try {
    const view = render(
      <Loaded {...scene} result={{ gsd: 1 }} onReady={onReady} onFallback={onFallback} />
    );
    expect(view.getByLabelText('航拍照片')).toBeInTheDocument();
    expect(onFallback).toHaveBeenCalledTimes(1);
    expect(onReady).not.toHaveBeenCalled();
    const canvas = view.container.querySelector('canvas')!;
    view.unmount();
    canvas.dispatchEvent(new Event('webglcontextlost'));
    expect(onFallback).toHaveBeenCalledTimes(1);
  } finally {
    noContext.mockRestore();
  }
});

it('固定取景不切掉地景和最高位置的旋翼，停机坪留足离地与旋翼间隙', () => {
  const visible = (x: number, y: number, z: number) => {
    const [u, v] = project(x, y, z);
    expect(Math.abs(u)).toBeLessThan(projection.width / 2);
    expect(Math.abs(v)).toBeLessThan(projection.height / 2);
  };
  expect(droneY(0) - 1.045).toBeGreaterThanOrEqual(0.095);
  for (const s of [-1, 1])
    for (const t of [-1, 1]) {
      visible(s * 9, -0.8, t * 6);
      visible(s * 3.2, droneY(300) + 0.78, t * 2.35);
      const x = s * 2.08,
        z = t * 1.25;
      expect(
        Math.hypot(
          Math.max(0, Math.abs(x - cottage.x) - 1.75),
          Math.max(0, Math.abs(z - cottage.z) - 1.5)
        )
      ).toBeGreaterThan(1.09);
      for (const [tx, tz, scale] of trees)
        expect(Math.hypot(x - tx, z - tz)).toBeGreaterThan(1.09 + 0.89 * scale);
    }
});

it('真实三维装配的顶点有效，机身、地形和桨叶均有立体厚度', async () => {
  const { makeAircraft, makeTerrain, makeBlades } = await import('../components/flightObjects');
  const meshes = [makeAircraft(), makeTerrain(), makeBlades()];
  try {
    for (const { geometry } of meshes) {
      geometry.computeBoundingBox();
      const bounds = geometry.boundingBox!;
      expect(bounds.isEmpty()).toBe(false);
      for (const axis of ['x', 'y', 'z'] as const) {
        expect(bounds.max[axis] - bounds.min[axis]).toBeGreaterThan(0);
      }
      for (const key of ['position', 'normal', 'color']) {
        expect(geometry.getAttribute(key).array.every(Number.isFinite)).toBe(true);
      }
    }
    const skids = meshes[0].geometry.boundingBox!.min.y + droneY(0);
    expect(skids).toBeCloseTo(0.1, 3);
  } finally {
    for (const mesh of meshes) {
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
  }
});

import React from 'react';
import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
// 小样测试复用提升后的正式 Canvas（生产与 dev 单一实现）
import BunFermentation3DCanvas from '../../components/bun3d/BunFermentation3DCanvas';
import { doughMarkerState, volumeToHeight } from '../../components/bun3d/bun3dGeometry';

vi.mock('@react-three/fiber', () => ({
  Canvas: () => {
    throw new Error('WebGL context unavailable');
  },
  useFrame: vi.fn(),
  useThree: vi.fn(),
}));

vi.mock('@react-three/drei', () => {
  const useGLTF = vi.fn();
  useGLTF.preload = vi.fn();
  return {
    ContactShadows: () => null,
    Html: () => null,
    OrbitControls: () => null,
    OrthographicCamera: () => null,
    useGLTF,
  };
});

const volumes = { 20: 70, 25: 70, 30: 70, 35: 70, 40: 70 };
const props = {
  animation: { key: 0, from: volumes, to: volumes, active: false },
  readout: { hours: 1, volumes },
  running: false,
  reducedMotion: false,
  rotationRequest: { direction: 0, key: 0 },
  elevation: 28,
  onElevationChange: vi.fn(),
};

describe('BunFermentation3DCanvas failure handling', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('shows the fallback instead of unmounting the page when Canvas creation fails', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    render(<BunFermentation3DCanvas {...props} />);

    expect(screen.getByRole('alert')).toHaveTextContent('3D 场景未能启动');
    expect(screen.getByRole('alert')).toHaveTextContent('请确认浏览器已启用 WebGL');
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });
});

/**
 * marker 声明态回归（终态隐藏探针陈旧——冷加载过期直达）：
 * data-dough-volume/height 的 JSX 属性必须对当前 props 语义正确——
 * running=false（含 reduced-motion、加载超时直达终态）时声明输出
 * animation.to 的体积/高度，不依赖 Html portal 时序下的命令式补写；
 * 运行中由 useFrame 连续覆盖；初始/重置（from=to 初始体积）保持零态。
 */
describe('doughMarkerState — marker 声明态语义', () => {
  const from = { 20: 70, 25: 70, 30: 70, 35: 70, 40: 70 };
  // p2 实测目标（3 小时档）
  const to = { 20: 75, 25: 105, 30: 98, 35: 95, 40: 70 };

  it('冷加载过期直达终态（running=false）：声明输出 animation.to 体积与高度', () => {
    const state = doughMarkerState(
      { key: 'bun_fermentation_exp_run_1', from, to, startedAt: 12345 },
      false,
      false,
      '25'
    );
    expect(state.volume).toBe(105);
    expect(state.height).toBe(volumeToHeight(105));
  });

  it('reduced-motion（running=true）同样声明终态', () => {
    const state = doughMarkerState({ key: 'bun_fermentation_exp_run_1', from, to }, true, true, '20');
    expect(state.volume).toBe(75);
    expect(state.height).toBe(volumeToHeight(75));
  });

  it('运行中声明起始态（由 useFrame/effect 连续覆盖）', () => {
    const state = doughMarkerState(
      { key: 'bun_fermentation_exp_run_1', from, to, startedAt: 12345 },
      true,
      false,
      '25'
    );
    expect(state.volume).toBe(70);
    expect(state.height).toBe(volumeToHeight(70));
  });

  it('初始/重置（from=to 初始体积）保持零态', () => {
    const zero = { 20: 70, 25: 70, 30: 70, 35: 70, 40: 70 };
    const state = doughMarkerState({ key: 'idle', from: zero, to: zero }, false, false, '40');
    expect(state.volume).toBe(70);
    expect(state.height).toBe(volumeToHeight(70));
  });
});

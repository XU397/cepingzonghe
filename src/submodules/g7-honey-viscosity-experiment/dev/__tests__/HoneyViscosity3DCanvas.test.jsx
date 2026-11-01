import React from 'react';
import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
// 小样测试复用提升后的正式 Canvas（生产与 dev 单一实现）
import HoneyViscosity3DCanvas from '../../components/honey3d/HoneyViscosity3DCanvas';
import { HONEY_LAYOUT, ballMarkerState } from '../../components/honey3d/honey3dGeometry';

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

const props = {
  animation: { key: 0, snapshot: null },
  readout: null,
  running: false,
  reducedMotion: false,
  rotationRequest: { direction: 0, key: 0 },
  elevation: 26,
  temperature: 25,
  onElevationChange: vi.fn(),
};

describe('HoneyViscosity3DCanvas failure handling', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('shows the fallback instead of unmounting the page when Canvas creation fails', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    render(<HoneyViscosity3DCanvas {...props} />);

    expect(screen.getByRole('alert')).toHaveTextContent('3D 场景未能启动');
    expect(screen.getByRole('alert')).toHaveTextContent('请确认浏览器已启用 WebGL');
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });
});

/**
 * marker 声明态回归（终态隐藏探针陈旧——冷加载过期直达）：
 * data-ball-y/progress 的 JSX 属性必须对当前 props 语义正确——有运行快照
 * 且 running=false（含 reduced-motion、加载超时直达终态）时声明输出终点，
 * 不依赖 Html portal 时序下的命令式补写；运行中由 useFrame 连续覆盖；
 * 无快照（初始/重置）保持零态。
 */
describe('ballMarkerState — marker 声明态语义', () => {
  const snapshot = { temperature: 19, fallTimes: { 15: 16.5, 17: 5.7, 19: 2.9, 21: 1.5 } };

  it('冷加载过期直达终态（快照在、running=false）：声明终点 y 与 progress=1', () => {
    const state = ballMarkerState({ key: 'honey_exp_run_1', snapshot, startedAt: 12345 }, false, false);
    expect(state.y).toBe(HONEY_LAYOUT.ballEndY);
    expect(state.progress).toBe(1);
  });

  it('reduced-motion（running=true）同样声明终态', () => {
    const state = ballMarkerState({ key: 'honey_exp_run_1', snapshot }, true, true);
    expect(state.y).toBe(HONEY_LAYOUT.ballEndY);
    expect(state.progress).toBe(1);
  });

  it('运行中声明起始态（由 useFrame/effect 连续覆盖）', () => {
    const state = ballMarkerState({ key: 'honey_exp_run_1', snapshot, startedAt: 12345 }, true, false);
    expect(state.y).toBe(HONEY_LAYOUT.ballStartY);
    expect(state.progress).toBe(0);
  });

  it('初始/重置（无快照）保持零态', () => {
    const state = ballMarkerState({ key: 'idle', snapshot: null }, false, false);
    expect(state.y).toBe(HONEY_LAYOUT.ballStartY);
    expect(state.progress).toBe(0);
  });
});

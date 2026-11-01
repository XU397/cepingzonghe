import React from 'react';
import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
// 小样测试复用提升后的正式 Canvas（生产与 dev 单一实现）
import BananaBrowning3DCanvas from '../../components/banana3d/BananaBrowning3DCanvas';
import { BANANA_VIEW, createRunSnapshot } from '../../components/banana3d/banana3dGeometry';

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

const snapshot = createRunSnapshot(0);
const props = {
  animation: { key: 0, from: snapshot, to: snapshot, frames: [snapshot], startedAt: 0, duration: 0 },
  displayedSnapshot: snapshot,
  running: false,
  reducedMotion: false,
  rotationRequest: { direction: 0, key: 0 },
  elevation: BANANA_VIEW.default,
  onElevationChange: vi.fn(),
};

describe('BananaBrowning3DCanvas failure handling', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('shows the fallback instead of unmounting the page when Canvas creation fails', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    render(<BananaBrowning3DCanvas {...props} />);

    expect(screen.getByRole('alert')).toHaveTextContent('3D 场景未能启动');
    expect(screen.getByRole('alert')).toHaveTextContent('请确认浏览器已启用 WebGL');
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });
});

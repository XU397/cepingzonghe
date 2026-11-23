import React from 'react';
import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import CampusMap3DCanvas from '../CampusMap3DCanvas';
import { createTraversal } from '../campus3dGeometry';

vi.mock('@react-three/fiber', () => ({
  Canvas: () => {
    throw new Error('WebGL context unavailable');
  },
  useThree: vi.fn(),
  useFrame: vi.fn(),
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
  traversal: createTraversal(),
  movement: null,
  rotationRequest: { direction: 0, key: 0 },
  elevation: 38,
  onElevationChange: vi.fn(),
  onVisit: vi.fn(),
};

describe('CampusMap3DCanvas failure handling', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('shows the fallback instead of unmounting the page when Canvas creation fails', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    render(<CampusMap3DCanvas {...props} />);
    expect(screen.getByRole('alert')).toHaveTextContent('3D 校园未能启动');
    expect(screen.getByRole('alert')).toHaveTextContent('请确认浏览器已启用 WebGL');
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });
});

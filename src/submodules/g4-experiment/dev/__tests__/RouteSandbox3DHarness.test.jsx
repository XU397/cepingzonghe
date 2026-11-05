import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import RouteSandbox3DHarness from '../RouteSandbox3DHarness';

vi.mock('../RouteSandbox3DCanvas', () => ({
  default: ({ activeRoute, replayKey, playing, rotationRequest, elevation }) => (
    <div
      data-testid="route-3d-canvas"
      data-route={activeRoute.id}
      data-replay={replayKey}
      data-playing={playing}
      data-rotation-direction={rotationRequest.direction}
      data-rotation-key={rotationRequest.key}
      data-elevation={elevation}
    />
  ),
}));

describe('G4 standalone 3D harness', () => {
  it('selects and replays all five routes without a formal answer pipeline', () => {
    render(<RouteSandbox3DHarness />);
    expect(screen.getAllByRole('button', { name: /^选择路线 / })).toHaveLength(5);
    expect(screen.getByTestId('route-3d-canvas')).toHaveAttribute('data-route', '1');
    const routeFour = screen.getByRole('button', { name: '选择路线 4' });
    fireEvent.click(routeFour);
    expect(routeFour).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('route-3d-canvas')).toHaveAttribute('data-route', '4');
    expect(screen.getByTestId('route-3d-canvas')).toHaveAttribute('data-replay', '1');
    fireEvent.click(routeFour);
    expect(screen.getByTestId('route-3d-canvas')).toHaveAttribute('data-replay', '2');
  });

  it('retains local editable mileage independently across route switches', () => {
    render(<RouteSandbox3DHarness />);
    expect(screen.getAllByRole('spinbutton')).toHaveLength(2);
    const routeOne = screen.getByRole('spinbutton', { name: '填写路线 1 的路程' });
    const routeFive = screen.getByRole('spinbutton', { name: '填写路线 5 的路程' });
    fireEvent.change(routeOne, { target: { value: '7.90' } });
    fireEvent.change(routeFive, { target: { value: '7.88' } });
    fireEvent.click(screen.getByRole('button', { name: '选择路线 2' }));
    fireEvent.click(screen.getByRole('button', { name: '选择路线 1' }));
    expect(routeOne).toHaveValue(7.9);
    expect(routeFive).toHaveValue(7.88);
  });

  it('pauses and resumes only the visual vehicle demonstration', () => {
    render(<RouteSandbox3DHarness />);
    fireEvent.click(screen.getByRole('button', { name: '暂停车辆演示' }));
    expect(screen.getByTestId('route-3d-canvas')).toHaveAttribute('data-playing', 'false');
    fireEvent.click(screen.getByRole('button', { name: '播放车辆演示' }));
    expect(screen.getByTestId('route-3d-canvas')).toHaveAttribute('data-playing', 'true');
  });

  it('requests left, right and reset camera rotation without changing the route', () => {
    render(<RouteSandbox3DHarness />);
    const canvas = screen.getByTestId('route-3d-canvas');
    fireEvent.click(screen.getByRole('button', { name: '向左旋转沙盘' }));
    expect(canvas).toHaveAttribute('data-rotation-direction', '-1');
    expect(canvas).toHaveAttribute('data-rotation-key', '1');
    fireEvent.click(screen.getByRole('button', { name: '向右旋转沙盘' }));
    expect(canvas).toHaveAttribute('data-rotation-direction', '1');
    expect(canvas).toHaveAttribute('data-rotation-key', '2');
    fireEvent.click(screen.getByRole('button', { name: '复位沙盘视角' }));
    expect(canvas).toHaveAttribute('data-rotation-direction', '0');
    expect(canvas).toHaveAttribute('data-rotation-key', '3');
    expect(canvas).toHaveAttribute('data-route', '1');
  });

  it('adjusts elevation with presets and slider, then restores it on view reset', () => {
    render(<RouteSandbox3DHarness />);
    const canvas = screen.getByTestId('route-3d-canvas');
    fireEvent.click(screen.getByRole('button', { name: '切换平视视角' }));
    expect(canvas).toHaveAttribute('data-elevation', '5');
    fireEvent.click(screen.getByRole('button', { name: '切换俯视视角' }));
    expect(canvas).toHaveAttribute('data-elevation', '78');
    fireEvent.change(screen.getByRole('slider', { name: '调整沙盘俯视角度' }), {
      target: { value: '46' },
    });
    expect(canvas).toHaveAttribute('data-elevation', '46');
    fireEvent.click(screen.getByRole('button', { name: '复位沙盘视角' }));
    expect(canvas).toHaveAttribute('data-elevation', '33');
  });

  it('does not reveal editable route arithmetic or total distance in the caption', () => {
    const { container } = render(<RouteSandbox3DHarness />);
    const caption = container.querySelector('[data-active-route-caption]');
    expect(caption).toHaveTextContent('观察路线与各段里程，计算总路程');
    expect(caption.textContent).not.toContain('+');
    expect(caption.textContent).not.toContain('=');
    expect(caption.textContent).not.toContain('7.9');
    fireEvent.click(screen.getByRole('button', { name: '选择路线 5' }));
    expect(caption.textContent).not.toContain('7.88');
  });
});

import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import BunFermentation3DHarness from '../BunFermentation3DHarness';

vi.mock('../../components/bun3d/BunFermentation3DCanvas', () => ({
  default: () => <div data-testid="bun-3d-scene" />,
}));

const volume = temperature =>
  screen.getByTestId('bun-3d-accessible-volumes')
    .querySelector(`[data-accessible-volume="${temperature}"]`).textContent;

const setHours = target => {
  const current = Number(screen.getByTestId('hours-value').textContent.replace('小时', ''));
  const button = screen.getByRole('button', { name: target > current ? '增加发酵时长' : '减少发酵时长' });
  for (let hour = current; hour !== target; hour += target > current ? 1 : -1) {
    fireEvent.click(button);
  }
};

describe('BunFermentation3DHarness', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.clearAllTimers();
    vi.useRealTimers();
  });

  it('keeps the initial snapshot unchanged while adjusting pending hours', () => {
    render(<BunFermentation3DHarness />);
    expect(screen.getByTestId('hours-value').textContent).toBe('1小时');
    [20, 25, 30, 35, 40].forEach(temperature => expect(volume(temperature)).toBe('70.0 ml'));

    fireEvent.click(screen.getByRole('button', { name: '增加发酵时长' }));
    fireEvent.click(screen.getByRole('button', { name: '增加发酵时长' }));
    expect(screen.getByTestId('hours-value').textContent).toBe('3小时');
    expect(volume(25)).toBe('70.0 ml');
    expect(screen.getByText('初始状态')).toBeInTheDocument();
  });

  it('runs the selected snapshot and locks every experiment control for 1500ms', () => {
    render(<BunFermentation3DHarness />);
    setHours(3);
    fireEvent.click(screen.getByRole('button', { name: '计时开始' }));

    expect(screen.getByTestId('hours-value').textContent).toBe('3小时');
    expect(volume(20)).toBe('75.0 ml');
    expect(volume(25)).toBe('105.0 ml');
    expect(volume(30)).toBe('98.0 ml');
    expect(volume(35)).toBe('95.0 ml');
    expect(volume(40)).toBe('70.0 ml');
    expect(screen.getByRole('button', { name: '发酵演示中' })).toBeDisabled();
    expect(screen.getByRole('button', { name: '重置' })).toBeDisabled();
    expect(screen.getByRole('button', { name: '增加发酵时长' })).toBeDisabled();
    expect(screen.getByRole('button', { name: '减少发酵时长' })).toBeDisabled();

    act(() => vi.advanceTimersByTime(1499));
    expect(screen.getByRole('button', { name: '发酵演示中' })).toBeDisabled();
    act(() => vi.advanceTimersByTime(1));
    expect(screen.getByRole('button', { name: '计时开始' })).toBeEnabled();
    expect(screen.getByRole('button', { name: '重置' })).toBeEnabled();
  });

  it('supports consecutive runs and resets both hours and volumes', () => {
    render(<BunFermentation3DHarness />);
    setHours(3);
    fireEvent.click(screen.getByRole('button', { name: '计时开始' }));
    act(() => vi.advanceTimersByTime(1500));

    setHours(8);
    expect(volume(25)).toBe('105.0 ml');
    fireEvent.click(screen.getByRole('button', { name: '计时开始' }));
    expect(volume(20)).toBe('115.0 ml');
    expect(volume(25)).toBe('123.0 ml');
    expect(volume(30)).toBe('125.0 ml');
    expect(volume(35)).toBe('122.0 ml');
    expect(volume(40)).toBe('74.0 ml');
    act(() => vi.advanceTimersByTime(1500));

    fireEvent.click(screen.getByRole('button', { name: '重置' }));
    expect(screen.getByTestId('hours-value').textContent).toBe('1小时');
    [20, 25, 30, 35, 40].forEach(temperature => expect(volume(temperature)).toBe('70.0 ml'));
    expect(screen.getByText('初始状态')).toBeInTheDocument();
  });

  it('clamps the stepper at one and eight hours', () => {
    render(<BunFermentation3DHarness />);
    expect(screen.getByRole('button', { name: '减少发酵时长' })).toBeDisabled();
    setHours(8);
    expect(screen.getByRole('button', { name: '增加发酵时长' })).toBeDisabled();
    setHours(1);
    expect(screen.getByRole('button', { name: '减少发酵时长' })).toBeDisabled();
  });

  it('provides camera rotation, elevation and reset controls', () => {
    render(<BunFermentation3DHarness />);
    const slider = screen.getByRole('slider', { name: '调整实验台俯视角度' });
    fireEvent.change(slider, { target: { value: '56' } });
    expect(slider).toHaveValue('56');
    fireEvent.click(screen.getByRole('button', { name: '右转 ↷' }));
    fireEvent.click(screen.getByRole('button', { name: '↶ 左转' }));
    fireEvent.click(screen.getByRole('button', { name: '复位' }));
    expect(slider).toHaveValue('28');
    expect(screen.getByText('独立预览').parentElement.textContent).toContain('不发送提交');
  });
});

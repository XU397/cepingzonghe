import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import BananaBrowning3DHarness from '../BananaBrowning3DHarness';
import { CONDITIONS, MS_PER_DAY } from '../../components/banana3d/banana3dGeometry';

vi.mock('../../components/banana3d/BananaBrowning3DCanvas', () => ({
  default: ({ reducedMotion, displayedSnapshot }) => (
    <div
      data-testid="banana-3d-scene"
      data-reduced-motion={reducedMotion ? 'true' : 'false'}
      data-scene-day={displayedSnapshot.day}
    />
  ),
}));

const reading = id =>
  screen.getByTestId('banana-3d-accessible-results')
    .querySelector(`[data-accessible-browning="${id}"]`).textContent;

const expectReadings = values => {
  CONDITIONS.forEach((condition, index) => expect(reading(condition.id)).toBe(values[index]));
};

const setDay = target => {
  const current = Number(screen.getByTestId('day-value').textContent.replace('天', ''));
  const button = screen.getByRole('button', { name: target > current ? '增加储存天数' : '减少储存天数' });
  for (let value = current; value !== target; value += target > current ? 3 : -3) {
    fireEvent.click(button);
  }
};

describe('BananaBrowning3DHarness', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.clearAllTimers();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('keeps the zero snapshot unchanged while adjusting pending days', () => {
    render(<BananaBrowning3DHarness />);
    expect(screen.getByTestId('day-value').textContent).toBe('0天');
    expect(screen.getByTestId('elapsed-day-value').textContent).toBe('第 0.0 天');
    expectReadings(['0%', '0%', '0%', '0%', '0%', '0%']);

    setDay(6);
    expect(screen.getByTestId('day-value').textContent).toBe('6天');
    expect(screen.getByTestId('banana-3d-scene')).toHaveAttribute('data-scene-day', '0');
    expectReadings(['0%', '0%', '0%', '0%', '0%', '0%']);
    expect(screen.getByText('初始状态')).toBeInTheDocument();
  });

  it('runs one second per day with synchronized clock, night phase and observation readouts', () => {
    render(<BananaBrowning3DHarness />);
    setDay(6);
    fireEvent.click(screen.getByRole('button', { name: '开始实验' }));

    expect(screen.getByRole('button', { name: '时间流逝中' })).toBeDisabled();
    expect(screen.getByRole('button', { name: '重置' })).toBeEnabled();
    expectReadings(['0%', '0%', '0%', '0%', '0%', '0%']);

    act(() => vi.advanceTimersByTime(750));
    expect(screen.getByTestId('elapsed-day-value').textContent).toBe('第 0.8 天');
    expect(screen.getByTestId('banana-3d-scene')).toHaveAttribute('data-scene-day', '0');
    expect(document.querySelector('[data-time-lapse]')).toHaveAttribute('data-phase', 'night');
    expect(document.querySelector('[data-clock-time]').textContent).toBe('00:00');

    act(() => vi.advanceTimersByTime(2250));
    expect(screen.getByTestId('elapsed-day-value').textContent).toBe('第 3.0 天');
    expect(screen.getByTestId('banana-3d-scene')).toHaveAttribute('data-scene-day', '3');
    expectReadings(['5%', '3%', '4%', '3%', '2%', '3%']);
    expect(document.querySelector('[data-time-lapse]')).toHaveAttribute('data-phase', 'day');

    act(() => vi.advanceTimersByTime(6 * MS_PER_DAY - 3000 - 1));
    expect(screen.getByRole('button', { name: '时间流逝中' })).toBeDisabled();
    act(() => vi.advanceTimersByTime(1));
    expect(screen.getByRole('button', { name: '开始实验' })).toBeEnabled();
    expect(screen.getByTestId('elapsed-day-value').textContent).toBe('第 6.0 天');
    expectReadings(['35%', '4%', '6%', '65%', '3%', '5%']);
  });

  it('supports consecutive runs as new time-lapse observations', () => {
    render(<BananaBrowning3DHarness />);
    setDay(6);
    fireEvent.click(screen.getByRole('button', { name: '开始实验' }));
    act(() => vi.advanceTimersByTime(6 * MS_PER_DAY));

    setDay(9);
    expectReadings(['35%', '4%', '6%', '65%', '3%', '5%']);
    expect(screen.getByText('本次结果 · 第 6 天')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '开始实验' }));
    expect(screen.getByTestId('elapsed-day-value').textContent).toBe('第 0.0 天');
    expectReadings(['0%', '0%', '0%', '0%', '0%', '0%']);
    act(() => vi.advanceTimersByTime(9 * MS_PER_DAY));
    expectReadings(['80%', '5%', '8%', '90%', '4%', '7%']);
    expect(screen.getByRole('button', { name: '开始实验' })).toBeEnabled();
  });

  it('resets during a run and cancels the stale clock timers', () => {
    render(<BananaBrowning3DHarness />);
    setDay(15);
    fireEvent.click(screen.getByRole('button', { name: '开始实验' }));
    act(() => vi.advanceTimersByTime(1200));
    expect(screen.getByRole('button', { name: '时间流逝中' })).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: '重置' }));
    expect(screen.getByTestId('day-value').textContent).toBe('0天');
    expect(screen.getByTestId('elapsed-day-value').textContent).toBe('第 0.0 天');
    expect(screen.getByTestId('banana-3d-scene')).toHaveAttribute('data-scene-day', '0');
    expectReadings(['0%', '0%', '0%', '0%', '0%', '0%']);
    expect(screen.getByRole('button', { name: '开始实验' })).toBeEnabled();
    act(() => vi.advanceTimersByTime(15 * MS_PER_DAY));
    expect(screen.getByTestId('elapsed-day-value').textContent).toBe('第 0.0 天');
  });

  it('clamps the stepper and provides camera controls and isolation notice', () => {
    render(<BananaBrowning3DHarness />);
    expect(screen.getByRole('button', { name: '减少储存天数' })).toBeDisabled();
    setDay(15);
    expect(screen.getByRole('button', { name: '增加储存天数' })).toBeDisabled();
    setDay(0);
    expect(screen.getByRole('button', { name: '减少储存天数' })).toBeDisabled();

    const slider = screen.getByRole('slider', { name: '调整实验装置俯视角度' });
    fireEvent.change(slider, { target: { value: '44' } });
    expect(slider).toHaveValue('44');
    fireEvent.click(screen.getByRole('button', { name: '右转 ↷' }));
    fireEvent.click(screen.getByRole('button', { name: '↶ 左转' }));
    fireEvent.click(screen.getByRole('button', { name: '复位' }));
    expect(slider).toHaveValue('24');
    expect(screen.getByText('独立预览').parentElement.textContent).toContain('不发送提交');
  });

  it('forwards the reduced-motion preference to the scene', () => {
    vi.stubGlobal('matchMedia', vi.fn().mockReturnValue({
      matches: true,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
    render(<BananaBrowning3DHarness />);
    expect(screen.getByTestId('banana-3d-scene')).toHaveAttribute('data-reduced-motion', 'true');
  });
});

import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import HoneyViscosity3DHarness from '../HoneyViscosity3DHarness';

vi.mock('../../components/honey3d/HoneyViscosity3DCanvas', () => ({
  default: ({ reducedMotion }) => (
    <div data-testid="honey-3d-scene" data-reduced-motion={reducedMotion ? 'true' : 'false'} />
  ),
}));

const time = waterContent =>
  screen.getByTestId('honey-3d-accessible-times')
    .querySelector(`[data-accessible-time="${waterContent}"]`).textContent;

const setTemperature = target => {
  const current = Number(screen.getByTestId('temperature-value').textContent.replace('°C', ''));
  const button = screen.getByRole('button', { name: target > current ? '升高温度' : '降低温度' });
  for (let value = current; value !== target; value += target > current ? 5 : -5) {
    fireEvent.click(button);
  }
};

const expectZeroTimes = () => {
  [15, 17, 19, 21].forEach(waterContent => expect(time(waterContent)).toBe('0.0 s'));
};

describe('HoneyViscosity3DHarness', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.clearAllTimers();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('keeps the zero snapshot unchanged while adjusting pending temperature', () => {
    render(<HoneyViscosity3DHarness />);
    expect(screen.getByTestId('temperature-value').textContent).toBe('25°C');
    expectZeroTimes();

    setTemperature(30);
    expect(screen.getByTestId('temperature-value').textContent).toBe('30°C');
    expectZeroTimes();
    expect(screen.getByText('初始状态')).toBeInTheDocument();
  });

  it('locks every experiment control and reveals each reading when its own ball lands', () => {
    render(<HoneyViscosity3DHarness />);
    fireEvent.click(screen.getByRole('button', { name: '计时开始' }));

    expect(screen.getByRole('button', { name: '落球计时中' })).toBeDisabled();
    expect(screen.getByRole('button', { name: '重置' })).toBeDisabled();
    expect(screen.getByRole('button', { name: '升高温度' })).toBeDisabled();
    expect(screen.getByRole('button', { name: '降低温度' })).toBeDisabled();
    expectZeroTimes();

    act(() => vi.advanceTimersByTime(1499));
    expectZeroTimes();
    act(() => vi.advanceTimersByTime(1));
    expect(time(21)).toBe('1.5 s');
    expect(time(19)).toBe('0.0 s');
    expect(time(17)).toBe('0.0 s');
    expect(time(15)).toBe('0.0 s');

    act(() => vi.advanceTimersByTime(1400));
    expect(time(19)).toBe('2.9 s');
    expect(time(17)).toBe('0.0 s');
    expect(time(15)).toBe('0.0 s');
    act(() => vi.advanceTimersByTime(2800));
    expect(time(17)).toBe('5.7 s');
    expect(time(15)).toBe('0.0 s');

    act(() => vi.advanceTimersByTime(10799));
    expect(screen.getByRole('button', { name: '落球计时中' })).toBeDisabled();
    expect(time(15)).toBe('0.0 s');
    act(() => vi.advanceTimersByTime(1));

    expect(screen.getByRole('button', { name: '计时开始' })).toBeEnabled();
    expect(time(15)).toBe('16.5 s');
    expect(time(17)).toBe('5.7 s');
    expect(time(19)).toBe('2.9 s');
    expect(time(21)).toBe('1.5 s');
  });

  it('supports consecutive runs without exposing the pending result early', () => {
    render(<HoneyViscosity3DHarness />);
    setTemperature(30);
    fireEvent.click(screen.getByRole('button', { name: '计时开始' }));
    act(() => vi.advanceTimersByTime(8600));
    expect(time(15)).toBe('8.6 s');

    setTemperature(45);
    expect(screen.getByText('本次结果 · 30°C')).toBeInTheDocument();
    expect(time(15)).toBe('8.6 s');
    fireEvent.click(screen.getByRole('button', { name: '计时开始' }));
    expectZeroTimes();
    act(() => vi.advanceTimersByTime(1599));
    expect(screen.getByRole('button', { name: '落球计时中' })).toBeDisabled();
    expect(time(15)).toBe('0.0 s');
    expect(time(17)).toBe('0.7 s');
    expect(time(19)).toBe('0.4 s');
    expect(time(21)).toBe('0.3 s');
    act(() => vi.advanceTimersByTime(1));
    expect(time(15)).toBe('1.6 s');
    expect(time(17)).toBe('0.7 s');
    expect(time(19)).toBe('0.4 s');
    expect(time(21)).toBe('0.3 s');
  });

  it('resets the balls and readings while preserving the selected temperature', () => {
    render(<HoneyViscosity3DHarness />);
    setTemperature(35);
    fireEvent.click(screen.getByRole('button', { name: '计时开始' }));
    act(() => vi.advanceTimersByTime(4800));
    expect(time(15)).toBe('4.8 s');

    fireEvent.click(screen.getByRole('button', { name: '重置' }));
    expect(screen.getByTestId('temperature-value').textContent).toBe('35°C');
    expectZeroTimes();
    expect(screen.getByText('初始状态')).toBeInTheDocument();
  });

  it('clamps the stepper and provides camera controls and isolation notice', () => {
    render(<HoneyViscosity3DHarness />);
    expect(screen.getByRole('button', { name: '降低温度' })).toBeDisabled();
    setTemperature(45);
    expect(screen.getByRole('button', { name: '升高温度' })).toBeDisabled();
    setTemperature(25);
    expect(screen.getByRole('button', { name: '降低温度' })).toBeDisabled();

    const slider = screen.getByRole('slider', { name: '调整实验装置俯视角度' });
    fireEvent.change(slider, { target: { value: '52' } });
    expect(slider).toHaveValue('52');
    fireEvent.click(screen.getByRole('button', { name: '右转 ↷' }));
    fireEvent.click(screen.getByRole('button', { name: '↶ 左转' }));
    fireEvent.click(screen.getByRole('button', { name: '复位' }));
    expect(slider).toHaveValue('26');
    expect(screen.getByText('独立预览').parentElement.textContent).toContain('不发送提交');
  });

  it('forwards the reduced-motion preference to the scene', () => {
    vi.stubGlobal('matchMedia', vi.fn().mockReturnValue({
      matches: true,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
    render(<HoneyViscosity3DHarness />);
    expect(screen.getByTestId('honey-3d-scene')).toHaveAttribute('data-reduced-motion', 'true');
  });
});

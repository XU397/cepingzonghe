import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { PvSandProvider, usePvSandContext } from '../context/PvSandContext';
import Cover from '../pages/Page01bTaskCover';
import Background from '../pages/Page03Background';
import Design from '../pages/Page04ExperimentDesign';
import Tutorial from '../pages/Page05Tutorial';
import Comparison from '../pages/Page06Experiment1';
import Trend from '../pages/Page07Experiment2';
import Conclusion from '../pages/Page08Conclusion';
import { QUESTION_OPTIONS_MAP, QUESTION_TEXT_MAP, formatAnswerValue } from '../mapping';

function Draft() {
  const { answers, experimentState } = usePvSandContext();
  return <output data-testid="draft">{JSON.stringify({ ...answers, reading: experimentState.collectedData })}</output>;
}
const draft = () => JSON.parse(screen.getByTestId('draft').textContent!);
function open(pageId: string, Page: React.ComponentType) {
  vi.useFakeTimers();
  return render(<PvSandProvider initialPageId={pageId}><Page /><Draft /></PvSandProvider>);
}
function advance(seconds: number) {
  for (let k = 0; k < seconds; k++) act(() => { vi.advanceTimersByTime(1000); });
}
function press(label: string) {
  fireEvent.click(screen.getByText(label, { selector: 'svg text' }));
}

describe('光伏治沙 · 原页面回归', () => {
  it('封面30秒结束后才能确认，背景5秒后完成阅读', () => {
    const page = open('instructions_cover', Cover);
    advance(29);
    expect(screen.getByRole('checkbox')).toBeDisabled();
    advance(1);
    fireEvent.click(screen.getByRole('checkbox'));
    expect(draft()).toMatchObject({ timer_completed: 'true', instructions_read: 'true' });
    page.unmount();
    open('background_notice', Background);
    advance(4);
    expect(draft().background_read).toBeUndefined();
    advance(1);
    expect(draft().background_read).toBe('true');
  });

  it('设计题保留原文，去除首尾空白后不足十字会提示', () => {
    open('experiment_design', Design);
    fireEvent.change(screen.getByRole('textbox'), { target: { value: '  控制变量   ' } });
    act(() => { window.dispatchEvent(new CustomEvent('pv-sand-validation-error')); });
    expect(screen.getByText('实验设计原因至少需要 10 个字符')).toBeTruthy();
    expect(draft().designReason).toBe('  控制变量   ');
  });

  it('未设高度或重置取消的采样不能解锁，完整两秒才计为一次测量', () => {
    open('tutorial_simulation', Tutorial);
    press('开始');
    advance(2);
    expect(draft().tutorialCompleted).toBeUndefined();
    press('+'); press('开始'); advance(1); press('重置'); advance(2);
    expect(draft().tutorialCompleted).toBeUndefined();
    press('+'); press('开始'); press('+'); advance(1);
    expect(draft().tutorialCompleted).toBeUndefined();
    advance(1);
    expect(draft().tutorialCompleted).toBe('true');
    expect(screen.getByText('2.09m/s')).toBeTruthy();
    expect(screen.getByText('2.37m/s')).toBeTruthy();
  });

  it('探究一可不测量就选择，另测50厘米保存一对读数', () => {
    open('experiment_task1', Comparison);
    fireEvent.click(screen.getByText('有板区'));
    expect(draft().experiment1Choice).toBe('withPanel');
    press('+'); press('+'); press('开始'); advance(2);
    expect(draft().reading).toMatchObject({ heightLevel: 50, withPanelSpeed: 2.25, noPanelSpeed: 2.62 });
  });

  it('探究二四选一，提交原选项对应的完整标签，本页100厘米测量独立保存', () => {
    open('experiment_task2', Trend);
    expect(screen.getByText(QUESTION_TEXT_MAP.Q3.replace('问题3：', ''))).toBeTruthy();
    const buttons = screen.getAllByRole('button');
    expect(buttons).toHaveLength(4);
    for (const [key, label] of Object.entries(QUESTION_OPTIONS_MAP.Q3)) {
      fireEvent.click(screen.getByText(label));
      expect(formatAnswerValue('Q3', draft().experiment2Analysis)).toBe(key + '. ' + label);
    }
    press('+'); press('+'); press('+'); press('开始'); advance(2);
    expect(draft().reading).toMatchObject({ heightLevel: 100, withPanelSpeed: 1.66, noPanelSpeed: 2.77 });
  });

  it('结论页同时保留判断和理由', () => {
    open('conclusion_analysis', Conclusion);
    fireEvent.click(screen.getByLabelText('否'));
    fireEvent.change(screen.getByRole('textbox'), { target: { value: '结合三个高度的读数说明理由' } });
    expect(draft()).toMatchObject({ selectedOption: '否', reason: '结合三个高度的读数说明理由' });
  });
});

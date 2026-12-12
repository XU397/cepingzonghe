import React from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, vi } from 'vitest';
import Assessment from '../Assessment';
import { task } from '../task';
import { getPageIdBySubPageNum } from '../mapping';
import artifacts from '../generated/task-contract-artifacts.json';
import { openDraft } from '@shared/shortInquiry/recovery';

// 只替换网络、宿主身份和倒计时显示。页面、注册表、采集器、校验与提交框架均走正式入口。
const send = vi.hoisted(() => vi.fn());
vi.mock('@shared/services/apiService.js', () => ({ submitPageMarkData: send }));
vi.mock('@/context/AppContext.jsx', async () => ({
  default: (await import('react')).createContext(null),
}));
vi.mock('@shared/ui/TimerDisplay/TimerContainer', () => ({
  default: ({ scope, onTimeout }) => <button onClick={onTimeout}>{scope}</button>,
}));

beforeEach(() => {
  sessionStorage.clear();
  localStorage.clear();
  send.mockReset().mockResolvedValue({ code: 200 });
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

export const validReason = '相同仪器能排除测量误差的干扰';
export const nextButton = () => screen.getByTestId('frame-next-button');
export const next = () =>
  act(async () => {
    fireEvent.click(nextButton());
  });
export const tick = (ms) =>
  act(() => {
    vi.advanceTimersByTime(ms);
  });
export const mark = (index = 0) => send.mock.calls[index][0].mark;
export const events = (type, index = 0) =>
  mark(index).operationList.filter((item) => item.eventType === type);
export const input = () => screen.getByRole('textbox');
export const write = (value) => fireEvent.change(input(), { target: { value } });
export const press = (name) => fireEvent.click(screen.getByRole('button', { name }));
export const higher = () => press('增加观测高度');
export const start = () => press('开始');
export const reset = () => press('重置');
export const panel = () => screen.getByRole('region', { name: '有板区和无板区的风速测量' });

export function propsFor(page, examNo = '001', stepIndex = 2) {
  return {
    initialPageId: getPageIdBySubPageNum(page),
    userContext: { user: { examNo, batchCode: 'pv-test' } },
    flowContext: {
      flowId: 'science',
      submoduleId: task.declaration.moduleId,
      stepIndex,
      updateModuleProgress: vi.fn(),
      onComplete: vi.fn(),
      onTimeout: vi.fn(),
    },
  };
}

export function draftFor(page, examNo, stepIndex) {
  const props = propsFor(page, examNo, stepIndex);
  return openDraft({ ...props, task, artifacts }, task.declaration.pages[page - 1]);
}

export function openPage(page, examNo, stepIndex) {
  const props = propsFor(page, examNo, stepIndex);
  return { ...render(<Assessment {...props} />), flow: props.flowContext };
}

export { send };

export async function openLab(page = 4) {
  const view = openPage(page);
  // 场景会在微任务中探测 WebGL，等待无画布环境完成 SVG 回退。
  await act(async () => {
    await Promise.resolve();
  });
  return view;
}

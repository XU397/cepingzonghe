import { act, renderHook } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { PvSandProvider, usePvSandContext } from '../context/PvSandContext';
import { useExperimentState } from '../hooks/useExperimentState';
import { draftFor, tick } from './testUtils.jsx';

const key = 'g8-pv-sand-experiment.experimentState';
beforeEach(() => {
  vi.useFakeTimers();
});
function mount(initial?: Record<string, unknown>) {
  if (initial) sessionStorage.setItem(key, JSON.stringify(initial));
  const { result } = renderHook(
    () => ({
      ...useExperimentState(),
      logs: usePvSandContext().operationLogs,
    }),
    { wrapper: PvSandProvider }
  );
  return {
    get api() {
      return result.current;
    },
    get state() {
      return result.current.experimentState;
    },
    change: (h: 20 | 50 | 100) => act(() => result.current.changeHeight(h)),
    start: () => act(() => result.current.startExperiment()),
    reset: () => act(() => result.current.resetExperiment()),
  };
}

it('旧钩子默认高度50且未采样，状态为空闲', () => {
  expect(mount().state).toMatchObject({
    currentHeight: 50,
    isRunning: false,
    isCompleted: false,
    animationState: 'idle',
    animationStartTime: null,
    collectedData: null,
    operationHistory: [],
  });
});
it('从原会话键恢复高度和已完成数据', () => {
  const data = { heightLevel: 20, withPanelSpeed: 2.09, noPanelSpeed: 2.37, timestamp: '2026-12-10' };
  expect(mount({ currentHeight: 20, collectedData: data, isCompleted: true }).state).toMatchObject({
    currentHeight: 20,
    collectedData: data,
    isCompleted: true,
  });
});
it('无效会话记录不会覆盖默认值，正式草稿读取故障时也能重新操作', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  sessionStorage.setItem(key, '{');
  expect(mount().state.currentHeight).toBe(50);
  vi.mocked(sessionStorage.getItem).mockImplementationOnce(() => {
    throw new Error('denied');
  });
  expect(draftFor(4).initial.values).toEqual({});
  expect(warn).toHaveBeenCalledTimes(2);
});
it('调节高度后自动暂存状态和变更历史', () => {
  const h = mount();
  h.change(20);
  expect(JSON.parse(sessionStorage.getItem(key)!)).toMatchObject({
    currentHeight: 20,
    operationHistory: [{ action: 'height_change', toValue: '20cm' }],
  });
});
it('启动时记录时钟，100毫秒后进入运行阶段', () => {
  const h = mount();
  h.start();
  expect(h.state).toMatchObject({
    animationState: 'starting',
    animationStartTime: Date.now(),
    isRunning: true,
    isCompleted: false,
  });
  tick(100);
  expect(h.state.animationState).toBe('running');
});
it('两秒到期才发布完整双区结果和采样时间', () => {
  const h = mount();
  h.start();
  tick(1999);
  expect(h.state.collectedData).toBeNull();
  tick(1);
  expect(h.state).toMatchObject({
    animationState: 'completed',
    isRunning: false,
    isCompleted: true,
    collectedData: {
      heightLevel: 50,
      withPanelSpeed: 2.25,
      noPanelSpeed: 2.62,
      timestamp: new Date().toISOString(),
    },
  });
  expect(JSON.parse(String(h.api.logs.at(-1)?.value))).toEqual(h.state.collectedData);
});
it('启动和运行期间重复点击只完成一次', () => {
  const h = mount();
  h.start();
  h.start();
  tick(500);
  h.start();
  tick(2500);
  expect(h.state.operationHistory).toHaveLength(1);
  expect(h.api.logs.map((op) => op.targetElement)).toEqual(['开始按钮', '实验数据']);
});
it('测完重置清空结果、时钟和完成状态', () => {
  const h = mount();
  h.start();
  tick(2000);
  h.reset();
  expect(h.state).toMatchObject({
    animationState: 'idle',
    collectedData: null,
    animationStartTime: null,
    isCompleted: false,
    isRunning: false,
  });
});
it('重置后允许重新启动并完成', () => {
  const h = mount();
  h.start();
  tick(2000);
  h.reset();
  h.start();
  expect(h.state.isRunning).toBe(true);
  tick(2000);
  expect(h.state.isCompleted).toBe(true);
});
it('调节到100厘米后旧读数失效', () => {
  const h = mount();
  h.start();
  tick(2000);
  h.change(100);
  expect(h.state).toMatchObject({ currentHeight: 100, collectedData: null, isCompleted: false });
});
it('拒绝0和不存在的30、70厘米档位且不记录操作', () => {
  const h = mount();
  for (const height of [0, 30, 70, 200]) h.change(height as 20);
  expect(h.state.currentHeight).toBe(50);
  expect(h.api.logs).toEqual([]);
});
it('采样中拒绝切换高度，仍按启动时高度取数', () => {
  const h = mount();
  h.start();
  tick(500);
  h.change(100);
  tick(1500);
  expect(h.state.collectedData?.heightLevel).toBe(50);
  expect(h.api.logs.some((op) => op.targetElement === '高度调节器')).toBe(false);
});
it('空闲进度为零', () => {
  expect(mount().api.getAnimationProgress()).toBe(0);
});
it('完成进度为一', () => {
  const h = mount();
  h.start();
  tick(2000);
  expect(h.api.getAnimationProgress()).toBe(1);
});
it('进度使用采样时钟，在中点为一半', () => {
  const h = mount();
  h.start();
  tick(1000);
  expect(h.api.getAnimationProgress()).toBeCloseTo(0.5);
  tick(1000);
  expect(h.api.getAnimationProgress()).toBe(1);
});
it('恢复超时的动画时进度不超过一', () => {
  expect(
    mount({
      animationState: 'running',
      animationStartTime: Date.now() - 4000,
    }).api.getAnimationProgress()
  ).toBe(1);
});
it('50厘米读取原风速表', () => {
  expect(mount().api.getCurrentWindData()).toEqual({ withPanel: 2.25, noPanel: 2.62 });
});
it('调参后读取对应高度两区数据', () => {
  const h = mount();
  h.change(100);
  expect(h.api.getCurrentWindData()).toEqual({ withPanel: 1.66, noPanel: 2.77 });
  h.change(20);
  expect(h.api.getCurrentWindData()).toEqual({ withPanel: 2.09, noPanel: 2.37 });
});
it('空闲准备就绪，运行和完成后不处于空闲', () => {
  const h = mount();
  expect(h.api.isExperimentReady()).toBe(true);
  h.start();
  expect(h.api.isExperimentReady()).toBe(false);
  tick(2000);
  expect(h.api.isExperimentReady()).toBe(false);
  h.reset();
  expect(h.api.isExperimentReady()).toBe(true);
});
it('高度可调状态随实验切换', () => {
  const h = mount();
  expect(h.api.canChangeHeight()).toBe(true);
  h.start();
  expect(h.api.canChangeHeight()).toBe(false);
  tick(2000);
  expect(h.api.canChangeHeight()).toBe(true);
});
it('启动日志和完成历史使用同一高度', () => {
  const h = mount();
  h.start();
  tick(2000);
  expect(h.api.logs[0]).toMatchObject({
    eventType: 'click',
    targetElement: '开始按钮',
    value: '开始实验_高度50cm',
  });
  expect(h.state.operationHistory[0]).toEqual({
    action: 'start_experiment',
    toValue: 'height_50cm',
    timestamp: new Date().toISOString(),
  });
});
it('调高日志保留前后值', () => {
  const h = mount();
  h.change(100);
  expect(h.state.operationHistory[0]).toMatchObject({
    action: 'height_change',
    fromValue: '50cm',
    toValue: '100cm',
  });
  expect(h.api.logs[0]).toMatchObject({
    targetElement: '高度调节器',
    eventType: 'click',
    value: '调节高度_从50到100cm',
  });
});
it('重置动作记录操作和时间', () => {
  const h = mount();
  h.reset();
  expect(h.state.operationHistory[0]).toEqual({
    action: 'reset_experiment',
    timestamp: new Date().toISOString(),
  });
  expect(h.api.logs[0]).toMatchObject({
    eventType: 'click',
    targetElement: '重置按钮',
    value: '重置实验',
  });
});
it('起始时间缺失不产生虚假进度', () => {
  expect(
    mount({ animationState: 'running', animationStartTime: null }).api.getAnimationProgress()
  ).toBe(0);
});
it('状态不一致时运行锁优先，不允许修改高度或再次启动', () => {
  const h = mount({ isRunning: true, animationState: 'idle' });
  h.change(20);
  h.start();
  expect(h.api.isExperimentReady()).toBe(false);
  expect(h.api.logs).toEqual([]);
});
it('正式实验草稿写入失败可继续操作并在恢复后重新保存', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  const draft = draftFor(4);
  vi.mocked(sessionStorage.setItem).mockImplementationOnce(() => {
    throw new Error('quota');
  });
  draft.save({}, []);
  expect(warn).toHaveBeenCalledTimes(1);
  draft.save({ tutorialWind: { params: { height: 20 }, runs: [] } }, []);
  expect(draftFor(4).initial.values.tutorialWind).toMatchObject({
    params: { height: 20 },
    busy: false,
  });
});
it('调节、采样、读数、重置全过程按序记录', () => {
  const h = mount();
  h.change(20);
  h.start();
  tick(2000);
  expect(h.state.collectedData?.withPanelSpeed).toBe(2.09);
  h.reset();
  expect(h.state.operationHistory.map((op) => op.action)).toEqual([
    'height_change',
    'start_experiment',
    'reset_experiment',
  ]);
  expect(h.api.logs.map((op) => op.code)).toEqual([1, 2, 3, 4]);
});
it('多次实验保留所有历史和最终结果', () => {
  const h = mount();
  for (const height of [20, 50, 100] as const) {
    h.change(height);
    h.start();
    tick(2000);
  }
  expect(
    h.state.operationHistory
      .filter((item) => item.action === 'start_experiment')
      .map((item) => item.toValue)
  ).toEqual(['height_20cm', 'height_50cm', 'height_100cm']);
  expect(h.state.collectedData?.noPanelSpeed).toBe(2.77);
});

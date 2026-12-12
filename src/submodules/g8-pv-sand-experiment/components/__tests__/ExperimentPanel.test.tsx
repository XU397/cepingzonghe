import React from 'react';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';
import ExperimentPanel from '../ExperimentPanel';
import { task } from '../../task';
import {
  draftFor,
  events,
  higher,
  mark,
  next,
  nextButton,
  openLab,
  panel,
  reset,
  send,
  start,
  tick,
} from '../../__tests__/testUtils.jsx';

const button = (name: string) => screen.getByRole('button', { name });
const increase = () => button('增加观测高度');
const run = () => button('开始');
const scene = () => within(panel()).getByRole('img');
const readout = () => panel().querySelector<HTMLElement>('[data-experiment-result]')!;
const progress = () => run().querySelector('i');

beforeEach(() => {
  vi.useFakeTimers();
});

it('双区实验台包含完整画面、同一组调高和运行控件', async () => {
  await openLab();
  expect(scene()).toHaveAccessibleName(/有板区与无板区/);
  expect(within(panel()).getByRole('group', { name: '观测高度' })).toBeVisible();
  expect(run()).toBeVisible();
  expect(button('重置')).toBeVisible();
});
it('不同探究页显示各自题意与实验标题', async () => {
  const first = await openLab(5);
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('实验探究一');
  expect(screen.getAllByRole('radio')).toHaveLength(2);
  first.unmount();
  await openLab(6);
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('实验探究二');
  expect(screen.getAllByRole('radio')).toHaveLength(4);
});
it('初始不能启动，调到第一有效高度后才可运行', async () => {
  await openLab();
  expect(run()).toBeDisabled();
  expect(readout()).toHaveTextContent('未测量');
  higher();
  expect(run()).toBeEnabled();
  expect(increase()).toBeEnabled();
});
it('点击开始立即锁住本轮，重复点击仍只完成一次', async () => {
  await openLab();
  higher();
  start();
  start();
  expect(panel()).toHaveAttribute('data-busy', 'true');
  expect(run()).toBeDisabled();
  tick(2000);
  await next();
  expect(events('EXECUTE_EXP')).toHaveLength(1);
});
it('采样期间锁定调高和重复启动，同时保留取消能力', async () => {
  await openLab();
  higher();
  higher();
  start();
  for (const name of ['增加观测高度', '减少观测高度', '开始']) expect(button(name)).toBeDisabled();
  expect(button('重置')).toBeEnabled();
  expect(readout()).toHaveTextContent('采样中');
});
it('完成后结果可见并能前进，读数区不提示正确选项', async () => {
  await openLab();
  higher();
  start();
  tick(2000);
  expect(readout()).toHaveTextContent('2.09 米/秒');
  expect(readout()).toHaveTextContent('2.37 米/秒');
  expect(readout()).not.toHaveTextContent(/更低|更高|正确|效果更佳/);
  expect(nextButton()).toBeEnabled();
  await next();
  expect(mark().pageNumber).toBe('3.04');
});
it('运行时重置取消本次结果，已完成次数和重置前高度可追溯', async () => {
  await openLab();
  higher();
  start();
  tick(2000);
  higher();
  start();
  tick(800);
  reset();
  tick(2400);
  expect(run()).toBeDisabled();
  expect(readout()).toHaveTextContent('未测量');
  expect(panel()).toHaveAttribute('data-run-count', '1');
  await next();
  expect(events('EXECUTE_EXP')).toHaveLength(1);
  expect(events('RESET_EXP')[0].value.metadata).toMatchObject({
    reset_count: 1,
    param_snapshot_before_reset: { height: 50 },
  });
});
it('恢复当前页高度时重建控制状态，不记新调参', async () => {
  const first = await openLab();
  higher();
  higher();
  first.unmount();
  await openLab();
  expect(screen.getByText('50 厘米')).toBeInTheDocument();
  start();
  tick(2000);
  await next();
  expect(events('SET_EXP_PARAM')).toHaveLength(2);
});
it('切换高度清空当前读数，保留上次有效实验高度', async () => {
  await openLab(5);
  higher();
  start();
  tick(2000);
  higher();
  expect(readout()).toHaveTextContent('未测量');
  expect(readout()).not.toHaveTextContent('2.09');
  fireEvent.click(screen.getByLabelText('A. 有板区'));
  await next();
  expect(JSON.parse(mark().answerList[1].value).heightLevel).toBe(20);
  expect(events('SET_EXP_PARAM')[1].value).toMatchObject({ value_before: 20, value_after: 50 });
});
it('实验中点击加减不改变冻结的测量参数或生成日志', async () => {
  await openLab();
  higher();
  higher();
  start();
  higher();
  fireEvent.click(button('减少观测高度'));
  tick(2000);
  await next();
  expect(events('SET_EXP_PARAM')).toHaveLength(2);
  expect(events('EXECUTE_EXP')[0].value.metadata.param_snapshot).toEqual({ height: 50 });
});
it('两区可视读数与实验事件使用相同参数、结果和实例', async () => {
  await openLab();
  higher();
  higher();
  start();
  tick(2000);
  expect(readout()).toHaveTextContent('2.25');
  expect(readout()).toHaveTextContent('2.62');
  await next();
  expect(events('EXECUTE_EXP')[0].value.metadata).toMatchObject({
    source_instance_id: 'tutorialWind',
    run_seq: 1,
    param_snapshot: { height: 50 },
    result_snapshot: { withPanel: 2.25, noPanel: 2.62 },
  });
});
it('动画60%时仍在采样且两个区域均不提前显示结果', async () => {
  await openLab();
  higher();
  start();
  tick(1200);
  expect(progress()).toHaveStyle({ transform: 'scaleX(0.6)' });
  expect(within(readout()).getAllByText('采样中')).toHaveLength(2);
  expect(readout()).not.toHaveTextContent(/2\.09|2\.37/);
});
it('历史面板呈现实际高度、双区读数和绝对差值', () => {
  render(
    <ExperimentPanel
      isRunning={false}
      isCompleted
      onStart={vi.fn()}
      onReset={vi.fn()}
      collectedData={{
        heightLevel: 100,
        withPanelSpeed: 1.66,
        noPanelSpeed: 2.77,
        timestamp: '2026-12-01T10:22:33',
      }}
    />
  );
  for (const text of ['实验已完成', '100cm', '1.66 m/s', '2.77 m/s', '1.11 m/s'])
    expect(screen.getByText(text)).toBeVisible();
});
it('进度指示与时钟一致，完成后撤掉动画只显示次数', async () => {
  await openLab();
  higher();
  start();
  tick(1400);
  expect(progress()).toHaveStyle({ transform: 'scaleX(0.7)' });
  tick(600);
  expect(progress()).toBeNull();
  expect(panel()).toHaveAttribute('data-run-count', '1');
});
it('操作前说明档位和重置方式，设置高度后解除提示', async () => {
  await openLab();
  const steps = screen.getByText(/20、50或100厘米/).closest('ol')!;
  expect(steps).toHaveTextContent('20、50或100厘米');
  expect(steps).toHaveTextContent('单击重置可取消本次采样');
  expect(steps.querySelector('[data-example=run]')).toHaveTextContent('开始');
  expect(steps.querySelector('button')).toBeNull();
  expect(panel()).toHaveTextContent('请先设置观测高度');
  higher();
  expect(panel()).not.toHaveTextContent('请先设置观测高度');
});
it('采样用时2秒，截止前一毫秒无结果，截止时同步出现', async () => {
  await openLab();
  expect(screen.getByText(/系统自动采集数据/)).toHaveTextContent('2秒后');
  higher();
  start();
  tick(1999);
  expect(panel()).toHaveAttribute('data-run-count', '0');
  tick(1);
  expect(panel()).toHaveAttribute('data-run-count', '1');
  expect(readout()).toHaveTextContent(/2\.09.*2\.37/);
});
it('键盘可从调高移到开始并启动采样', async () => {
  vi.useRealTimers();
  const user = userEvent.setup();
  await openLab();
  increase().focus();
  await user.keyboard('{Enter}');
  await user.tab();
  expect(run()).toHaveFocus();
  await user.keyboard(' ');
  expect(panel()).toHaveAttribute('data-busy', 'true');
});
it('非实验页不能挂载实验控件，只有三张声明的实验页有实验入口', async () => {
  await openLab(7);
  expect(screen.queryByRole('button', { name: '开始' })).toBeNull();
  expect(
    task.declaration.pages
      .filter((page) => page.instances.some((i) => i.componentId === 'hci.experiment.simulation'))
      .map((page) => page.pageId)
  ).toEqual(['tutorial_simulation', 'experiment_task1', 'experiment_task2']);
});
it('恢复异常运行状态时清除忙碌与无效读数，不允许伪造完成', async () => {
  const bad = {
    params: { height: 0 },
    result: { withPanel: 0, noPanel: 0 },
    expRunId: 'old',
    timestamp: 't',
  };
  draftFor(4).save(
    { tutorialWind: { params: { height: 0 }, current: bad, runs: [bad], busy: true } },
    []
  );
  await openLab();
  expect(panel()).toHaveAttribute('data-busy', 'false');
  expect(panel()).toHaveAttribute('data-run-count', '0');
  expect(readout()).toHaveTextContent('未测量');
  await next();
  expect(send).not.toHaveBeenCalled();
  expect(screen.getByRole('alert')).toHaveTextContent('完成一次实验操作');
});
it('网络失败保留测量结果和运行编号，再次提交不重做实验', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  const { flow } = await openLab();
  higher();
  start();
  tick(2000);
  send.mockRejectedValue(new Error('offline'));
  await act(async () => {
    fireEvent.click(nextButton());
    await vi.advanceTimersByTimeAsync(3200);
  });
  expect(send).toHaveBeenCalledTimes(3);
  expect(readout()).toHaveTextContent('2.37');
  expect(flow.updateModuleProgress).toHaveBeenCalledOnce();
  send.mockResolvedValue({ code: 200 });
  await next();
  expect(events('EXECUTE_EXP', 3)).toEqual(events('EXECUTE_EXP', 0));
  expect(flow.updateModuleProgress).toHaveBeenLastCalledWith('5');
});
it('采样中卸载，不向重新打开的页面追加旧结果', async () => {
  const first = await openLab();
  higher();
  start();
  tick(1000);
  first.unmount();
  await openLab();
  tick(2000);
  expect(panel()).toHaveAttribute('data-run-count', '0');
  expect(readout()).toHaveTextContent('未测量');
  expect(run()).toBeEnabled();
  expect(send).not.toHaveBeenCalled();
});
it('实验区域与读数提供语义标签，双区状态作为完整消息公布', async () => {
  await openLab();
  expect(panel()).toHaveAccessibleName('有板区和无板区的风速测量');
  expect(readout()).toHaveAttribute('role', 'status');
  expect(readout()).toHaveAttribute('aria-atomic', 'true');
  expect(scene()).toHaveAccessibleName(/两台相同的风速仪/);
});
it('读数区以文字通告未测、采样和结果，不依赖动画', async () => {
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  await openLab();
  expect(readout()).toHaveTextContent('未测量');
  higher();
  start();
  expect(progress()).toBeNull();
  expect(readout()).toHaveTextContent('采样中');
  tick(2000);
  expect(readout()).toHaveTextContent(/有板区.*2\.09.*无板区.*2\.37/);
});
it('强制颜色下不依赖色彩识别区域、锁定状态和单位', async () => {
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: /forced-colors/.test(query) }));
  await openLab();
  higher();
  start();
  expect(increase()).toBeDisabled();
  expect(screen.getByText('实验进行中', { exact: false })).toBeVisible();
  tick(2000);
  expect(readout()).toHaveTextContent(/有板区.*米\/秒.*无板区.*米\/秒/);
});
it('多次更新进度复用原场景和按钮，单次操作不重复发布结果', async () => {
  const compute = vi.spyOn(task.experiment, 'compute');
  await openLab();
  const picture = scene();
  const control = run();
  higher();
  start();
  tick(800);
  tick(1200);
  expect(scene()).toBe(picture);
  expect(run()).toBe(control);
  expect(compute).toHaveBeenCalledOnce();
});
it('卸载清理采样时钟和可见性监听，迟到回调不会提交', async () => {
  const view = await openLab();
  const add = vi.spyOn(document, 'addEventListener');
  const remove = vi.spyOn(document, 'removeEventListener');
  const baseline = vi.getTimerCount();
  higher();
  start();
  const listener = add.mock.calls.find(([name]) => name === 'visibilitychange')?.[1];
  expect(listener).toBeDefined();
  expect(vi.getTimerCount()).toBeGreaterThan(baseline);
  view.unmount();
  expect(remove).toHaveBeenCalledWith('visibilitychange', listener);
  expect(vi.getTimerCount()).toBeLessThanOrEqual(baseline);
  tick(2000);
  expect(send).not.toHaveBeenCalled();
});

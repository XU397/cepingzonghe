import { act, fireEvent, screen } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import {
  events,
  higher,
  mark,
  next,
  nextButton,
  openPage,
  panel,
  reset,
  send,
  start,
  tick,
  validReason,
  write,
} from '../../__tests__/testUtils.jsx';

beforeEach(() => {
  vi.useFakeTimers();
});

it('封面阅读不足30秒，确认框和下一步都锁定，且不显示实验计时', async () => {
  openPage(1);
  tick(29000);
  expect(screen.getByRole('checkbox')).toBeDisabled();
  expect(nextButton()).toBeDisabled();
  expect(screen.queryByText(/flow::/)).toBeNull();
  await next();
  expect(send).not.toHaveBeenCalled();
});

it('满30秒仍须勾选，确认后进入背景页，确认动作不计入答案', async () => {
  const { flow } = openPage(1);
  tick(30000);
  await next();
  expect(send).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('checkbox'));
  await next();
  expect(mark().answerList).toEqual([]);
  expect(events('CHECKBOX_TOGGLE')).toHaveLength(1);
  expect(screen.getByText('1/6')).toBeInTheDocument();
  expect(flow.updateModuleProgress.mock.calls).toEqual([['1'], ['2']]);
});

it('背景阅读不足5秒不放行，刷新保留阅读起点', async () => {
  const first = openPage(2);
  tick(4000);
  first.unmount();
  openPage(2);
  expect(nextButton()).toBeDisabled();
  await next();
  expect(send).not.toHaveBeenCalled();
  tick(1000);
  expect(nextButton()).toBeEnabled();
});

it('背景满5秒后可进入实验设计，提交页码按实际流位置编码', async () => {
  const { flow } = openPage(2, '001', 0);
  tick(5000);
  await next();
  expect(mark()).toMatchObject({ pageNumber: '1.02', answerList: [] });
  expect(flow.updateModuleProgress).toHaveBeenLastCalledWith('3');
  expect(screen.getByRole('textbox')).toBeEnabled();
});

it('设计题去除首尾空格后9字不通过，保留当前页', async () => {
  const { flow } = openPage(3);
  write('  一二三四五六七八九  ');
  await next();
  expect(screen.getByRole('alert')).toHaveTextContent('至少填写 10 个字');
  expect(send).not.toHaveBeenCalled();
  expect(flow.updateModuleProgress.mock.calls).toEqual([['3']]);
});

it('设计题10字立即提交未失焦输入，进入教程', async () => {
  openPage(3);
  const text = '一二三四五六七八九十';
  fireEvent.focus(screen.getByRole('textbox'));
  write(text);
  await next();
  expect(mark().answerList).toEqual([
    {
      code: 1,
      targetElement: 'P3.03_问题1：为什么要在无板区和有板区分别放置两套相同的测量仪器？请写出原因。',
      value: text,
    },
  ]);
  expect(events('TEXT_BLUR')[0].value.value_after).toBe(text);
  expect(panel()).toHaveAttribute('data-run-count', '0');
});

it('教程拒绝未测和取消的采样，正在采样时请求翻页等到2秒才提交一次', async () => {
  const { flow } = openPage(4);
  await next();
  expect(screen.getByRole('alert')).toHaveTextContent('完成一次实验操作');
  higher();
  start();
  tick(1000);
  reset();
  tick(1000);
  await next();
  expect(send).not.toHaveBeenCalled();
  higher();
  start();
  await next();
  tick(1999);
  expect(send).not.toHaveBeenCalled();
  await act(async () => {
    await vi.advanceTimersByTimeAsync(1);
  });
  expect(events('EXECUTE_EXP')).toHaveLength(1);
  expect(events('RESET_EXP')).toHaveLength(1);
  expect(mark().answerList).toEqual([]);
  expect(flow.updateModuleProgress).toHaveBeenLastCalledWith('5');
  expect(panel()).toHaveAttribute('data-run-count', '0');
});

it('探究一即使已测量，未选答仍拦截', async () => {
  openPage(5);
  higher();
  higher();
  start();
  tick(2000);
  await next();
  expect(send).not.toHaveBeenCalled();
  expect(screen.getByRole('alert')).toHaveTextContent('请选择一个选项');
  expect(screen.getByText('2.62')).toBeInTheDocument();
});

it('探究一可仅选答，进入探究二时无预选项或读数', async () => {
  openPage(5);
  fireEvent.click(screen.getByLabelText('A. 有板区'));
  await next();
  expect(mark().answerList).toEqual([
    {
      code: 1,
      targetElement: 'P3.05_问题2：根据模拟实验，在50厘米高度，哪个区域的风速更低？',
      value: 'A. 有板区',
    },
  ]);
  expect(screen.getAllByRole('radio')).toHaveLength(4);
  expect(screen.queryByRole('radio', { checked: true })).toBeNull();
  expect(panel()).toHaveAttribute('data-run-count', '0');
});

it('探究二无需测满高度，前页测过50厘米也不会生成本页读数', async () => {
  openPage(5);
  higher();
  higher();
  start();
  tick(2000);
  fireEvent.click(screen.getByLabelText('B. 无板区'));
  await next();
  expect(JSON.parse(mark().answerList[1].value)).toMatchObject({
    heightLevel: 50,
    withPanelSpeed: 2.25,
    noPanelSpeed: 2.62,
  });
  expect(screen.queryByText('2.25')).toBeNull();
  fireEvent.click(screen.getByLabelText('A. 两区域风速均随高度增加而持续增大'));
  await next();
  expect(mark(1).answerList).toEqual([
    {
      code: 1,
      targetElement: 'P3.06_问题3：根据实验模拟，关于风速随高度变化的描述，正确的是？',
      value: 'A. 两区域风速均随高度增加而持续增大',
    },
  ]);
  expect(events('EXECUTE_EXP', 1)).toHaveLength(0);
});

it('探究二测满三个高度仍须选择趋势描述', async () => {
  openPage(6);
  for (let n = 0; n < 3; n++) {
    higher();
    start();
    tick(2000);
  }
  await next();
  expect(panel()).toHaveAttribute('data-run-count', '3');
  expect(screen.getByRole('alert')).toHaveTextContent('请选择一个选项');
  expect(send).not.toHaveBeenCalled();
});

it('探究二提交本页100厘米结果和最终唯一选项，结论判断和理由缺一不可', async () => {
  const { flow } = openPage(6);
  higher();
  higher();
  higher();
  start();
  tick(2000);
  fireEvent.click(screen.getAllByRole('radio')[0]);
  fireEvent.click(screen.getAllByRole('radio')[2]);
  expect(screen.getAllByRole('radio', { checked: true })).toHaveLength(1);
  await next();
  expect(mark().answerList[0].value).toBe(
    'C. 无板区风速随高度增加而增大;有板区风速随高度增加先增大后减小'
  );
  expect(JSON.parse(mark().answerList[1].value)).toMatchObject({
    heightLevel: 100,
    withPanelSpeed: 1.66,
    noPanelSpeed: 2.77,
  });
  expect(flow.updateModuleProgress).toHaveBeenLastCalledWith('7');
  fireEvent.click(screen.getByLabelText('B. 否'));
  write('九个字还需要再补充');
  await next();
  expect(send).toHaveBeenCalledTimes(1);
  write(validReason);
  await next();
  expect(mark(1).answerList.map((item: { value: string }) => item.value)).toEqual([
    'B. 否',
    validReason,
  ]);
  expect(flow.onComplete).toHaveBeenCalledTimes(1);
});

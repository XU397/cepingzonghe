import { act, fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import {
  draftFor,
  events,
  input,
  mark,
  next,
  nextButton,
  openPage,
  send,
  validReason,
  write,
} from '../../__tests__/testUtils.jsx';

it('实验方案设计在第三页显示标题和题干', () => {
  openPage(3);
  expect(screen.getByRole('article')).toHaveAttribute('data-page-id', 'experiment_design');
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('实验方案设计');
  expect(screen.getByText(/为什么要在无板区和有板区分别放置两套相同的测量仪器/)).toBeInTheDocument();
});
it('实验背景呈现目的、相邻区域及两幅真实布置图', () => {
  openPage(3);
  expect(screen.getByText(/光伏板是否通过影响风速来调节土壤水分蒸发/).closest('section')).toHaveTextContent(
    '相邻的两块区域'
  );
  for (const region of ['有板区', '无板区']) {
    expect(screen.getByRole('img', { name: region + '风速仪布置示意图' })).toHaveAttribute(
      'src',
      expect.stringContaining('experiment-')
    );
  }
});
it('正式测评表单包含一个多行输入框和统一下一页按钮', () => {
  openPage(3);
  expect(screen.getAllByRole('textbox')).toHaveLength(1);
  expect(input().tagName).toBe('TEXTAREA');
  expect(nextButton()).toHaveTextContent('下一步');
});
it('可键入、换行和删除，保留最后全文', async () => {
  const user = userEvent.setup();
  openPage(3);
  await user.type(input(), '控制{Enter}条件。{Backspace}');
  expect(input()).toHaveValue('控制\n条件');
});
it('实时计数不计首尾空白', () => {
  openPage(3);
  write('  实验设计题  ');
  expect(screen.getByText('5 字')).toBeInTheDocument();
  write('  设计 ');
  expect(screen.getByText('2 字')).toBeInTheDocument();
});
it('去首尾空白不足十字拦截并显示缺失提示', async () => {
  openPage(3);
  write('  一二三四五六七八九  ');
  await next();
  expect(screen.getByRole('alert')).toHaveTextContent('请至少填写 10 个字');
  expect(send).not.toHaveBeenCalled();
  expect(input()).toBeEnabled();
});
it('当前未设200字上限，201字原文必须完整显示并提交', async () => {
  const text = '观'.repeat(200) + '测';
  openPage(3);
  expect(input()).not.toHaveAttribute('maxlength');
  write(text);
  expect(screen.getByText('201 字')).toBeInTheDocument();
  await next();
  expect(mark().answerList[0].value).toBe(text);
});
it('补足十字后解除校验提示并允许提交', async () => {
  openPage(3);
  write('短');
  await next();
  expect(screen.getByRole('alert')).toBeInTheDocument();
  write('一二三四五六七八九十');
  expect(screen.queryByRole('alert')).toBeNull();
  expect(nextButton()).toBeEnabled();
  await next();
  expect(send).toHaveBeenCalledOnce();
});
it('每次输入同步写入本页草稿', () => {
  openPage(3);
  write('部分');
  expect(draftFor(3).initial.values).toEqual({ designReason: '部分' });
  write(validReason);
  expect(draftFor(3).initial.values).toEqual({ designReason: validReason });
});
it('旧草稿只恢复经核对的原考生原文，不冒充新输入', async () => {
  localStorage.setItem('examNo', '001');
  localStorage.setItem('batchCode', 'pv-test');
  localStorage.setItem('module.g8-pv-sand-experiment.shortInquiry.legacyOwner', JSON.stringify({
    moduleId: 'g8-pv-sand-experiment', batchCode: 'pv-test', examNo: '001',
    flowId: 'science', stepIndex: 2,
  }));
  localStorage.setItem(
    'module.g8-pv-sand-experiment.answers',
    JSON.stringify({ experimentAnswers: { designReason: validReason } })
  );
  openPage(3);
  expect(input()).toHaveValue(validReason);
  await next();
  expect(mark().answerList[0].value).toBe(validReason);
  expect(events('TEXT_CHANGE')).toHaveLength(0);
});
it('页面隐藏时刷新尚未失焦的输入记录，卸载重开后保留', async () => {
  const first = openPage(3);
  fireEvent.focus(input());
  write('先写一段');
  fireEvent(window, new Event('pagehide'));
  first.unmount();
  openPage(3);
  expect(input()).toHaveValue('先写一段');
  write(validReason);
  await next();
  expect(events('TEXT_CHANGE')[0].value.metadata.char_count_after).toBe(4);
  expect(events('TEXT_BLUR')[0].value.value_after).toBe('先写一段');
});
it('成功提交后进入教程并清理旧草稿', async () => {
  const { flow } = openPage(3);
  write(validReason);
  await next();
  expect(flow.updateModuleProgress.mock.calls).toEqual([['3'], ['4']]);
  expect(draftFor(3).initial.values).toEqual({});
});
it('正式测评只向前，不提供返回上一页的操作', () => {
  const { flow } = openPage(3);
  expect(screen.queryByRole('button', { name: /上一步|上一页|返回/ })).toBeNull();
  expect(screen.queryByRole('link')).toBeNull();
  expect(flow.updateModuleProgress.mock.calls).toEqual([['3']]);
});
it('存在未提交修改时保持本页，等请求成功才清除并推进', async () => {
  let done!: () => void;
  send.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        done = () => resolve({ code: 200 });
      })
  );
  const { flow } = openPage(3);
  write(validReason);
  await next();
  expect(input()).toBeDisabled();
  expect(flow.updateModuleProgress.mock.calls).toEqual([['3']]);
  expect(draftFor(3).initial.values.designReason).toBe(validReason);
  await act(async () => {
    done();
  });
  expect(flow.updateModuleProgress).toHaveBeenLastCalledWith('4');
});
it('完整问题作为可访问名称，表单标签关联文本框', () => {
  openPage(3);
  expect(input()).toHaveAccessibleName(
    /问题1：为什么要在无板区和有板区分别放置两套相同的测量仪器？请写出原因。/
  );
  expect(screen.getByLabelText(/请写出原因/)).toBe(input());
});
it('键盘可从输入框移动到提交按钮并回到输入框', async () => {
  const user = userEvent.setup();
  openPage(3);
  await user.click(input());
  await user.tab();
  expect(nextButton()).toHaveFocus();
  await user.tab({ shift: true });
  expect(input()).toHaveFocus();
});
it('未达字数时提供计数与可播报的校验警示', async () => {
  openPage(3);
  write('试试看');
  await next();
  expect(screen.getByText('3 字')).toBeInTheDocument();
  expect(screen.getByRole('alert')).toHaveTextContent('10 个字');
});
it('强制颜色偏好下保留文字必填提示和错误提示，无需辨认颜色', async () => {
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: /contrast|forced-colors/.test(query) }));
  openPage(3);
  await next();
  expect(input()).toHaveAccessibleName(/\*/);
  expect(screen.getByRole('alert')).toHaveTextContent('至少');
  expect(screen.getByText('至少 10 个字')).toBeVisible();
});
it('断网重试耗尽保留原文和进度，再次提交仅成功推进一次', async () => {
  vi.useFakeTimers();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  send.mockRejectedValue(new Error('offline'));
  const { flow } = openPage(3);
  write(validReason);
  await act(async () => {
    fireEvent.click(nextButton());
    await vi.advanceTimersByTimeAsync(3200);
  });
  expect(send).toHaveBeenCalledTimes(3);
  expect(input()).toHaveValue(validReason);
  expect(input()).toBeEnabled();
  expect(flow.updateModuleProgress.mock.calls).toEqual([['3']]);
  send.mockResolvedValue({ code: 200 });
  await next();
  expect(mark(3).answerList).toEqual(mark().answerList);
  expect(flow.updateModuleProgress.mock.calls).toEqual([['3'], ['4']]);
});
it('无法确认旧上下文归属时不显示其他学生的草稿', () => {
  localStorage.setItem(
    'module.g8-pv-sand-experiment.answers',
    JSON.stringify({ experimentAnswers: { designReason: validReason } })
  );
  openPage(3);
  expect(input()).toHaveValue('');
  expect(draftFor(3).initial.values).toEqual({});
});
it('校验失败记录缺失字段，补答后连同原拦截证据提交', async () => {
  openPage(3);
  await next();
  write(validReason);
  await next();
  expect(events('SUBMIT_ATTEMPT')).toHaveLength(2);
  expect(events('SUBMIT_ATTEMPT')[0].value.metadata.missing_fields).toEqual(['designReason']);
});
it('输入提示给出最低字数，材料说明测量高度和实验步骤', () => {
  openPage(3);
  expect(input()).toHaveAttribute('placeholder', '请写出你的理由（至少10字）');
  expect(screen.getByText(/20厘米、50厘米和100厘米/).closest('section')).toHaveTextContent('记录各风速仪测得的风速值');
});
it('第三页对应可见步骤2/6，进度与页号分开', () => {
  const { flow } = openPage(3);
  expect(screen.getByText('2/6')).toBeInTheDocument();
  expect(flow.updateModuleProgress).toHaveBeenCalledWith('3');
});
it('草稿自动保存不触发远端提交，换流程步骤不相互覆盖', () => {
  const first = openPage(3, '001', 0);
  write(validReason);
  first.unmount();
  openPage(3, '001', 1);
  expect(input()).toHaveValue('');
  expect(draftFor(3, '001', 0).initial.values.designReason).toBe(validReason);
  expect(send).not.toHaveBeenCalled();
});
it('撤销和重做输入事件更新页面及草稿中的最终内容', () => {
  openPage(3);
  write('原始内容');
  write('修改后内容');
  fireEvent.input(input(), { target: { value: '原始内容' }, inputType: 'historyUndo' });
  expect(input()).toHaveValue('原始内容');
  expect(draftFor(3).initial.values.designReason).toBe('原始内容');
  fireEvent.input(input(), { target: { value: '修改后内容' }, inputType: 'historyRedo' });
  expect(input()).toHaveValue('修改后内容');
  expect(draftFor(3).initial.values.designReason).toBe('修改后内容');
});
it('连输七次，合并文字事件且失焦后不重复记录', async () => {
  openPage(3);
  fireEvent.focus(input());
  for (let n = 1; n <= 7; n++) write(validReason.slice(0, n));
  fireEvent.blur(input());
  write(validReason);
  await next();
  expect(events('TEXT_CHANGE')).toHaveLength(2);
  expect(events('TEXT_CHANGE')[0].value.metadata.char_count_after).toBe(7);
  expect(events('TEXT_BLUR')[0].value.value_after).toBe(validReason.slice(0, 7));
});
it('连续编辑不重挂页面、不重复上报进入与材料曝光', async () => {
  const { flow } = openPage(3);
  const node = input();
  write('编辑');
  write(validReason);
  expect(input()).toBe(node);
  expect(flow.updateModuleProgress).toHaveBeenCalledOnce();
  await next();
  expect(events('START_PAGE')).toHaveLength(1);
  expect(events('CONTENT_EXPOSE')).toHaveLength(1);
});

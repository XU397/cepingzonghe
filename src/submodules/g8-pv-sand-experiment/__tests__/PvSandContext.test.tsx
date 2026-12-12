import React from 'react';
import { act, renderHook, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { PvSandProvider, usePvSandContext } from '../context/PvSandContext';
import { readPageSubmission } from '@shared/shortInquiry/pageSubmission';
import { task } from '../task';
import { draftFor, events, mark, next, openPage, validReason, write } from './testUtils.jsx';

const flow = { flowId: 'science', submoduleId: 'g8-pv-sand-experiment', stepIndex: 2 };
const operation = (name: string, eventType: 'click' | 'page_enter' | 'page_exit' = 'click') => ({
  targetElement: name,
  eventType,
  value: name,
  time: '2026-12-11T10:11:12',
});
function mount(page = 'experiment_design') {
  const { result } = renderHook(usePvSandContext, {
    wrapper: ({ children }) => <PvSandProvider initialPageId={page}>{children}</PvSandProvider>,
  });
  return {
    get ctx() {
      return result.current;
    },
    answer: (value: string) =>
      act(() => result.current.collectAnswer({ targetElement: 'designReason', value })),
    log: (name: string, type?: 'click' | 'page_enter' | 'page_exit') =>
      act(() => result.current.logOperation(operation(name, type))),
    go: (pageId: string) => act(() => result.current.navigateToPage(pageId)),
  };
}

it('指定初始页后日志、答案和实验状态相互独立', () => {
  const h = mount();
  expect(h.ctx).toMatchObject({
    currentPageId: 'experiment_design',
    operations: [],
    answers: {},
    answerList: [],
    answerDraft: { pageAnswers: {} },
    experimentState: { collectedData: null, isCompleted: false },
  });
});
it('脱离Provider调用时给出明确错误', () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  expect(() => renderHook(usePvSandContext)).toThrow(
    'usePvSandContext must be used within a PvSandProvider'
  );
});
it('自定义初始页面与后续实验状态按实例隔离', () => {
  const a = mount('experiment_task1'),
    b = mount('experiment_task2');
  act(() => a.ctx.updateExperimentState({ currentHeight: 100, isCompleted: true }));
  expect(a.ctx.experimentState.isCompleted).toBe(true);
  expect(b.ctx.experimentState.isCompleted).toBe(false);
});
it('记录用户操作、页标识与递增序号', () => {
  const h = mount();
  h.log('输入');
  expect(h.ctx.operations).toEqual([
    { ...operation('输入'), code: 1, time: '2026-12-11 10:11:12', pageId: 'experiment_design' },
  ]);
});
it('缺少显式时间时按提交格式生成本地时间戳', () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 10, 9, 8, 7));
  const h = mount();
  act(() => h.ctx.logOperation({ ...operation('输入'), time: '' }));
  expect(h.ctx.operations[0].time).toBe('2026-12-10 09:08:07');
});
it('进入退出操作保持记录次序', () => {
  const h = mount();
  h.log('页面', 'page_enter');
  h.log('页面', 'page_exit');
  expect(h.ctx.operations.map((x) => x.eventType)).toEqual(['page_enter', 'page_exit']);
});
it('同页重复进入不重复注入流程元数据，真实动作不丢失', () => {
  const h = mount();
  act(() => h.ctx.setFlowContext(flow));
  h.log('页面', 'page_enter');
  h.log('页面', 'page_enter');
  expect(h.ctx.operations.filter((op) => op.eventType === 'flow_context')).toHaveLength(1);
  expect(h.ctx.operations.filter((op) => op.eventType === 'page_enter')).toHaveLength(2);
});
it('千条日志序号连续，清页后不保留前页日志', () => {
  const h = mount();
  act(() => {
    for (let i = 0; i < 1000; i++) h.ctx.logOperation(operation(String(i)));
  });
  expect(h.ctx.operations).toHaveLength(1000);
  expect(h.ctx.operations[999].code).toBe(1000);
  act(() => h.ctx.clearOperations());
  expect(h.ctx.operations).toHaveLength(0);
});
it('收集带页标识的原文和字段快照', () => {
  const h = mount();
  h.answer(validReason);
  expect(h.ctx.answerList).toEqual([
    { code: 1, targetElement: 'designReason', value: validReason, pageId: 'experiment_design' },
  ]);
  expect(h.ctx.answers.designReason).toBe(validReason);
});
it('重复作答保留变更历史，最终只提交最新值', () => {
  const h = mount();
  h.answer('旧内容');
  h.answer(validReason);
  expect(h.ctx.answerList).toHaveLength(2);
  expect(
    readPageSubmission(task, task.declaration.pages[2], 3, h.ctx.answers).answers.map((a) => a.value)
  ).toEqual([validReason]);
});
it('错误格式不进入最终答案并如实标缺', () => {
  const result = readPageSubmission(task, task.declaration.pages[2], 3, { designReason: {} });
  expect(result.answers).toEqual([]);
  expect(result.missingFields).toEqual(['designReason']);
});
it('答案草稿记录修改时间', () => {
  vi.useFakeTimers();
  const h = mount();
  h.answer('时间');
  expect(h.ctx.answerDraft.pageAnswers.experiment_design.designReason.lastModified).toBe(
    new Date().toISOString()
  );
});
it('切换到教程后前缀按真实流程位置更新', () => {
  const h = mount();
  act(() => h.ctx.setFlowContext(flow));
  h.go('tutorial_simulation');
  expect(h.ctx.currentPageId).toBe('tutorial_simulation');
  expect(h.ctx.getPagePrefix()).toBe('P3.04_');
});
it('页面切换分别保留退出和进入记录，序号按页重置', () => {
  const h = mount();
  h.log('离开', 'page_exit');
  h.go('tutorial_simulation');
  h.log('进入', 'page_enter');
  expect(h.ctx.operations).toMatchObject([
    { eventType: 'page_exit', pageId: 'experiment_design', code: 1 },
    { eventType: 'page_enter', pageId: 'tutorial_simulation', code: 1 },
  ]);
});
it('生产入口遇到非法初始页回到须知，不跳过阅读', () => {
  const { flow: host } = openPage(999);
  expect(host.updateModuleProgress.mock.calls).toEqual([['1']]);
  expect(screen.getByRole('checkbox')).toBeDisabled();
});
it('正式草稿按学生与页面自动暂存', () => {
  openPage(3);
  write(validReason);
  expect(draftFor(3).initial.values).toEqual({ designReason: validReason });
  expect(draftFor(7).initial.values).toEqual({});
});
it('正式重启还原本页，其他学生不能继承', () => {
  draftFor(3).save({ designReason: validReason }, []);
  const first = openPage(3, '002');
  expect(screen.getByRole('textbox')).toHaveValue('');
  first.unmount();
  openPage(3);
  expect(screen.getByRole('textbox')).toHaveValue(validReason);
});
it('存储读取受阻时降级到新页面状态', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.mocked(sessionStorage.getItem).mockImplementationOnce(() => {
    throw new Error('denied');
  });
  expect(draftFor(3).initial.values).toEqual({});
  expect(warn).toHaveBeenCalledOnce();
});
it('已提交页删除草稿，过期回调不能重新写回', () => {
  const draft = draftFor(3);
  draft.save({ designReason: validReason }, []);
  draft.finish();
  draft.save({ designReason: '迟到更新' }, []);
  expect(draftFor(3).initial.values).toEqual({});
});
it('切换流程上下文时日志函数引用稳定', () => {
  const h = mount();
  const logger = h.ctx.logOperation;
  act(() => h.ctx.setFlowContext(flow));
  expect(h.ctx.flowContext).toEqual(flow);
  expect(h.ctx.logOperation).toBe(logger);
});
it('进入页后立即注入独立流程日志', () => {
  const h = mount();
  act(() => h.ctx.setFlowContext(flow));
  h.log('页面', 'page_enter');
  expect(h.ctx.operations[1]).toMatchObject({
    code: 2,
    eventType: 'flow_context',
    targetElement: 'flow_context',
  });
  expect(JSON.parse(String(h.ctx.operations[1].value))).toMatchObject({
    ...flow,
    pageId: 'experiment_design',
  });
});
it('流程中传递学生答案但不共享前页风速读数', () => {
  const h = mount('experiment_task1');
  h.answer(validReason);
  act(() =>
    h.ctx.updateExperimentState({
      collectedData: { heightLevel: 50, withPanelSpeed: 2.25, noPanelSpeed: 2.62, timestamp: 't' },
    })
  );
  h.go('experiment_task2');
  expect(h.ctx.experimentState.collectedData).toBeNull();
  expect(h.ctx.answerDraft.pageAnswers.experiment_task1.designReason.value).toBe(validReason);
});
it('存储配额不足仍能提交内存中的操作', async () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  openPage(3);
  vi.mocked(sessionStorage.setItem).mockImplementationOnce(() => {
    throw new Error('quota');
  });
  write(validReason);
  await next();
  expect(mark().answerList[0].value).toBe(validReason);
  expect(events('TEXT_CHANGE')).toHaveLength(1);
});
it('连续两页各千条事件，成功后清页不累积，也不截断未提交事件', () => {
  const h = mount();
  for (const page of ['experiment_task1', 'experiment_task2']) {
    h.go(page);
    act(() => {
      for (let i = 0; i < 1000; i++) h.ctx.logOperation(operation(String(i)));
    });
    expect(h.ctx.operations).toHaveLength(1000);
    expect(h.ctx.operations[0].pageId).toBe(page);
    act(() => h.ctx.clearOperations());
  }
  expect(h.ctx.operations).toHaveLength(0);
});
it('没有流程上下文时仍记录页面进入且不虚构流程', () => {
  const h = mount();
  h.log('页面', 'page_enter');
  expect(h.ctx.operations.map((op) => op.eventType)).toEqual(['page_enter']);
  expect(h.ctx.flowContextInjected).toBe(false);
});
it('快速编辑合并为一次文本事件并保留最后输入', async () => {
  openPage(3);
  for (const text of ['控', '控制', '控制变量', '控制变量使得测量结果可比']) write(text);
  await next();
  expect(events('TEXT_CHANGE')).toHaveLength(1);
  expect(mark().answerList[0].value).toBe('控制变量使得测量结果可比');
});
it('千条短日志序列化小于1MiB，重渲染复用日志函数', () => {
  const h = mount();
  const logger = h.ctx.logOperation;
  act(() => {
    for (let i = 0; i < 1000; i++) logger(operation('测试'));
  });
  expect(h.ctx.logOperation).toBe(logger);
  expect(new TextEncoder().encode(JSON.stringify(h.ctx.operations)).byteLength).toBeLessThan(
    1024 * 1024
  );
});

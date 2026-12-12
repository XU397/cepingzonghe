import { act, renderHook } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { readPageSubmission } from '@shared/shortInquiry/pageSubmission';
import { PvSandProvider, usePvSandContext } from '../context/PvSandContext';
import { useAnswerDrafts } from '../hooks/useAnswerDrafts';
import { task } from '../task';
import { validReason } from './testUtils.jsx';

const key = 'module.g8-pv-sand-experiment.answers';
const design = 'experiment_design';
const read = (page: number, values: Record<string, unknown>) =>
  readPageSubmission(task, task.declaration.pages[page - 1], page, values);
function mount() {
  const { result } = renderHook(() => ({ ...useAnswerDrafts(), ctx: usePvSandContext() }), {
    wrapper: PvSandProvider,
  });
  return {
    get api() {
      return result.current;
    },
    get draft() {
      return result.current.answerDraft;
    },
    set: (field: keyof typeof result.current.answerDraft.experimentAnswers, value: unknown) =>
      act(() => result.current.updateExperimentAnswer(field, value)),
    complete: (page: string) => act(() => result.current.markPageCompleted(page)),
  };
}

it('旧草稿初始化为空，结论按判断和理由保存，正式模块共七页', () => {
  const h = mount();
  expect(h.draft).toMatchObject({
    pageAnswers: {},
    experimentAnswers: {
      designReason: '',
      tutorialCompleted: false,
      experiment1Choice: null,
      experiment2Analysis: '',
      conclusionAnswers: { selectedOption: '', reason: '' },
    },
    metadata: { submoduleId: 'g8-pv-sand-experiment', completedPages: [] },
  });
  expect(task.mapping).toHaveLength(7);
});
it('旧草稿恢复设计原因、教程标志和第一题选择', () => {
  const h = mount();
  h.set('designReason', validReason);
  h.set('tutorialCompleted', true);
  h.set('experiment1Choice', 'withPanel');
  expect(mount().draft.experimentAnswers).toMatchObject({
    designReason: validReason,
    tutorialCompleted: true,
    experiment1Choice: 'withPanel',
  });
});
it('旧存储读取异常回到默认草稿', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.mocked(localStorage.getItem).mockImplementationOnce(() => {
    throw new Error('denied');
  });
  expect(mount().draft.experimentAnswers.designReason).toBe('');
  expect(warn).toHaveBeenCalledOnce();
});
it('答案更新自动保存到原键', () => {
  const h = mount();
  h.set('designReason', validReason);
  expect(JSON.parse(localStorage.getItem(key)!)).toEqual(h.draft);
});
it('逐页答案保存值、时间、有效性及操作日志', () => {
  const h = mount();
  act(() => h.api.updatePageAnswer(design, 'designReason', validReason));
  expect(h.draft.pageAnswers[design].designReason).toMatchObject({
    value: validReason,
    lastModified: expect.any(String),
    isValid: true,
  });
  expect(h.api.ctx.operationLogs[0]).toMatchObject({
    targetElement: 'experiment_design_designReason',
    eventType: 'change',
    value: validReason,
    time: expect.any(String),
  });
});
it('未通过校验的答案保留原内容和提示', () => {
  const h = mount();
  act(() => h.api.updatePageAnswer(design, 'designReason', '短', false, '至少10字'));
  expect(h.draft.pageAnswers[design].designReason).toMatchObject({
    value: '短',
    isValid: false,
    validationMessage: '至少10字',
  });
  expect(h.api.validatePageAnswers(design)).toBe(false);
});
it('多字段需全部有效，其他页仍为空', () => {
  const h = mount();
  act(() => h.api.updatePageAnswer('conclusion_analysis', 'selectedOption', 'B'));
  act(() => h.api.updatePageAnswer('conclusion_analysis', 'reason', validReason));
  expect(h.api.validatePageAnswers('conclusion_analysis')).toBe(true);
  expect(h.api.validatePageAnswers(design)).toBe(false);
});
it('更新设计原因并记录填写行为', () => {
  const h = mount();
  h.set('designReason', validReason);
  expect(h.draft.experimentAnswers.designReason).toBe(validReason);
  expect(h.api.ctx.operations[0]).toMatchObject({
    targetElement: '实验答案_designReason',
    value: validReason,
    eventType: 'change',
  });
});
it('教程完成标记以布尔值暂存', () => {
  const h = mount();
  h.set('tutorialCompleted', true);
  expect(h.draft.experimentAnswers.tutorialCompleted).toBe(true);
  expect(h.api.ctx.operations[0].value).toBe('true');
});
it('第一题原始区域值恢复为当前选项', () => {
  const h = mount();
  h.set('experiment1Choice', 'noPanel');
  expect(h.draft.experimentAnswers.experiment1Choice).toBe('noPanel');
  expect(task.restoreLegacy!('experiment_task1', 0)).toEqual({ experiment1Choice: 'B' });
});
it('设计题正式校验接受去首尾空白后十字并保留原文', () => {
  const value = ' 一二三四五六七八九十 ';
  const answer = read(3, { designReason: value });
  expect(answer.missingFields).toEqual([]);
  expect(answer.answers[0].value).toBe(value);
});
it('旧五字校验已由十字生产门槛替代，九字也不可过页', () => {
  for (const text of ['一二三四', '一二三四五', ' 一二三四五六七八九 ']) {
    expect(read(3, { designReason: text }).missingFields).toEqual(['designReason']);
  }
});
it('有区域选择时回答有效', () => {
  const h = mount();
  h.set('experiment1Choice', 'noPanel');
  expect(h.api.validateExperiment1Choice()).toBe(true);
  expect(read(5, { experiment1Choice: 'B' }).missingFields).toEqual([]);
});
it('未选择区域时保留必填缺失', () => {
  expect(mount().api.validateExperiment1Choice()).toBe(false);
  expect(read(5, {}).missingFields).toEqual(['experiment1Choice']);
});
it('已有完整趋势标签可恢复为四选一并提交', () => {
  const h = mount();
  h.set('experiment2Analysis', 'D. 无板区风速随高度增加而增大;有板区风速随高度增加而减小');
  expect(h.api.validateExperiment2Analysis()).toBe(true);
  const values = task.restoreLegacy!('experiment_task2', 0);
  expect(values).toEqual({ experiment2Analysis: 'D' });
  expect(read(6, values).missingFields).toEqual([]);
});
it('空白、自由文本和多选值不能代替单选', () => {
  const h = mount();
  h.set('experiment2Analysis', '  ');
  expect(h.api.validateExperiment2Analysis()).toBe(false);
  for (const value of [' ', '', '风速变化', ['A', 'B']]) {
    expect(read(6, { experiment2Analysis: value }).missingFields).toEqual(['experiment2Analysis']);
  }
});
it('有判断和十字以上理由才满足正式结论要求', () => {
  const h = mount();
  h.set('conclusionAnswers', { selectedOption: '是', reason: validReason });
  expect(h.api.validateConclusionAnswers()).toBe(true);
  expect(read(7, task.restoreLegacy!('conclusion_analysis', 0)).answers.map((a) => a.value)).toEqual([
    'A. 是',
    validReason,
  ]);
});
it('缺判断、缺理由或理由不足时分别指向对应字段', () => {
  expect(mount().api.validateConclusionAnswers()).toBe(false);
  expect(read(7, { reason: validReason }).missingFields).toEqual(['selectedOption']);
  expect(read(7, { selectedOption: 'A', reason: '  过短  ' }).missingFields).toEqual(['reason']);
});
it('旧教程完成标志可读，但新教程必须有有效测量', () => {
  const h = mount();
  h.set('tutorialCompleted', true);
  expect(h.api.validateTutorialCompleted()).toBe(true);
  expect(read(4, task.restoreLegacy!('tutorial_simulation', 0)).missingFields).toEqual([
    'tutorialWind',
  ]);
});
it('未完成教程时校验不通过', () => {
  expect(mount().api.validateTutorialCompleted()).toBe(false);
  expect(read(4, { tutorialWind: { runs: [] } }).missingFields).toEqual(['tutorialWind']);
});
it('完成页新增后刷新仍保留已完成清单', () => {
  const h = mount();
  h.complete(design);
  expect(h.draft.metadata.completedPages).toEqual([design]);
  expect(mount().draft.metadata.completedPages).toEqual([design]);
});
it('重复标记不新增记录或重复写入', () => {
  const h = mount();
  h.complete(design);
  const saved = h.draft;
  vi.mocked(localStorage.setItem).mockClear();
  h.complete(design);
  expect(h.draft).toBe(saved);
  expect(h.api.getCompletionStatus().completed).toBe(1);
  expect(localStorage.setItem).not.toHaveBeenCalled();
});
it('历史草稿按自身总页数统计完成比例', () => {
  const h = mount();
  h.complete(design);
  h.complete('background_notice');
  expect(h.api.getCompletionStatus()).toEqual({ completed: 2, total: 8, percentage: 25 });
});
it('收集旧实验设计页面答案和设计原因', () => {
  const h = mount();
  h.set('designReason', validReason);
  act(() => h.api.updatePageAnswer('page04-experiment-design', 'question1', '原因'));
  act(() => h.api.collectPageAnswers('page04-experiment-design'));
  expect(h.api.ctx.answerList).toMatchObject([
    { targetElement: 'P4_question1', value: '原因' },
    { targetElement: 'P4_实验设计问题1', value: validReason },
  ]);
});
it('收集旧教程完成记录', () => {
  const h = mount();
  h.set('tutorialCompleted', true);
  act(() => h.api.collectPageAnswers('page05-tutorial'));
  expect(h.api.ctx.answerList).toMatchObject([
    { targetElement: 'P5_教程完成标记', value: '已完成操作指引教程' },
  ]);
});
it('清理草稿后内存和重新挂载均无先前输入', () => {
  const h = mount();
  h.set('designReason', validReason);
  h.complete(design);
  act(() => h.api.clearAnswerDraft());
  expect(localStorage.removeItem).toHaveBeenCalledWith(key);
  expect(h.draft.experimentAnswers.designReason).toBe('');
  expect(mount().draft.metadata.completedPages).toEqual([]);
});
it('存储写入失败时保留内存答案', () => {
  const h = mount();
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.mocked(localStorage.setItem).mockImplementationOnce(() => {
    throw new Error('quota');
  });
  h.set('designReason', validReason);
  expect(h.draft.experimentAnswers.designReason).toBe(validReason);
  expect(warn).toHaveBeenCalledOnce();
});
it('损坏的JSON不阻断新草稿', () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  localStorage.setItem(key, '{');
  const h = mount();
  expect(h.draft.experimentAnswers.designReason).toBe('');
  expect(JSON.parse(localStorage.getItem(key)!)).toEqual(h.draft);
});
it('不存在的页不能判为有效', () => {
  expect(mount().api.validatePageAnswers('non-existent-page')).toBe(false);
});
it('实际逻辑页通过mapping生成子页号，历史双位页号不再截取末字符', () => {
  const h = mount();
  for (const page of [design, 'page10-extension']) {
    act(() => h.api.updatePageAnswer(page, 'draft', '正文'));
    act(() => h.api.collectPageAnswers(page));
  }
  expect(h.api.ctx.answerList.map((a) => a.targetElement)).toEqual(['P3_draft', 'P10_draft']);
});

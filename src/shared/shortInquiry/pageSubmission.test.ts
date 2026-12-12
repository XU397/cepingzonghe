import { describe, expect, it } from 'vitest';
import { readPageSubmission } from './pageSubmission';
import type { ShortTask } from './types';
import type { PageDeclaration } from '../assembly/types';

const task = {
  minChars: { design: 6, reason: 6 },
  trimForLength: true,
} as ShortTask;

const page: PageDeclaration = {
  pageId: 'conclusion',
  order: 7,
  pageType: 'DRONE_CONCLUSION',
  title: '结论',
  facts: [],
  instances: [
    {
      instanceId: 'answer',
      fieldId: 'choice',
      componentId: 'hci.choice.single',
      required: true,
      questionText: '是否遵循相同模式？',
      options: [{ optionId: 'A', label: '是' }],
    },
    {
      instanceId: 'why',
      fieldId: 'reason',
      componentId: 'hci.text.input',
      required: true,
      questionText: '写出理由。',
    },
  ],
};

describe('短版探究的提交快照', () => {
  it('按声明排列两项答案，用稳定选项恢复标签，临界值判缺保留已输入的全文', () => {
    const result = readPageSubmission(task, page, 7, { why: ' 不满六个字 ', answer: 'A' });
    expect(result.answers).toEqual([
      { code: 1, targetElement: '是否遵循相同模式？', value: 'A. 是' },
      { code: 2, targetElement: '写出理由。', value: ' 不满六个字 ' },
    ]);
    expect(result.missingFields).toEqual(['reason']);
    expect(
      readPageSubmission(task, page, 7, { answer: 'A', why: ' 已足够六个字 ' }).missingFields
    ).toEqual([]);
    expect(readPageSubmission(task, page, 7, { answer: 'A. 旧题意', why: ' ' })).toMatchObject({
      answers: [],
      missingFields: ['choice', 'reason'],
    });
  });
});

it('只提交本页已完成的实验历史，保留重置前次数和零值，测量可选页只需要选答', () => {
  const model = { history: (_: number, data: unknown[]) => ({ suffix: '实验历史', data }) };
  const experiment = {
    componentId: 'hci.experiment.simulation',
    instanceId: 'lab',
    fieldId: 'run',
    required: true,
  };
  const simulation = { ...page, instances: [experiment] };
  const quiz = { ...page, instances: [{ ...experiment, required: false }, page.instances[0]] };
  const settings = { ...task, experiment: model } as ShortTask;
  expect(
    readPageSubmission(settings, simulation, 4, { lab: { busy: true, runs: [] } })
  ).toMatchObject({ answers: [], missingFields: ['run'] });
  expect(
    readPageSubmission(settings, simulation, 4, { lab: { current: null, runs: [{ result: 0 }] } })
  ).toMatchObject({
    answers: [{ code: 100, targetElement: '实验历史', value: '[{"result":0}]' }],
    missingFields: [],
  });
  expect(
    readPageSubmission(settings, quiz, 6, {
      answer: 'A',
      lab: { runs: [], current: { result: 1 } },
    })
  ).toMatchObject({ answers: [{ value: 'A. 是' }], missingFields: [] });
  expect(
    readPageSubmission(settings, quiz, 6, { answer: 'A', lab: { runs: [{ result: 1 }] } }).answers
  ).toMatchObject([{ value: 'A. 是' }, { value: '[{"result":1}]' }]);
});

it('按原始字符数计数的题目也不能提交纯空白，非空原文仍保留首尾空格', () => {
  const rawLength = { ...task, trimForLength: false };
  for (const why of ['          ', '\t  \n　   ']) {
    expect(readPageSubmission(rawLength, page, 7, { answer: 'A', why })).toMatchObject({
      missingFields: ['reason'],
      answers: [{ value: 'A. 是' }],
    });
  }
  expect(readPageSubmission(rawLength, page, 7, { answer: 'A', why: ' 原始四字 ' })).toMatchObject({
    missingFields: [],
    answers: [{ value: 'A. 是' }, { value: ' 原始四字 ' }],
  });
});

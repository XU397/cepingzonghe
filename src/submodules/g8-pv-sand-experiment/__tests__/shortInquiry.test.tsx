import React from 'react';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { windModel } from '../windModel';

describe('光伏治沙 · 双区测量', () => {
  it('初始未设置，只有三个有效高度，采样时可重置，各页独立', () => {
    expect(windModel.parameters).toMatchObject([{ id: 'height', initial: 0, values: [20, 50, 100], control: 'stepper' }]);
    expect(windModel.durationMs).toBe(2000);
    expect(windModel.allowResetWhileRunning).toBe(true);
    expect(windModel.carryObservation).toBe(false);
    for (const height of [0, 30, 40, -1, 101, NaN]) {
      expect(windModel.canRun({ height })).toBe(false);
      expect(() => windModel.compute({ height })).toThrow();
    }
  });

  it.each([[20, 2.09, 2.37], [50, 2.25, 2.62], [100, 1.66, 2.77]])(
    '%i 厘米同时返回两区风速', (height, withPanel, noPanel) => {
      expect(windModel.canRun({ height })).toBe(true);
      expect(windModel.compute({ height })).toEqual({ withPanel, noPanel });
    },
  );
});

import { TASK_DECLARATION, DECLARATION_PAGE_CONFIGS } from '../declaration';
import { formatAnswerValue } from '../mapping';

it('七页沿用测评页号和门槛，探究二为四选一且旧题干与选项一致', () => {
  const pages = TASK_DECLARATION.pages;
  expect(task.submitNotice).toBe(false);
  expect(pages.map(p => p.pageId)).toEqual(['instructions_cover', 'background_notice', 'experiment_design',
    'tutorial_simulation', 'experiment_task1', 'experiment_task2', 'conclusion_analysis']);
  expect(DECLARATION_PAGE_CONFIGS.map(p => p.stepIndex)).toEqual([0, 0, 0, 0, 0, 0, 0]);
  expect(task.mapping.map(p => p.stepIndex)).toEqual([0, 1, 2, 3, 4, 5, 6]);
  expect(pages.map(p => p.instances.filter(a => a.required).map(a => a.componentId))).toEqual([
    ['hci.choice.multi'], [], ['hci.text.input'], ['hci.experiment.simulation'],
    ['hci.choice.single'], ['hci.choice.single'], ['hci.choice.single', 'hci.text.input'],
  ]);
  const q3 = pages[5].instances.find(a => a.componentId === 'hci.choice.single')!;
  expect(q3.questionText).toBe('问题3：根据实验模拟，关于风速随高度变化的描述，正确的是？');
  expect(q3.options?.map(option => option.optionId)).toEqual(['A', 'B', 'C', 'D']);
  expect(formatAnswerValue('Q3', 'D')).toBe('D. 无板区风速随高度增加而增大;有板区风速随高度增加而减小');
});

import { task } from '../task';

it('两页最后一次有效测量各自提交，教程与未测页不生成历史', () => {
  const { history } = task.experiment;
  const run = { params: { height: 50 }, result: { withPanel: 2.25, noPanel: 2.62 }, timestamp: 't1', expRunId: 'a', runIndex: 1 };
  const other = { ...run, params: { height: 100 }, result: { withPanel: 1.66, noPanel: 2.77 }, timestamp: 't2' };
  expect(history(4, [run])).toBeNull();
  expect(history(5, [run])).toEqual({ suffix: '实验历史', data: {
    heightLevel: 50, withPanelSpeed: 2.25, noPanelSpeed: 2.62, timestamp: 't1',
  } });
  expect(history(6, [])).toBeNull();
  expect(history(6, [run, other])?.data).toEqual({
    heightLevel: 100, withPanelSpeed: 1.66, noPanelSpeed: 2.77, timestamp: 't2',
  });
});

it('恢复旧键时只取本页答案，保留原文，不用旧教程布尔值和跨页记录代替有效测量', () => {
  localStorage.setItem('module.g8-pv-sand-experiment.answers', JSON.stringify({
    experimentAnswers: {
      experiment1Choice: 'noPanel', experiment2Analysis: 'B. 两区域风速均随高度增加而持续减小',
      designReason: '  原文  ', tutorialCompleted: true, conclusionAnswers: { selectedOption: '是', reason: '理由' },
    },
  }));
  sessionStorage.setItem('g8-pv-sand-experiment.experimentState', JSON.stringify({
    collectedData: { heightLevel: 50, withPanelSpeed: 2.25, noPanelSpeed: 2.62, timestamp: 't1' },
  }));
  const restore = task.restoreLegacy!;
  expect(restore('experiment_design', 0)).toEqual({ designReason: '  原文  ' });
  expect(restore('tutorial_simulation', 0)).toEqual({});
  expect(restore('experiment_task1', 0)).toEqual({ experiment1Choice: 'B' });
  expect(restore('experiment_task2', 0)).toEqual({ experiment2Analysis: 'B' });
  expect(restore('conclusion_analysis', 0)).toEqual({ selectedOption: 'A', reason: '理由' });
  localStorage.setItem('module.g8-pv-sand-experiment.answers', JSON.stringify({
    pageAnswers: { experiment_task2: { experiment2Analysis: { value: 'A. 两区域风速均随高度增加而持续减小' } } },
  }));
  expect(restore('experiment_task2', 0)).toEqual({});
});

it('实验两区同时揭示，未采样、采样中无读数，结论图带两条完整参考曲线', () => {
  const scene = { params: { height: 20 }, running: false, progress: 0, reducedMotion: false, result: null };
  const reading = task.experiment.renderReading;
  expect(renderToStaticMarkup(<>{reading(scene)}</>)).toContain('未测量');
  expect(renderToStaticMarkup(<>{reading({ ...scene, running: true })}</>)).not.toContain('2.09');
  const completed = renderToStaticMarkup(<>{reading({ ...scene, result: { withPanel: 2.09, noPanel: 2.37 } })}</>);
  for (const value of ['有板区', '无板区', '2.09', '2.37', '米/秒']) expect(completed).toContain(value);
  const Chart = task.media![7]!;
  const chart = renderToStaticMarkup(<Chart />);
  for (const value of ['2.09', '2.37', '2.25', '2.62', '1.66', '2.77']) expect(chart).toContain(value);
});

import { validateTaskDeclaration } from '@shared/assembly/validateTaskDeclaration';
import { BUILTIN_COMPONENT_DECLARATIONS } from '@shared/assembly/builtinComponentDeclarations';

it('通过任务组装校验', () => {
  expect(validateTaskDeclaration(TASK_DECLARATION, BUILTIN_COMPONENT_DECLARATIONS).errors).toEqual([]);
});

it('SVG 和三维几何支持三个档位、未设置和低动态，卸载时释放绘制对象', async () => {
  const { createField } = await import('../windField');
  const field = createField();
  const Diagram = task.experiment.Svg;
  for (const height of [0, 20, 50, 100]) {
    const scene = { params: { height }, running: height > 0, progress: 0.5, reducedMotion: false, result: null };
    const svg = renderToStaticMarkup(<Diagram {...scene} />);
    expect(svg).toContain('有板区');
    expect(svg).toContain('无板区');
    expect(svg).not.toContain('米/秒');
    field.update(scene, 1.9);
    field.update({ ...scene, reducedMotion: true }, 1.5);
  }
  expect(field.scene.children.length).toBeGreaterThan(0);
  field.dispose();
  expect(field.scene.children.length).toBe(0);
});

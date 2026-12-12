import { expect, it } from 'vitest';
import { BUILTIN_COMPONENT_DECLARATIONS } from '@shared/assembly/builtinComponentDeclarations';
import { validateTaskDeclaration } from '@shared/assembly/validateTaskDeclaration';
import { TASK_DECLARATION as task, DECLARATION_PAGE_CONFIGS } from '../declaration';
import { formatAnswerValue } from '../mapping';

it('保留七个逻辑页的提交次序、专属页型和单页实验门槛', () => {
  expect(validateTaskDeclaration(task, BUILTIN_COMPONENT_DECLARATIONS)).toEqual({
    ok: true,
    errors: [],
  });
  expect(task.pages.map(page => page.pageId)).toEqual([
    'cover',
    'background',
    'hypothesis',
    'experiment_free',
    'focal_analysis',
    'height_analysis',
    'conclusion',
  ]);
  expect(DECLARATION_PAGE_CONFIGS.map(p => [p.subPageNum, p.stepIndex])).toEqual([
    [1, 0],
    [2, 0],
    [3, 0],
    [4, 0],
    [5, 0],
    [6, 0],
    [7, 0],
  ]);
  expect(task.pages.every(p => p.pageType.startsWith('DRONE_'))).toBe(true);
  const controls = task.pages.map(page => page.instances.filter(i => !i.content));
  expect(controls.map(items => items.map(item => item.required))).toEqual([
    [true],
    [],
    [true],
    [true],
    [false, true],
    [false, true],
    [true, true],
  ]);
  expect(controls[4][1].questionText).toContain('100米');
  expect(controls[5][1].options?.map(o => o.label)).toEqual(['增大', '减小', '不变']);
  expect(controls[6][0].questionText).toContain('是否遵循相同的模式');
  expect(controls[6][0].options?.map(o => o.label)).toEqual(['是', '否']);
  expect(controls[6][1].questionText).toContain('结合图中数据');
  expect(formatAnswerValue('gsdTrend', 'A')).toBe('A. 增大');
  expect(formatAnswerValue('priorityFactor', 'B')).toBe('B. 否');
});

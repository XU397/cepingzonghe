import { describe, expect, it } from 'vitest';
import { validateTaskDeclaration } from '../validateTaskDeclaration';
import type {
  ComponentDeclaration,
  TaskDeclaration,
} from '../types';
import {
  BUILTIN_COMPONENT_DECLARATIONS,
  getBuiltinComponentDeclaration,
} from '../builtinComponentDeclarations';

const baseComponent: ComponentDeclaration = {
  componentId: 'hci.test.text_input',
  componentKind: 'text_input',
  version: '1.0.0',
  displayName: '测试文本输入',
  description: '测试用组件声明',
  configKeys: ['placeholder'],
  valueStructure: 'string',
  events: [
    {
      eventType: 'TEXT_FOCUS',
      whenToEmit: '聚焦时',
      actor: 'student',
    },
  ],
  collectionBoundary: '合并粒度采集，不逐字上报',
};

const buildTask = (overrides: Partial<TaskDeclaration> = {}): TaskDeclaration => ({
  moduleId: 'hci-test-module',
  moduleName: '测试模块',
  declarationVersion: '1.0.0',
  taskFamily: 'hci-test',
  pages: [
    {
      pageId: 'test_logical_page',
      pageType: 'HCI_TEST_PAGE',
      order: 1,
      title: '测试页',
      instances: [
        {
          instanceId: 'inst_text_1',
          componentId: 'hci.test.text_input',
          fieldId: 'field_text_1',
          questionText: '请输入想法',
          required: true,
        },
      ],
      facts: [],
    },
  ],
  contractRefs: [
    { contractId: 'hci-common-l2-contract', version: '1.0.0', relationship: 'inherits' },
  ],
  source: { repo: 'cp', path: 'src/submodules/hci-test/declaration.ts' },
  ...overrides,
});

describe('validateTaskDeclaration', () => {
  it('accepts a well-formed declaration', () => {
    const result = validateTaskDeclaration(buildTask(), [baseComponent]);
    expect(result.ok).toBe(true);
    expect(result.errors).toEqual([]);
  });

  it('rejects empty moduleId and empty pages', () => {
    const result = validateTaskDeclaration(
      buildTask({ moduleId: '', pages: [] }),
      [baseComponent]
    );
    expect(result.ok).toBe(false);
    expect(result.errors.some(e => e.includes('moduleId'))).toBe(true);
    expect(result.errors.some(e => e.includes('pages'))).toBe(true);
  });

  it('rejects duplicate pageId and duplicate logical order', () => {
    const task = buildTask({
      pages: [
        buildTask().pages[0],
        { ...buildTask().pages[0], order: 1, instances: [] },
      ],
    });
    const result = validateTaskDeclaration(task, [baseComponent]);
    expect(result.ok).toBe(false);
    expect(result.errors.some(e => e.includes('pageId') && e.includes('test_logical_page'))).toBe(true);
    expect(result.errors.some(e => e.includes('order'))).toBe(true);
  });

  it('rejects pageId that looks like a submission composite page number (logical id must differ from pageNum)', () => {
    const task = buildTask({
      pages: [{ ...buildTask().pages[0], pageId: '1.01' }],
    });
    const result = validateTaskDeclaration(task, [baseComponent]);
    expect(result.ok).toBe(false);
    expect(
      result.errors.some(e => e.includes('pageId') && e.includes('提交页码'))
    ).toBe(true);
  });

  it('rejects duplicate instanceId or fieldId within one page (same-type instances must not collide)', () => {
    const page = buildTask().pages[0];
    const task = buildTask({
      pages: [
        {
          ...page,
          instances: [
            { ...page.instances[0], instanceId: 'inst_a', fieldId: 'field_a' },
            { ...page.instances[0], instanceId: 'inst_a', fieldId: 'field_b' },
            { ...page.instances[0], instanceId: 'inst_b', fieldId: 'field_a' },
          ],
        },
      ],
    });
    const result = validateTaskDeclaration(task, [baseComponent]);
    expect(result.ok).toBe(false);
    expect(result.errors.some(e => e.includes('instanceId') && e.includes('inst_a'))).toBe(true);
    expect(result.errors.some(e => e.includes('fieldId') && e.includes('field_a'))).toBe(true);
  });

  it('rejects instances referencing an unknown componentId', () => {
    const task = buildTask({
      pages: [
        {
          ...buildTask().pages[0],
          instances: [
            { ...buildTask().pages[0].instances[0], componentId: 'hci.missing.component' },
          ],
        },
      ],
    });
    const result = validateTaskDeclaration(task, [baseComponent]);
    expect(result.ok).toBe(false);
    expect(result.errors.some(e => e.includes('hci.missing.component'))).toBe(true);
  });

  it('rejects single_choice with fewer than two options or duplicate optionIds', () => {
    const choiceComponent: ComponentDeclaration = {
      ...baseComponent,
      componentId: 'hci.test.single_choice',
      componentKind: 'single_choice',
    };
    const page = buildTask().pages[0];
    const tooFew = validateTaskDeclaration(
      buildTask({
        pages: [
          {
            ...page,
            instances: [
              {
                instanceId: 'inst_choice',
                componentId: 'hci.test.single_choice',
                fieldId: 'field_choice',
                questionText: '单选',
                options: [{ optionId: 'option_a', label: 'A' }],
              },
            ],
          },
        ],
      }),
      [choiceComponent]
    );
    expect(tooFew.ok).toBe(false);
    expect(tooFew.errors.some(e => e.includes('single_choice') && e.includes('options'))).toBe(true);

    const duplicated = validateTaskDeclaration(
      buildTask({
        pages: [
          {
            ...page,
            instances: [
              {
                instanceId: 'inst_choice',
                componentId: 'hci.test.single_choice',
                fieldId: 'field_choice',
                questionText: '单选',
                options: [
                  { optionId: 'option_a', label: 'A' },
                  { optionId: 'option_a', label: 'A2' },
                ],
              },
            ],
          },
        ],
      }),
      [choiceComponent]
    );
    expect(duplicated.ok).toBe(false);
    expect(duplicated.errors.some(e => e.includes('optionId') && e.includes('option_a'))).toBe(true);
  });

  it('rejects required answer instances without questionText', () => {
    const task = buildTask({
      pages: [
        {
          ...buildTask().pages[0],
          instances: [
            {
              instanceId: 'inst_text_1',
              componentId: 'hci.test.text_input',
              fieldId: 'field_text_1',
              required: true,
            },
          ],
        },
      ],
    });
    const result = validateTaskDeclaration(task, [baseComponent]);
    expect(result.ok).toBe(false);
    expect(result.errors.some(e => e.includes('questionText'))).toBe(true);
  });

  it('rejects duplicate fact ids within a page', () => {
    const task = buildTask({
      pages: [
        {
          ...buildTask().pages[0],
          facts: [
            { kind: 'material', id: 'fact_1', description: '素材' },
            { kind: 'constraint', id: 'fact_1', description: '约束' },
          ],
        },
      ],
    });
    const result = validateTaskDeclaration(task, [baseComponent]);
    expect(result.ok).toBe(false);
    expect(result.errors.some(e => e.includes('fact') && e.includes('fact_1'))).toBe(true);
  });

  it('rejects declaration without contract references', () => {
    const result = validateTaskDeclaration(
      buildTask({ contractRefs: [] }),
      [baseComponent]
    );
    expect(result.ok).toBe(false);
    expect(result.errors.some(e => e.includes('contractRefs'))).toBe(true);
  });
});

describe('presentation validation (HCI-CP-05 F3 / R3-3)', () => {
  const buildPresentationTask = (presentation: unknown) => {
    const task = buildTask();
    return {
      ...task,
      pages: [
        {
          ...task.pages[0],
          instances: [
            { ...task.pages[0].instances[0], presentation },
          ],
        },
      ],
    } as TaskDeclaration;
  };

  it('accepts legal presentation values', () => {
    const result = validateTaskDeclaration(
      buildPresentationTask({ multiline: true, rows: 4, maxLength: 200 }),
      [baseComponent]
    );
    expect(result.errors).toEqual([]);
    expect(result.ok).toBe(true);
  });

  it('rejects fractional rows', () => {
    const result = validateTaskDeclaration(buildPresentationTask({ rows: 1.5 }), [baseComponent]);
    expect(result.ok).toBe(false);
    expect(result.errors.some(e => e.includes('presentation.rows 必须为正整数'))).toBe(true);
  });

  it('rejects fractional maxLength', () => {
    const result = validateTaskDeclaration(buildPresentationTask({ maxLength: 20.5 }), [baseComponent]);
    expect(result.ok).toBe(false);
    expect(result.errors.some(e => e.includes('presentation.maxLength 必须为正整数'))).toBe(true);
  });

  it('rejects non-boolean multiline (string "false")', () => {
    const result = validateTaskDeclaration(
      buildPresentationTask({ multiline: 'false' }),
      [baseComponent]
    );
    expect(result.ok).toBe(false);
    expect(result.errors.some(e => e.includes('presentation.multiline 必须为布尔值'))).toBe(true);
  });

  it('rejects null multiline', () => {
    const result = validateTaskDeclaration(buildPresentationTask({ multiline: null }), [baseComponent]);
    expect(result.ok).toBe(false);
    expect(result.errors.some(e => e.includes('presentation.multiline 必须为布尔值'))).toBe(true);
  });
});

describe('builtin component declarations', () => {
  it('exposes the HCI-CP-01 base interactive components plus experiment/timeline and HCI-CP-04 ticketing components', () => {
    const ids = BUILTIN_COMPONENT_DECLARATIONS.map(c => c.componentKind).sort();
    expect(ids).toEqual([
      'condition_filter',
      'content',
      'experiment',
      'multi_choice',
      'pricing_input',
      'route_map',
      'single_choice',
      'text_input',
      'timeline_plan',
    ]);
  });

  it('gives each builtin declaration stable ids, versions and collection boundaries', () => {
    BUILTIN_COMPONENT_DECLARATIONS.forEach(declaration => {
      expect(declaration.componentId).toMatch(/^hci\.[a-z0-9_.]+$/);
      expect(declaration.version).toMatch(/^\d+\.\d+\.\d+$/);
      expect(declaration.collectionBoundary.length).toBeGreaterThan(0);
      expect(declaration.events.length).toBeGreaterThan(0);
    });
  });

  it('looks up builtin declarations by componentId', () => {
    const text = getBuiltinComponentDeclaration('hci.text.input');
    expect(text?.componentKind).toBe('text_input');
    expect(getBuiltinComponentDeclaration('hci.unknown.component')).toBeUndefined();
  });
});

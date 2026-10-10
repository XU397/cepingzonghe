import { describe, expect, it } from 'vitest';
import { validateTaskDeclaration } from '../validateTaskDeclaration';
import { buildTaskFieldRegistry } from '../export/taskRegistry';
import { buildContractPackage } from '../export/contractPackage';
import {
  BUILTIN_COMPONENT_DECLARATIONS,
  getBuiltinComponentDeclaration,
} from '../builtinComponentDeclarations';
import type { TaskDeclaration } from '../types';

/**
 * HCI-CP-02 S3：assembly 模型扩展 experiment 组件种类。
 *
 * - 内置白盒目录登记 hci.experiment.simulation（共享实验流程）；
 * - 声明校验：experiment 实例必须携带 experimentModel 引用
 *   （modelId/modelVersion 非空），非 experiment 实例不得携带；
 * - field registry 派生 experiment_simulation 角色并进入实例条目；
 * - 合同包 manifest 导出 experiment_model 引用（声明只记身份，
 *   参数定义/计算/结果渲染的实现归任务侧代码）。
 */

const digest = (value: string) => {
  let hash = 0;
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash * 31 + value.charCodeAt(i)) | 0;
  }
  return `digest_${Math.abs(hash)}`;
};

const buildExperimentTask = (
  instanceOverrides: Record<string, unknown> = {}
): TaskDeclaration => ({
  moduleId: 'hci-experiment-test',
  moduleName: '实验组装测试',
  declarationVersion: '1.0.0',
  taskFamily: 'hci-experiment-test',
  pages: [
    {
      pageId: 'hci_exp_test_page',
      pageType: 'HCI_EXPERIMENT_TEST',
      order: 1,
      title: '实验页',
      instances: [
        {
          instanceId: 'inst_exp_a',
          componentId: 'hci.experiment.simulation',
          fieldId: 'field_exp_a',
          experimentModel: { modelId: 'model.alpha', modelVersion: '1.0.0' },
          ...instanceOverrides,
        },
      ],
      facts: [],
    },
  ],
  contractRefs: [
    { contractId: 'hci-common-l2-contract', version: '1.1.0', relationship: 'inherits' },
  ],
  source: { repo: 'cp', path: 'src/submodules/hci-experiment-test/declaration.ts' },
});

describe('builtin experiment component declaration (HCI-CP-02)', () => {
  it('registers hci.experiment.simulation in the builtin white-box catalog', () => {
    const declaration = getBuiltinComponentDeclaration('hci.experiment.simulation');
    expect(declaration).toBeDefined();
    expect(declaration!.componentKind).toBe('experiment');
    expect(declaration!.events.map(event => event.eventType)).toEqual([
      'SET_EXP_PARAM',
      'EXECUTE_EXP',
      'RESET_EXP',
    ]);
    declaration!.events.forEach(event => {
      expect(event.actor).toBe('student');
    });
    // 白盒目录唯一源：不能出现第二份实验组件声明
    expect(
      BUILTIN_COMPONENT_DECLARATIONS.filter(
        component => component.componentKind === 'experiment'
      )
    ).toHaveLength(1);
  });
});

describe('validateTaskDeclaration experiment kind (HCI-CP-02)', () => {
  it('accepts an experiment instance with a model reference', () => {
    const result = validateTaskDeclaration(buildExperimentTask(), BUILTIN_COMPONENT_DECLARATIONS);
    expect(result.ok).toBe(true);
    expect(result.errors).toEqual([]);
  });

  it('rejects an experiment instance without experimentModel reference', () => {
    const task = buildExperimentTask();
    delete (task.pages[0].instances[0] as Record<string, unknown>).experimentModel;
    const result = validateTaskDeclaration(task, BUILTIN_COMPONENT_DECLARATIONS);
    expect(result.ok).toBe(false);
    expect(
      result.errors.some(e => e.includes('inst_exp_a') && e.includes('experimentModel'))
    ).toBe(true);
  });

  it('rejects an experiment instance with an incomplete experimentModel reference', () => {
    const result = validateTaskDeclaration(
      buildExperimentTask({ experimentModel: { modelId: '', modelVersion: '' } }),
      BUILTIN_COMPONENT_DECLARATIONS
    );
    expect(result.ok).toBe(false);
    expect(result.errors.some(e => e.includes('modelId'))).toBe(true);
    expect(result.errors.some(e => e.includes('modelVersion'))).toBe(true);
  });

  it('rejects pageId or instanceId containing the scope separator "::" (R2b provider composite key)', () => {
    const task = buildExperimentTask({ instanceId: 'inst::exp' });
    const result = validateTaskDeclaration(task, BUILTIN_COMPONENT_DECLARATIONS);
    expect(result.ok).toBe(false);
    expect(result.errors.some(e => e.includes('::'))).toBe(true);

    const task2 = buildExperimentTask();
    (task2.pages[0] as { pageId: string }).pageId = 'page::b';
    const result2 = validateTaskDeclaration(task2, BUILTIN_COMPONENT_DECLARATIONS);
    expect(result2.ok).toBe(false);
    expect(result2.errors.some(e => e.includes('::'))).toBe(true);
  });

  it('rejects experimentModel on non-experiment component instances', () => {
    const task = buildExperimentTask({
      componentId: 'hci.content.block',
      experimentModel: { modelId: 'model.alpha', modelVersion: '1.0.0' },
    });
    // content 实例还需要 body，补上以隔离 experimentModel 检查
    (task.pages[0].instances[0] as unknown as { content: unknown }).content = {
      body: '说明正文',
    };
    const result = validateTaskDeclaration(task, BUILTIN_COMPONENT_DECLARATIONS);
    expect(result.ok).toBe(false);
    expect(
      result.errors.some(e => e.includes('experimentModel') && e.includes('experiment'))
    ).toBe(true);
  });
});

describe('field registry role for experiment instances (HCI-CP-02)', () => {
  it('derives experiment_simulation field role and instance entry', () => {
    const registry = buildTaskFieldRegistry(
      buildExperimentTask(),
      BUILTIN_COMPONENT_DECLARATIONS,
      digest
    );
    const entry = registry.pages.hci_exp_test_page.fields.field_exp_a;
    expect(entry.field_role).toBe('experiment_simulation');
    expect(entry.instance_id).toBe('inst_exp_a');
    expect(entry.component_id).toBe('hci.experiment.simulation');
  });
});

describe('contract package manifest for experiment instances (HCI-CP-02)', () => {
  it('exports the experiment_model reference in task manifest instances', () => {
    const task = buildExperimentTask();
    const build = buildContractPackage({
      task,
      components: BUILTIN_COMPONENT_DECLARATIONS,
      pageNumberBindings: [
        {
          pageId: 'hci_exp_test_page',
          subPageNum: 1,
          stepIndex: 0,
          pageNumber: '1.01',
        },
      ],
      contractFileContents: {
        'hci_common_l2_contract.v1.1.0.json': JSON.stringify({
          contract_id: 'hci-common-l2-contract',
          contract_version: '1.1.0',
        }),
      },
      digest,
      generatorVersion: '1.0.0',
    });
    const manifestInstance = (build.files['task-manifest.json'] as {
      pages: Array<{ instances: Array<Record<string, unknown>> }>;
    }).pages[0].instances[0];
    expect(manifestInstance.experiment_model).toEqual({
      model_id: 'model.alpha',
      model_version: '1.0.0',
    });
    // 组件目录包含共享实验组件且使用计数正确
    const catalog = build.files['component-catalog.json'] as {
      components: Array<{ componentId: string; usage: { instanceCount: number } }>;
    };
    const experimentComponent = catalog.components.find(
      component => component.componentId === 'hci.experiment.simulation'
    );
    expect(experimentComponent).toBeDefined();
    expect(experimentComponent!.usage.instanceCount).toBe(1);
  });
});

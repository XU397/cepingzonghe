import { createHash } from 'node:crypto';
import { readContractTextNormalized } from '../export/contractText';
import { buildContractPackage, assertNoSameVersionContentDrift } from '../export/contractPackage';
import { BUILTIN_COMPONENT_DECLARATIONS } from '../builtinComponentDeclarations';
import { validateTaskDeclaration } from '../validateTaskDeclaration';
import { encodeCompositePageNum } from '@shared/utils/pageMapping';
import { G7_HONEY_TASK_DECLARATION, HONEY_DECLARATION_PAGE_CONFIGS } from '@submodules/g7-honey-viscosity-experiment/declaration';
import runtimeArtifacts from '@submodules/g7-honey-viscosity-experiment/generated/task-contract-artifacts.json';
import committedFieldRegistry from '@submodules/g7-honey-viscosity-experiment/generated/field-registry.json';
import committedContentRegistry from '@submodules/g7-honey-viscosity-experiment/generated/content-registry.json';
// 只读消费蜂蜜 mapping 题干/选项做保真断言（提取语义、mapping 零改动）
import {
  PAGE_CONFIGS as HONEY_MAPPING_PAGE_CONFIGS,
  TRACE_PAGE_CONFIGS,
  QUESTION_TEXT_MAP,
  QUESTION_OPTIONS_MAP,
} from '@submodules/g7-honey-viscosity-experiment/mapping';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * HCI-CP-06：蜂蜜真实模块的声明有效性、题干/选项保真与产物同步保护。
 *
 * 本文件不运行真实导出命令（vitest 文件级并行与命令路径测试会互踩
 * generated/，CP-02 教训）；命令路径由 representativeContractPackageSync
 * 文件串行覆盖（R2c 归档负例已含第 6 模块）。本文件负责蜂蜜模块的
 * 内存重建一致性：
 * - 声明通过结构校验；题干/选项与 mapping 既有 QUESTION_TEXT_MAP/
 *   QUESTION_OPTIONS_MAP 一致（原样迁移；D2 题干带"问题N："呈现前缀，
 *   answerList 的 targetElement 仍取 mapping 纯文本）；
 * - 提交进仓的 runtime artifacts 与声明内存重建一致（防第二套副本漂移）；
 * - 同版本不同内容（改声明不升版）被 assertNoSameVersionContentDrift 拒绝；
 * - 五类共享组件（content/single/multi/text/experiment）进入该任务组件目录。
 */
const digest = (value: string) => createHash('sha256').update(value, 'utf8').digest('hex');

const REPO_ROOT = path.resolve(process.cwd());
const CONTRACT_FILE_NAME = 'hci_common_l2_contract.v1.1.0.json';
const CONTRACT_PATH = path.join(
  REPO_ROOT,
  'src/shared/services/submission/trace/contracts',
  CONTRACT_FILE_NAME
);

const findDeclarationPage = (pageId: string) =>
  G7_HONEY_TASK_DECLARATION.pages.find(page => page.pageId === pageId)!;

const findInstance = (pageId: string, instanceId: string) =>
  findDeclarationPage(pageId).instances.find(instance => instance.instanceId === instanceId)!;

describe('honey declaration validity and mapping fidelity (HCI-CP-06)', () => {
  it('passes declaration validation against builtin component declarations', () => {
    const result = validateTaskDeclaration(G7_HONEY_TASK_DECLARATION, BUILTIN_COMPONENT_DECLARATIONS);
    expect(result.errors).toEqual([]);
  });

  it('keeps question text of all answer-bearing pages aligned with mapping QUESTION_TEXT_MAP', () => {
    const textInstanceExpectations: Array<{ pageId: string; instanceId: string; answerKeyPrefix: string }> = [
      { pageId: 'page_02_question_generation', instanceId: 'inst_input_question_1', answerKeyPrefix: 'Q1' },
      { pageId: 'page_05_plan_generation', instanceId: 'inst_input_idea_1', answerKeyPrefix: 'Q3a' },
      { pageId: 'page_05_plan_generation', instanceId: 'inst_input_idea_2', answerKeyPrefix: 'Q3b' },
      { pageId: 'page_05_plan_generation', instanceId: 'inst_input_idea_3', answerKeyPrefix: 'Q3c' },
      { pageId: 'page_06_method_evaluation', instanceId: 'inst_method_1_advantage', answerKeyPrefix: 'Q4a' },
      { pageId: 'page_06_method_evaluation', instanceId: 'inst_method_1_disadvantage', answerKeyPrefix: 'Q4b' },
      { pageId: 'page_06_method_evaluation', instanceId: 'inst_method_2_advantage', answerKeyPrefix: 'Q4c' },
      { pageId: 'page_06_method_evaluation', instanceId: 'inst_method_2_disadvantage', answerKeyPrefix: 'Q4d' },
      { pageId: 'page_06_method_evaluation', instanceId: 'inst_method_3_advantage', answerKeyPrefix: 'Q4e' },
      { pageId: 'page_06_method_evaluation', instanceId: 'inst_method_3_disadvantage', answerKeyPrefix: 'Q4f' },
      { pageId: 'page_12_solution_selection', instanceId: 'inst_reason_text', answerKeyPrefix: 'Q8_理由' },
    ];

    for (const expectation of textInstanceExpectations) {
      const instance = findInstance(expectation.pageId, expectation.instanceId);
      expect(instance.questionText, `${expectation.pageId}/${expectation.instanceId}`).toBe(
        QUESTION_TEXT_MAP[expectation.answerKeyPrefix]
      );
    }
  });

  it('keeps single-choice options identical to mapping QUESTION_OPTIONS_MAP (Q5/Q6/Q7)', () => {
    const questionPages: Array<{ pageId: string; fieldId: string; questionCode: string }> = [
      { pageId: 'page_09_experiment_question_1', fieldId: 'question_1', questionCode: 'Q5' },
      { pageId: 'page_10_experiment_question_2', fieldId: 'question_2', questionCode: 'Q6' },
      { pageId: 'page_11_experiment_question_3', fieldId: 'question_3', questionCode: 'Q7' },
    ];

    for (const question of questionPages) {
      const instance = findDeclarationPage(question.pageId).instances.find(
        inst => inst.fieldId === question.fieldId
      )!;
      expect(
        instance.options!.map(option => [option.optionId, option.label]),
        question.pageId
      ).toEqual(
        Object.entries(QUESTION_OPTIONS_MAP[question.questionCode]).map(([label, text]) => [
          `option_${label.toLowerCase()}`,
          text,
        ])
      );
    }

    // D2 题干=旧页面呈现文本（逐字锚定；与 mapping QUESTION_TEXT_MAP 的
    // 简写文本是两个既有来源——answerList 的 targetElement 用 mapping 文本，
    // 由 fixtures 的 answerList 断言锁定）
    const questionTextByFieldId: Record<string, string> = {
      question_1: '问题1：模拟实验表明，在40℃条件下，蜂蜜的含水量为多少时，小钢球的下落时间最长？',
      question_2: '问题2：模拟实验表明，当蜂蜜的含水量为15%时，温度至少需要达到多少度，才能使小钢球的下落时间小于5秒？',
      question_3: '问题3：模拟实验表明，蜂蜜的含水量为多少时，小钢球的下落时间随温度升高而缩短，变化速度较慢？',
    };
    Object.entries(questionTextByFieldId).forEach(([fieldId, expectedText]) => {
      const pageId =
        fieldId === 'question_1'
          ? 'page_09_experiment_question_1'
          : fieldId === 'question_2'
            ? 'page_10_experiment_question_2'
            : 'page_11_experiment_question_3';
      const instance = findDeclarationPage(pageId).instances.find(
        inst => inst.fieldId === fieldId
      )!;
      expect(instance.questionText, fieldId).toBe(expectedText);
    });
    void QUESTION_TEXT_MAP;
  });

  it('keeps declaration page ids aligned with TRACE_PAGE_CONFIGS standard page ids and page types', () => {
    expect(G7_HONEY_TASK_DECLARATION.pages.map(page => page.pageId)).toEqual([
      'intro_notice',
      ...TRACE_PAGE_CONFIGS.map(config => config.standardPageId),
    ]);
    for (const config of TRACE_PAGE_CONFIGS) {
      expect(findDeclarationPage(config.standardPageId).pageType).toBe(config.pageType);
    }
  });

  it('keeps page number bindings derived from honey mapping PAGE_CONFIGS (no second source)', () => {
    expect(HONEY_DECLARATION_PAGE_CONFIGS).toHaveLength(14);
    for (const binding of HONEY_DECLARATION_PAGE_CONFIGS) {
      const traceConfig = TRACE_PAGE_CONFIGS.find(config => config.standardPageId === binding.pageId);
      const legacyPageId = binding.pageId === 'intro_notice' ? 'intro_notice' : traceConfig!.legacyPageId;
      const mappingConfig = HONEY_MAPPING_PAGE_CONFIGS.find(config => config.pageId === legacyPageId);
      expect(mappingConfig, legacyPageId).toBeDefined();
      expect(binding.subPageNum).toBe(mappingConfig!.subPageNum);
      expect(binding.stepIndex).toBe(mappingConfig!.stepIndex);
    }
  });
});

const buildHoneyPackage = async () => {
  const contractText = await readContractTextNormalized(CONTRACT_PATH);
  const pageNumberBindings = G7_HONEY_TASK_DECLARATION.pages.map(page => {
    const config = HONEY_DECLARATION_PAGE_CONFIGS.find(item => item.pageId === page.pageId);
    if (!config) {
      throw new Error(`页面 ${page.pageId} 缺少 mapping 提交页码绑定`);
    }
    return {
      pageId: page.pageId,
      subPageNum: config.subPageNum,
      stepIndex: config.stepIndex,
      pageNumber: encodeCompositePageNum(config.stepIndex + 1, config.subPageNum),
    };
  });
  return buildContractPackage({
    task: G7_HONEY_TASK_DECLARATION,
    components: BUILTIN_COMPONENT_DECLARATIONS,
    pageNumberBindings,
    contractFileContents: { [CONTRACT_FILE_NAME]: contractText },
    digest,
    generatorVersion: '1.0.0',
  });
};

const buildMutatedPackage = async (
  mutate: (task: typeof G7_HONEY_TASK_DECLARATION) => typeof G7_HONEY_TASK_DECLARATION,
  committedPageNumberBindings: Array<{ pageId: string; subPageNum: number; stepIndex: number; pageNumber: string }>
) =>
  buildContractPackage({
    task: mutate(G7_HONEY_TASK_DECLARATION),
    components: BUILTIN_COMPONENT_DECLARATIONS,
    pageNumberBindings: committedPageNumberBindings,
    contractFileContents: {
      [CONTRACT_FILE_NAME]: await readContractTextNormalized(CONTRACT_PATH),
    },
    digest,
    generatorVersion: '1.0.0',
  });

const mapInstance = (
  task: typeof G7_HONEY_TASK_DECLARATION,
  pageId: string,
  instanceId: string,
  map: (instance: typeof task['pages'][number]['instances'][number]) => Record<string, unknown>
) => ({
  ...task,
  pages: task.pages.map(page =>
    page.pageId === pageId
      ? {
          ...page,
          instances: page.instances.map(instance =>
            instance.instanceId === instanceId
              ? ({ ...instance, ...map(instance) } as never)
              : instance
          ),
        }
      : page
  ),
});

describe('g7-honey-viscosity-experiment contract package sync (declaration = artifacts)', () => {
  it('keeps the committed runtime artifacts in sync with the declaration', async () => {
    const build = await buildHoneyPackage();
    const fieldRegistry = build.files['field-registry.json'] as Record<string, string>;
    const contentRegistry = build.files['content-registry.json'] as Record<string, string>;

    expect(runtimeArtifacts.bundleHash).toBe(build.manifest.bundleHash);
    expect(runtimeArtifacts.declarationVersion).toBe(build.manifest.declarationVersion);
    expect(runtimeArtifacts.fieldRegistryVersion).toBe(fieldRegistry.registry_version);
    expect(runtimeArtifacts.fieldRegistryHash).toBe(fieldRegistry.registry_hash);
    expect(runtimeArtifacts.contentRegistryVersion).toBe(contentRegistry.registry_version);
    expect(runtimeArtifacts.contentRegistryHash).toBe(contentRegistry.registry_hash);
    expect(runtimeArtifacts.schemaVersionLiteral).toBe('hci-common-l2-contract-1.1.0');

    expect(committedFieldRegistry).toEqual(fieldRegistry);
    expect(committedContentRegistry).toEqual(contentRegistry);
  });

  it('catalog instance counts are declaration registrations (not runtime consumption)', async () => {
    const build = await buildHoneyPackage();
    const catalog = build.files['component-catalog.json'] as {
      components: Array<{ componentId: string; usage: { instanceCount: number } }>;
    };
    const componentCount = (componentId: string) =>
      catalog.components.find(component => component.componentId === componentId)?.usage.instanceCount;

    // 口径：catalog instanceCount = 声明登记实例数（content 27 = 23 素材/正文
    // 身份登记 + 4 注意事项条目）；运行时实际消费（渲染位）由蜂蜜模块
    // honeyRuntimeConsumption 测试逐页证明：experiment×4 / text×11 /
    // multi×1 / single×3 / content×0（注意事项正文经声明正文渲染器消费）。
    expect(componentCount('hci.content.block')).toBe(27);
    expect(componentCount('hci.text.input')).toBe(11);
    expect(componentCount('hci.choice.multi')).toBe(1);
    expect(componentCount('hci.choice.single')).toBe(3);
    expect(componentCount('hci.experiment.simulation')).toBe(4);
  });

  it('exports experiment model identity, run label and per-page submission numbers in the manifest', async () => {
    const build = await buildHoneyPackage();
    const manifest = build.files['task-manifest.json'] as {
      pages: Array<{
        page_id: string;
        page_number_binding: { pageNumber: string };
        instances: Array<Record<string, unknown>>;
      }>;
    };

    expect(manifest.pages).toHaveLength(14);
    expect(manifest.pages[0]).toMatchObject({
      page_id: 'intro_notice',
      page_number_binding: { pageNumber: '1.01' },
    });
    expect(manifest.pages[13]).toMatchObject({
      page_id: 'page_13_task_finish',
      page_number_binding: { pageNumber: '14.14' },
    });

    const experimentInstance = manifest.pages
      .find(page => page.page_id === 'page_09_experiment_question_1')!
      .instances.find(instance => instance['instance_id'] === 'honey_viscosity') as Record<string, unknown>;
    expect(experimentInstance['experiment_model']).toEqual({
      model_id: 'model.honey-viscosity',
      model_version: '1.0.0',
    });
    // 蜂蜜原运行按钮文案"计时开始"进任务身份（presentation.run_label）
    expect(experimentInstance['presentation']).toEqual({ run_label: '计时开始' });
  });

  it('rejects same-version drift with the specific error (real two-arg signature)', async () => {
    const current = await buildHoneyPackage();
    const drifted = await buildMutatedPackage(
      task =>
        mapInstance(task, 'page_02_question_generation', 'inst_input_question_1', () => ({
          placeholder: '被篡改的占位文本',
        })),
      current.manifest.pageNumberBindings
    );

    // 真实签名是 (existing, incoming) 双参（此前误传单对象导致 TypeError 假绿）
    expect(() => assertNoSameVersionContentDrift(current.manifest, drifted.manifest)).toThrow(
      /同版本不同内容（content drift）/
    );
    expect(() => assertNoSameVersionContentDrift(current.manifest, drifted.manifest)).toThrow(
      /declarationVersion 后重新导出/
    );
  });

  it('AC04: mutating honey-specific factor option changes task identity', async () => {
    const committed = await buildHoneyPackage();
    const mutated = await buildMutatedPackage(
      task =>
        mapInstance(task, 'page_03_factor_selection', 'inst_factor_selection', instance => ({
          options: (instance.options || []).map(option =>
            option.optionId === 'option_e' ? { ...option, label: '光照强度' } : option
          ),
        })),
      committed.manifest.pageNumberBindings
    );

    expect(mutated.manifest.bundleHash).not.toBe(committed.manifest.bundleHash);
    expect(() =>
      assertNoSameVersionContentDrift(committed.manifest, mutated.manifest)
    ).toThrow(/content drift/);
    const mutatedFieldRegistry = mutated.files['field-registry.json'] as Record<string, unknown>;
    expect(JSON.stringify(mutatedFieldRegistry)).not.toBe(JSON.stringify(committedFieldRegistry));
  });

  it('mutating operation-guide science text changes task identity', async () => {
    const committed = await buildHoneyPackage();
    const mutated = await buildMutatedPackage(
      task =>
        mapInstance(task, 'page_08_simulation_explore', 'inst_experiment_operation_guide', instance => ({
          content: {
            ...instance.content!,
            body: instance.content!.body.replace('下落总用时', '下落平均用时'),
          },
        })),
      committed.manifest.pageNumberBindings
    );

    expect(mutated.manifest.bundleHash).not.toBe(committed.manifest.bundleHash);
    expect(() =>
      assertNoSameVersionContentDrift(committed.manifest, mutated.manifest)
    ).toThrow(/content drift/);
    const mutatedContentRegistry = mutated.files['content-registry.json'] as Record<string, unknown>;
    expect(JSON.stringify(mutatedContentRegistry)).not.toBe(JSON.stringify(committedContentRegistry));
  });

  it('mutating presentation runLabel changes task identity（蜂蜜运行按钮文案入身份）', async () => {
    const committed = await buildHoneyPackage();
    expect(committed.manifest.bundleHash).toBe(runtimeArtifacts.bundleHash);

    const mutated = await buildMutatedPackage(
      task =>
        mapInstance(task, 'page_08_simulation_explore', 'honey_viscosity', instance => ({
          presentation: { ...instance.presentation, runLabel: '开始实验' },
        })),
      committed.manifest.pageNumberBindings
    );

    expect(mutated.manifest.bundleHash).not.toBe(committed.manifest.bundleHash);
    expect(() =>
      assertNoSameVersionContentDrift(committed.manifest, mutated.manifest)
    ).toThrow(/content drift/);
    const mutatedManifest = mutated.files['task-manifest.json'] as Record<string, unknown>;
    const committedManifestFile = committed.files['task-manifest.json'] as Record<string, unknown>;
    expect(JSON.stringify(mutatedManifest)).not.toBe(JSON.stringify(committedManifestFile));
  });

  it('mutating presentation maxLength changes task identity（理由 500 字上限）', async () => {
    const committed = await buildHoneyPackage();
    const mutated = await buildMutatedPackage(
      task =>
        mapInstance(task, 'page_12_solution_selection', 'inst_reason_text', instance => ({
          presentation: { ...instance.presentation, maxLength: 50 },
        })),
      committed.manifest.pageNumberBindings
    );

    expect(mutated.manifest.bundleHash).not.toBe(committed.manifest.bundleHash);
    expect(() =>
      assertNoSameVersionContentDrift(committed.manifest, mutated.manifest)
    ).toThrow(/content drift/);
  });

  it('C6R1: mutating dialogue science text changes task identity（对话入声明唯一源）', async () => {
    const committed = await buildHoneyPackage();
    const mutated = await buildMutatedPackage(
      task =>
        mapInstance(task, 'page_02_question_generation', 'inst_chat_dialogue', instance => ({
          content: {
            ...instance.content!,
            body: instance.content!.body.replace('蜂蜜是要避光保存的', '蜂蜜是要阳光直晒保存的'),
          },
        })),
      committed.manifest.pageNumberBindings
    );

    expect(mutated.manifest.bundleHash).not.toBe(committed.manifest.bundleHash);
    expect(() =>
      assertNoSameVersionContentDrift(committed.manifest, mutated.manifest)
    ).toThrow(/content drift/);
    const mutatedContentRegistry = mutated.files['content-registry.json'] as Record<string, unknown>;
    expect(JSON.stringify(mutatedContentRegistry)).not.toBe(JSON.stringify(committedContentRegistry));
  });

  it('C6R1: mutating plan-table instruction text changes task identity（表格操作说明入声明）', async () => {
    const committed = await buildHoneyPackage();
    const mutated = await buildMutatedPackage(
      task =>
        mapInstance(task, 'page_12_solution_selection', 'inst_plan_table_instruction', instance => ({
          content: {
            ...instance.content!,
            body: instance.content!.body.replace('可以添加多个方案', '只能添加一个方案'),
          },
        })),
      committed.manifest.pageNumberBindings
    );

    expect(mutated.manifest.bundleHash).not.toBe(committed.manifest.bundleHash);
    expect(() =>
      assertNoSameVersionContentDrift(committed.manifest, mutated.manifest)
    ).toThrow(/content drift/);
    const mutatedContentRegistry = mutated.files['content-registry.json'] as Record<string, unknown>;
    expect(JSON.stringify(mutatedContentRegistry)).not.toBe(JSON.stringify(committedContentRegistry));
  });

  it('negative control: identical content does not throw', async () => {
    const current = await buildHoneyPackage();
    const rebuilt = await buildHoneyPackage();
    expect(() => assertNoSameVersionContentDrift(current.manifest, rebuilt.manifest)).not.toThrow();
  });
});

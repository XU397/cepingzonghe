import { createHash } from 'node:crypto';
import { readContractTextNormalized } from '../export/contractText';
import { buildContractPackage, assertNoSameVersionContentDrift } from '../export/contractPackage';
import { BUILTIN_COMPONENT_DECLARATIONS } from '../builtinComponentDeclarations';
import { validateTaskDeclaration } from '../validateTaskDeclaration';
import { encodeCompositePageNum } from '@shared/utils/pageMapping';
import { G8_BANANA_TASK_DECLARATION, BANANA_DECLARATION_PAGE_CONFIGS } from '@submodules/g8-banana-browning-experiment/declaration';
import runtimeArtifacts from '@submodules/g8-banana-browning-experiment/generated/task-contract-artifacts.json';
import committedFieldRegistry from '@submodules/g8-banana-browning-experiment/generated/field-registry.json';
import committedContentRegistry from '@submodules/g8-banana-browning-experiment/generated/content-registry.json';
// 只读消费 banana mapping 题干/选项做保真断言（提取语义、mapping 零改动）
import {
  PAGE_CONFIGS as BANANA_MAPPING_PAGE_CONFIGS,
  TRACE_PAGE_CONFIGS,
  QUESTION_TEXT_MAP,
  QUESTION_OPTIONS_MAP,
} from '@submodules/g8-banana-browning-experiment/mapping';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * HCI-CP-05：banana 真实模块的声明有效性、题干/选项保真与产物同步保护。
 *
 * 本文件不运行真实导出命令（vitest 文件级并行与命令路径测试会互踩
 * generated/，CP-02 教训）；命令路径由 representativeContractPackageSync
 * 文件串行覆盖。本文件负责 banana 模块的内存重建一致性：
 * - 声明通过结构校验；三个实验问题页题干/选项与 mapping 既有
 *   QUESTION_TEXT_MAP/QUESTION_OPTIONS_MAP 一致（原样迁移）；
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
  G8_BANANA_TASK_DECLARATION.pages.find(page => page.pageId === pageId)!;

const findInstance = (pageId: string, instanceId: string) =>
  findDeclarationPage(pageId).instances.find(instance => instance.instanceId === instanceId)!;

describe('banana declaration validity and mapping fidelity (HCI-CP-05)', () => {
  it('passes declaration validation against builtin component declarations', () => {
    const result = validateTaskDeclaration(G8_BANANA_TASK_DECLARATION, BUILTIN_COMPONENT_DECLARATIONS);
    expect(result.errors).toEqual([]);
  });

  it('keeps question text of all answer-bearing pages identical to mapping QUESTION_TEXT_MAP', () => {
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
  });

  it('keeps declaration page ids aligned with TRACE_PAGE_CONFIGS standard page ids and page types', () => {
    expect(G8_BANANA_TASK_DECLARATION.pages.map(page => page.pageId)).toEqual([
      'intro_notice',
      ...TRACE_PAGE_CONFIGS.map(config => config.standardPageId),
    ]);
    for (const config of TRACE_PAGE_CONFIGS) {
      expect(findDeclarationPage(config.standardPageId).pageType).toBe(config.pageType);
    }
  });

  it('keeps page number bindings derived from banana mapping PAGE_CONFIGS (no second source)', () => {
    expect(BANANA_DECLARATION_PAGE_CONFIGS).toHaveLength(14);
    for (const binding of BANANA_DECLARATION_PAGE_CONFIGS) {
      const traceConfig = TRACE_PAGE_CONFIGS.find(config => config.standardPageId === binding.pageId);
      const legacyPageId = binding.pageId === 'intro_notice' ? 'intro_notice' : traceConfig!.legacyPageId;
      const mappingConfig = BANANA_MAPPING_PAGE_CONFIGS.find(config => config.pageId === legacyPageId);
      expect(mappingConfig, legacyPageId).toBeDefined();
      expect(binding.subPageNum).toBe(mappingConfig!.subPageNum);
      expect(binding.stepIndex).toBe(mappingConfig!.stepIndex);
    }
  });
});

const buildBananaPackage = async () => {
  const contractText = await readContractTextNormalized(CONTRACT_PATH);
  const pageNumberBindings = G8_BANANA_TASK_DECLARATION.pages.map(page => {
    const config = BANANA_DECLARATION_PAGE_CONFIGS.find(item => item.pageId === page.pageId);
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
    task: G8_BANANA_TASK_DECLARATION,
    components: BUILTIN_COMPONENT_DECLARATIONS,
    pageNumberBindings,
    contractFileContents: { [CONTRACT_FILE_NAME]: contractText },
    digest,
    generatorVersion: '1.0.0',
  });
};

describe('g8-banana-browning-experiment contract package sync (declaration = artifacts)', () => {
  it('keeps the committed runtime artifacts in sync with the declaration', async () => {
    const build = await buildBananaPackage();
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

  it('C2R1-F9: catalog instance counts are declaration registrations (not runtime consumption)', async () => {
    const build = await buildBananaPackage();
    const catalog = build.files['component-catalog.json'] as {
      components: Array<{ componentId: string; usage: { instanceCount: number } }>;
    };
    const componentCount = (componentId: string) =>
      catalog.components.find(component => component.componentId === componentId)?.usage.instanceCount;

    // 口径（C2R1-F9 订正）：catalog instanceCount = 声明登记实例数
    // （content 25 = 22 素材/正文身份登记 + Page01 注意事项正文 + 修复轮
    //  reading_instruction/method_evaluation_instruction + R3-1 experiment_operation_guide）。运行时实际消费
    // （渲染位）由 banana 模块 runtimeConsumption 测试逐页证明：
    // experiment×4 / text×11 / multi×1 / single×3 / content×1（Page01）。
    expect(componentCount('hci.content.block')).toBe(25);
    expect(componentCount('hci.text.input')).toBe(11);
    expect(componentCount('hci.choice.multi')).toBe(1);
    expect(componentCount('hci.choice.single')).toBe(3);
    expect(componentCount('hci.experiment.simulation')).toBe(4);
  });

  it('exports experiment model identity and per-page submission numbers in the manifest', async () => {
    const build = await buildBananaPackage();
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
      .instances.find(instance => instance['instance_id'] === 'banana_browning') as Record<string, unknown>;
    expect(experimentInstance['experiment_model']).toEqual({
      model_id: 'model.banana-browning',
      model_version: '1.0.0',
    });
  });

  it('C2R1-F8: rejects same-version drift with the specific error (real two-arg signature)', async () => {
    const current = await buildBananaPackage();
    const driftedTask = {
      ...G8_BANANA_TASK_DECLARATION,
      pages: G8_BANANA_TASK_DECLARATION.pages.map(page =>
        page.pageId === 'page_02_question_generation'
          ? {
              ...page,
              instances: page.instances.map(instance =>
                instance.instanceId === 'inst_input_question_1'
                  ? { ...instance, placeholder: '被篡改的占位文本' }
                  : instance
              ),
            }
          : page
      ),
    };
    const contractText = await readContractTextNormalized(CONTRACT_PATH);
    const drifted = buildContractPackage({
      task: driftedTask,
      components: BUILTIN_COMPONENT_DECLARATIONS,
      pageNumberBindings: current.manifest.pageNumberBindings,
      contractFileContents: { [CONTRACT_FILE_NAME]: contractText },
      digest,
      generatorVersion: '1.0.0',
    });

    // 真实签名是 (existing, incoming) 双参（此前误传单对象导致 TypeError 假绿）
    expect(() => assertNoSameVersionContentDrift(current.manifest, drifted.manifest)).toThrow(
      /同版本不同内容（content drift）/
    );
    expect(() => assertNoSameVersionContentDrift(current.manifest, drifted.manifest)).toThrow(
      /declarationVersion 后重新导出/
    );
  });

  it('R3-1: mutating guide-preservation science text changes task identity', async () => {
    const committed = await buildBananaPackage();
    const mutated = buildContractPackage({
      task: {
        ...G8_BANANA_TASK_DECLARATION,
        pages: G8_BANANA_TASK_DECLARATION.pages.map(page =>
          page.pageId === 'page_03_factor_selection'
            ? {
                ...page,
                instances: page.instances.map(instance =>
                  instance.fieldId === 'factor_card_4'
                    ? {
                        ...instance,
                        content: {
                          ...instance.content!,
                          body: instance.content!.body.replace('太冷会冻伤', '太冷能保鲜'),
                        },
                      }
                    : instance
                ),
              }
            : page
        ),
      },
      components: BUILTIN_COMPONENT_DECLARATIONS,
      pageNumberBindings: committed.manifest.pageNumberBindings,
      contractFileContents: {
        [CONTRACT_FILE_NAME]: await readContractTextNormalized(CONTRACT_PATH),
      },
      digest,
      generatorVersion: '1.0.0',
    });

    expect(mutated.manifest.bundleHash).not.toBe(committed.manifest.bundleHash);
    expect(() =>
      assertNoSameVersionContentDrift(committed.manifest, mutated.manifest)
    ).toThrow(/content drift/);
    const mutatedContentRegistry = mutated.files['content-registry.json'] as Record<string, unknown>;
    expect(JSON.stringify(mutatedContentRegistry)).not.toBe(JSON.stringify(committedContentRegistry));
  });

  it('R3-1: mutating operation-guide science text changes task identity', async () => {
    const committed = await buildBananaPackage();
    const mutated = buildContractPackage({
      task: {
        ...G8_BANANA_TASK_DECLARATION,
        pages: G8_BANANA_TASK_DECLARATION.pages.map(page =>
          page.pageId === 'page_08_simulation_explore'
            ? {
                ...page,
                instances: page.instances.map(instance =>
                  instance.fieldId === 'experiment_operation_guide'
                    ? {
                        ...instance,
                        content: {
                          ...instance.content!,
                          body: instance.content!.body.replace('黑变百分比', '黑变重量'),
                        },
                      }
                    : instance
                ),
              }
            : page
        ),
      },
      components: BUILTIN_COMPONENT_DECLARATIONS,
      pageNumberBindings: committed.manifest.pageNumberBindings,
      contractFileContents: {
        [CONTRACT_FILE_NAME]: await readContractTextNormalized(CONTRACT_PATH),
      },
      digest,
      generatorVersion: '1.0.0',
    });

    expect(mutated.manifest.bundleHash).not.toBe(committed.manifest.bundleHash);
    expect(() =>
      assertNoSameVersionContentDrift(committed.manifest, mutated.manifest)
    ).toThrow(/content drift/);
    const mutatedContentRegistry = mutated.files['content-registry.json'] as Record<string, unknown>;
    expect(JSON.stringify(mutatedContentRegistry)).not.toBe(JSON.stringify(committedContentRegistry));
  });

  it('C2R1-F8 negative control: identical content does not throw', async () => {
    const current = await buildBananaPackage();
    const rebuilt = await buildBananaPackage();
    expect(() => assertNoSameVersionContentDrift(current.manifest, rebuilt.manifest)).not.toThrow();
  });

  it('C2R1-F3: mutating presentation maxLength changes task identity (sync would fail)', async () => {
    const committed = await buildBananaPackage();
    expect(committed.manifest.bundleHash).toBe(runtimeArtifacts.bundleHash);

    // 审查者 R2 变异一：字数上限 200→20（真实 UI 约束变更）
    const mutated = buildContractPackage({
      task: {
        ...G8_BANANA_TASK_DECLARATION,
        pages: G8_BANANA_TASK_DECLARATION.pages.map(page =>
          page.pageId === 'page_02_question_generation'
            ? {
                ...page,
                instances: page.instances.map(instance =>
                  instance.instanceId === 'inst_input_question_1' && instance.presentation
                    ? { ...instance, presentation: { ...instance.presentation, maxLength: 20 } }
                    : instance
                ),
              }
            : page
        ),
      },
      components: BUILTIN_COMPONENT_DECLARATIONS,
      pageNumberBindings: committed.manifest.pageNumberBindings,
      contractFileContents: {
        [CONTRACT_FILE_NAME]: await readContractTextNormalized(CONTRACT_PATH),
      },
      digest,
      generatorVersion: '1.0.0',
    });

    expect(mutated.manifest.bundleHash).not.toBe(committed.manifest.bundleHash);
    // 同版本不同内容：真实导出命令守卫（同一断言）会拒绝，sync 主断言也必然失败
    expect(() =>
      assertNoSameVersionContentDrift(committed.manifest, mutated.manifest)
    ).toThrow(/content drift/);
    // presentation 进 task-manifest（registry 只登记字段语义，不含呈现约束）
    const mutatedManifest = mutated.files['task-manifest.json'] as Record<string, unknown>;
    const committedManifest = committed.files['task-manifest.json'] as Record<string, unknown>;
    expect(JSON.stringify(mutatedManifest)).not.toBe(JSON.stringify(committedManifest));
  });

  it('C2R1-F3: mutating instruction body changes task identity (no second content source)', async () => {
    const committed = await buildBananaPackage();

    // 审查者 R2 变异二：方案设计指令「三个想法」→「一个想法」（页面正文同源自声明）
    const mutated = buildContractPackage({
      task: {
        ...G8_BANANA_TASK_DECLARATION,
        pages: G8_BANANA_TASK_DECLARATION.pages.map(page =>
          page.pageId === 'page_05_plan_generation'
            ? {
                ...page,
                instances: page.instances.map(instance =>
                  instance.fieldId === 'plan_generation_instruction'
                    ? {
                        ...instance,
                        content: {
                          ...instance.content!,
                          body: instance.content!.body.replace('三个可能的想法', '一个可能的想法'),
                        },
                      }
                    : instance
                ),
              }
            : page
        ),
      },
      components: BUILTIN_COMPONENT_DECLARATIONS,
      pageNumberBindings: committed.manifest.pageNumberBindings,
      contractFileContents: {
        [CONTRACT_FILE_NAME]: await readContractTextNormalized(CONTRACT_PATH),
      },
      digest,
      generatorVersion: '1.0.0',
    });

    expect(mutated.manifest.bundleHash).not.toBe(committed.manifest.bundleHash);
    expect(() =>
      assertNoSameVersionContentDrift(committed.manifest, mutated.manifest)
    ).toThrow(/content drift/);
    const mutatedContentRegistry = mutated.files['content-registry.json'] as Record<string, unknown>;
    expect(JSON.stringify(mutatedContentRegistry)).not.toBe(JSON.stringify(committedContentRegistry));
  });
});

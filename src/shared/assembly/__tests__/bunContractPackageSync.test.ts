import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { readContractTextNormalized } from '../export/contractText';
import { buildContractPackage, assertNoSameVersionContentDrift } from '../export/contractPackage';
import { BUILTIN_COMPONENT_DECLARATIONS } from '../builtinComponentDeclarations';
import { validateTaskDeclaration } from '../validateTaskDeclaration';
import { encodeCompositePageNum } from '@shared/utils/pageMapping';
import {
  G7_BUN_TASK_DECLARATION,
  G7_BUN_DECLARATION_PAGE_CONFIGS,
} from '@submodules/g7-experiment/declaration';
import runtimeArtifacts from '@submodules/g7-experiment/generated/task-contract-artifacts.json';
import committedFieldRegistry from '@submodules/g7-experiment/generated/field-registry.json';
import committedContentRegistry from '@submodules/g7-experiment/generated/content-registry.json';
// 只读消费蒸馒头 mapping 契约做保真断言（mapping 零改动）
import {
  PAGE_CONFIGS as BUN_MAPPING_PAGE_CONFIGS,
  TRACE_PAGE_CONFIGS,
  QUESTION_TEXT_MAP,
} from '@submodules/g7-experiment/mapping';

/**
 * HCI-CP-07：蒸馒头真实模块的声明有效性、题干保真与产物同步保护。
 *
 * 本文件不运行真实导出命令（vitest 文件级并行与命令路径测试互踩
 * generated/，CP-02 教训）；命令路径由 representativeContractPackageSync
 * 文件串行覆盖（R2c 归档负例含第 7 模块）。本文件负责：
 * - 声明通过结构校验；文本实例题干与 mapping 既有 QUESTION_TEXT_MAP
 *   一致（原样迁移；D2 题干带"问题N: "呈现前缀——页面呈现文本与
 *   answerList targetElement 是两个既有来源，各自保真）；
 * - 提交进仓的 runtime artifacts 与声明内存重建一致（防第二套副本漂移）；
 * - 同版本不同内容被 assertNoSameVersionContentDrift 拒绝（双参真签名）；
 * - 科学正文/选项/呈现约束变异 → 任务身份（bundleHash）变化（R3-1/
 *   C6R1 家族负对照）；页面无第二源残留（源码级断言）。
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
  G7_BUN_TASK_DECLARATION.pages.find(page => page.pageId === pageId)!;

const findInstance = (pageId: string, instanceId: string) =>
  findDeclarationPage(pageId).instances.find(instance => instance.instanceId === instanceId)!;

describe('bun declaration validity and mapping fidelity (HCI-CP-07)', () => {
  it('passes declaration validation against builtin component declarations', () => {
    const result = validateTaskDeclaration(G7_BUN_TASK_DECLARATION, BUILTIN_COMPONENT_DECLARATIONS);
    expect(result.errors).toEqual([]);
  });

  it('keeps question text of answer-bearing pages aligned with mapping QUESTION_TEXT_MAP', () => {
    const textInstanceExpectations: Array<{
      pageId: string;
      instanceId: string;
      questionId: string;
    }> = [
      { pageId: 'page_02_question_generation', instanceId: 'inst_input_question_1', questionId: 'Q2_scientific_question' },
      { pageId: 'page_05_plan_generation', instanceId: 'inst_input_idea_1', questionId: 'Q4_measurement_idea_1' },
      { pageId: 'page_05_plan_generation', instanceId: 'inst_input_idea_2', questionId: 'Q4_measurement_idea_2' },
      { pageId: 'page_05_plan_generation', instanceId: 'inst_input_idea_3', questionId: 'Q4_measurement_idea_3' },
      { pageId: 'page_06_method_evaluation', instanceId: 'inst_method_1_advantage', questionId: 'Q5_method1_advantage' },
      { pageId: 'page_06_method_evaluation', instanceId: 'inst_method_1_disadvantage', questionId: 'Q5_method1_disadvantage' },
      { pageId: 'page_06_method_evaluation', instanceId: 'inst_method_2_advantage', questionId: 'Q5_method2_advantage' },
      { pageId: 'page_06_method_evaluation', instanceId: 'inst_method_2_disadvantage', questionId: 'Q5_method2_disadvantage' },
      { pageId: 'page_06_method_evaluation', instanceId: 'inst_method_3_advantage', questionId: 'Q5_method3_advantage' },
      { pageId: 'page_06_method_evaluation', instanceId: 'inst_method_3_disadvantage', questionId: 'Q5_method3_disadvantage' },
    ];
    textInstanceExpectations.forEach(({ pageId, instanceId, questionId }) => {
      expect(findInstance(pageId, instanceId).questionText).toBe(QUESTION_TEXT_MAP[questionId]);
    });

    // 理由实例题干=旧页面呈现 label（'请说明理由:'，与旧 Page_18 一致）；
    // answerList targetElement 另取 QUESTION_TEXT_MAP['Q10_solution_reason']
    expect(findInstance('page_12_solution_selection', 'inst_reason_text').questionText).toBe('请说明理由:');

    // D2 题干=旧页面呈现文本逐字（与 QUESTION_TEXT_MAP 的 targetElement
    // 文本分属两个既有来源，各自保真——含原文空格）
    expect(findInstance('page_09_experiment_question_1', 'question_1').questionText).toBe(
      '问题1: 通过模拟实验表明，发酵3小时后， 在下列哪个温度条件下，面团发酵后的体积最大？'
    );
  });

  it('keeps declaration page ids aligned with TRACE_PAGE_CONFIGS standard page ids and page types', () => {
    expect(G7_BUN_TASK_DECLARATION.pages.map(page => page.pageId)).toEqual([
      'intro_notice',
      ...TRACE_PAGE_CONFIGS.map(config => config.standardPageId),
    ]);
    for (const config of TRACE_PAGE_CONFIGS) {
      expect(findDeclarationPage(config.standardPageId).pageType).toBe(config.pageType);
    }
  });

  it('keeps page number bindings derived from bun mapping PAGE_CONFIGS (no second source)', () => {
    expect(G7_BUN_DECLARATION_PAGE_CONFIGS).toHaveLength(13);
    for (const binding of G7_BUN_DECLARATION_PAGE_CONFIGS) {
      const legacyPageId =
        binding.pageId === 'intro_notice'
          ? 'Page_01_Precautions'
          : TRACE_PAGE_CONFIGS.find(config => config.standardPageId === binding.pageId)!.legacyPageId;
      const mappingConfig = BUN_MAPPING_PAGE_CONFIGS.find(config => config.pageId === legacyPageId);
      expect(mappingConfig, legacyPageId).toBeDefined();
      expect(binding.subPageNum).toBe(mappingConfig!.subPageNum);
      expect(binding.stepIndex).toBe(mappingConfig!.stepIndex);
    }
  });
});

const buildBunPackage = async () => {
  const contractText = await readContractTextNormalized(CONTRACT_PATH);
  const pageNumberBindings = G7_BUN_DECLARATION_PAGE_CONFIGS.map(config => ({
    pageId: config.pageId,
    subPageNum: config.subPageNum,
    stepIndex: config.stepIndex,
    pageNumber: encodeCompositePageNum(config.stepIndex + 1, config.subPageNum),
  }));
  return buildContractPackage({
    task: G7_BUN_TASK_DECLARATION,
    components: BUILTIN_COMPONENT_DECLARATIONS,
    pageNumberBindings,
    contractFileContents: { [CONTRACT_FILE_NAME]: contractText },
    digest,
    generatorVersion: '1.0.0',
  });
};

const buildMutatedPackage = async (
  mutate: (task: typeof G7_BUN_TASK_DECLARATION) => typeof G7_BUN_TASK_DECLARATION
) => {
  const committedPageNumberBindings = G7_BUN_DECLARATION_PAGE_CONFIGS.map(config => ({
    pageId: config.pageId,
    subPageNum: config.subPageNum,
    stepIndex: config.stepIndex,
    pageNumber: encodeCompositePageNum(config.stepIndex + 1, config.subPageNum),
  }));
  return buildContractPackage({
    task: mutate(G7_BUN_TASK_DECLARATION),
    components: BUILTIN_COMPONENT_DECLARATIONS,
    pageNumberBindings: committedPageNumberBindings,
    contractFileContents: {
      [CONTRACT_FILE_NAME]: await readContractTextNormalized(CONTRACT_PATH),
    },
    digest,
    generatorVersion: '1.0.0',
  });
};

const mapInstance = (
  task: typeof G7_BUN_TASK_DECLARATION,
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

describe('g7-experiment contract package sync (declaration = artifacts)', () => {
  it('keeps the committed runtime artifacts in sync with the declaration', async () => {
    const build = await buildBunPackage();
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
    const build = await buildBunPackage();
    const catalog = build.files['component-catalog.json'] as {
      components: Array<{ componentId: string; usage: { instanceCount: number } }>;
    };
    const componentCount = (componentId: string) =>
      catalog.components.find(component => component.componentId === componentId)?.usage.instanceCount;

    // 口径：catalog instanceCount = 声明登记实例数（content 29 = 23 素材/
    // 正文身份登记 + 4 注意事项条目 + 1 情景正文 + 1 page_12 动态方案表格
    // 声明 inst_plan_table，HCI-CP-14 registry 补 plan_table）；运行时实际
    // 消费（渲染位）由 bunRuntimeConsumption 逐页证明：experiment×4 /
    // text×11 / multi×1 / single×3 / content×0（正文经声明正文渲染器）。
    expect(componentCount('hci.content.block')).toBe(29);
    expect(componentCount('hci.text.input')).toBe(11);
    expect(componentCount('hci.choice.multi')).toBe(1);
    expect(componentCount('hci.choice.single')).toBe(3);
    expect(componentCount('hci.experiment.simulation')).toBe(4);
  });

  it('exports 13-page manifest with末页 Page_18 提交页码 1.13（压缩只影响 Flow 进度）', async () => {
    const build = await buildBunPackage();
    const manifest = build.files['task-manifest.json'] as {
      pages: Array<{
        page_id: string;
        page_number_binding: { pageNumber: string };
        instances: Array<Record<string, unknown>>;
      }>;
    };

    expect(manifest.pages).toHaveLength(13);
    expect(manifest.pages[0]).toMatchObject({
      page_id: 'intro_notice',
      page_number_binding: { pageNumber: '1.01' },
    });
    // 末页=page_12_solution_selection（任务出口内容页）；manifest 页码
    // 绑定=模块内视图第 N 页 'N.NN'（banana/honey 先例：1.01..14.14），
    // 蒸馒头 13 页即 1.01..13.13；运行时提交页码（Flow stepIndex=0）
    // 第一段恒 1（Component 承担），两口径语义不同
    expect(manifest.pages[12]).toMatchObject({
      page_id: 'page_12_solution_selection',
      page_number_binding: { pageNumber: '13.13' },
    });

    const experimentInstance = manifest.pages
      .find(page => page.page_id === 'page_08_simulation_explore')!
      .instances.find(instance => instance['instance_id'] === 'bun_fermentation') as Record<string, unknown>;
    expect(experimentInstance['experiment_model']).toEqual({
      model_id: 'model.bun-fermentation',
      model_version: '1.0.0',
    });
    // 蒸馒头原运行按钮文案"计时开始"进任务身份（presentation.run_label）
    expect(experimentInstance['presentation']).toEqual({ run_label: '计时开始' });
  });

  it('rejects same-version drift with the specific error (real two-arg signature)', async () => {
    const current = await buildBunPackage();
    const drifted = await buildMutatedPackage(task =>
      mapInstance(task, 'page_02_question_generation', 'inst_input_question_1', () => ({
        placeholder: '被篡改的占位文本',
      }))
    );

    expect(() => assertNoSameVersionContentDrift(current.manifest, drifted.manifest)).toThrow(
      /同版本不同内容（content drift）/
    );
    expect(() => assertNoSameVersionContentDrift(current.manifest, drifted.manifest)).toThrow(
      /declarationVersion 后重新导出/
    );
  });

  it('AC04: mutating bun-specific factor option changes task identity', async () => {
    const committed = await buildBunPackage();
    const mutated = await buildMutatedPackage(task =>
      mapInstance(task, 'page_03_factor_selection', 'inst_factor_selection', instance => ({
        options: (instance.options || []).map(option =>
          option.optionId === 'option_oil' ? { ...option, label: '掺水量' } : option
        ),
      }))
    );
    expect(mutated.manifest.bundleHash).not.toBe(committed.manifest.bundleHash);
  });

  it('mutating dialogue science text changes task identity（对话入声明唯一源）', async () => {
    const committed = await buildBunPackage();
    const mutated = await buildMutatedPackage(task =>
      mapInstance(task, 'page_02_question_generation', 'inst_chat_dialogue', instance => ({
        content: {
          ...instance.content!,
          body: instance.content!.body.replace('过度发酵', '中度发酵'),
        },
      }))
    );
    expect(mutated.manifest.bundleHash).not.toBe(committed.manifest.bundleHash);
    const mutatedContentRegistry = mutated.files['content-registry.json'] as Record<string, unknown>;
    const committedContentRegistry = committed.files['content-registry.json'] as Record<string, unknown>;
    expect(mutatedContentRegistry.registry_hash).not.toBe(committedContentRegistry.registry_hash);
  });

  it('mutating resource modal science text changes task identity（弹层正文入声明）', async () => {
    const committed = await buildBunPackage();
    const mutated = await buildMutatedPackage(task =>
      mapInstance(task, 'page_03_factor_selection', 'inst_resource_card_principle', instance => ({
        content: {
          ...instance.content!,
          body: instance.content!.body.replace('二氧化碳气体', '氧气'),
        },
      }))
    );
    expect(mutated.manifest.bundleHash).not.toBe(committed.manifest.bundleHash);
  });

  it('mutating simulation operation guide changes task identity（操作说明入声明）', async () => {
    const committed = await buildBunPackage();
    const mutated = await buildMutatedPackage(task =>
      mapInstance(task, 'page_08_simulation_explore', 'inst_simulation_guide', instance => ({
        content: {
          ...instance.content!,
          body: instance.content!.body.replace('计时开始', '开始计时'),
        },
      }))
    );
    expect(mutated.manifest.bundleHash).not.toBe(committed.manifest.bundleHash);
  });

  it('mutating presentation runLabel/maxLength changes task identity（呈现约束入声明）', async () => {
    const committed = await buildBunPackage();
    const runLabelMutated = await buildMutatedPackage(task =>
      mapInstance(task, 'page_08_simulation_explore', 'bun_fermentation', () => ({
        presentation: { runLabel: '开始实验' },
      }))
    );
    expect(runLabelMutated.manifest.bundleHash).not.toBe(committed.manifest.bundleHash);

    const maxLengthMutated = await buildMutatedPackage(task =>
      mapInstance(task, 'page_02_question_generation', 'inst_input_question_1', () => ({
        presentation: { multiline: true, rows: 4, maxLength: 100 },
      }))
    );
    expect(maxLengthMutated.manifest.bundleHash).not.toBe(committed.manifest.bundleHash);
  });

  it('negative control: identical content does not throw', async () => {
    const current = await buildBunPackage();
    const rebuilt = await buildBunPackage();
    expect(() => assertNoSameVersionContentDrift(current.manifest, rebuilt.manifest)).not.toThrow();
  });
});

describe('bun science body single-source（页面无第二份副本）', () => {
  const readModuleSource = (relativePath: string) =>
    readFileSync(path.join(REPO_ROOT, 'src/submodules/g7-experiment', relativePath), 'utf8');

  it('Page03 页面源码不含对话正文第二源（逐条对话只在声明）', () => {
    const source = readModuleSource('pages/Page03DialogueQuestion.tsx');
    expect(source).not.toContain('爸爸妈妈，我发现我蒸的馒头');
    expect(source).not.toContain('我尝尝。味道确实不太对');
    expect(source).not.toContain('你可以去查查');
  });

  it('Page04 页面源码不含弹层科学正文第二源（发酵原理/酵母用量）', () => {
    const source = readModuleSource('pages/Page04MaterialReading.tsx');
    expect(source).not.toContain('酵母菌将面粉中的糖类物质转化为');
    expect(source).not.toContain('酵母粉用量 = 面粉量');
  });

  it('实验步骤与操作说明只在声明（Page09 源码无步骤正文副本）', () => {
    const source = readModuleSource('pages/Page09SimulationExplore.tsx');
    expect(source).not.toContain('将揉好的面团分成5份');
    expect(source).not.toContain('单击+或者-可调整发酵时间');
  });

  it('方案选择说明只在声明（Page13 源码无说明正文副本）', () => {
    const source = readModuleSource('pages/Page13SolutionSelection.tsx');
    expect(source).not.toContain('当面团膨胀到初始体积的1.5倍时');
    expect(source).not.toContain('在你认为最合适的方案前点亮');
  });
});

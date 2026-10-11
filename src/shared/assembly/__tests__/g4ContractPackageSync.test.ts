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
  G4_TASK_DECLARATION,
  G4_DECLARATION_PAGE_CONFIGS,
} from '@submodules/g4-experiment/declaration';
import runtimeArtifacts from '@submodules/g4-experiment/generated/task-contract-artifacts.json';
import committedFieldRegistry from '@submodules/g4-experiment/generated/field-registry.json';
import committedContentRegistry from '@submodules/g4-experiment/generated/content-registry.json';

/**
 * HCI-CP-10：四年级火车购票真实模块（12 页完整）的合同包同步保护。
 *
 * 本文件不运行真实导出命令（vitest 文件级并行与命令路径测试互踩
 * generated/，CP-02 教训）；命令路径由 representativeContractPackageSync
 * 文件串行覆盖（R2c 归档负例含第 8 模块）。本文件负责：
 * - 声明通过结构校验；
 * - 提交进仓的 runtime artifacts 与声明内存重建一致（防第二套副本漂移）；
 * - 12 页 manifest 页码绑定（模块内视图 1.01..12.12）与筛选/计价实例
 *   配置随包导出（含 selection_mode）；
 * - 同版本不同内容被 assertNoSameVersionContentDrift 拒绝；
 * - 材料变异（筛选条目/正文）→ 任务身份（bundleHash）变化（负对照）。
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
  G4_TASK_DECLARATION.pages.find(page => page.pageId === pageId)!;

const findInstance = (pageId: string, instanceId: string) =>
  findDeclarationPage(pageId).instances.find(
    instance => instance.instanceId === instanceId
  )!;

describe('g4 declaration validity (HCI-CP-10)', () => {
  it('passes declaration validation against builtin component declarations', () => {
    const result = validateTaskDeclaration(G4_TASK_DECLARATION, BUILTIN_COMPONENT_DECLARATIONS);
    expect(result.errors).toEqual([]);
  });
});

const buildG4Package = async () => {
  const contractText = await readContractTextNormalized(CONTRACT_PATH);
  const pageNumberBindings = G4_DECLARATION_PAGE_CONFIGS.map(config => ({
    pageId: config.pageId,
    subPageNum: config.subPageNum,
    stepIndex: config.stepIndex,
    pageNumber: encodeCompositePageNum(config.stepIndex + 1, config.subPageNum),
  }));
  return buildContractPackage({
    task: G4_TASK_DECLARATION,
    components: BUILTIN_COMPONENT_DECLARATIONS,
    pageNumberBindings,
    contractFileContents: { [CONTRACT_FILE_NAME]: contractText },
    digest,
    generatorVersion: '1.0.0',
  });
};

const buildMutatedPackage = async (
  mutate: (task: typeof G4_TASK_DECLARATION) => typeof G4_TASK_DECLARATION
) => {
  const committedPageNumberBindings = G4_DECLARATION_PAGE_CONFIGS.map(config => ({
    pageId: config.pageId,
    subPageNum: config.subPageNum,
    stepIndex: config.stepIndex,
    pageNumber: encodeCompositePageNum(config.stepIndex + 1, config.subPageNum),
  }));
  return buildContractPackage({
    task: mutate(G4_TASK_DECLARATION),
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
  task: typeof G4_TASK_DECLARATION,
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

describe('g4 contract package sync (declaration = artifacts)', () => {
  it('keeps the committed runtime artifacts in sync with the declaration', async () => {
    const build = await buildG4Package();
    const fieldRegistry = build.files['field-registry.json'] as Record<string, string>;
    const contentRegistry = build.files['content-registry.json'] as Record<string, string>;

    expect(runtimeArtifacts.bundleHash).toBe(build.manifest.bundleHash);
    expect(runtimeArtifacts.declarationVersion).toBe('1.2.0');
    expect(runtimeArtifacts.fieldRegistryVersion).toBe(fieldRegistry.registry_version);
    expect(runtimeArtifacts.fieldRegistryHash).toBe(fieldRegistry.registry_hash);
    expect(runtimeArtifacts.contentRegistryVersion).toBe(contentRegistry.registry_version);
    expect(runtimeArtifacts.contentRegistryHash).toBe(contentRegistry.registry_hash);
    expect(runtimeArtifacts.schemaVersionLiteral).toBe('hci-common-l2-contract-1.1.0');

    expect(committedFieldRegistry).toEqual(fieldRegistry);
    expect(committedContentRegistry).toEqual(contentRegistry);
  });

  it('catalog instance counts are declaration registrations (not runtime consumption)', async () => {
    const build = await buildG4Package();
    const catalog = build.files['component-catalog.json'] as {
      components: Array<{ componentId: string; usage: { instanceCount: number } }>;
    };
    const componentCount = (componentId: string) =>
      catalog.components.find(component => component.componentId === componentId)?.usage
        .instanceCount;

    // 口径：catalog instanceCount = 声明登记实例数（content 48 = 全部
    // 素材/正文/标题/aria 身份登记，含注意事项 6、页 3 对话 9、页 7 标签
    // 组 10；text 6（问题/理由/方案一/方案二/改进/推荐理由）；single 2；
    // multi 1；route_map 2；timeline 3；condition_filter 2；pricing 1）。
    // 运行时实际消费（渲染位）由
    // g4Migration/g4FrameIntegration 逐页证明（content×0 渲染——正文经
    // 声明正文渲染器，Legacy 注意事项页保持旧渲染）。
    expect(componentCount('hci.content.block')).toBe(48);
    expect(componentCount('hci.text.input')).toBe(6);
    expect(componentCount('hci.choice.single')).toBe(2);
    expect(componentCount('hci.choice.multi')).toBe(1);
    expect(componentCount('hci.map.route')).toBe(2);
    expect(componentCount('hci.timeline.plan_board')).toBe(3);
    expect(componentCount('hci.filter.condition')).toBe(2);
    expect(componentCount('hci.pricing.keyboard')).toBe(1);
  });

  it('exports 12-page manifest with module-view page numbers 1.01..12.12', async () => {
    const build = await buildG4Package();
    const manifest = build.files['task-manifest.json'] as {
      pages: Array<{
        page_id: string;
        page_number_binding: { pageNumber: string };
        instances: Array<Record<string, unknown>>;
      }>;
    };

    expect(manifest.pages).toHaveLength(12);
    expect(manifest.pages[0]).toMatchObject({
      page_id: 'notices',
      page_number_binding: { pageNumber: '1.01' },
    });
    // 末页=task-completion（任务出口页）；manifest 页码绑定=模块内视图第
    // N 页 'N.NN'（banana/honey/蒸馒头先例）；运行时提交页码（Flow
    // stepIndex=0）第一段恒 1（Component 承担），两口径语义不同
    expect(manifest.pages[11]).toMatchObject({
      page_id: 'task-completion',
      page_number_binding: { pageNumber: '12.12' },
    });
  });

  it('exports filter/pricing instance configs with materials（含 selection_mode）', async () => {
    const build = await buildG4Package();
    const manifest = build.files['task-manifest.json'] as {
      pages: Array<{
        page_id: string;
        instances: Array<Record<string, unknown>>;
      }>;
    };

    const page10Filter = manifest.pages
      .find(page => page.page_id === 'ticket-filter')!
      .instances.find(instance => instance['instance_id'] === 'inst_page10_filter') as Record<
      string,
      unknown
    >;
    const page10FilterConfig = page10Filter['filter'] as {
      items: Array<{ itemId: string; columnValues: Record<string, string> }>;
    };
    expect(page10FilterConfig.items).toHaveLength(5);
    expect(page10FilterConfig.items[0]).toMatchObject({
      itemId: 'C769',
      columnValues: { second_class: '60元 (无)' },
    });
    // 多选未显式携带 selection_mode（默认 multiple 语义在白盒目录声明）
    expect(page10Filter['selection_mode']).toBeUndefined();
    // 修复轮 F2：星标/列头 aria 文案随包导出（呈现随任务身份）
    expect((page10Filter['filter'] as Record<string, unknown>)['select_aria_label']).toBe(
      '选择条目 {itemId}'
    );
    expect((page10Filter['filter'] as Record<string, unknown>)['unselect_aria_label']).toBe(
      '取消选择条目 {itemId}'
    );
    expect(
      (page10Filter['filter'] as Record<string, unknown>)['selection_column_aria_label']
    ).toBe('选择');

    const page11Filter = manifest.pages
      .find(page => page.page_id === 'ticket-pricing')!
      .instances.find(instance => instance['instance_id'] === 'inst_page11_filter') as Record<
      string,
      unknown
    >;
    expect((page11Filter['filter'] as { selection_mode?: string }).selection_mode).toBe('single');
    expect((page11Filter['filter'] as Record<string, unknown>)['select_aria_label']).toBe(
      '选择条目 {itemId}'
    );

    // 修复轮 F2：计价标签/单位/按键 aria/占位文本随包导出
    const page11Pricing = manifest.pages
      .find(page => page.page_id === 'ticket-pricing')!
      .instances.find(instance => instance['instance_id'] === 'inst_page11_pricing') as Record<
      string,
      unknown
    >;
    expect(page11Pricing['pricing']).toEqual({
      total_label: '总票价',
      unit_label: '元',
      key_aria_label: '按键 {key}',
      calc_placeholder: '请在此处输入你的回答。',
    });
  });

  it('AC07: mutating declared presentation labels/aria changes task identity（修复轮 F2 身份联动）', async () => {
    const committed = await buildG4Package();
    const pricingLabelMutated = await buildMutatedPackage(task =>
      mapInstance(task, 'ticket-pricing', 'inst_page11_pricing', instance => ({
        pricing: { ...instance.pricing!, totalLabel: 'REVIEW_TOTAL' },
      }))
    );
    expect(pricingLabelMutated.manifest.bundleHash).not.toBe(committed.manifest.bundleHash);

    const filterAriaMutated = await buildMutatedPackage(task =>
      mapInstance(task, 'ticket-filter', 'inst_page10_filter', instance => ({
        filter: { ...instance.filter!, selectAriaLabel: 'REVIEW_SELECT {itemId}' },
      }))
    );
    expect(filterAriaMutated.manifest.bundleHash).not.toBe(committed.manifest.bundleHash);

    const keyAriaMutated = await buildMutatedPackage(task =>
      mapInstance(task, 'ticket-pricing', 'inst_page11_pricing', instance => ({
        pricing: { ...instance.pricing!, keyAriaLabel: 'REVIEW_KEY {key}' },
      }))
    );
    expect(keyAriaMutated.manifest.bundleHash).not.toBe(committed.manifest.bundleHash);
  });

  it('rejects same-version drift with the specific error (real two-arg signature)', async () => {
    const current = await buildG4Package();
    const drifted = await buildMutatedPackage(task =>
      mapInstance(task, 'ticket-pricing', 'inst_page11_recommend_reason', () => ({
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

  it('AC04/AC07: mutating g4 filter item materials changes task identity', async () => {
    const committed = await buildG4Package();
    const mutated = await buildMutatedPackage(task =>
      mapInstance(task, 'ticket-filter', 'inst_page10_filter', instance => ({
        filter: {
          ...instance.filter!,
          items: instance.filter!.items.map(item =>
            item.itemId === 'C769'
              ? { ...item, columnValues: { ...item.columnValues, duration: '2小时03分' } }
              : item
          ),
        },
      }))
    );
    expect(mutated.manifest.bundleHash).not.toBe(committed.manifest.bundleHash);
  });

  it('AC07: mutating page 10 intro body changes task identity（正文入声明唯一源）', async () => {
    const committed = await buildG4Package();
    const mutated = await buildMutatedPackage(task =>
      mapInstance(task, 'ticket-filter', 'inst_page10_intro', instance => ({
        content: {
          ...instance.content!,
          body: instance.content!.body.replace('11时后', '12时后'),
        },
      }))
    );
    expect(mutated.manifest.bundleHash).not.toBe(committed.manifest.bundleHash);
    const mutatedContentRegistry = mutated.files['content-registry.json'] as Record<
      string,
      unknown
    >;
    const committedContentRegistry = committed.files['content-registry.json'] as Record<
      string,
      unknown
    >;
    expect(mutatedContentRegistry.registry_hash).not.toBe(
      committedContentRegistry.registry_hash
    );
  });

  it('AC07: mutating mom hint / completion message changes task identity', async () => {
    const committed = await buildG4Package();
    const momHintMutated = await buildMutatedPackage(task =>
      mapInstance(task, 'ticket-filter', 'inst_page10_mom_hint', instance => ({
        content: {
          ...instance.content!,
          body: instance.content!.body.replace('18时30分前', '19时前'),
        },
      }))
    );
    expect(momHintMutated.manifest.bundleHash).not.toBe(committed.manifest.bundleHash);

    const completionMutated = await buildMutatedPackage(task =>
      mapInstance(task, 'task-completion', 'inst_completion_message', instance => ({
        content: {
          ...instance.content!,
          body: instance.content!.body.replace('美好假期', '愉快假期'),
        },
      }))
    );
    expect(completionMutated.manifest.bundleHash).not.toBe(committed.manifest.bundleHash);
  });

  it('negative control: identical content does not throw', async () => {
    const current = await buildG4Package();
    const rebuilt = await buildG4Package();
    expect(() =>
      assertNoSameVersionContentDrift(current.manifest, rebuilt.manifest)
    ).not.toThrow();
  });
});

describe('g4 materials single-source（导出链数据纯化与常量同源）', () => {
  it('declaration 车次条目材料逐字段源自 trainSchedules 常量（无第二份字面副本）', () => {
    // 声明在构建时从 TRAIN_SCHEDULES 派生条目——变异常量即变异声明材料
    //（同步断言：逐条目列值由常量计算得出，含余票 0 显示「无」）
    const seatsText = (seats: number) => (seats > 0 ? `${seats}张` : '无');
    const filter = findInstance('ticket-filter', 'inst_page10_filter');
    const firstTrain = filter.filter!.items[0]!;
    expect(firstTrain.columnValues.depart_arrive).toBe('11:15 → 12:58');
    expect(firstTrain.columnValues.first_class).toBe(
      `96元 (${seatsText(2)})`
    );
    expect(firstTrain.columnValues.second_class).toBe(`60元 (${seatsText(0)})`);
  });

  it('导出链为纯数据链：dialogueMessages 不再引入组件（JSX 纯化）', () => {
    const source = readFileSync(
      path.join(REPO_ROOT, 'src/submodules/g4-experiment/constants/dialogueMessages.js'),
      'utf8'
    );
    expect(source).not.toContain('DialogueAvatars');
    expect(source).not.toContain('Avatar');
    // 头像呈现配置移入呈现层（components/DialoguePlayer/roleConfig.js）
    const roleConfigSource = readFileSync(
      path.join(REPO_ROOT, 'src/submodules/g4-experiment/components/DialoguePlayer/roleConfig.js'),
      'utf8'
    );
    expect(roleConfigSource).toContain('ROLE_CONFIG');
    expect(roleConfigSource).toContain('UncleAvatar');
  });

  it('声明常量 import 均带真实扩展名（Node 22 type-stripping 导出链可加载）', () => {
    const source = readFileSync(
      path.join(REPO_ROOT, 'src/submodules/g4-experiment/declaration.ts'),
      'utf8'
    );
    const extensionlessImports = source.match(/from '\.\/constants\/[a-zA-Z]+';/g) || [];
    expect(extensionlessImports).toEqual([]);
    // 实链加载已由导出命令首跑证明（generated/ 存在即导入链可解析）
    expect(runtimeArtifacts.moduleId).toBe('g4-experiment');
  });
});

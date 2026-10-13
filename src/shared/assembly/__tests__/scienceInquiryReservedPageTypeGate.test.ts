import { describe, expect, it } from 'vitest';
import { G7_HONEY_TASK_DECLARATION } from '@submodules/g7-honey-viscosity-experiment/declaration';
import honeyFieldRegistry from '@submodules/g7-honey-viscosity-experiment/generated/field-registry.json';
import { TRACE_PAGE_CONFIGS as HONEY_TRACE_PAGE_CONFIGS } from '@submodules/g7-honey-viscosity-experiment/mapping';
import { G7_BUN_TASK_DECLARATION } from '@submodules/g7-experiment/declaration';
import bunFieldRegistry from '@submodules/g7-experiment/generated/field-registry.json';
import { TRACE_PAGE_CONFIGS as BUN_TRACE_PAGE_CONFIGS } from '@submodules/g7-experiment/mapping';
import { G8_BANANA_TASK_DECLARATION } from '@submodules/g8-banana-browning-experiment/declaration';
import bananaFieldRegistry from '@submodules/g8-banana-browning-experiment/generated/field-registry.json';
import { TRACE_PAGE_CONFIGS as BANANA_TRACE_PAGE_CONFIGS } from '@submodules/g8-banana-browning-experiment/mapping';

/**
 * HCI-CP-13 AC01 门禁：三个科学探究族模块包（honey/bun/banana）的页型名
 * 必须与 BE-02 冻结保留集零交集。
 *
 * 保留集来源（只读参照，backend 集成分支 worktree
 * hci-backend-be-01-20261010，HciStage1Algorithm.java:36-41
 * SCIENCE_INQUIRY_TOPOLOGIES，BE-02 已验收冻结设计）：
 * HCI Stage1 算法 supports() 拒绝这些 science-inquiry v2.2 固定拓扑名，
 * 复用会导致真实页全部 ALGORITHM_PAGE_MISMATCH（BE-08 cross-repo-findings
 * 发现 1，std+终审双实证）。用户 2026-10-13 终裁选项 A：CP 侧升版包改用
 * 非保留页型名，BE-02 保留名契约不动。
 *
 * 新命名形态（HCI-CP-13）：`<模块命名空间>_<科学探究族拓扑语义>`，
 * 遵循代表模块包 HCI_ 与 G4_ 前缀 命名形态（HCI_EXPERIMENT_SIMULATION、
 * G4_SCENARIO 等）：模块命名空间 = HONEY_/BUN_/BANANA_，拓扑语义保留
 * KB canonical 13 页族拓扑词汇（FLOW/TEXT_SINGLE/…），1:1 映射零语义损失。
 *
 * 三重面（同源一致性由各模块 sync 测试保护，本门禁只做保留集零交集 +
 * 命名形态）：
 * - declaration pages[].pageType（合同包导出源）
 * - mapping TRACE_PAGE_CONFIGS[].pageType（运行时 L2 mark page_type 源）
 * - generated field-registry.json pages[].page_type（已提交发布身份）
 */

/** BE-02 保留集（backend HciStage1Algorithm.java:36-41，冻结契约，不随本仓改写） */
const BE02_RESERVED_PAGE_TYPES = new Set([
  'A1_FLOW',
  'A1_FLOW_PAGE',
  'B1_TEXT_SINGLE',
  'B2_TEXT_MULTI_PARALLEL',
  'B3_TEXT_MATRIX_EVALUATION',
  'C1_INFO_SELECTION',
  'D1_SIMULATION_ONLY',
  'D2_SIMULATION_QUESTION',
  'E1_CHART_PLAN_DECISION',
]);

interface ModuleSurface {
  moduleId: string;
  namespace: string;
  declarationPageTypes: Array<{ pageId: string; pageType: string }>;
  traceConfigPageTypes: Array<{ pageId: string; pageType: string }>;
  registryPageTypes: Array<{ pageId: string; pageType: string }>;
}

const registryPages = (registry: {
  pages: Record<string, { page_type: string }>;
}): Array<{ pageId: string; pageType: string }> =>
  Object.entries(registry.pages).map(([pageId, page]) => ({ pageId, pageType: page.page_type }));

const MODULE_SURFACES: ModuleSurface[] = [
  {
    moduleId: 'g7-honey-viscosity-experiment',
    namespace: 'HONEY',
    declarationPageTypes: G7_HONEY_TASK_DECLARATION.pages.map(page => ({
      pageId: page.pageId,
      pageType: page.pageType,
    })),
    traceConfigPageTypes: HONEY_TRACE_PAGE_CONFIGS.map(config => ({
      pageId: config.standardPageId,
      pageType: config.pageType,
    })),
    registryPageTypes: registryPages(honeyFieldRegistry),
  },
  {
    moduleId: 'g7-experiment',
    namespace: 'BUN',
    declarationPageTypes: G7_BUN_TASK_DECLARATION.pages.map(page => ({
      pageId: page.pageId,
      pageType: page.pageType,
    })),
    traceConfigPageTypes: BUN_TRACE_PAGE_CONFIGS.map(config => ({
      pageId: config.standardPageId,
      pageType: config.pageType,
    })),
    registryPageTypes: registryPages(bunFieldRegistry),
  },
  {
    moduleId: 'g8-banana-browning-experiment',
    namespace: 'BANANA',
    declarationPageTypes: G8_BANANA_TASK_DECLARATION.pages.map(page => ({
      pageId: page.pageId,
      pageType: page.pageType,
    })),
    traceConfigPageTypes: BANANA_TRACE_PAGE_CONFIGS.map(config => ({
      pageId: config.standardPageId,
      pageType: config.pageType,
    })),
    registryPageTypes: registryPages(bananaFieldRegistry),
  },
];

describe('science-inquiry packages vs BE-02 reserved page types (HCI-CP-13)', () => {
  it.each(MODULE_SURFACES.map(surface => [surface.moduleId, surface] as const))(
    '%s: declaration/mapping/registry 页型与 BE-02 保留集零交集',
    (_moduleId, surface) => {
      const surfaces: Array<[string, ModuleSurface['declarationPageTypes']]> = [
        ['declaration', surface.declarationPageTypes],
        ['mapping TRACE_PAGE_CONFIGS', surface.traceConfigPageTypes],
        ['generated field-registry', surface.registryPageTypes],
      ];
      for (const [surfaceName, pages] of surfaces) {
        const offenders = pages.filter(page => BE02_RESERVED_PAGE_TYPES.has(page.pageType));
        expect(
          offenders,
          `${surface.moduleId} ${surfaceName} 仍复用 BE-02 保留页型名（ALGORITHM_PAGE_MISMATCH 根因，BE-08 发现 1）：` +
            JSON.stringify(offenders)
        ).toEqual([]);
      }
    }
  );

  it.each(MODULE_SURFACES.map(surface => [surface.moduleId, surface] as const))(
    '%s: 页型名遵循 HCI_ 与 G4_ 前缀 命名形态（模块命名空间 + 拓扑语义）',
    (_moduleId, surface) => {
      const pattern = new RegExp(`^${surface.namespace}_[A-Z][A-Z0-9_]*$`);
      for (const page of [
        ...surface.declarationPageTypes,
        ...surface.traceConfigPageTypes,
        ...surface.registryPageTypes,
      ]) {
        expect(
          page.pageType,
          `${surface.moduleId} 页 ${page.pageId} 的页型名 ${page.pageType} 不符合 ${surface.namespace}_<拓扑语义> 形态`
        ).toMatch(pattern);
      }
    }
  );

  it('BE-02 保留集字面量与 backend 冻结值逐字一致（防本仓侧漂移）', () => {
    // 与 HciStage1Algorithm.java:36-41 的 Set.of 逐字比对（9 名）。
    // 若 backend 升版保留集，此处需同步修订（跨仓契约变更走需求包）。
    expect(BE02_RESERVED_PAGE_TYPES.size).toBe(9);
    expect([...BE02_RESERVED_PAGE_TYPES].sort()).toEqual([
      'A1_FLOW',
      'A1_FLOW_PAGE',
      'B1_TEXT_SINGLE',
      'B2_TEXT_MULTI_PARALLEL',
      'B3_TEXT_MATRIX_EVALUATION',
      'C1_INFO_SELECTION',
      'D1_SIMULATION_ONLY',
      'D2_SIMULATION_QUESTION',
      'E1_CHART_PLAN_DECISION',
    ]);
  });
});

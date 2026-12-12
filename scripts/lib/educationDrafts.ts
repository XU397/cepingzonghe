import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  computeImportContentHash,
  EDUCATIONAL_FIELD_NAMES,
  normalizeEducationalContent,
  type EducationalContent,
  type EducationalFieldName,
} from './pageContextImportHash.ts';
import { checkEducationalTextField } from './draftContentRules.ts';

/**
 * education-drafts 材料库（HCI-CP-11 AC02）。
 *
 * 职责：加载各模块人工撰写的八字段教育草稿（education-drafts/modules/*.json），
 * 与声明页集合、generated 发布身份做同源校验，产出可直接进入 BE-07 C05
 * 导入接口的请求体（含按 §6 配方计算的 contentHash）。
 *
 * 分层纪律（正文同源）：
 * - 教研文字唯一源 = education-drafts/modules/*.json（人工撰写/修改）；
 * - 技术身份（版本/bundleHash/pageId）唯一源 = 声明与 generated 发布产物，
 *   构建时注入，草稿文件不手写 hash；
 * - 本库不修改任何声明/产物；导入只写后端工作区 DRAFT，不经构建发布。
 */

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const DRAFTS_DIR = resolve(REPO_ROOT, 'education-drafts/modules');

/** 顺序与合同包导出清单中真实模块段一致。 */
export const EDUCATION_DRAFT_MODULES = [
  {
    moduleId: 'g8-banana-browning-experiment',
    declarationImport: '../../src/submodules/g8-banana-browning-experiment/declaration.ts',
    declarationExport: 'G8_BANANA_TASK_DECLARATION',
  },
  {
    moduleId: 'g7-honey-viscosity-experiment',
    declarationImport: '../../src/submodules/g7-honey-viscosity-experiment/declaration.ts',
    declarationExport: 'G7_HONEY_TASK_DECLARATION',
  },
  {
    moduleId: 'g7-experiment',
    declarationImport: '../../src/submodules/g7-experiment/declaration.ts',
    declarationExport: 'G7_BUN_TASK_DECLARATION',
  },
  {
    moduleId: 'g4-experiment',
    declarationImport: '../../src/submodules/g4-experiment/declaration.ts',
    declarationExport: 'G4_TASK_DECLARATION',
  },
  ...['g8-drone-imaging', 'g8-mikania-experiment', 'g8-pv-sand-experiment'].map(moduleId => ({
    moduleId,
    declarationImport: `../../src/submodules/${moduleId}/declaration.ts`,
    declarationExport: 'TASK_DECLARATION',
  })),
] as const;

const LIST_FIELDS: EducationalFieldName[] = [
  'expectedStrategies',
  'commonDifficulties',
  'possibleBehaviors',
  'alternativeExplanations',
  'forbiddenInferences',
  'observableEvidenceHints',
];

export interface DraftPageRequest {
  moduleId: string;
  pageId: string;
  pageTitle: string;
  basis: string;
  declarationVersion: string;
  bundleHash: string;
  source: { generator: string; reference: string };
  contentHash: string;
  educationalContent: EducationalContent;
}

export interface DraftModuleBundle {
  moduleId: string;
  moduleTitle: string;
  declarationVersion: string;
  bundleHash: string;
  source: { generator: string; reference: string };
  pages: DraftPageRequest[];
}

export class EducationDraftError extends Error {}

/**
 * 转义残留/条目粘连防护（修复轮 F6）：多条目塞同一字符串会在文本中留下
 * `\"`（反斜杠+引号）或 `", "`（粘连的数组分隔符）残留——既污染教研文字，
 * 也绕过逐项门禁。合法的中文直角引号「」与普通成对引号不受影响。
 */
const ESCAPE_RESIDUE_PATTERN = /(?:\\"|",\s*")/;

/** 转义残留断言（导出供测试直接消费；命中抛 EducationDraftError）。 */
export function assertNoEscapeResidue(text: string, where: string): void {
  if (ESCAPE_RESIDUE_PATTERN.test(text)) {
    throw new EducationDraftError(
      `education-drafts 存在转义残留/条目粘连（疑似多条目塞同一字符串，请拆为独立数组项）：${where}`
    );
  }
}

function requireString(value: unknown, where: string): string {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new EducationDraftError(`education-drafts 字段缺失或为空：${where}`);
  }
  assertNoEscapeResidue(value, where);
  return value;
}

/** 列表字段允许单字符串简写（构建期统一为一项数组）；逐项 trim 丢空。 */
function coerceListField(value: unknown, where: string): string[] {
  const raw = Array.isArray(value) ? value : [value];
  const items = raw
    .map(item => (typeof item === 'string' ? item.trim() : ''))
    .filter(item => item.length > 0);
  if (items.length === 0) {
    throw new EducationDraftError(`education-drafts 列表字段为空：${where}`);
  }
  for (const item of items) {
    assertNoEscapeResidue(item, `${where}（项：${item.slice(0, 24)}…）`);
  }
  return items;
}

function toEducationalContent(raw: unknown, where: string): EducationalContent {
  if (!raw || typeof raw !== 'object') {
    throw new EducationDraftError(`education-drafts 缺少 educationalContent：${where}`);
  }
  const record = raw as Record<string, unknown>;
  const content: Record<string, unknown> = {
    taskObjective: requireString(record.taskObjective, `${where}.taskObjective`),
    curriculumAnchor: requireString(record.curriculumAnchor, `${where}.curriculumAnchor`),
  };
  for (const field of LIST_FIELDS) {
    content[field] = coerceListField(record[field], `${where}.${field}`);
  }
  for (const key of Object.keys(record)) {
    if (!EDUCATIONAL_FIELD_NAMES.includes(key as EducationalFieldName)) {
      throw new EducationDraftError(`education-drafts 出现未知字段 ${key}：${where}`);
    }
  }
  const educationalContent = content as unknown as EducationalContent;
  // 内容门禁（与 backend canonical 校验对齐）：技术编号样式全字段拒绝；
  // 禁止词（因果/诊断/干预）除 forbiddenInferences 外拒绝——构建期先挡。
  for (const [field, value] of Object.entries(educationalContent)) {
    const texts = Array.isArray(value) ? value : [value];
    for (const text of texts) {
      const verdict = checkEducationalTextField(field, text);
      if (!verdict.ok) {
        throw new EducationDraftError(
          `education-drafts 内容门禁（${verdict.reason}，命中「${verdict.matched}」@${field}）：${where}`
        );
      }
    }
  }
  return normalizeEducationalContent(educationalContent);
}

interface DeclarationModule {
  moduleId: string;
  declarationVersion: string;
  pages: Array<{ pageId: string }>;
}

async function loadDeclaration(moduleConfig: (typeof EDUCATION_DRAFT_MODULES)[number]): Promise<DeclarationModule> {
  const mod = (await import(moduleConfig.declarationImport)) as Record<string, unknown>;
  const task = mod[moduleConfig.declarationExport] as DeclarationModule | undefined;
  if (!task || !Array.isArray(task.pages)) {
    throw new EducationDraftError(`声明导出 ${moduleConfig.declarationExport} 缺失或形态非法`);
  }
  return task;
}

interface GeneratedArtifacts {
  moduleId: string;
  declarationVersion: string;
  bundleHash: string;
}

async function loadGeneratedIdentity(moduleId: string): Promise<GeneratedArtifacts> {
  const path = resolve(
    REPO_ROOT,
    `src/submodules/${moduleId}/generated/task-contract-artifacts.json`
  );
  const parsed = JSON.parse(await readFile(path, 'utf8')) as Partial<GeneratedArtifacts>;
  if (
    parsed.moduleId !== moduleId ||
    typeof parsed.declarationVersion !== 'string' ||
    typeof parsed.bundleHash !== 'string'
  ) {
    throw new EducationDraftError(`generated 发布身份缺失或不匹配：${path}`);
  }
  return {
    moduleId: parsed.moduleId,
    declarationVersion: parsed.declarationVersion,
    bundleHash: parsed.bundleHash,
  };
}

/** 加载 + 校验 + 计算全部四模块草稿请求体（不含 batchCode/CAS——导入时注入）。 */
export async function buildEducationDraftBundles(): Promise<DraftModuleBundle[]> {
  const bundles: DraftModuleBundle[] = [];
  for (const moduleConfig of EDUCATION_DRAFT_MODULES) {
    const draftPath = resolve(DRAFTS_DIR, `${moduleConfig.moduleId}.json`);
    const draft = JSON.parse(await readFile(draftPath, 'utf8')) as Record<string, unknown>;

    const [declaration, generated] = await Promise.all([
      loadDeclaration(moduleConfig),
      loadGeneratedIdentity(moduleConfig.moduleId),
    ]);
    if (declaration.moduleId !== moduleConfig.moduleId) {
      throw new EducationDraftError(`声明 moduleId 不匹配：${draftPath}`);
    }
    if (declaration.declarationVersion !== generated.declarationVersion) {
      throw new EducationDraftError(
        `声明版本(${declaration.declarationVersion})与 generated 发布身份(${generated.declarationVersion})不一致：${moduleConfig.moduleId} —— 先跑 npm run release:hci-contract-package 同步`
      );
    }

    const pagesRaw = draft.pages as Record<string, Record<string, unknown>> | undefined;
    if (!pagesRaw) {
      throw new EducationDraftError(`education-drafts 缺少 pages：${draftPath}`);
    }
    const declarationPageIds = declaration.pages.map(page => page.pageId);
    const draftPageIds = Object.keys(pagesRaw);
    const missing = declarationPageIds.filter(pageId => !draftPageIds.includes(pageId));
    const extra = draftPageIds.filter(pageId => !declarationPageIds.includes(pageId));
    if (missing.length > 0 || extra.length > 0) {
      throw new EducationDraftError(
        `education-drafts 页集合与声明不一致（${moduleConfig.moduleId}）：缺 ${JSON.stringify(missing)} 多 ${JSON.stringify(extra)}`
      );
    }

    const generator = requireString((draft.source as Record<string, unknown>)?.generator, `${moduleConfig.moduleId}.source.generator`);
    const reference = requireString((draft.source as Record<string, unknown>)?.reference, `${moduleConfig.moduleId}.source.reference`);

    const pages: DraftPageRequest[] = declaration.pages.map(page => {
      const pageDraft = pagesRaw[page.pageId]!;
      const educationalContent = toEducationalContent(
        pageDraft.educationalContent,
        `${moduleConfig.moduleId}/${page.pageId}`
      );
      return {
        moduleId: moduleConfig.moduleId,
        pageId: page.pageId,
        pageTitle: requireString(pageDraft.pageTitle, `${moduleConfig.moduleId}/${page.pageId}.pageTitle`),
        basis: requireString(pageDraft.basis, `${moduleConfig.moduleId}/${page.pageId}.basis`),
        declarationVersion: generated.declarationVersion,
        bundleHash: generated.bundleHash,
        source: { generator, reference },
        contentHash: computeImportContentHash(educationalContent),
        educationalContent,
      };
    });

    bundles.push({
      moduleId: moduleConfig.moduleId,
      moduleTitle: requireString(draft.moduleTitle, `${moduleConfig.moduleId}.moduleTitle`),
      declarationVersion: generated.declarationVersion,
      bundleHash: generated.bundleHash,
      source: { generator, reference },
      pages,
    });
  }
  return bundles;
}

/** 逐页 C05 导入请求体（batchCode 与 expectedDraftContentHash 由导入 runner 注入）。 */
export function toImportRequestBody(page: DraftPageRequest): Record<string, unknown> {
  return {
    moduleId: page.moduleId,
    pageId: page.pageId,
    declarationVersion: page.declarationVersion,
    bundleHash: page.bundleHash,
    source: { ...page.source },
    contentHash: page.contentHash,
    educationalContent: { ...page.educationalContent },
  };
}

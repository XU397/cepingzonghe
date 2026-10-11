import { readdir, readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildEducationDraftBundles, toImportRequestBody } from './lib/educationDrafts.ts';
import { computeImportContentHash, type EducationalContent } from './lib/pageContextImportHash.ts';

/**
 * HCI-CP-11 隔离受控导入 runner（AC03）。
 *
 * 只消费 BE-07/BE-01 已验收接口（C05/C01 契约），不自拟 API、不写后端代码。
 * 场景（--scenario）：
 * - definitions        登录后导入+启用四模块定义包（幂等：ALREADY_IMPORTED/已启用即跳过）
 * - import             逐页 mapping 预查 + 导入全部草稿（新增任务：无草稿首次导入）
 * - duplicate          对样例页重复导入同内容 → 预期 DUPLICATE 零写入
 * - conflict           样例页导入后经既有工作区逐页保存接口人工改写一字段，再导入不同草稿
 *                      → 预期 IMPORT_CONFLICT(affectedFields) 零写入
 * - revise             样例页导入后人工确认发布，再导入修订草稿（修改任务：兼容正式内容为
 *                      修订起点）→ 预期 IMPORTED（applied/retained 字段级结果）
 *
 * 用法：node scripts/run-education-draft-import.ts --base-url http://localhost:8851 \
 *   --username admin --password <pw> --scenario import [--module g4-experiment]
 * 批次映射：CP11_ISO_BANANA/HONEY/BUN/G4（scripts/integration/isolated-workspace-seed.sql）。
 */

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const BATCH_BY_MODULE: Record<string, string> = {
  'g8-banana-browning-experiment': 'CP11_ISO_BANANA',
  'g7-honey-viscosity-experiment': 'CP11_ISO_HONEY',
  'g7-experiment': 'CP11_ISO_BUN',
  'g4-experiment': 'CP11_ISO_G4',
};

function parseArgs(argv: string[]): Record<string, string> {
  const args: Record<string, string> = {};
  for (let i = 0; i < argv.length; i += 2) {
    args[argv[i]!.replace(/^--/, '')] = argv[i + 1];
  }
  return args;
}

const args = parseArgs(process.argv.slice(2));
const baseUrl = args['base-url'];
const scenario = args['scenario'];
if (!baseUrl || !scenario) {
  console.error('用法：--base-url http://host:port --scenario <definitions|import|duplicate|conflict|revise> [--username admin --password …] [--module moduleId]');
  process.exit(2);
}
const username = args['username'] ?? 'admin';
const password = args['password'] ?? '';
const onlyModule = args['module'] ?? null;

let token: string | null = null;

async function call(method: string, path: string, body?: unknown) {
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = (await response.json()) as { code?: number; msg?: string; data?: unknown };
  return { httpStatus: response.status, json };
}

async function login() {
  const { json } = await call('POST', '/login', { username, password });
  if (json.code !== 200) {
    throw new Error(`登录失败：${JSON.stringify(json)}`);
  }
  token = ((json as unknown as { token: string }).token) ?? null;
  if (!token) throw new Error('登录响应缺少 token');
  console.log(`[runner] login OK (user=${username})`);
}

async function importDefinitions() {
  for (const moduleId of Object.keys(BATCH_BY_MODULE)) {
    if (onlyModule && moduleId !== onlyModule) continue;
    const dir = resolve(REPO_ROOT, 'dist/hci-contract-package', moduleId);
    const files = (await readdir(dir)).filter(name => name.endsWith('.json'));
    const manifestName = 'package-manifest.json';
    const manifestText = await readFile(resolve(dir, manifestName), 'utf8');
    const manifest = JSON.parse(manifestText) as { declarationVersion: string; bundleHash: string };
    const fileMap: Record<string, string> = {};
    for (const name of files) {
      if (name === manifestName) continue;
      fileMap[name] = await readFile(resolve(dir, name), 'utf8');
    }
    const { json } = await call('POST', '/trace/hci-definitions/packages/import', {
      manifest: manifestText,
      files: fileMap,
    });
    const data = json.data as { importStatus?: string; packageId?: number } | undefined;
    console.log(`[runner] import ${moduleId}@${manifest.declarationVersion} -> ${data?.importStatus ?? JSON.stringify(json)}`);
    if (json.code !== 200) throw new Error(`定义包导入失败：${JSON.stringify(json)}`);
    const enabled = await call('POST', `/trace/hci-definitions/packages/${data!.packageId}/enable`);
    const enableData = enabled.json.data as { declarationVersion?: string } | undefined;
    if (enabled.json.code === 200) {
      console.log(`[runner] enable ${moduleId} -> ${enableData?.declarationVersion}`);
    } else {
      // 已启用同一包时后端可能返回业务错误（重复启用）；核对启用状态
      const list = await call('GET', `/trace/hci-definitions/packages?moduleId=${moduleId}&enabledOnly=true&pageNum=1&pageSize=10`);
      const rows = (list.json as unknown as { rows?: Array<{ declarationVersion: string; bundleHash: string }> }).rows ?? [];
      const active = rows.find(row => row.declarationVersion === manifest.declarationVersion && row.bundleHash === manifest.bundleHash);
      if (!active) throw new Error(`启用失败且未找到已启用同版本包：${JSON.stringify(enabled.json)}`);
      console.log(`[runner] enable ${moduleId} -> already enabled @${active.declarationVersion}`);
    }
  }
}

async function workspaceDraftHash(batchCode: string): Promise<string | null> {
  const { json } = await call('GET', `/trace/page-task-contexts/workspace?batchCode=${batchCode}`);
  if (json.code !== 200) throw new Error(`workspace 读取失败：${JSON.stringify(json)}`);
  const draft = (json.data as { resumableDraft?: { draftContentHash?: string } | null } | null)
    ?.resumableDraft ?? null;
  return draft?.draftContentHash ?? null;
}

async function importPage(batchCode: string, body: Record<string, unknown>, expectedDraftHash: string | null) {
  const payload = { batchCode, ...body };
  if (expectedDraftHash !== null) payload.expectedDraftContentHash = expectedDraftHash;
  return call('POST', '/trace/page-task-contexts/hci-drafts/import', payload);
}

async function scenarioImport() {
  const bundles = await buildEducationDraftBundles();
  const conflicts: string[] = [];
  for (const bundle of bundles) {
    if (onlyModule && bundle.moduleId !== onlyModule) continue;
    const batchCode = BATCH_BY_MODULE[bundle.moduleId]!;
    for (const page of bundle.pages) {
      const body = toImportRequestBody(page);
      const mapping = await call(
        'GET',
        `/trace/page-task-contexts/hci-drafts/mapping?batchCode=${batchCode}&moduleId=${bundle.moduleId}&pageId=${page.pageId}&declarationVersion=${bundle.declarationVersion}&bundleHash=${bundle.bundleHash}`
      );
      const mappingData = mapping.json.data as { basisStatus?: string; mappingIssue?: string; pageNum?: number } | undefined;
      if (mapping.json.code !== 200 || mappingData?.basisStatus !== 'CURRENT') {
        throw new Error(`mapping 预查未 CURRENT：${page.pageId} ${JSON.stringify(mapping.json)}`);
      }
      const draftHash = await workspaceDraftHash(batchCode);
      const result = await importPage(batchCode, body, draftHash);
      const envelopeErrorCode = (result.json.data as { errorCode?: string } | undefined)?.errorCode;
      const data = result.json.data as { importStatus?: string; appliedFields?: string[]; retainedFields?: string[]; diagnostics?: { affectedFields?: string[]; reason?: string } } | undefined;
      console.log(
        `[runner] import ${bundle.moduleId}/${page.pageId} -> ${data?.importStatus ?? envelopeErrorCode ?? JSON.stringify(result.json)} (applied=${data?.appliedFields?.length ?? '-'})`
      );
      if (result.json.code !== 200 && envelopeErrorCode === 'PAGE_TASK_CONTEXT_IMPORT_CONFLICT') {
        // 导入场景预期零冲突：打印受影响字段供诊断（不吞掉，继续由汇总断言暴露）
        console.log(`[runner]   CONFLICT detail: ${JSON.stringify(data?.diagnostics)}`);
        conflicts.push(`${bundle.moduleId}/${page.pageId}`);
        continue;
      }
      if (result.json.code !== 200) {
        // 其余业务失败即异常（此处 import 场景预期全部成功）
        throw new Error(`导入失败：${page.pageId} ${JSON.stringify(result.json)}`);
      }
    }
  }
  if (conflicts.length > 0) {
    throw new Error(`import 场景出现 ${conflicts.length} 例冲突：${conflicts.join(', ')}`);
  }
}

/** 冲突/重复/修订场景的样例页：g4 车票计价（修改类任务）+ banana 实验问题一（新增类任务）。 */
async function samplePage(moduleId: string, mutate?: (content: Record<string, unknown>) => void) {
  const bundles = await buildEducationDraftBundles();
  const bundle = bundles.find(item => item.moduleId === moduleId)!;
  const page = bundle.pages.find(item =>
    moduleId === 'g4-experiment' ? item.pageId === 'ticket-pricing' : item.pageId === 'page_09_experiment_question_1'
  )!;
  const body = toImportRequestBody(page) as Record<string, unknown>;
  if (mutate) {
    const content = body.educationalContent as Record<string, unknown>;
    mutate(content);
  }
  return { bundle, body };
}

async function scenarioDuplicate() {
  const moduleId = onlyModule ?? 'g4-experiment';
  const batchCode = BATCH_BY_MODULE[moduleId]!;
  const { bundle, body } = await samplePage(moduleId);
  const draftHash = await workspaceDraftHash(batchCode);
  const result = await importPage(batchCode, body, draftHash);
  const data = result.json.data as { importStatus?: string } | undefined;
  console.log(`[runner] duplicate ${moduleId} sample -> ${data?.importStatus ?? JSON.stringify(result.json)}`);
  if (data?.importStatus !== 'DUPLICATE') {
    throw new Error(`预期 DUPLICATE，实际 ${JSON.stringify(result.json)}`);
  }
}

async function scenarioConflict() {
  const moduleId = onlyModule ?? 'g4-experiment';
  const batchCode = BATCH_BY_MODULE[moduleId]!;
  // 1) 人工经既有逐页保存接口改写 taskObjective（人工编辑通道，非导入）
  const draftHashBefore = await workspaceDraftHash(batchCode);
  const { bundle } = await samplePage(moduleId);
  const mapping = await call(
    'GET',
    `/trace/page-task-contexts/hci-drafts/mapping?batchCode=${batchCode}&moduleId=${moduleId}&pageId=ticket-pricing&declarationVersion=${bundle.declarationVersion}&bundleHash=${bundle.bundleHash}`
  );
  const mappingData = mapping.json.data as { pageNum?: number } | undefined;
  const pageNum = moduleId === 'g4-experiment' ? mappingData?.pageNum : ((
    await call(
      'GET',
      `/trace/page-task-contexts/hci-drafts/mapping?batchCode=${batchCode}&moduleId=${moduleId}&pageId=page_09_experiment_question_1&declarationVersion=${bundle.declarationVersion}&bundleHash=${bundle.bundleHash}`
    ).json.data as { pageNum?: number }
  )?.pageNum);
  if (!pageNum) throw new Error(`mapping 无 pageNum：${JSON.stringify(mapping.json)}`);
  const manualSave = await call('PUT', `/trace/page-task-contexts/workspace/pages/${pageNum}`, {
    batchCode,
    expectedDraftContentHash: draftHashBefore ?? undefined,
    expertContext: {
      taskObjective: '教研人工修订：本页目标由教研组复核后的表述（人工编辑保护样例）。',
    },
  });
  console.log(`[runner] manual edit pageNum=${pageNum} -> code=${manualSave.json.code}`);
  if (manualSave.json.code !== 200) throw new Error(`人工编辑失败：${JSON.stringify(manualSave.json)}`);
  // 2) 导入与人工内容不同的草稿 → 预期冲突零写入
  const { body } = await samplePage(moduleId);
  const draftHash = await workspaceDraftHash(batchCode);
  const result = await importPage(batchCode, body, draftHash);
  const errCode = (result.json as unknown as { errorCode?: string }).errorCode
    ?? ((result.json.data as { errorCode?: string } | undefined)?.errorCode);
  const affected = (result.json.data as { diagnostics?: { affectedFields?: string[] } } | undefined)?.diagnostics?.affectedFields
    ?? (result.json as unknown as { diagnostics?: { affectedFields?: string[] } }).diagnostics?.affectedFields;
  console.log(`[runner] conflict import -> errorCode=${errCode} affectedFields=${JSON.stringify(affected)}`);
  if (errCode !== 'PAGE_TASK_CONTEXT_IMPORT_CONFLICT') {
    throw new Error(`预期 IMPORT_CONFLICT，实际 ${JSON.stringify(result.json)}`);
  }
}

async function scenarioRevise() {
  const moduleId = onlyModule ?? 'g4-experiment';
  const batchCode = BATCH_BY_MODULE[moduleId]!;
  // 1) 人工确认发布（既有发布端点）；已发布（无草稿+有 currentVersion）则跳过
  const draftHash = await workspaceDraftHash(batchCode);
  if (draftHash) {
    const publish = await call('POST', '/trace/page-task-contexts/workspace/publish', {
      batchCode,
      expectedDraftContentHash: draftHash,
    });
    console.log(`[runner] publish -> code=${publish.json.code} ${JSON.stringify(publish.json.data ?? publish.json.msg)}`);
    if (publish.json.code !== 200) throw new Error(`发布失败：${JSON.stringify(publish.json)}`);
  } else {
    const workspace = await call('GET', `/trace/page-task-contexts/workspace?batchCode=${batchCode}`);
    const current = (workspace.json.data as { currentVersion?: unknown } | undefined)?.currentVersion;
    if (!current) throw new Error('无草稿且无已发布版本（先跑 --scenario import + complete）');
    console.log(`[runner] publish -> skipped（已有正式版本：${JSON.stringify(current)}）`);
  }
  // 2) 修订草稿（taskObjective 改动；其余字段同现状 → retained）导入 → 修订起点语义
  const { body } = await samplePage(moduleId, content => {
    content.taskObjective = `${content.taskObjective}（修订：表述精化，供教研复核）`;
  });
  // 修订体必须按 §6 配方重算 contentHash（backend 重算比对，未重算即拒）
  body.contentHash = computeImportContentHash(body.educationalContent as EducationalContent);
  const draftHashAfterPublish = await workspaceDraftHash(batchCode);
  const result = await importPage(batchCode, body, draftHashAfterPublish);
  const data = result.json.data as { importStatus?: string; appliedFields?: string[]; retainedFields?: string[] } | undefined;
  console.log(
    `[runner] revise import -> ${data?.importStatus ?? JSON.stringify(result.json)} applied=${JSON.stringify(data?.appliedFields)} retained=${JSON.stringify(data?.retainedFields)}`
  );
  if (data?.importStatus !== 'IMPORTED') {
    throw new Error(`预期 IMPORTED（修订），实际 ${JSON.stringify(result.json)}`);
  }
}

async function scenarioComplete() {
  // 修改任务发布前置：把评分点引用与定义未声明的事实种类按既有工作区逐页保存
  // 通道（MANUAL_CONFIRMED 补缺——只补缺失种类，系统已声明的事实种类与
  // pageName 不得人工覆盖）接线。专家八字段原样回传（与导入值相同），
  // 不制造人工偏离。
  const moduleId = onlyModule ?? 'g4-experiment';
  const batchCode = BATCH_BY_MODULE[moduleId]!;
  const bundles = await buildEducationDraftBundles();
  const bundle = bundles.find(item => item.moduleId === moduleId)!;
  const workspace = await call('GET', `/trace/page-task-contexts/workspace?batchCode=${batchCode}`);
  if (workspace.json.code !== 200) throw new Error(`workspace 读取失败：${JSON.stringify(workspace.json)}`);
  const pagesInfo = ((workspace.json.data as { pages?: Array<{ pageNum: number; facts: { pageName: string }; missingFields: string[] }> }).pages ?? []);
  for (const page of bundle.pages) {
    const mapping = await call(
      'GET',
      `/trace/page-task-contexts/hci-drafts/mapping?batchCode=${batchCode}&moduleId=${moduleId}&pageId=${page.pageId}&declarationVersion=${bundle.declarationVersion}&bundleHash=${bundle.bundleHash}`
    );
    const pageNum = (mapping.json.data as { pageNum?: number } | undefined)?.pageNum;
    if (!pageNum) throw new Error(`mapping 无 pageNum：${page.pageId} ${JSON.stringify(mapping.json)}`);
    const info = pagesInfo.find(item => item.pageNum === pageNum)!;
    const missing = new Set(info.missingFields ?? []);
    // 系统已声明的事实种类（含 pageName）禁止人工覆盖（DraftEditor selectManual*
    // 规则）；manualPageFacts 只携带缺失种类，缺全部种类时省略整个对象。
    const manualFacts: Record<string, unknown> = {};
    if (missing.has('pageMaterials')) manualFacts.pageMaterials = [`${page.pageTitle}（人工确认材料清单，隔离联调补缺）`];
    if (missing.has('operableObjects')) manualFacts.operableObjects = [`${page.pageTitle}（人工确认可操作对象，隔离联调补缺）`];
    if (missing.has('constraints')) manualFacts.constraints = [`${page.pageTitle}（人工确认约束，隔离联调补缺）`];
    if (missing.has('systemFeedback')) manualFacts.systemFeedback = [`${page.pageTitle}（人工确认系统反馈，隔离联调补缺）`];
    const draftHash = await workspaceDraftHash(batchCode);
    const save = await call('PUT', `/trace/page-task-contexts/workspace/pages/${pageNum}`, {
      batchCode,
      expectedDraftContentHash: draftHash ?? undefined,
      expertContext: {
        taskObjective: page.educationalContent.taskObjective,
        curriculumAnchor: page.educationalContent.curriculumAnchor,
        expectedStrategies: page.educationalContent.expectedStrategies,
        commonDifficulties: page.educationalContent.commonDifficulties,
        possibleBehaviors: page.educationalContent.possibleBehaviors,
        alternativeExplanations: page.educationalContent.alternativeExplanations,
        forbiddenInferences: page.educationalContent.forbiddenInferences,
      },
      observableEvidenceHints: page.educationalContent.observableEvidenceHints,
      scoringPointRefs: [
        { questionId: `${pageNum}(${pageNum})`, dimensionCode: 'inquiry_competence' },
      ],
      ...(Object.keys(manualFacts).length > 0 ? { manualPageFacts: manualFacts } : {}),
    });
    console.log(`[runner] complete pageNum=${pageNum} (${page.pageId}) -> code=${save.json.code} ${save.json.code === 200 ? '' : JSON.stringify(save.json).slice(0, 200)}`);
    if (save.json.code !== 200) throw new Error(`逐页保存失败：${page.pageId} ${JSON.stringify(save.json)}`);
  }
}

switch (scenario) {
  case 'definitions':
    await login();
    await importDefinitions();
    break;
  case 'import':
    await login();
    await scenarioImport();
    break;
  case 'complete':
    await login();
    await scenarioComplete();
    break;
  case 'duplicate':
    await login();
    await scenarioDuplicate();
    break;
  case 'conflict':
    await login();
    await scenarioConflict();
    break;
  case 'revise':
    await login();
    await scenarioRevise();
    break;
  default:
    console.error(`未知场景 ${scenario}`);
    process.exit(2);
}
console.log('[runner] done');

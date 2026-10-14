import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  buildEducationDraftBundles,
  toImportRequestBody,
} from './lib/educationDrafts.ts';

/**
 * education-drafts 构建命令（npm run build:education-drafts，HCI-CP-11 AC02）。
 *
 * 输入：education-drafts/modules/*.json（人工撰写的八字段教研文字，唯一源）。
 * 输出：education-drafts/import-requests/<moduleId>/<pageId>.json（每页一份
 * C05 导入请求体，含 §6 配方 contentHash）+ manifest.json（模块身份与逐页
 * hash 清单）。输出目录不参与 vite 构建（人工教育内容不会被构建直接发布，
 * AC04）；batchCode 与 expectedDraftContentHash 由导入 runner 按目标工作区注入。
 */

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = resolve(REPO_ROOT, 'education-drafts/import-requests');

const bundles = await buildEducationDraftBundles();

const manifest: Record<string, unknown> = {
  generatedByCommand: 'npm run build:education-drafts',
  generatedAt: new Date().toISOString(),
  note: 'C05 导入请求体草稿；batchCode/CAS 由导入 runner 注入；教研文字唯一源在 education-drafts/modules/',
  modules: [] as Array<Record<string, unknown>>,
};

for (const bundle of bundles) {
  const moduleDir = resolve(OUT_DIR, bundle.moduleId);
  await mkdir(moduleDir, { recursive: true });
  for (const page of bundle.pages) {
    const body = toImportRequestBody(page);
    await writeFile(
      resolve(moduleDir, `${page.pageId}.json`),
      `${JSON.stringify(body, null, 2)}\n`,
      'utf8'
    );
  }
  (manifest.modules as Array<Record<string, unknown>>).push({
    moduleId: bundle.moduleId,
    moduleTitle: bundle.moduleTitle,
    declarationVersion: bundle.declarationVersion,
    bundleHash: bundle.bundleHash,
    pageCount: bundle.pages.length,
    pages: bundle.pages.map(page => ({
      pageId: page.pageId,
      pageTitle: page.pageTitle,
      contentHash: page.contentHash,
    })),
  });
  console.log(
    `[build-education-drafts] ${bundle.moduleId}@${bundle.declarationVersion} bundleHash=${bundle.bundleHash} pages=${bundle.pages.length}`
  );
}

await writeFile(resolve(OUT_DIR, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
console.log(`[build-education-drafts] manifest: ${resolve(OUT_DIR, 'manifest.json')}`);

import { spawnSync } from 'node:child_process';
import { readFile, readdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildHciExportModules } from './lib/hciExportModules.ts';
import {
  assertReleaseConsistency,
  moduleConsumesRuntimeArtifacts,
  parseRegisteredSubmoduleDirs,
  type ReleaseModuleIdentity,
} from './lib/releaseConsistency.ts';

/**
 * HCI 合同包发布管线（npm run release:hci-contract-package，修复轮 F1）。
 *
 * 顺序（修复核心——旧管线 `build && export` 先编译旧运行时身份再导出新定义包，
 * 浏览器资产固化旧 hash、定义包导出新 hash，EXIT 0 掩盖错位）：
 *   1. `export:hci-contract-package`：先把 generated 运行时身份同步到当前声明
 *      （升版场景由 drift 守卫校验合法升版后更新 generated；本次运行同时产出
 *      dist 定义包，随后被 build 清空）；
 *   2. `build`（vite）：消费**已同步**的 generated 编译浏览器资产；
 *   3. `export:hci-contract-package`（重跑）：补齐被 build 清空的 dist 静态
 *      定义包（幂等：基线==构建产物，字节与第 1 步一致）；
 *   4. 一致性断言（scripts/lib/releaseConsistency.ts）：
 *      dist 定义包身份==generated 运行时身份；生产注册且静态消费 generated
 *      的模块，其当前 bundleHash 必须出现在 dist/assets/*.js。
 *
 * `--assert-only`：跳过 1-3，只对当前工作区跑断言（诊断/负对照重放用；
 * 发布请走完整命令）。任一步失败非零退出。
 */

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ASSERT_ONLY = process.argv.includes('--assert-only');

function run(command: string, label: string): void {
  console.log(`\n[release] === ${label} ===`);
  const result = spawnSync(command, {
    shell: true,
    stdio: 'inherit',
    cwd: REPO_ROOT,
    env: { ...process.env, npm_lifecycle_event: '' },
  });
  if (result.status !== 0) {
    console.error(`[release] ${label} 失败（exit ${result.status}），中止发布。`);
    process.exit(result.status ?? 1);
  }
}

async function readJson(path: string): Promise<Record<string, unknown> | null> {
  try {
    const parsed = JSON.parse(await readFile(path, 'utf8'));
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

async function main(): Promise<void> {
  if (!ASSERT_ONLY) {
    run('npm run export:hci-contract-package', '步骤 1/3：同步 generated 运行时身份到当前声明');
    run('npm run build', '步骤 2/3：编译浏览器资产（消费已同步的 generated）');
    run('npm run export:hci-contract-package', '步骤 3/3：补齐被 build 清空的静态定义包');
  } else {
    console.log('[release] --assert-only：跳过同步/构建，仅运行一致性断言');
  }

  const modules = buildHciExportModules(REPO_ROOT);
  const generatedIdentities: ReleaseModuleIdentity[] = [];
  const distManifestIdentities: Record<string, ReleaseModuleIdentity | null> = {};
  for (const moduleConfig of modules) {
    const moduleId = moduleConfig.task.moduleId;
    const generated = await readJson(moduleConfig.runtimeArtifactsPath);
    if (!generated || typeof generated.bundleHash !== 'string' || typeof generated.declarationVersion !== 'string') {
      console.error(`[release] generated 运行时身份缺失/非法：${moduleConfig.runtimeArtifactsPath}`);
      process.exit(1);
    }
    generatedIdentities.push({
      moduleId,
      declarationVersion: generated.declarationVersion,
      bundleHash: generated.bundleHash,
    });
    const manifest = await readJson(
      resolve(REPO_ROOT, 'dist/hci-contract-package', moduleId, 'package-manifest.json')
    );
    distManifestIdentities[moduleId] =
      manifest && typeof manifest.bundleHash === 'string' && typeof manifest.declarationVersion === 'string'
        ? {
            moduleId,
            declarationVersion: manifest.declarationVersion,
            bundleHash: manifest.bundleHash,
          }
        : null;
  }

  const assetsDir = resolve(REPO_ROOT, 'dist/assets');
  let assetNames: string[] = [];
  try {
    assetNames = (await readdir(assetsDir)).filter(name => name.endsWith('.js'));
  } catch {
    console.error(`[release] dist/assets 不可读（build 未运行？）：${assetsDir}`);
    process.exit(1);
  }
  const assetFiles: Array<{ name: string; content: string }> = [];
  for (const name of assetNames) {
    assetFiles.push({ name, content: await readFile(resolve(assetsDir, name), 'utf8') });
  }

  // 资产身份必需集 = 生产注册（registry.ts）∩ 生产源静态消费 generated。
  const registrySource = await readFile(resolve(REPO_ROOT, 'src/submodules/registry.ts'), 'utf8');
  const registeredDirs = parseRegisteredSubmoduleDirs(registrySource);
  const identityRequiredModuleIds: string[] = [];
  for (const moduleConfig of modules) {
    const moduleId = moduleConfig.task.moduleId;
    const moduleRoot = resolve(REPO_ROOT, 'src/submodules', moduleConfig.moduleDir);
    let files: Array<{ path: string; content: string }> = [];
    try {
      const entries = await readdir(moduleRoot, { recursive: true, withFileTypes: false });
      files = await Promise.all(
        entries
          .filter(name => /\.(ts|tsx|js|jsx)$/.test(String(name)))
          .map(async name => ({
            path: String(name),
            content: await readFile(resolve(moduleRoot, String(name)), 'utf8'),
          }))
      );
    } catch {
      files = [];
    }
    if (registeredDirs.has(moduleConfig.moduleDir) && moduleConsumesRuntimeArtifacts(files)) {
      identityRequiredModuleIds.push(moduleId);
    }
  }

  try {
    assertReleaseConsistency({ generatedIdentities, distManifestIdentities, assetFiles, identityRequiredModuleIds });
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  }

  console.log(
    `[release] 一致性断言通过：${generatedIdentities.length} 模块 dist==runtime 身份；` +
      `浏览器资产含当前 bundleHash 的必需模块 ${identityRequiredModuleIds.length} 个（${identityRequiredModuleIds.join(', ')}）`
  );
}

await main();

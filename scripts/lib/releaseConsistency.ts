/**
 * 发布一致性断言（修复轮 F1）：浏览器资产与导出身份必须一致。
 *
 * 纯逻辑（零 IO），由 scripts/release-hci-contract-package.ts 在发布管线
 * 末尾调用；scripts/__tests__/releaseConsistency.test.ts 收编负例。
 *
 * 背景（审查负对照实证）：旧管线 `build && export` 先用**旧** generated
 * 运行时身份编译浏览器资产，export 才更新 generated 并导出新定义包——
 * 结果浏览器资产固化旧 bundleHash、定义包导出新 hash，EXIT 0 掩盖错位
 * （g7 声明 1.2.0→1.3.0 升版后资产仍含 8b2572f1…、导出 8c34768b…）。
 *
 * 断言内容：
 * 1. **dist ↔ runtime 一致**：每模块 dist/hci-contract-package/<id>/
 *    package-manifest.json 的 declarationVersion/bundleHash 与
 *    src/submodules/<dir>/generated/task-contract-artifacts.json 完全一致。
 * 2. **浏览器资产 ↔ 导出身份一致**：生产注册（src/submodules/registry.ts
 *    动态注册）且生产源静态消费 generated/task-contract-artifacts.json 的
 *    模块，其**当前** bundleHash 必须出现在至少一个 dist/assets/*.js 中
 *    ——资产若由旧 generated 编译（旧 hash 在场、新 hash 缺席）即非零退出。
 *    未消费 generated 的模块（如 banana/g4：registry 从声明同源构建）与
 *    未注册的代表性脚手架模块无资产身份，不要求在场。
 */

export interface ReleaseModuleIdentity {
  moduleId: string;
  declarationVersion: string;
  bundleHash: string;
}

export interface ReleaseConsistencyInput {
  /** 每模块 generated（runtime）身份——发布后应已与声明一致。 */
  generatedIdentities: ReleaseModuleIdentity[];
  /** 每模块 dist package-manifest 身份（读不到以 null 表示）。 */
  distManifestIdentities: Record<string, ReleaseModuleIdentity | null>;
  /** dist/assets/*.js 文件内容（仅文件名用于诊断）。 */
  assetFiles: Array<{ name: string; content: string }>;
  /** 资产中必须能找到当前 bundleHash 的模块（生产注册+静态消费 generated）。 */
  identityRequiredModuleIds: string[];
}

export class ReleaseConsistencyError extends Error {
  readonly problems: string[];
  constructor(problems: string[]) {
    super(
      `[release-consistency] 浏览器资产与导出身份不一致（${problems.length} 项）：\n  - ${problems.join(
        '\n  - '
      )}`
    );
    this.name = 'ReleaseConsistencyError';
    this.problems = problems;
  }
}

export function assertReleaseConsistency(input: ReleaseConsistencyInput): void {
  const problems: string[] = [];

  for (const generated of input.generatedIdentities) {
    const dist = input.distManifestIdentities[generated.moduleId] ?? null;
    if (!dist) {
      problems.push(
        `${generated.moduleId}: dist/hci-contract-package/<id>/package-manifest.json 缺失或不可读（build 清空后未补齐定义包？）`
      );
      continue;
    }
    if (dist.bundleHash !== generated.bundleHash || dist.declarationVersion !== generated.declarationVersion) {
      problems.push(
        `${generated.moduleId}: dist 定义包身份(${dist.declarationVersion}/${dist.bundleHash})与 generated 运行时身份(${generated.declarationVersion}/${generated.bundleHash})不一致`
      );
    }
  }

  for (const moduleId of input.identityRequiredModuleIds) {
    const generated = input.generatedIdentities.find(item => item.moduleId === moduleId);
    if (!generated) {
      problems.push(`${moduleId}: 标记为资产身份必需，但不在导出模块清单中`);
      continue;
    }
    const baked = input.assetFiles.some(
      file => file.content.includes(generated.bundleHash)
    );
    if (!baked) {
      problems.push(
        `${moduleId}: 当前 bundleHash ${generated.bundleHash} 未出现在任何 dist/assets/*.js——浏览器资产可能由旧运行时身份编译（先 build 后 export 的错位形态）`
      );
    }
  }

  if (problems.length > 0) {
    throw new ReleaseConsistencyError(problems);
  }
}

/** 从 src/submodules/registry.ts 源码解析生产动态注册的子模块目录名。 */
export function parseRegisteredSubmoduleDirs(registrySource: string): Set<string> {
  const dirs = new Set<string>();
  const pattern = /await import\('\.\/([A-Za-z0-9-]+)'\)/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(registrySource)) !== null) {
    dirs.add(match[1]!);
  }
  return dirs;
}

/**
 * 判定模块的生产源是否静态消费 generated/task-contract-artifacts.json
 * （排除 __tests__；命中即该模块身份会进入浏览器资产）。
 */
export function moduleConsumesRuntimeArtifacts(
  moduleFiles: Array<{ path: string; content: string }>
): boolean {
  return moduleFiles.some(
    file =>
      !file.path.includes('__tests__') &&
      /\.(ts|tsx|js|jsx)$/.test(file.path) &&
      file.content.includes('generated/task-contract-artifacts.json')
  );
}

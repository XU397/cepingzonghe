import { describe, expect, it } from 'vitest';
import {
  assertReleaseConsistency,
  moduleConsumesRuntimeArtifacts,
  parseRegisteredSubmoduleDirs,
  ReleaseConsistencyError,
  type ReleaseModuleIdentity,
} from '../lib/releaseConsistency.ts';

/**
 * 修复轮 F1 守护测试：发布管线末尾的「浏览器资产与导出身份一致性」断言。
 * 负对照形态来自审查实证——升版后旧管线导出新 hash、资产仍固化旧 hash。
 */

const NEW_BUN: ReleaseModuleIdentity = {
  moduleId: 'g7-experiment',
  declarationVersion: '1.3.0',
  bundleHash: '8c34768bcd47cb43af5d4fbc55a1cd7e36498685bc43d68c87c972a0225e5991',
};
const OLD_BUN_HASH = '8b2572f1ecbfcba4045ca8b2ae26f1e7dc619118df5f4127de26d37683abbeaa';
const HONEY: ReleaseModuleIdentity = {
  moduleId: 'g7-honey-viscosity-experiment',
  declarationVersion: '1.4.0',
  bundleHash: 'a792b4fd9f58640f11e2ddf73c23a791d687d29f834dc27621edd79b276c9340',
};
const G4: ReleaseModuleIdentity = {
  moduleId: 'g4-experiment',
  declarationVersion: '1.2.0',
  bundleHash: '3f6c2bbab80314420157cb3b321e2f6b7848f0b1532fcd1c5f6af8d96013323c',
};

function baseInput() {
  return {
    generatedIdentities: [NEW_BUN, HONEY, G4],
    distManifestIdentities: {
      [NEW_BUN.moduleId]: { ...NEW_BUN },
      [HONEY.moduleId]: { ...HONEY },
      [G4.moduleId]: { ...G4 },
    } as Record<string, ReleaseModuleIdentity | null>,
    assetFiles: [
      { name: 'index-abc.js', content: `const a="${NEW_BUN.bundleHash}";const b="${HONEY.bundleHash}";` },
    ],
    identityRequiredModuleIds: [NEW_BUN.moduleId, HONEY.moduleId],
  };
}

describe('release consistency assertion (fix-round F1)', () => {
  it('passes when dist, runtime and browser assets all carry the current identity', () => {
    expect(() => assertReleaseConsistency(baseInput())).not.toThrow();
  });

  it('fails when browser assets still bake the pre-upgrade hash (review negative control)', () => {
    const input = baseInput();
    // 旧管线形态：资产由旧 generated 编译——旧 hash 在场、新 hash 缺席
    input.assetFiles = [
      { name: 'index-abc.js', content: `const a="${OLD_BUN_HASH}";const b="${HONEY.bundleHash}";` },
    ];
    expect(() => assertReleaseConsistency(input)).toThrow(ReleaseConsistencyError);
    try {
      assertReleaseConsistency(input);
      throw new Error('unreachable');
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      expect(message).toContain(NEW_BUN.moduleId);
      expect(message).toContain(NEW_BUN.bundleHash);
    }
  });

  it('fails when the dist definition package is missing (build wiped it and export did not refill)', () => {
    const input = baseInput();
    input.distManifestIdentities[G4.moduleId] = null;
    expect(() => assertReleaseConsistency(input)).toThrow(/package-manifest\.json 缺失/);
  });

  it('fails when dist manifest identity diverges from generated runtime identity', () => {
    const input = baseInput();
    input.distManifestIdentities[NEW_BUN.moduleId] = {
      ...NEW_BUN,
      bundleHash: OLD_BUN_HASH,
    };
    expect(() => assertReleaseConsistency(input)).toThrow(/dist 定义包身份.*不一致/);
  });

  it('does not require identity presence for modules that never consume generated at runtime', () => {
    const input = baseInput();
    input.identityRequiredModuleIds = [NEW_BUN.moduleId, HONEY.moduleId]; // g4 不消费 generated
    input.assetFiles = [{ name: 'index-abc.js', content: `x="${NEW_BUN.bundleHash}";y="${HONEY.bundleHash}"` }];
    expect(() => assertReleaseConsistency(input)).not.toThrow();
  });
});

describe('source-derived helpers', () => {
  it('parses production-registered submodule dirs from registry.ts source', () => {
    const registry = `
      const { G7ExperimentSubmodule } = await import('./g7-experiment');
      this.register(G7ExperimentSubmodule);
      const { G4ExperimentSubmodule } = await import('./g4-experiment');
      const lazy = () => import('./not-registered-style');
    `;
    const dirs = parseRegisteredSubmoduleDirs(registry);
    expect(dirs.has('g7-experiment')).toBe(true);
    expect(dirs.has('g4-experiment')).toBe(true);
    expect(dirs.has('not-registered-style')).toBe(false);
  });

  it('detects generated artifacts consumption in production files only (tests excluded)', () => {
    expect(
      moduleConsumesRuntimeArtifacts([
        { path: 'trace\\useBunTraceLogger.ts', content: "import runtimeArtifacts from '../generated/task-contract-artifacts.json';" },
      ])
    ).toBe(true);
    expect(
      moduleConsumesRuntimeArtifacts([
        { path: '__tests__\\declaration.test.ts', content: "readFile('generated/task-contract-artifacts.json')" },
        { path: 'Component.jsx', content: 'export default 1;' },
      ])
    ).toBe(false);
    expect(
      moduleConsumesRuntimeArtifacts([
        { path: 'notes.md', content: 'generated/task-contract-artifacts.json' },
      ])
    ).toBe(false);
  });
});

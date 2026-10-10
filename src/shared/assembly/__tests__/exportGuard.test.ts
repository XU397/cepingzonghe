import { describe, expect, it } from 'vitest';
import { assertExportAllowed, BASELINE_ABSENT } from '../export/exportGuard';
import type { ContractPackageManifest } from '../export/contractPackage';

/**
 * F1：导出管线不得绕过同版本漂移检查（单元级）。
 * 变异背景：scripts/export-hci-contract-package.ts 曾直接覆盖写入，
 * 同 declarationVersion 改题干后导出 exit 0 且 bundleHash 漂移。
 * 修复后：导出前对照已提交的 generated/task-contract-artifacts.json，
 * 同版本 bundleHash 变化必须非零退出。
 * 真实命令路径的正/负例在 representativeContractPackageSync.test.ts
 * （同一文件内串行执行，避免与同步断言并行读写的竞态）。
 */

const buildManifest = (overrides: Partial<ContractPackageManifest> = {}): ContractPackageManifest =>
  ({
    packageId: 'hci-declaration-contract-package',
    schemaVersion: 'hci-declaration-package/1.0',
    moduleId: 'hci-representative-page',
    moduleName: 'HCI 基础交互代表页',
    taskFamily: 'hci-representative',
    declarationVersion: '1.1.0',
    generatedBy: { repo: 'cp', generator: 'export-hci-contract-package', generatorVersion: '1.0.0' },
    source: { repo: 'cp', path: 'src/submodules/hci-representative/declaration.ts' },
    contractRefs: [],
    pageNumberBindings: [],
    artifacts: {},
    contractCopies: {},
    bundleHash: 'a'.repeat(64),
    ...overrides,
  }) as ContractPackageManifest;

describe('assertExportAllowed (unit)', () => {
  it('allows first export only via the explicit BASELINE_ABSENT sentinel (R3-1)', () => {
    expect(() => assertExportAllowed(BASELINE_ABSENT, buildManifest())).not.toThrow();
    // JSON null / undefined / 数组 / 非对象不得冒充无基线
    expect(() => assertExportAllowed(null as never, buildManifest())).toThrow(
      /不是合法对象|损坏基线/
    );
    expect(() => assertExportAllowed(undefined as never, buildManifest())).toThrow(
      /不是合法对象|损坏基线/
    );
    expect(() => assertExportAllowed([] as never, buildManifest())).toThrow(
      /不是合法对象|损坏基线/
    );
    expect(() => assertExportAllowed('baseline' as never, buildManifest())).toThrow(
      /不是合法对象|损坏基线/
    );
  });

  it('allows identical bundle hash at the same version', () => {
    const existing = { moduleId: 'hci-representative-page', declarationVersion: '1.1.0', bundleHash: 'a'.repeat(64) };
    expect(() => assertExportAllowed(existing, buildManifest())).not.toThrow();
  });

  it('rejects same-version bundle hash change', () => {
    const existing = { moduleId: 'hci-representative-page', declarationVersion: '1.1.0', bundleHash: 'a'.repeat(64) };
    const next = buildManifest({ bundleHash: 'b'.repeat(64) });
    expect(() => assertExportAllowed(existing, next)).toThrow(/同版本内容漂移/);
  });

  it('allows hash change after version bump or for a different module', () => {
    const existing = { moduleId: 'hci-representative-page', declarationVersion: '1.1.0', bundleHash: 'a'.repeat(64) };
    expect(() =>
      assertExportAllowed(existing, buildManifest({ declarationVersion: '1.2.0', bundleHash: 'b'.repeat(64) }))
    ).not.toThrow();
    expect(() =>
      assertExportAllowed(existing, buildManifest({ moduleId: 'other-module', bundleHash: 'b'.repeat(64) }))
    ).not.toThrow();
  });

  it('fails closed on malformed existing baseline instead of treating it as absent (R2-4)', () => {
    // 缺 bundleHash
    expect(() =>
      assertExportAllowed(
        { moduleId: 'hci-representative-page', declarationVersion: '1.2.0' },
        buildManifest()
      )
    ).toThrow(/不完整|损坏基线/);
    // bundleHash 非字符串
    expect(() =>
      assertExportAllowed(
        { moduleId: 'hci-representative-page', declarationVersion: '1.2.0', bundleHash: 123 },
        buildManifest()
      )
    ).toThrow(/不完整|损坏基线/);
    // 空 moduleId
    expect(() =>
      assertExportAllowed(
        { moduleId: '', declarationVersion: '1.2.0', bundleHash: 'a'.repeat(64) },
        buildManifest()
      )
    ).toThrow(/不完整|损坏基线/);
    // 空 declarationVersion
    expect(() =>
      assertExportAllowed(
        { moduleId: 'hci-representative-page', declarationVersion: '', bundleHash: 'a'.repeat(64) },
        buildManifest()
      )
    ).toThrow(/不完整|损坏基线/);
    // 对照：显式哨兵表示首次导出
    expect(() => assertExportAllowed(BASELINE_ABSENT, buildManifest())).not.toThrow();
  });
});

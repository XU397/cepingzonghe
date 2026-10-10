import type { ContractPackageManifest } from './contractPackage.ts';

/**
 * 导出漂移守卫（F1/R2-4/R3-1）：合同包发布身份不可变约束，fail-closed。
 *
 * generated/task-contract-artifacts.json 是已提交的发布身份（不可变基线）：
 * - 同 moduleId + 同 declarationVersion 下 bundleHash 发生任何变化，
 *   都意味着同版本内容漂移——必须升版 declarationVersion（必要时连同合同
 *   版本）后才允许导出，否则导出命令以非零退出拒绝；
 * - 「首次导出」只能由调用方在身份文件确定不存在（ENOENT）时传入
 *   BASELINE_ABSENT 表示；JSON null / undefined / 数组 / 非对象一律视为
 *   损坏基线拒绝（R3-1：解析结果为 null 不得冒充无基线）；
 * - 基线存在但身份字段不完整（bundleHash/moduleId/declarationVersion
 *   非非空字符串）同样拒绝。
 */

/** 唯一表示「身份文件确定不存在」（首次导出）的哨兵值 */
export const BASELINE_ABSENT: unique symbol = Symbol('hci-baseline-absent');

export interface ExistingRuntimeArtifactsIdentity {
  moduleId?: unknown;
  declarationVersion?: unknown;
  bundleHash?: unknown;
}

const isPlainObjectLike = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === 'object' && !Array.isArray(value);

export function assertExportAllowed(
  existing: ExistingRuntimeArtifactsIdentity | typeof BASELINE_ABSENT,
  next: ContractPackageManifest
): void {
  if (existing === BASELINE_ABSENT) {
    return; // 首次导出（调用方已确认身份文件 ENOENT）
  }
  if (!isPlainObjectLike(existing)) {
    throw new Error(
      `[export-hci-contract-package] 已提交的发布身份不是合法对象（null/数组/非对象均视为损坏基线，fail-closed 拒绝导出）：${JSON.stringify(
        existing
      ) ?? String(existing)}`
    );
  }
  if (
    typeof existing.bundleHash !== 'string' ||
    !existing.bundleHash ||
    typeof existing.moduleId !== 'string' ||
    !existing.moduleId ||
    typeof existing.declarationVersion !== 'string' ||
    !existing.declarationVersion
  ) {
    throw new Error(
      `[export-hci-contract-package] 已提交的发布身份不完整（bundleHash/moduleId/declarationVersion 必须为非空字符串），视为损坏基线拒绝导出（fail-closed）：${JSON.stringify(
        existing
      )}`
    );
  }
  if (existing.moduleId !== next.moduleId) {
    return; // 不同模块的发布身份，不构成漂移
  }
  if (existing.declarationVersion !== next.declarationVersion) {
    return; // 已升版，允许内容变化
  }
  if (existing.bundleHash !== next.bundleHash) {
    throw new Error(
      `[export-hci-contract-package] 同版本内容漂移被拒绝：moduleId=${next.moduleId} declarationVersion=${next.declarationVersion} 的 bundleHash 由 ${existing.bundleHash} 变为 ${next.bundleHash}。` +
        `同版本发布身份不可变；请先升版 declarationVersion（若合同语义变化还需升合同版本并更新 contractRefs/generated 副本），再重新导出。`
    );
  }
}

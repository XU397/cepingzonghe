import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { readContractTextNormalized } from '../src/shared/assembly/export/contractText.ts';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { BUILTIN_COMPONENT_DECLARATIONS } from '../src/shared/assembly/builtinComponentDeclarations.ts';
import {
  buildContractPackage,
  HCI_CONTRACT_GENERATOR_ID,
} from '../src/shared/assembly/export/contractPackage.ts';
import { assertExportAllowed, BASELINE_ABSENT } from '../src/shared/assembly/export/exportGuard.ts';
import { encodeCompositePageNum } from '../src/shared/utils/pageMapping.ts';
import { HCI_REPRESENTATIVE_TASK } from '../src/submodules/hci-representative/declaration.ts';
import { PAGE_CONFIGS } from '../src/submodules/hci-representative/mapping.ts';

/**
 * HCI 声明合同包生成命令（npm run export:hci-contract-package）。
 *
 * 从同一声明导出：组件目录、任务清单（含提交页码绑定与完整实例配置）、
 * 页面事实、field/content registry、合同文件 hash 与 bundleHash。
 * 输出：
 * - dist/hci-contract-package/<moduleId>/*.json（发布产物，gitignored）
 * - src/submodules/hci-representative/generated/*.json（运行时元数据副本，
 *   随仓提交；由 sync 测试保护防漂移）
 *
 * 发布纪律（F1）：导出前对照已提交的 generated/task-contract-artifacts.json
 * （不可变发布身份）。同 moduleId + 同 declarationVersion 下 bundleHash 变化
 * 直接非零退出拒绝；只有升版后才允许内容变化。
 *
 * 注意：`npm run build`（vite）会清空 dist/，本命令需在 build 之后重跑；
 * 输出确定性（相同声明与合同得到相同 bundleHash）。
 */

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const GENERATOR_VERSION = '1.0.0';
const CONTRACT_FILE = 'hci_common_l2_contract.v1.1.0.json';
const RUNTIME_ARTIFACTS_PATH = resolve(
  REPO_ROOT,
  'src/submodules/hci-representative/generated/task-contract-artifacts.json'
);

const digest = (value: string) => createHash('sha256').update(value, 'utf8').digest('hex');

const pageNumberBindings = HCI_REPRESENTATIVE_TASK.pages.map(page => {
  const config = PAGE_CONFIGS.find(item => item.pageId === page.pageId);
  if (!config) {
    throw new Error(`页面 ${page.pageId} 缺少 mapping 提交页码绑定`);
  }
  return {
    pageId: page.pageId,
    subPageNum: config.subPageNum,
    stepIndex: config.stepIndex,
    pageNumber: encodeCompositePageNum(config.stepIndex + 1, config.subPageNum),
  };
});

// EOL 归一化读取：CRLF 检出恢复为发布 LF 字节（HCI-CP-02），
// 已冻结发布身份在任何检出形态下可复现。
const contractText = await readContractTextNormalized(
  resolve(
    REPO_ROOT,
    'src/shared/services/submission/trace/contracts',
    CONTRACT_FILE
  )
);

const build = buildContractPackage({
  task: HCI_REPRESENTATIVE_TASK,
  components: BUILTIN_COMPONENT_DECLARATIONS,
  pageNumberBindings,
  contractFileContents: { [CONTRACT_FILE]: contractText },
  digest,
  generatorVersion: GENERATOR_VERSION,
});

// F1/R2-4/R3-1：同版本漂移守卫——对照已提交的发布身份（fail-closed）。
// 「首次导出」只能由确定不存在（ENOENT）表示；读取/解析失败、解析结果
// 为 null/数组/非对象、身份字段不完整 → 非零退出且不覆盖任何产物。
let existingBaseline: unknown = BASELINE_ABSENT;
try {
  const baselineText = await readFile(RUNTIME_ARTIFACTS_PATH, 'utf8');
  const parsed: unknown = JSON.parse(baselineText);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    console.error(
      `[export-hci-contract-package] 已提交的发布身份不是合法对象（R3-1：JSON null/数组/非对象视为损坏基线，fail-closed 不覆盖任何产物）：${RUNTIME_ARTIFACTS_PATH}`
    );
    process.exit(1);
  }
  existingBaseline = parsed;
} catch (error) {
  const code = (error as { code?: string })?.code;
  if (code !== 'ENOENT') {
    console.error(
      `[export-hci-contract-package] 已提交的发布身份文件无法读取/解析（fail-closed，不覆盖任何产物）：${RUNTIME_ARTIFACTS_PATH}\n${
        error instanceof Error ? error.message : String(error)
      }`
    );
    process.exit(1);
  }
  existingBaseline = BASELINE_ABSENT; // 确定不存在 → 首次导出
}
try {
  assertExportAllowed(existingBaseline as never, build.manifest);
} catch (error) {
  console.error(String(error instanceof Error ? error.message : error));
  process.exit(1);
}

const distDir = resolve(REPO_ROOT, 'dist/hci-contract-package', HCI_REPRESENTATIVE_TASK.moduleId);
await mkdir(distDir, { recursive: true });

// 包身份清单（消费者按 manifest 校验各文件 hash 与 bundleHash）
await writeFile(
  resolve(distDir, 'package-manifest.json'),
  `${JSON.stringify(build.manifest, null, 2)}\n`,
  'utf8'
);

const artifactEntries = Object.values(build.manifest.artifacts);
for (const meta of artifactEntries) {
  await writeFile(
    resolve(distDir, meta.fileName),
    `${JSON.stringify(build.files[meta.fileName], null, 2)}\n`,
    'utf8'
  );
}

// 合同文件随包发布（字节与 runtime 源一致）
await writeFile(resolve(distDir, CONTRACT_FILE), contractText, 'utf8');

// 运行时元数据副本（提交进仓，供 trace logger 字面量与任务校验器使用）
const runtimeArtifacts = {
  generatedBy: {
    repo: 'cp',
    generator: HCI_CONTRACT_GENERATOR_ID,
    generatorVersion: GENERATOR_VERSION,
    regeneratedByCommand: 'npm run export:hci-contract-package',
  },
  moduleId: build.manifest.moduleId,
  declarationVersion: build.manifest.declarationVersion,
  schemaVersionLiteral: 'hci-common-l2-contract-1.1.0',
  fieldRegistryVersion: (build.files['field-registry.json']).registry_version,
  fieldRegistryHash: (build.files['field-registry.json']).registry_hash,
  contentRegistryVersion: (build.files['content-registry.json']).registry_version,
  contentRegistryHash: (build.files['content-registry.json']).registry_hash,
  bundleHash: build.manifest.bundleHash,
  contractCopies: build.manifest.contractCopies,
  pageNumberBindings,
};
await mkdir(dirname(RUNTIME_ARTIFACTS_PATH), { recursive: true });
await writeFile(
  RUNTIME_ARTIFACTS_PATH,
  `${JSON.stringify(runtimeArtifacts, null, 2)}\n`,
  'utf8'
);
// 运行时 registry 副本（浏览器侧任务校验器直接消费，同源导出）
await writeFile(
  resolve(RUNTIME_ARTIFACTS_PATH, '..', 'field-registry.json'),
  `${JSON.stringify(build.files['field-registry.json'], null, 2)}\n`,
  'utf8'
);
await writeFile(
  resolve(RUNTIME_ARTIFACTS_PATH, '..', 'content-registry.json'),
  `${JSON.stringify(build.files['content-registry.json'], null, 2)}\n`,
  'utf8'
);

console.log(`[export-hci-contract-package] moduleId=${build.manifest.moduleId}`);
console.log(`[export-hci-contract-package] declarationVersion=${build.manifest.declarationVersion}`);
console.log(`[export-hci-contract-package] bundleHash=${build.manifest.bundleHash}`);
artifactEntries.forEach(meta => {
  console.log(`[export-hci-contract-package] artifact ${meta.fileName} sha256=${meta.contentHash}`);
});
console.log(`[export-hci-contract-package] contract ${CONTRACT_FILE} sha256=${build.manifest.contractCopies[CONTRACT_FILE]}`);
console.log(`[export-hci-contract-package] dist: ${distDir}`);
console.log(`[export-hci-contract-package] runtime artifacts: ${RUNTIME_ARTIFACTS_PATH}`);

import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { BUILTIN_COMPONENT_DECLARATIONS } from '../src/shared/assembly/builtinComponentDeclarations.ts';
import {
  buildContractPackage,
  HCI_CONTRACT_GENERATOR_ID,
} from '../src/shared/assembly/export/contractPackage.ts';
import { encodeCompositePageNum } from '../src/shared/utils/pageMapping.ts';
import { HCI_REPRESENTATIVE_TASK } from '../src/submodules/hci-representative/declaration.ts';
import { PAGE_CONFIGS } from '../src/submodules/hci-representative/mapping.ts';

/**
 * HCI 声明合同包生成命令（npm run export:hci-contract-package）。
 *
 * 从同一声明导出：组件目录、任务清单（含提交页码绑定）、页面事实、
 * field/content registry、合同文件 hash 与 bundleHash。
 * 输出：
 * - dist/hci-contract-package/<moduleId>/*.json（发布产物，gitignored）
 * - src/submodules/hci-representative/generated/task-contract-artifacts.json
 *   （运行时元数据副本，随仓提交；由 sync 测试保护防漂移）
 *
 * 更新是受控的：声明变更后必须重跑本命令并通过 sync 测试，
 * 而不是代码一改即自动发布。
 */

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const GENERATOR_VERSION = '1.0.0';
const CONTRACT_FILE = 'hci_common_l2_contract.v1.0.json';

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

const contractText = await readFile(
  resolve(
    REPO_ROOT,
    'src/shared/services/submission/trace/contracts',
    CONTRACT_FILE
  ),
  'utf8'
);

const build = buildContractPackage({
  task: HCI_REPRESENTATIVE_TASK,
  components: BUILTIN_COMPONENT_DECLARATIONS,
  pageNumberBindings,
  contractFileContents: { [CONTRACT_FILE]: contractText },
  digest,
  generatorVersion: GENERATOR_VERSION,
});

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
  schemaVersionLiteral: 'hci-common-l2-contract-1.0.0',
  fieldRegistryVersion: (build.files['field-registry.json']).registry_version,
  fieldRegistryHash: (build.files['field-registry.json']).registry_hash,
  contentRegistryVersion: (build.files['content-registry.json']).registry_version,
  contentRegistryHash: (build.files['content-registry.json']).registry_hash,
  bundleHash: build.manifest.bundleHash,
  contractCopies: build.manifest.contractCopies,
  pageNumberBindings,
};
const runtimeArtifactsPath = resolve(
  REPO_ROOT,
  'src/submodules/hci-representative/generated/task-contract-artifacts.json'
);
await mkdir(dirname(runtimeArtifactsPath), { recursive: true });
await writeFile(
  runtimeArtifactsPath,
  `${JSON.stringify(runtimeArtifacts, null, 2)}\n`,
  'utf8'
);
// 运行时 registry 副本（浏览器侧任务校验器直接消费，同源导出）
await writeFile(
  resolve(runtimeArtifactsPath, '..', 'field-registry.json'),
  `${JSON.stringify(build.files['field-registry.json'], null, 2)}\n`,
  'utf8'
);
await writeFile(
  resolve(runtimeArtifactsPath, '..', 'content-registry.json'),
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
console.log(`[export-hci-contract-package] runtime artifacts: ${runtimeArtifactsPath}`);

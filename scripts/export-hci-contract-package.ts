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
import { PAGE_CONFIGS as REPRESENTATIVE_PAGE_CONFIGS } from '../src/submodules/hci-representative/mapping.ts';
import { HCI_EXPERIMENT_REPRESENTATIVE_TASK } from '../src/submodules/hci-experiment-representative/declaration.ts';
import { PAGE_CONFIGS as EXPERIMENT_PAGE_CONFIGS } from '../src/submodules/hci-experiment-representative/mapping.ts';
import { HCI_TIMELINE_REPRESENTATIVE_TASK } from '../src/submodules/hci-timeline-representative/declaration.ts';
import { PAGE_CONFIGS as TIMELINE_PAGE_CONFIGS } from '../src/submodules/hci-timeline-representative/mapping.ts';
import { HCI_TICKETING_REPRESENTATIVE_TASK } from '../src/submodules/hci-ticketing-representative/declaration.ts';
import { PAGE_CONFIGS as TICKETING_PAGE_CONFIGS } from '../src/submodules/hci-ticketing-representative/mapping.ts';
import { G8_BANANA_TASK_DECLARATION, BANANA_DECLARATION_PAGE_CONFIGS } from '../src/submodules/g8-banana-browning-experiment/declaration.ts';
import { G7_HONEY_TASK_DECLARATION, HONEY_DECLARATION_PAGE_CONFIGS } from '../src/submodules/g7-honey-viscosity-experiment/declaration.ts';
import { G7_BUN_TASK_DECLARATION, G7_BUN_DECLARATION_PAGE_CONFIGS } from '../src/submodules/g7-experiment/declaration.ts';
import { G4_TASK_DECLARATION, G4_DECLARATION_PAGE_CONFIGS } from '../src/submodules/g4-experiment/declaration.ts';

/**
 * HCI 声明合同包生成命令（npm run export:hci-contract-package）。
 *
 * 从同一声明导出：组件目录、任务清单（含提交页码绑定与完整实例配置）、
 * 页面事实、field/content registry、合同文件 hash 与 bundleHash。
 * 输出（按模块，HCI-CP-02 起支持多模块）：
 * - dist/hci-contract-package/<moduleId>/*.json（发布产物，gitignored）
 * - src/submodules/<module>/generated/*.json（运行时元数据副本，
 *   随仓提交；由 sync 测试保护防漂移）
 *
 * 发布纪律（F1）：导出前对照各模块已提交的 generated/task-contract-artifacts.json
 * （不可变发布身份）。同 moduleId + 同 declarationVersion 下 bundleHash 变化
 * 直接非零退出拒绝且不覆盖任何产物；只有升版后才允许内容变化。
 *
 * HCI-CP-02 F3：两阶段导出——阶段一完成全部模块的「构建 + 基线读取 +
 * 守卫预检」，任一模块失败即非零退出且不写任何产物（杜绝部分发布：
 * 后续模块被拒时先序模块的 dist/runtime 不被改写）；阶段二统一写入。
 *
 * 注意：`npm run build`（vite）会清空 dist/，本命令需在 build 之后重跑；
 * 输出确定性（相同声明与合同得到相同 bundleHash）。合同文件以 EOL 归一化
 * （CRLF→LF）读取，保证发布身份在任意检出形态下可复现（HCI-CP-02）。
 */

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const GENERATOR_VERSION = '1.0.0';
const CONTRACT_FILE = 'hci_common_l2_contract.v1.1.0.json';

interface ModuleExportConfig {
  task: typeof HCI_REPRESENTATIVE_TASK;
  pageConfigs: Array<{ pageId: string; subPageNum: number; stepIndex: number }>;
  runtimeArtifactsPath: string;
}

const MODULE_EXPORTS: ModuleExportConfig[] = [
  {
    task: HCI_REPRESENTATIVE_TASK,
    pageConfigs: REPRESENTATIVE_PAGE_CONFIGS,
    runtimeArtifactsPath: resolve(
      REPO_ROOT,
      'src/submodules/hci-representative/generated/task-contract-artifacts.json'
    ),
  },
  {
    task: HCI_EXPERIMENT_REPRESENTATIVE_TASK,
    pageConfigs: EXPERIMENT_PAGE_CONFIGS,
    runtimeArtifactsPath: resolve(
      REPO_ROOT,
      'src/submodules/hci-experiment-representative/generated/task-contract-artifacts.json'
    ),
  },
  {
    task: HCI_TIMELINE_REPRESENTATIVE_TASK,
    pageConfigs: TIMELINE_PAGE_CONFIGS,
    runtimeArtifactsPath: resolve(
      REPO_ROOT,
      'src/submodules/hci-timeline-representative/generated/task-contract-artifacts.json'
    ),
  },
  {
    task: HCI_TICKETING_REPRESENTATIVE_TASK,
    pageConfigs: TICKETING_PAGE_CONFIGS,
    runtimeArtifactsPath: resolve(
      REPO_ROOT,
      'src/submodules/hci-ticketing-representative/generated/task-contract-artifacts.json'
    ),
  },
  {
    // HCI-CP-05：首个真实模块迁移（banana）——声明/页码绑定与
    // mapping 契约同源（BANANA_DECLARATION_PAGE_CONFIGS 从 mapping 派生）。
    task: G8_BANANA_TASK_DECLARATION,
    pageConfigs: BANANA_DECLARATION_PAGE_CONFIGS,
    runtimeArtifactsPath: resolve(
      REPO_ROOT,
      'src/submodules/g8-banana-browning-experiment/generated/task-contract-artifacts.json'
    ),
  },
  {
    // HCI-CP-06：第二个真实模块迁移（蜂蜜黏度）——声明/页码绑定与
    // mapping 契约同源（HONEY_DECLARATION_PAGE_CONFIGS 从 mapping 派生）。
    task: G7_HONEY_TASK_DECLARATION,
    pageConfigs: HONEY_DECLARATION_PAGE_CONFIGS,
    runtimeArtifactsPath: resolve(
      REPO_ROOT,
      'src/submodules/g7-honey-viscosity-experiment/generated/task-contract-artifacts.json'
    ),
  },
  {
    // HCI-CP-07：第三个真实模块迁移（蒸馒头）——声明/页码绑定与
    // mapping 契约同源（G7_BUN_DECLARATION_PAGE_CONFIGS 从 mapping 派生；
    // 13 页=1 注意事项+12 流程页，Page_18 提交页码 1.13、Flow 进度压缩 12）。
    task: G7_BUN_TASK_DECLARATION,
    pageConfigs: G7_BUN_DECLARATION_PAGE_CONFIGS,
    runtimeArtifactsPath: resolve(
      REPO_ROOT,
      'src/submodules/g7-experiment/generated/task-contract-artifacts.json'
    ),
  },
  {
    // HCI-CP-10：第四个真实模块完整导出（四年级火车购票 12 页）——页 1-6
    // （CP-08）/页 7-9（CP-09）/页 10-12（CP-10）在同一声明补齐后接入正式
    // 导出；声明/页码绑定同源（G4_DECLARATION_PAGE_CONFIGS 从 mapping
    // PAGE_CONFIGS 派生，stepIndex=模块内视图页序）。前置已处理：常量
    // import 带 .js 扩展名、对话数据纯化（dialogueMessages 不再引 JSX）。
    task: G4_TASK_DECLARATION,
    pageConfigs: G4_DECLARATION_PAGE_CONFIGS,
    runtimeArtifactsPath: resolve(
      REPO_ROOT,
      'src/submodules/g4-experiment/generated/task-contract-artifacts.json'
    ),
  },
];


const digest = (value: string) => createHash('sha256').update(value, 'utf8').digest('hex');

// EOL 归一化读取：CRLF 检出恢复为发布 LF 字节（HCI-CP-02），
// 已冻结发布身份在任何检出形态下可复现。
const contractText = await readContractTextNormalized(
  resolve(REPO_ROOT, 'src/shared/services/submission/trace/contracts', CONTRACT_FILE)
);

interface PageNumberBinding {
  pageId: string;
  subPageNum: number;
  stepIndex: number;
  pageNumber: string;
}

interface PlannedModule {
  moduleId: string;
  build: ReturnType<typeof buildContractPackage>;
  pageNumberBindings: PageNumberBinding[];
  distDir: string;
  runtimeArtifactsPath: string;
}

const plannedModules: PlannedModule[] = [];

// ---- 阶段一：构建 + 预检（零写入，fail-closed）----
for (const moduleConfig of MODULE_EXPORTS) {
  const { task, runtimeArtifactsPath } = moduleConfig;

  const pageNumberBindings: PageNumberBinding[] = task.pages.map(page => {
    const config = moduleConfig.pageConfigs.find(item => item.pageId === page.pageId);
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

  let build: ReturnType<typeof buildContractPackage>;
  try {
    build = buildContractPackage({
      task,
      components: BUILTIN_COMPONENT_DECLARATIONS,
      pageNumberBindings,
      contractFileContents: { [CONTRACT_FILE]: contractText },
      digest,
      generatorVersion: GENERATOR_VERSION,
    });
  } catch (error) {
    console.error(
      `[export-hci-contract-package] 模块 ${task.moduleId} 构建失败（声明校验/页码绑定/合同引用不合法，零写入）：\n${
        error instanceof Error ? error.message : String(error)
      }`
    );
    process.exit(1);
  }

  // F1/R2-4/R3-1：同版本漂移守卫——对照已提交的发布身份（fail-closed）。
  // 「首次导出」只能由确定不存在（ENOENT）表示；读取/解析失败、解析结果
  // 为 null/数组/非对象、身份字段不完整 → 非零退出且不覆盖任何产物。
  let existingBaseline: unknown = BASELINE_ABSENT;
  try {
    const baselineText = await readFile(runtimeArtifactsPath, 'utf8');
    const parsed: unknown = JSON.parse(baselineText);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      console.error(
        `[export-hci-contract-package] 已提交的发布身份不是合法对象（R3-1：JSON null/数组/非对象视为损坏基线，fail-closed 不覆盖任何产物）：${runtimeArtifactsPath}`
      );
      process.exit(1);
    }
    existingBaseline = parsed;
  } catch (error) {
    const code = (error as { code?: string })?.code;
    if (code !== 'ENOENT') {
      console.error(
        `[export-hci-contract-package] 已提交的发布身份文件无法读取/解析（fail-closed，不覆盖任何产物）：${runtimeArtifactsPath}\n${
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

  plannedModules.push({
    moduleId: task.moduleId,
    build,
    pageNumberBindings,
    distDir: resolve(REPO_ROOT, 'dist/hci-contract-package', task.moduleId),
    runtimeArtifactsPath,
  });
}

// ---- 阶段二：统一写入（全部模块预检通过后才开始）----
for (const { build, pageNumberBindings, distDir, runtimeArtifactsPath } of plannedModules) {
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
    fieldRegistryVersion: (build.files['field-registry.json'] as { registry_version: string })
      .registry_version,
    fieldRegistryHash: (build.files['field-registry.json'] as { registry_hash: string })
      .registry_hash,
    contentRegistryVersion: (build.files['content-registry.json'] as { registry_version: string })
      .registry_version,
    contentRegistryHash: (build.files['content-registry.json'] as { registry_hash: string })
      .registry_hash,
    bundleHash: build.manifest.bundleHash,
    contractCopies: build.manifest.contractCopies,
    pageNumberBindings,
  };
  await mkdir(dirname(runtimeArtifactsPath), { recursive: true });
  await writeFile(runtimeArtifactsPath, `${JSON.stringify(runtimeArtifacts, null, 2)}\n`, 'utf8');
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
}

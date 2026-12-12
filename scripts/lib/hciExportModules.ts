import { resolve } from 'node:path';

import { HCI_REPRESENTATIVE_TASK } from '../../src/submodules/hci-representative/declaration.ts';
import { PAGE_CONFIGS as REPRESENTATIVE_PAGE_CONFIGS } from '../../src/submodules/hci-representative/mapping.ts';
import { HCI_EXPERIMENT_REPRESENTATIVE_TASK } from '../../src/submodules/hci-experiment-representative/declaration.ts';
import { PAGE_CONFIGS as EXPERIMENT_PAGE_CONFIGS } from '../../src/submodules/hci-experiment-representative/mapping.ts';
import { HCI_TIMELINE_REPRESENTATIVE_TASK } from '../../src/submodules/hci-timeline-representative/declaration.ts';
import { PAGE_CONFIGS as TIMELINE_PAGE_CONFIGS } from '../../src/submodules/hci-timeline-representative/mapping.ts';
import { HCI_TICKETING_REPRESENTATIVE_TASK } from '../../src/submodules/hci-ticketing-representative/declaration.ts';
import { PAGE_CONFIGS as TICKETING_PAGE_CONFIGS } from '../../src/submodules/hci-ticketing-representative/mapping.ts';
import { G8_BANANA_TASK_DECLARATION, BANANA_DECLARATION_PAGE_CONFIGS } from '../../src/submodules/g8-banana-browning-experiment/declaration.ts';
import { G7_HONEY_TASK_DECLARATION, HONEY_DECLARATION_PAGE_CONFIGS } from '../../src/submodules/g7-honey-viscosity-experiment/declaration.ts';
import { G7_BUN_TASK_DECLARATION, G7_BUN_DECLARATION_PAGE_CONFIGS } from '../../src/submodules/g7-experiment/declaration.ts';
import { G4_TASK_DECLARATION, G4_DECLARATION_PAGE_CONFIGS } from '../../src/submodules/g4-experiment/declaration.ts';
import * as drone from '../../src/submodules/g8-drone-imaging/declaration.ts';
import * as mikania from '../../src/submodules/g8-mikania-experiment/declaration.ts';
import * as pvSand from '../../src/submodules/g8-pv-sand-experiment/declaration.ts';

/**
 * HCI 合同包导出模块清单（export/release 两命令共享；修复轮 F1 抽取）。
 *
 * moduleDir 同时是运行时身份目录（generated/ 所在地）与生产注册目录名。
 * moduleId 与 src/submodules 下的目录名一致（release 一致性断言依赖该映射）。
 */
export interface HciExportModuleConfig {
  task: typeof HCI_REPRESENTATIVE_TASK;
  pageConfigs: Array<{ pageId: string; subPageNum: number; stepIndex: number }>;
  moduleDir: string;
  runtimeArtifactsPath: string;
}

export function buildHciExportModules(repoRoot: string): HciExportModuleConfig[] {
  const runtimePath = (moduleDir: string) =>
    resolve(repoRoot, `src/submodules/${moduleDir}/generated/task-contract-artifacts.json`);
  return [
    {
      task: HCI_REPRESENTATIVE_TASK,
      pageConfigs: REPRESENTATIVE_PAGE_CONFIGS,
      moduleDir: 'hci-representative',
      runtimeArtifactsPath: runtimePath('hci-representative'),
    },
    {
      task: HCI_EXPERIMENT_REPRESENTATIVE_TASK,
      pageConfigs: EXPERIMENT_PAGE_CONFIGS,
      moduleDir: 'hci-experiment-representative',
      runtimeArtifactsPath: runtimePath('hci-experiment-representative'),
    },
    {
      task: HCI_TIMELINE_REPRESENTATIVE_TASK,
      pageConfigs: TIMELINE_PAGE_CONFIGS,
      moduleDir: 'hci-timeline-representative',
      runtimeArtifactsPath: runtimePath('hci-timeline-representative'),
    },
    {
      task: HCI_TICKETING_REPRESENTATIVE_TASK,
      pageConfigs: TICKETING_PAGE_CONFIGS,
      moduleDir: 'hci-ticketing-representative',
      runtimeArtifactsPath: runtimePath('hci-ticketing-representative'),
    },
    {
      // HCI-CP-05：首个真实模块迁移（banana）——声明/页码绑定与
      // mapping 契约同源（BANANA_DECLARATION_PAGE_CONFIGS 从 mapping 派生）。
      task: G8_BANANA_TASK_DECLARATION,
      pageConfigs: BANANA_DECLARATION_PAGE_CONFIGS,
      moduleDir: 'g8-banana-browning-experiment',
      runtimeArtifactsPath: runtimePath('g8-banana-browning-experiment'),
    },
    {
      // HCI-CP-06：第二个真实模块迁移（蜂蜜黏度）——声明/页码绑定与
      // mapping 契约同源（HONEY_DECLARATION_PAGE_CONFIGS 从 mapping 派生）。
      task: G7_HONEY_TASK_DECLARATION,
      pageConfigs: HONEY_DECLARATION_PAGE_CONFIGS,
      moduleDir: 'g7-honey-viscosity-experiment',
      runtimeArtifactsPath: runtimePath('g7-honey-viscosity-experiment'),
    },
    {
      // HCI-CP-07：第三个真实模块迁移（蒸馒头）——声明/页码绑定与
      // mapping 契约同源（G7_BUN_DECLARATION_PAGE_CONFIGS 从 mapping 派生；
      // 13 页=1 注意事项+12 流程页，Page_18 提交页码 1.13、Flow 进度压缩 12）。
      task: G7_BUN_TASK_DECLARATION,
      pageConfigs: G7_BUN_DECLARATION_PAGE_CONFIGS,
      moduleDir: 'g7-experiment',
      runtimeArtifactsPath: runtimePath('g7-experiment'),
    },
    {
      // HCI-CP-10：第四个真实模块完整导出（四年级火车购票 12 页）——页 1-6
      // （CP-08）/页 7-9（CP-09）/页 10-12（CP-10）在同一声明补齐后接入正式
      // 导出；声明/页码绑定同源（G4_DECLARATION_PAGE_CONFIGS 从 mapping
      // PAGE_CONFIGS 派生，stepIndex=模块内视图页序）。
      task: G4_TASK_DECLARATION,
      pageConfigs: G4_DECLARATION_PAGE_CONFIGS,
      moduleDir: 'g4-experiment',
      runtimeArtifactsPath: runtimePath('g4-experiment'),
    },
    ...[drone, mikania, pvSand].map(({ TASK_DECLARATION: task, DECLARATION_PAGE_CONFIGS: pageConfigs }) => ({
      task,
      pageConfigs,
      moduleDir: task.moduleId,
      runtimeArtifactsPath: runtimePath(task.moduleId),
    })),
  ];
}

/**
 * 7年级蒸馒头实验 - 子模块定义（HCI-CP-07 Standard 迁移）
 */

import G7BunExperiment from './Component';
import {
  getInitialPage,
  getTotalSteps,
  getNavigationMode,
  getDefaultTimers,
  getPageNumByPageId,
} from './mapping';

/**
 * G7 Experiment 子模块定义
 */
export const G7ExperimentSubmodule = {
  submoduleId: 'g7-experiment',
  displayName: '7年级蒸馒头-交互',
  version: '1.0.0',
  Component: G7BunExperiment,
  getInitialPage,
  getTotalSteps,
  getNavigationMode,
  getDefaultTimers,
  resolvePageNum: getPageNumByPageId,

  onInitialize: () => {
    console.log('[G7Experiment] 子模块初始化');
  },

  onDestroy: () => {
    console.log('[G7Experiment] 子模块销毁');
  },
};

export default G7ExperimentSubmodule;

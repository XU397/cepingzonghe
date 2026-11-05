/**
 * g4-campus-experiment（四年级校园寻踪-交互）子模块注册定义（CMI 接口）。
 */

import { G4CampusExperimentComponent } from './Component';
import {
  getDefaultTimers,
  getInitialPage,
  getNavigationMode,
  getPageNumByPageId,
  getTotalSteps,
} from './mapping';

export const G4CampusExperimentSubmodule = {
  submoduleId: 'g4-campus-experiment',
  displayName: '四年级校园寻踪-交互',
  version: '1.0.0',
  Component: G4CampusExperimentComponent,
  getInitialPage,
  getTotalSteps,
  getNavigationMode,
  getDefaultTimers,
  resolvePageNum: getPageNumByPageId,
};

export default G4CampusExperimentSubmodule;

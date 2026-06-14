import { lazy } from 'react';
import type { SubmoduleDefinition } from '@shared/types/flow';
import { getPageIdBySubPageNum, getPageConfig, PAGE_CONFIGS } from './mapping';
import type { PageId } from './mapping';

const Component = lazy(() => import('./Component'));

export const g7HoneyViscosityExperimentSubmodule: SubmoduleDefinition = {
  submoduleId: 'g7-honey-viscosity-experiment',
  displayName: '7年级蜂蜜黏度科学探究',
  version: '1.0.0',
  Component,

  getInitialPage: (subPageNum: string): string => {
    const num = parseInt(subPageNum, 10) || 1;
    return getPageIdBySubPageNum(num);
  },

  getTotalSteps: (): number => {
    return PAGE_CONFIGS.filter(config => config.stepIndex > 0).length;
  },

  getNavigationMode: (pageId: string): 'experiment' | 'questionnaire' | 'hidden' => {
    const config = getPageConfig(pageId as PageId);
    return config?.navigationMode ?? 'experiment';
  },

  getDefaultTimers: () => ({
    task: 40 * 60,
    questionnaire: 0,
  }),
};

export default g7HoneyViscosityExperimentSubmodule;

/**
 * g4-campus-experiment（四年级校园寻踪-交互）14 个逻辑页配置。
 *
 * 页码结构：subPageNum 1..14，复合页码 `<stepIndex+1>.01` ~ `<stepIndex+1>.14`
 * （stepIndex 来自 Flow 上下文，本模块在 Flow 中作为单步子模块挂载，通常为 0）。
 *
 * - `cover`（1.01）：任务封面，navigationMode='hidden'，不显示计时器与导航；
 * - `scene-01` ~ `scene-12`（1.02 ~ 1.13）与 `scene-14-ending`（1.14）：
 *   navigationMode='experiment'，右上角浮动任务计时器（1800s），无左侧导航、无外部下一步。
 */

export type PageId =
  | 'cover'
  | 'scene-01'
  | 'scene-02'
  | 'scene-03'
  | 'scene-04'
  | 'scene-05'
  | 'scene-06'
  | 'scene-07'
  | 'scene-08'
  | 'scene-09'
  | 'scene-10'
  | 'scene-11'
  | 'scene-12'
  | 'scene-14-ending';

export type NavigationMode = 'hidden' | 'experiment';

export interface LocalPageConfig {
  pageId: PageId;
  subPageNum: number;
  navigationMode: NavigationMode;
  pageDesc: string;
}

/** 任务计时器默认时长（秒）：30 分钟。 */
export const EXPERIMENT_DURATION_SECONDS = 1800;

export const MIN_PAGE = 1;
export const MAX_PAGE = 14;
export const DEFAULT_PAGE_ID: PageId = 'cover';
export const VISIBLE_PAGE_COUNT = MAX_PAGE;

export const PAGE_CONFIGS: LocalPageConfig[] = [
  { pageId: 'cover', subPageNum: 1, navigationMode: 'hidden', pageDesc: '任务封面' },
  { pageId: 'scene-01', subPageNum: 2, navigationMode: 'experiment', pageDesc: '场景1：校门口三人会合' },
  { pageId: 'scene-02', subPageNum: 3, navigationMode: 'experiment', pageDesc: '场景2：两张资料卡' },
  { pageId: 'scene-03', subPageNum: 4, navigationMode: 'experiment', pageDesc: '场景3：一起整理资料' },
  { pageId: 'scene-04', subPageNum: 5, navigationMode: 'experiment', pageDesc: '场景4：大家的理解不一样' },
  { pageId: 'scene-05', subPageNum: 6, navigationMode: 'experiment', pageDesc: '场景5：对照地图回应小明' },
  { pageId: 'scene-06', subPageNum: 7, navigationMode: 'experiment', pageDesc: '场景6：推理信件的位置' },
  { pageId: 'scene-07', subPageNum: 8, navigationMode: 'experiment', pageDesc: '场景7：比较寻信路线' },
  { pageId: 'scene-08', subPageNum: 9, navigationMode: 'experiment', pageDesc: '场景8：一起商量路线' },
  { pageId: 'scene-09', subPageNum: 10, navigationMode: 'experiment', pageDesc: '场景9：提前想好怎么办' },
  { pageId: 'scene-10', subPageNum: 11, navigationMode: 'experiment', pageDesc: '场景10：面对新的路线建议' },
  { pageId: 'scene-11', subPageNum: 12, navigationMode: 'experiment', pageDesc: '场景11：审核路线备忘录' },
  { pageId: 'scene-12', subPageNum: 13, navigationMode: 'experiment', pageDesc: '场景12：出发前分好工' },
  { pageId: 'scene-14-ending', subPageNum: 14, navigationMode: 'experiment', pageDesc: '尾声：时光里的来信' },
];

export const PAGE_CONFIG_MAP: Record<number, LocalPageConfig | undefined> = Object.fromEntries(
  PAGE_CONFIGS.map(config => [config.subPageNum, config]),
);

export const PAGE_ID_MAP: Record<string, LocalPageConfig | undefined> = Object.fromEntries(
  PAGE_CONFIGS.map(config => [config.pageId, config]),
);

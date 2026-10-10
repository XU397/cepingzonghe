/**
 * 时间线代表页 mapping：提交页码绑定与页面描述。
 * 稳定逻辑页 ID（hci_timeline_plan_page）与提交页码（1.01）是不同概念。
 */
export interface TimelinePageConfig {
  pageId: string;
  subPageNum: number;
  stepIndex: number;
  pageDesc: string;
}

export const PAGE_CONFIGS: TimelinePageConfig[] = [
  {
    pageId: 'hci_timeline_plan_page',
    subPageNum: 1,
    stepIndex: 0,
    pageDesc: '时间线方案代表页',
  },
];

export const PAGE_DESC_MAP: Record<string, string> = PAGE_CONFIGS.reduce<
  Record<string, string>
>((acc, config) => {
  acc[config.pageId] = config.pageDesc;
  return acc;
}, {});

export function getSubPageNumByPageId(pageId: string): number {
  const config = PAGE_CONFIGS.find(item => item.pageId === pageId);
  if (!config) {
    throw new Error(`[hci-timeline-representative] 页面 ${pageId} 缺少 mapping 绑定`);
  }
  return config.subPageNum;
}

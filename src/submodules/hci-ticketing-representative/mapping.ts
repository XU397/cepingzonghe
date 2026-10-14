/**
 * 购票代表页 mapping：提交页码绑定与页面描述。
 * 稳定逻辑页 ID（hci_ticketing_page）与提交页码（1.01）是不同概念。
 */
export interface TicketingPageConfig {
  pageId: string;
  subPageNum: number;
  stepIndex: number;
  pageDesc: string;
}

export const PAGE_CONFIGS: TicketingPageConfig[] = [
  {
    pageId: 'hci_ticketing_page',
    subPageNum: 1,
    stepIndex: 0,
    pageDesc: '火车购票代表页',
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
    throw new Error(`[hci-ticketing-representative] 页面 ${pageId} 缺少 mapping 绑定`);
  }
  return config.subPageNum;
}

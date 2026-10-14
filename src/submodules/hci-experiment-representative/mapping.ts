/**
 * 实验代表页 mapping：提交页码绑定与页面描述。
 * 稳定逻辑页 ID（hci_exp_simulation_page）与提交页码（1.01）是不同概念。
 */
export interface ExperimentPageConfig {
  pageId: string;
  subPageNum: number;
  stepIndex: number;
  pageDesc: string;
}

export const PAGE_CONFIGS: ExperimentPageConfig[] = [
  {
    pageId: 'hci_exp_simulation_page',
    subPageNum: 1,
    stepIndex: 0,
    pageDesc: '共享实验流程代表页',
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
    throw new Error(`[hci-experiment-representative] 页面 ${pageId} 缺少 mapping 绑定`);
  }
  return config.subPageNum;
}

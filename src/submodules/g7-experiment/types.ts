/**
 * g7-experiment（7 年级蒸馒头）模块类型（HCI-CP-07）。
 *
 * 形态承接 g7-honey-viscosity-experiment（HCI-CP-06）与
 * g8-banana-browning-experiment（HCI-CP-05）的迁移先例。
 */

export interface OperationLog {
  code?: number;
  targetElement: string;
  eventType: string;
  value: unknown;
  time: string;
  pageId?: string;
}

export interface AnswerEntry {
  code?: number;
  targetElement: string;
  value: unknown;
}

export interface PageAnswerMeta {
  value: unknown;
  lastModified: string;
  isValid: boolean;
}

export type AnswerDraft = {
  pageAnswers: Record<string, Record<string, PageAnswerMeta>>;
  metadata: {
    submoduleId: string;
    version: string;
    createdAt: string;
    lastSavedAt: string;
    totalPages: number;
    completedPages: string[];
  };
};

export interface FlowContextData {
  flowId: string;
  submoduleId: string;
  stepIndex: number;
  moduleName?: string;
  pageId?: string;
}

export interface SubmoduleProps {
  userContext?: unknown;
  initialPageId?: string;
  options?: { timers?: { task?: number; questionnaire?: number } } & Record<string, unknown>;
  flowContext?: {
    flowId: string;
    submoduleId: string;
    stepIndex: number;
    moduleName?: string;
    onComplete?: () => void;
    onTimeout?: () => void;
    updateModuleProgress?: (subPageNum: string) => void;
  } | null;
}

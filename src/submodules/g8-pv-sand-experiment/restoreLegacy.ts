import { TASK_DECLARATION } from './declaration';
import { ANSWER_KEY_TO_QUESTION, INTERNAL_TO_STANDARD_KEY, resolveOptionId } from './mapping';
import type { AnswerDraft } from './types';

// 旧实验键没有页码，教程完成标记也可能来自 0 厘米。二者都不能证明本页已测量。
export function restoreLegacy(pageId: string): Record<string, unknown> {
  const restored: Record<string, unknown> = {};
  try {
    const saved = localStorage.getItem('module.g8-pv-sand-experiment.answers');
    if (!saved) return restored;
    const draft = JSON.parse(saved) as Partial<AnswerDraft>;
    const page = TASK_DECLARATION.pages.find(item => item.pageId === pageId);
    const answers: Record<string, unknown> = { ...draft.experimentAnswers, ...draft.experimentAnswers?.conclusionAnswers };
    for (const { instanceId, componentId } of page?.instances ?? []) {
      const value = draft.pageAnswers?.[pageId]?.[instanceId]?.value ?? answers[instanceId];
      if (typeof value !== 'string') continue;
      if (componentId === 'hci.text.input') restored[instanceId] = value;
      if (componentId !== 'hci.choice.single') continue;
      const question = ANSWER_KEY_TO_QUESTION[INTERNAL_TO_STANDARD_KEY[instanceId]];
      const id = resolveOptionId(question, value);
      if (id) restored[instanceId] = id;
    }
  } catch {
    // 损坏或不可用的旧存储不应阻断答题。
    return {};
  }
  return restored;
}

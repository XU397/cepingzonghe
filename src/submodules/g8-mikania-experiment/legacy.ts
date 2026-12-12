import type { ExperimentSnapshot, ShortRun } from '@shared/shortInquiry/types';
import { TASK_DECLARATION } from './declaration';
import { germination } from './model';
import { PAGE_QUESTIONS, type PageId } from './mapping';
import { CONCENTRATION_OPTIONS } from './utils/experimentData';

export const STORAGE_KEYS = {
  answers: 'module.g8-mikania-experiment.answers',
  experimentState: 'module.g8-mikania-experiment.experimentState',
  noticeConfirmed: 'module.g8-mikania-experiment.noticeConfirmed',
};

export function clearModuleStorage() {
  try {
    Object.values(STORAGE_KEYS).forEach(key => localStorage.removeItem(key));
  } catch {
    // Storage may be unavailable in a restricted browser.
  }
}

function read(key: keyof typeof STORAGE_KEYS): unknown {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEYS[key]) ?? 'null');
  } catch {
    return null;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function settings(record: Record<string, unknown>) {
  const concentration = CONCENTRATION_OPTIONS.find(
    c => c.label === record.concentration || c.value === record.concentration
  )?.value;
  const days = record.days;
  if (typeof concentration !== 'number' || typeof days !== 'number') return null;
  return germination.canRun({ concentration, days }) ? { concentration, days } : null;
}

function observation(stepIndex: number, practice: boolean): ExperimentSnapshot | null {
  const saved = read('experimentState');
  if (!isRecord(saved)) return null;
  const runs: ShortRun[] = [];
  for (const item of Array.isArray(saved.history) ? saved.history : []) {
    if (!isRecord(item)) continue;
    const params = settings(item);
    if (!params || typeof item.timestamp !== 'string' || !item.timestamp.trim()) continue;
    const result = germination.compute(params);
    if (item.germinationRate !== result.germinationRate) continue;
    const runIndex = runs.length + 1;
    runs.push({
      params,
      result,
      timestamp: item.timestamp,
      expRunId: `legacy-mikania-${stepIndex}-${runIndex}`,
      runIndex,
    });
  }
  const last = runs.at(-1);
  const params = settings(saved) ?? last?.params;
  if (!params) return null;
  const current =
    last &&
    last.params.days === params.days &&
    last.params.concentration === params.concentration &&
    saved.currentResult === last.result.germinationRate
      ? last
      : null;
  // The old shared history has no page identity. Pages 5/6 only inherit the observation.
  return { params, current, runs: practice ? runs : [], resetCount: 0, busy: false };
}

export function restoreLegacy(pageId: string, stepIndex: number): Record<string, unknown> {
  const page = TASK_DECLARATION.pages.find(p => p.pageId === pageId);
  if (!page) return {};
  const values: Record<string, unknown> = {};
  const answers = read('answers');
  const keys = PAGE_QUESTIONS[pageId as PageId];
  let answerIndex = 0;
  for (const instance of page.instances) {
    const { instanceId, componentId, options } = instance;
    if (componentId === 'hci.content.block') continue;
    if (componentId === 'hci.choice.multi') {
      if (read('noticeConfirmed') === true) values[instanceId] = ['read'];
    } else if (instance.experimentModel) {
      const snapshot = observation(stepIndex, !!instance.required);
      if (snapshot) values[instanceId] = snapshot;
    } else if (isRecord(answers)) {
      const answer = answers[keys[answerIndex++]];
      if (typeof answer !== 'string') continue;
      if (componentId === 'hci.text.input') values[instanceId] = answer;
      else {
        const selected = options?.find(({ optionId, label }) =>
          [optionId, label, `${optionId}. ${label}`].includes(answer.trim())
        );
        if (selected) values[instanceId] = selected.optionId;
      }
    }
  }
  return values;
}

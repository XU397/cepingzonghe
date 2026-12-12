import { encodeCompositePageNum } from '@shared/utils/pageMapping';
import type { ExperimentSnapshot, ShortRun } from '@shared/shortInquiry/types';
import { QUESTION_OPTIONS_MAP } from './mapping';
import { droneModel } from './model';

export const STORAGE_KEYS = {
  ANSWERS: 'module.g8-drone-imaging.answers',
  EXPERIMENT_HISTORY: 'module.g8-drone-imaging.experimentHistory',
  LAST_PAGE_ID: 'module.g8-drone-imaging.lastPageId',
} as const;

export const getPagePrefix = (subPageNum: number, stepIndex: number) =>
  `P${encodeCompositePageNum(stepIndex + 1, subPageNum)}_`;

export const oldSuffixes = {
  confirmRead: 'P1_确认阅读',
  controlVariableReason: 'P3_控制变量理由',
  minGsdFocal: 'P5_最小GSD焦距',
  gsdTrend: 'P6_GSD变化趋势',
  priorityFactor: 'P7_优先调整因素',
  priorityReason: 'P7_理由说明',
} as const;

export const buildQuestionIdMap = (stepIndex: number) => {
  const id = (old: string) => {
    const split = old.indexOf('_');
    return getPagePrefix(Number(old.slice(1, split)), stepIndex) + old.slice(split + 1);
  };
  return {
    confirmRead: id(oldSuffixes.confirmRead),
    controlVariableReason: id(oldSuffixes.controlVariableReason),
    minGsdFocal: id(oldSuffixes.minGsdFocal),
    gsdTrend: id(oldSuffixes.gsdTrend),
    priorityFactor: id(oldSuffixes.priorityFactor),
    priorityReason: id(oldSuffixes.priorityReason),
    experimentCaptures: 'experiment_captures',
  };
};

// The old mapping reversed A/B for Q3 and used another Q4. Bare letters are ambiguous.
export function legacyChoice(key: string, raw?: string) {
  const value = raw?.trim();
  return Object.entries(QUESTION_OPTIONS_MAP[key]).find(
    ([id, label]) =>
      value === label ||
      value === `${id}. ${label}` ||
      ((key === 'minGsdFocal' || (key === 'gsdTrend' && id === 'C')) && value === id)
  )?.[0];
}

function recoverPhotos(pageId: string): ExperimentSnapshot | undefined {
  if (localStorage.getItem(STORAGE_KEYS.LAST_PAGE_ID) !== pageId) return;
  const records = JSON.parse(localStorage.getItem(STORAGE_KEYS.EXPERIMENT_HISTORY) ?? 'null');
  if (!Array.isArray(records)) return;
  const runs: ShortRun[] = [];
  for (const record of records) {
    if (!record || typeof record.timestamp !== 'string' || !record.timestamp.trim()) continue;
    const params = { height: record.height, focalLength: record.focalLength };
    if (!droneModel.canRun(params)) continue;
    const result = droneModel.compute(params);
    if (result.gsd !== record.gsd) continue;
    const runIndex = runs.length + 1;
    runs.push({
      params,
      result,
      timestamp: record.timestamp,
      expRunId: 'legacy-' + runIndex,
      runIndex,
    });
  }
  const current = runs.at(-1);
  if (!current) return;
  return {
    params: { ...current.params },
    current,
    runs: pageId === 'experiment_free' ? runs : [],
    resetCount: 0,
    busy: false,
  };
}

// Called after the common runtime verifies the owner of the legacy storage.
export function restoreLegacy(pageId: string, stepIndex: number): Record<string, unknown> {
  const restored: Record<string, unknown> = {};
  try {
    const experiment = {
      experiment_free: 'freeCapture',
      focal_analysis: 'focalCapture',
      height_analysis: 'heightCapture',
    }[pageId];
    if (experiment) {
      const snapshot = recoverPhotos(pageId);
      if (snapshot) restored[experiment] = snapshot;
    }
  } catch {
    /* Invalid storage must not prevent independent answer recovery. */
  }
  try {
    const answers = JSON.parse(localStorage.getItem(STORAGE_KEYS.ANSWERS) ?? '{}');
    const ids = buildQuestionIdMap(stepIndex);
    function read(key: keyof typeof oldSuffixes) {
      const item = answers?.[ids[key]] ?? answers?.[oldSuffixes[key]];
      const value = typeof item === 'string' ? item : item?.value;
      return typeof value === 'string' ? value : '';
    }
    if (pageId === 'cover' && read('confirmRead') === '已确认') restored.confirmRead = ['read'];
    if (pageId === 'hypothesis' && read('controlVariableReason'))
      restored.controlVariableReason = read('controlVariableReason');
    if (pageId === 'focal_analysis' || pageId === 'height_analysis') {
      const key = pageId === 'focal_analysis' ? 'minGsdFocal' : 'gsdTrend';
      const selected = legacyChoice(key, read(key));
      if (selected) restored[key] = selected;
    }
    if (pageId === 'conclusion') {
      const saved = read('priorityFactor');
      const selected = legacyChoice('priorityFactor', saved);
      if (selected) restored.samePattern = selected;
      if ((!saved || selected) && read('priorityReason'))
        restored.patternReason = read('priorityReason');
    }
  } catch {
    /* Storage can be unavailable in a restricted browser. */
  }
  return restored;
}

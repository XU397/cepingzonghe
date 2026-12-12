import type { PageDeclaration } from '../assembly/types';
import type { TraceOperationDraft } from '../services/submission/trace';
import type { AnswerEntry } from '../services/submission/submoduleAdapter/types';
import { ownsLegacyDraft, type StudentIdentity } from './legacyOwner';
import type { ShortInquiryProps, ExperimentSnapshot, ShortRun, ShortExperiment } from './types';

export interface Draft {
  values: Record<string, unknown>;
  events: TraceOperationDraft[];
  startedAt: number;
  timeout?: { timeoutAt: number; answers: AnswerEntry[]; missingFields: string[] };
}

export function studentOf({ userContext }: ShortInquiryProps): StudentIdentity {
  const flat = userContext as unknown as Partial<StudentIdentity>;
  const user = flat?.batchCode && flat.examNo ? flat : userContext?.user;
  return { batchCode: user?.batchCode ?? '', examNo: user?.examNo ?? '' };
}

export function draftScope(props: ShortInquiryProps) {
  const { task, flowContext, artifacts } = props;
  const student = studentOf(props);
  const scope = JSON.stringify([
    student.batchCode,
    student.examNo,
    flowContext?.flowId,
    flowContext?.stepIndex,
    artifacts.fieldRegistryHash,
    artifacts.contentRegistryHash,
  ]);
  return `module.${task.declaration.moduleId}.shortInquiry.${scope}`;
}

function restoreObservation(model: ShortExperiment, value: ExperimentSnapshot) {
  const valid = (run: ShortRun) =>
    run?.params &&
    model.canRun(run.params) &&
    run.result &&
    Object.values(run.result).every(Number.isFinite) &&
    typeof run.timestamp === 'string' &&
    typeof run.expRunId === 'string';
  const params = Object.fromEntries(
    model.parameters.map(({ id, values, initial }) => {
      const setting = value.params?.[id];
      return [id, values.includes(setting) ? setting : initial];
    })
  );
  const current =
    value.current &&
    valid(value.current) &&
    model.parameters.every(({ id }) => value.current?.params[id] === params[id])
      ? value.current
      : null;
  return {
    params,
    current,
    runs: value.runs.filter(valid),
    busy: false,
    resetCount: Number.isInteger(value.resetCount) ? value.resetCount : 0,
  };
}

export function openDraft(
  props: ShortInquiryProps,
  page: PageDeclaration,
  carry?: ExperimentSnapshot
) {
  const { task, flowContext } = props;
  const student = studentOf(props);
  const moduleId = task.declaration.moduleId;
  const key = student.batchCode && student.examNo ? `${draftScope(props)}.${page.pageId}` : null;
  const fresh: Draft = { values: {}, events: [], startedAt: Date.now() };
  const panel = page.instances.find(i => i.componentId === 'hci.experiment.simulation');
  const read = (): Draft => {
    if (!key) return fresh;
    try {
      const stored = sessionStorage.getItem(key);
      if (stored) {
        const draft: Draft = JSON.parse(stored);
        if (
          draft &&
          typeof draft.values === 'object' &&
          draft.values &&
          Array.isArray(draft.events) &&
          draft.events.every(event => event?.value?.page_id === page.pageId) &&
          Number.isFinite(draft.startedAt)
        )
          return draft;
      } else if (
        task.restoreLegacy &&
        props.initialPageId === page.pageId &&
        ownsLegacyDraft(moduleId, student, flowContext) &&
        !sessionStorage.getItem(key + '.submitted')
      ) {
        fresh.values = task.restoreLegacy(page.pageId, flowContext?.stepIndex ?? 0);
        if (panel) {
          // The historical adapters read module-wide records without per-run
          // page identity. They can supply an observation, never this page's runs.
          const old = fresh.values[panel.instanceId] as ExperimentSnapshot | undefined;
          if (old && task.experiment.carryObservation) {
            fresh.values[panel.instanceId] = { ...old, runs: [], resetCount: 0, busy: false };
          } else delete fresh.values[panel.instanceId];
        }
      }
    } catch {
      console.warn('[ShortInquiry] 草稿损坏或存储不可用，本页重新作答。');
    }
    return fresh;
  };

  const initial = read();
  if (panel) {
    const value = (initial.values[panel.instanceId] as ExperimentSnapshot | undefined) ?? carry;
    // A reload cancels an unfinished run. Only completed runs survive.
    if (value && Array.isArray(value.runs))
      initial.values[panel.instanceId] = restoreObservation(task.experiment, value);
    else delete initial.values[panel.instanceId];
  }

  // Once the timeout wins, pagehide and delayed collector effects must not
  // overwrite the frozen answers with an editable draft.
  let writable = !initial.timeout;
  return {
    initial,
    panelId: panel?.instanceId,
    save(values: Draft['values'], events: Draft['events'], timeout?: Draft['timeout']) {
      if (!key || !writable) return;
      if (timeout) writable = false;
      try {
        sessionStorage.setItem(
          key,
          JSON.stringify({ startedAt: initial.startedAt, values, events, timeout })
        );
      } catch {
        console.warn('[ShortInquiry] 无法暂存本页，仍可继续作答和提交。');
      }
    },
    finish() {
      writable = false;
      if (!key) return;
      try {
        sessionStorage.removeItem(key);
        if (task.restoreLegacy) sessionStorage.setItem(key + '.submitted', '1');
      } catch {
        console.warn('[ShortInquiry] 已提交，清理本页草稿失败。');
      }
    },
  };
}

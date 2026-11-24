import { endpoints, isSessionExpiredError, SessionExpiredError } from '@shared/services/api';

export const COMPLETION_PROGRESS_PAGE_NUM = '999';
const MAX_QUEUED_PROGRESS = 50;

const isCompletion = entry => String(entry.modulePageNum) === COMPLETION_PROGRESS_PAGE_NUM;
const sameStudent = (entry, { examNo, batchCode }) =>
  String(entry.examNo) === String(examNo) && String(entry.batchCode) === String(batchCode);
const queueKey = flowId => `flow.${flowId}.progressQueue`;

function trimQueue(queue) {
  const ordinaryCount = queue.filter(entry => !isCompletion(entry)).length;
  let discard = Math.min(ordinaryCount, Math.max(0, queue.length - MAX_QUEUED_PROGRESS));
  return queue.filter(entry => {
    if (discard === 0 || isCompletion(entry)) return true;
    discard -= 1;
    return false;
  });
}

export function createFlowProgressWriter({ storage, postProgress }) {
  const active = new Map();
  const completed = new Set();
  const unsavedQueues = new Map();
  const studentKey = ({ flowId, examNo, batchCode }) =>
    JSON.stringify([flowId, String(examNo), String(batchCode)]);

  function loadQueue(flowId) {
    if (unsavedQueues.has(flowId)) return unsavedQueues.get(flowId);
    try {
      const queue = JSON.parse(storage.getItem(queueKey(flowId)));
      return Array.isArray(queue) ? queue.filter(entry => entry && typeof entry === 'object') : [];
    } catch {
      return [];
    }
  }

  function saveQueue(flowId, queue) {
    const trimmed = trimQueue(queue);
    try {
      storage.setItem(queueKey(flowId), JSON.stringify(trimmed));
      unsavedQueues.delete(flowId);
    } catch {
      unsavedQueues.set(flowId, trimmed);
    }
  }

  function retry(identity, onError) {
    const { flowId } = identity;
    const key = studentKey(identity);
    if (active.has(key)) return active.get(key);

    async function drain() {
      // Register the drain before any send or error callback can enqueue more work.
      await Promise.resolve();
      try {
        for (;;) {
          const queue = loadQueue(flowId);
          const pending = queue.filter(entry => sameStudent(entry, identity));
          const completion = pending.find(isCompletion);
          const next = completion ?? pending[0];
          if (!next) return;

          if (completion && pending.length > 1) {
            saveQueue(flowId, queue.filter(entry => !sameStudent(entry, identity) || entry === completion));
          }

          try {
            await postProgress(flowId, next);
          } catch (error) {
            const latest = loadQueue(flowId);
            const completionPending = latest.some(entry => sameStudent(entry, identity) && isCompletion(entry));
            if (isSessionExpiredError(error)) {
              // Replay a pending completion only when this student has an active session again.
              saveQueue(flowId, latest.filter(entry => !sameStudent(entry, identity) || isCompletion(entry)));
            }
            onError(error);
            if (isSessionExpiredError(error) || isCompletion(next) || !completionPending) return;
            // Completion supersedes an ordinary write which just failed in flight.
            continue;
          }

          const latest = loadQueue(flowId);
          if (completion) {
            completed.add(key);
            saveQueue(flowId, latest.filter(entry => !sameStudent(entry, identity)));
          } else {
            // Reload after the request so this acknowledgement cannot erase later enqueues.
            const serialized = JSON.stringify(next);
            const sentIndex = latest.findIndex(entry => JSON.stringify(entry) === serialized);
            if (sentIndex >= 0) {
              saveQueue(flowId, latest.filter((_, index) => index !== sentIndex));
            }
          }
        }
      } finally {
        active.delete(key);
      }
    }

    const task = drain();
    active.set(key, task);
    return task;
  }

  function enqueue(payload, onError) {
    const { flowId } = payload;
    if (completed.has(studentKey(payload))) return Promise.resolve();

    const queue = loadQueue(flowId);
    const hasCompletion = queue.some(entry => sameStudent(entry, payload) && isCompletion(entry));
    if (!hasCompletion) {
      const pending = isCompletion(payload) ? queue.filter(entry => !sameStudent(entry, payload)) : queue;
      saveQueue(flowId, [...pending, payload]);
    }
    return retry(payload, onError);
  }

  return { enqueue, retry };
}

async function postFlowProgress(flowId, payload) {
  const url = (import.meta.env.VITE_API_BASE_URL || '') + endpoints.flow.updateProgress(flowId);
  const response = await fetch(url, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (response.status === 401) throw new SessionExpiredError();
  if (!response.ok) throw new Error(`Flow progress request failed with HTTP ${response.status}`);

  const result = await response.json();
  if (Number(result?.code) === 401) throw new SessionExpiredError();
  if (Number(result?.code) !== 200) throw new Error(`Flow progress request rejected (${result?.code ?? 'missing code'})`);
}

export const flowProgressWriter = createFlowProgressWriter({
  storage: {
    getItem: key => localStorage.getItem(key),
    setItem: (key, value) => localStorage.setItem(key, value),
  },
  postProgress: postFlowProgress,
});

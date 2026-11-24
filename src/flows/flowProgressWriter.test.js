import { describe, expect, it, vi } from 'vitest';
import { SessionExpiredError } from '@shared/services/api';
import { createFlowProgressWriter } from './flowProgressWriter';

const savedKey = 'flow.assessment.progressQueue';
const student = { flowId: 'assessment', batchCode: 'B01', examNo: 'E01' };
const progress = (modulePageNum, identity = student) => ({ ...identity, stepIndex: 0, modulePageNum });
const completion = { ...progress('999'), completed: true };

function setup(initial = [], postProgress = vi.fn().mockResolvedValue(undefined)) {
  const data = new Map([[savedKey, JSON.stringify(initial)]]);
  const storage = { getItem: key => data.get(key), setItem: (key, value) => data.set(key, value) };
  const onError = vi.fn();
  return {
    writer: createFlowProgressWriter({ storage, postProgress }),
    storage,
    postProgress,
    onError,
    read: () => JSON.parse(data.get(savedKey)),
  };
}

describe('Flow progress writer', () => {
  it('acknowledges only the sent item and preserves newer and other students’ writes', async () => {
    const prior = progress('5');
    const next = progress('6');
    const other = progress('4', { ...student, examNo: 'E02' });
    const response = Promise.withResolvers();
    const post = vi.fn().mockReturnValueOnce(response.promise).mockRejectedValueOnce(new Error('offline'));
    const { writer, onError, read } = setup([prior, other], post);

    const flush = writer.retry(student, onError);
    await Promise.resolve();
    const enqueue = writer.enqueue(next, onError);
    expect(post.mock.calls).toEqual([['assessment', prior]]);
    expect(read()).toEqual([prior, other, next]);

    response.resolve();
    await Promise.all([flush, enqueue]);
    expect(post.mock.calls).toEqual([['assessment', prior], ['assessment', next]]);
    expect(read()).toEqual([other, next]);
  });

  it.each(['accepted', 'failed'])('sends completion after an in-flight page is %s and discards stale page writes', async outcome => {
    const current = progress('5');
    const response = Promise.withResolvers();
    const post = vi.fn().mockReturnValueOnce(response.promise).mockResolvedValueOnce(undefined);
    const { writer, onError, read } = setup([], post);

    const sent = writer.enqueue(current, onError);
    await Promise.resolve();
    void writer.enqueue(progress('6'), onError);
    const finished = writer.enqueue(completion, onError);
    void writer.enqueue(progress('7'), onError);
    expect(read()).toEqual([completion]);
    expect(post.mock.calls).toEqual([['assessment', current]]);

    if (outcome === 'accepted') response.resolve();
    else response.reject(new Error('offline'));
    await Promise.all([sent, finished]);
    await writer.enqueue(progress('8'), onError);
    expect(post.mock.calls).toEqual([['assessment', current], ['assessment', completion]]);
    expect(read()).toEqual([]);
  });

  it('retries a persisted completion ahead of stale pages after remounting', async () => {
    const other = progress('4', { ...student, batchCode: 'B02' });
    const post = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(undefined);
    const { writer, storage, onError, read } = setup([progress('4'), completion, other], post);

    await writer.retry(student, onError);
    expect(read()).toEqual([completion, other]);
    const restored = createFlowProgressWriter({ storage, postProgress: post });
    await restored.retry(student, onError);
    expect(post.mock.calls).toEqual([['assessment', completion], ['assessment', completion]]);
    expect(read()).toEqual([other]);
  });

  it('clears ordinary writes for the expired identity and retains its pending completion', async () => {
    const other = progress('3', { ...student, examNo: 'E02' });
    const response = Promise.withResolvers();
    const post = vi.fn().mockReturnValueOnce(response.promise);
    const { writer, onError, read } = setup([other, progress('4')], post);

    const send = writer.retry(student, onError);
    await Promise.resolve();
    void writer.enqueue(completion, onError);
    const error = new SessionExpiredError();
    response.reject(error);
    await send;

    expect(onError).toHaveBeenCalledExactlyOnceWith(error);
    expect(post).toHaveBeenCalledTimes(1);
    expect(read()).toEqual([other, completion]);
  });
});

import { beforeEach, describe, expect, it } from 'vitest';
import { ownsLegacyDraft } from './legacyOwner';

const moduleId = 'g8-drone-imaging';
const student = { batchCode: 'batch', examNo: 'one' };
const flow = { flowId: 'abc', stepIndex: 2, submoduleId: moduleId };
const proof = { moduleId, ...student, flowId: flow.flowId, stepIndex: flow.stepIndex };
const key = `module.${moduleId}.shortInquiry.legacyOwner`;
const oldAnswersKey = `module.${moduleId}.answers`;

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem(oldAnswersKey, '{"old":"保留原文"}');
});

describe('旧草稿归属须同时匹配考生、批次、模块、测评流程与步骤', () => {
  it('同机全局账号即使全部一致也不能认领旧键，无归属时原文保持不变', () => {
    localStorage.setItem('core.batchCode', 'batch');
    localStorage.setItem('core.examNo', 'one');
    localStorage.setItem('examNo', 'one');
    localStorage.setItem('batchCode', 'batch');
    expect(ownsLegacyDraft(moduleId, student, flow)).toBe(false);
    expect(localStorage.getItem(oldAnswersKey)).toBe('{"old":"保留原文"}');
    expect(localStorage.getItem(key)).toBeNull();
  });

  it.each(['unknown', '["batch","one"]', JSON.stringify(student), 'invalid'])(
    '缺失或损坏的旧标记 %s 不自动修补',
    oldMarker => {
      localStorage.setItem(key, oldMarker);
      expect(ownsLegacyDraft(moduleId, student, flow)).toBe(false);
      expect(localStorage.getItem(key)).toBe(oldMarker);
    }
  );

  it('只读取已有完整归属证据，跨考生、批次、流程、步骤和模块均拒绝', () => {
    localStorage.setItem(key, JSON.stringify(proof));
    expect(ownsLegacyDraft(moduleId, student, flow)).toBe(true);
    expect(ownsLegacyDraft(moduleId, { ...student, examNo: 'two' }, flow)).toBe(false);
    expect(ownsLegacyDraft(moduleId, { ...student, batchCode: 'other' }, flow)).toBe(false);
    expect(ownsLegacyDraft(moduleId, student, { ...flow, flowId: 'other' })).toBe(false);
    expect(ownsLegacyDraft(moduleId, student, { ...flow, stepIndex: 1 })).toBe(false);
    expect(ownsLegacyDraft(moduleId, student, { ...flow, submoduleId: 'other' })).toBe(false);
    expect(ownsLegacyDraft(moduleId, student, undefined)).toBe(false);
  });
});

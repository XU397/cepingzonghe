import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * HCI-CP-01 AC03：共同 L2 合同必须为后继采集组件（CP-02/03/04）提供
 * 固定可验证边界：实验参数/运行/结果、拖拽开始/完成/取消/区域外结束。
 * v1.1.0：actor 事件映射、拖拽配对、实验/重置 metadata 必填表，
 * 校验器从本文件同源消费。
 */
const CONTRACT_PATH = resolve(
  process.cwd(),
  'src/shared/services/submission/trace/contracts/hci_common_l2_contract.v1.1.0.json'
);

type JsonRecord = Record<string, any>;

const readContract = (): JsonRecord => JSON.parse(readFileSync(CONTRACT_PATH, 'utf8'));

describe('hci common l2 contract v1.1.0', () => {
  it('declares stable contract identity, version and changelog', () => {
    const contract = readContract();
    expect(contract.contract_id).toBe('hci-common-l2-contract');
    expect(contract.contract_version).toBe('1.1.0');
    expect(Array.isArray(contract.version_changelog)).toBe(true);
    expect(contract.version_changelog[0].version).toBe('1.1.0');
  });

  it('records its relationship to KB canonical standards without rewriting them', () => {
    const contract = readContract();
    const alignment = contract.kb_canonical_alignment;
    expect(Array.isArray(alignment.inherits)).toBe(true);
    expect(
      alignment.inherits.some(
        (entry: JsonRecord) =>
          entry.standard === 'science-inquiry-13page-trace-contract' &&
          entry.version === 'v2.3'
      )
    ).toBe(true);
    expect(contract.kb_canonical_alignment.note).toContain('KB canonical');
  });

  it('forbids copying task computation models and per-frame recording', () => {
    const contract = readContract();
    const nonGoals = JSON.stringify(contract.non_goals);
    expect(nonGoals).toContain('任务计算模型');
    expect(nonGoals).toContain('逐帧');
    expect(nonGoals).toContain('L3');
  });

  it('binds experiment param/run/result/reset semantics with metadata required tables', () => {
    const contract = readContract();
    const experiment = contract.behavior_boundaries.experiment;
    expect(experiment.set_param_event).toBe('SET_EXP_PARAM');
    expect(experiment.execute_event).toBe('EXECUTE_EXP');
    expect(experiment.reset_event).toBe('RESET_EXP');
    expect(experiment.required_value_fields.set_param).toEqual(
      expect.arrayContaining(['param_id', 'param_name', 'value_before', 'value_after'])
    );
    expect(experiment.required_value_fields.execute).toEqual(
      expect.arrayContaining(['exp_run_id'])
    );
    expect(experiment.execute_metadata_required).toEqual(
      expect.arrayContaining(['param_snapshot', 'result_snapshot', 'run_seq'])
    );
    expect(experiment.reset_metadata_required).toEqual(
      expect.arrayContaining(['param_snapshot_before_reset', 'reset_count'])
    );
    expect(experiment.result_capture).toBe('run-level snapshot');
    expect(experiment.computation_model).toBe('task-provided');
  });

  it('fixes the drag boundary: start + end with outcome complete/cancel/outside_target and pairing', () => {
    const contract = readContract();
    const drag = contract.behavior_boundaries.drag;
    expect(drag.start_event).toBe('DRAG_START');
    expect(drag.end_event).toBe('DRAG_END');
    expect(drag.drag_outcome_enum).toEqual(['complete', 'cancel', 'outside_target']);
    expect(drag.pairing_key).toBe('drag_id');
    expect(drag.pairing_required).toBe(true);
    expect(drag.required_value_fields.start).toEqual(
      expect.arrayContaining(['drag_id', 'item_id'])
    );
    expect(drag.required_value_fields.end).toEqual(
      expect.arrayContaining(['drag_id', 'item_id', 'drag_outcome'])
    );
    expect(drag.instance_attribution).toBe('metadata.source_instance_id');
    expect(drag.outcome_requirements.complete).toEqual(
      expect.arrayContaining(['target_instance_id', 'value_before', 'value_after'])
    );
    expect(drag.outcome_requirements.cancel).toEqual(
      expect.arrayContaining(['value_before'])
    );
    expect(drag.outcome_requirements.outside_target).toEqual(
      expect.arrayContaining(['value_before', 'drop_zone_id'])
    );
    // 落点约定：drop_zone_id 是 value 字段（与校验器落点一致）
    expect(drag.outcome_requirements_note).toContain('value');
    expect(drag.forbidden).toEqual(
      expect.arrayContaining(['per-frame pointer/mousemove recording'])
    );
  });

  it('defines the actor convention with per-event-type required mapping', () => {
    const contract = readContract();
    const actor = contract.actor_convention;
    expect(actor.metadata_key).toBe('actor');
    expect(actor.values).toEqual(['student', 'system']);
    expect(actor.student_required_events).toEqual(
      expect.arrayContaining([
        'SELECT_ANSWER',
        'CHECKBOX_TOGGLE',
        'TEXT_FOCUS',
        'TEXT_CHANGE',
        'TEXT_BLUR',
        'CONTENT_ACTIVATE',
        'DRAG_START',
        'DRAG_END',
      ])
    );
    expect(actor.system_required_events).toEqual(
      expect.arrayContaining(['START_PAGE', 'CONTENT_EXPOSE'])
    );
    expect(actor.submit_attempt_rule).toContain('success');
    expect(actor.submit_attempt_rule).toContain('blocked');
    expect(actor.rules).toContain('系统演示/自动曝光必须标记 actor=system');
    expect(actor.rules).toContain('学生操作标记 actor=student');
  });

  it('scopes page_type ownership: science-inquiry families reuse KB canonical types', () => {
    const contract = readContract();
    const pageTypeScope = contract.page_type_scope;
    expect(pageTypeScope.task_family_scoped).toBe(true);
    expect(pageTypeScope.canonical_types_owner).toBe('KB standard');
    expect(pageTypeScope.science_inquiry_types).toEqual([
      'A1_FLOW',
      'B1_TEXT_SINGLE',
      'B2_TEXT_MULTI_PARALLEL',
      'B3_TEXT_MATRIX_EVALUATION',
      'C1_INFO_SELECTION',
      'D1_SIMULATION_ONLY',
      'D2_SIMULATION_QUESTION',
      'E1_CHART_PLAN_DECISION',
    ]);
  });

  it('enumerates the inherited v2.2 event set instead of redefining it', () => {
    const contract = readContract();
    const inherited = contract.event_families.inherited_v2_2;
    expect(inherited.source_schema_id).toBe('science-inquiry-event-schema-v2.2');
    expect(inherited.events).toEqual(
      expect.arrayContaining([
        'START_PAGE',
        'PAGE_IDLE',
        'SUBMIT_ATTEMPT',
        'TEXT_FOCUS',
        'TEXT_CHANGE',
        'TEXT_BLUR',
        'CHECKBOX_TOGGLE',
        'SELECT_ANSWER',
        'SET_EXP_PARAM',
        'EXECUTE_EXP',
        'RESET_EXP',
      ])
    );
    expect(inherited.copy_semantics).toBe('reference-not-copy');
  });

  it('requires validators to consume this contract as the single rule source', () => {
    const contract = readContract();
    expect(contract.consumer_contract.stability).toContain('同源消费');
  });
});

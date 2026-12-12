import { describe, expect, it, vi } from 'vitest';
import { createExperimentEventCollector } from '../collectors/experiment';

/**
 * HCI-CP-02 S1：实验采集器可选 eventMetadata 扩展。
 *
 * 共享实验流程通过该选项为 SET_EXP_PARAM / EXECUTE_EXP / RESET_EXP
 * 附加 actor=student 与实例归属（source_instance_id）等约定元数据；
 * 不传时事件 metadata 字节与既有调用（banana）完全一致。
 */
describe('experiment collector eventMetadata (HCI-CP-02)', () => {
  const buildLogger = () => ({
    setExpParam: vi.fn(),
    executeExp: vi.fn(),
    resetExp: vi.fn(),
  });

  const buildOptions = (logger: ReturnType<typeof buildLogger>, extra = {}) => ({
    standardPageId: 'hci_exp_page',
    logger,
    nowMs: () => 1000,
    expRunDebounceMs: 1000,
    expRunIdFactory: (pageId: string, runSeq: number) => `${pageId}_exp_run_${runSeq}`,
    initialParamSnapshot: { temperature: 20 },
    ...extra,
  });

  it('merges eventMetadata into set/execute/reset metadata without dropping collector-owned keys', () => {
    const logger = buildLogger();
    const collector = createExperimentEventCollector(
      buildOptions(logger, {
        eventMetadata: { actor: 'student', source_instance_id: 'inst_exp_a' },
      })
    );

    collector.setParam('exp_param_temperature', 'temperature', 40);
    collector.execute({ temperature: 40 }, { boiled: true });
    collector.reset();

    expect(logger.setExpParam).toHaveBeenCalledWith(
      'exp_param_temperature',
      'temperature',
      20,
      40,
      {
        actor: 'student',
        source_instance_id: 'inst_exp_a',
        param_snapshot: { temperature: 40 },
      }
    );
    expect(logger.executeExp).toHaveBeenCalledWith('hci_exp_page_exp_run_1', {
      actor: 'student',
      source_instance_id: 'inst_exp_a',
      param_snapshot: { temperature: 40 },
      result_snapshot: { boiled: true },
      click_debounce_applied: false,
      run_seq: 1,
    });
    expect(logger.resetExp).toHaveBeenCalledWith({
      actor: 'student',
      source_instance_id: 'inst_exp_a',
      param_snapshot_before_reset: { temperature: 40 },
      reset_count: 1,
    });
  });

  it('keeps legacy metadata bytes unchanged when eventMetadata is not provided', () => {
    const logger = buildLogger();
    const collector = createExperimentEventCollector(buildOptions(logger));

    collector.setParam('exp_param_temperature', 'temperature', 40);
    collector.execute({ temperature: 40 }, { boiled: true });
    collector.reset();

    expect(logger.setExpParam).toHaveBeenCalledWith(
      'exp_param_temperature',
      'temperature',
      20,
      40,
      { param_snapshot: { temperature: 40 } }
    );
    expect(logger.executeExp).toHaveBeenCalledWith('hci_exp_page_exp_run_1', {
      param_snapshot: { temperature: 40 },
      result_snapshot: { boiled: true },
      click_debounce_applied: false,
      run_seq: 1,
    });
    expect(logger.resetExp).toHaveBeenCalledWith({
      param_snapshot_before_reset: { temperature: 40 },
      reset_count: 1,
    });
    const metadataKeySets = [
      Object.keys(logger.setExpParam.mock.calls[0][4] as Record<string, unknown>),
      Object.keys(logger.executeExp.mock.calls[0][1] as Record<string, unknown>),
      Object.keys(logger.resetExp.mock.calls[0][0] as Record<string, unknown>),
    ];
    metadataKeySets.forEach(keys => expect(keys).not.toContain('actor'));
  });

  it('restores instance counters without logging a replay or resetting the run index', () => {
    const logger = buildLogger();
    const collector = createExperimentEventCollector({
      ...buildOptions(logger),
      initialRunSeq: 4,
      initialResetCount: 2,
    });
    expect(logger.executeExp).not.toHaveBeenCalled();
    expect(logger.resetExp).not.toHaveBeenCalled();
    collector.reset();
    collector.execute({ temperature: 20 }, { boiled: false });
    expect(logger.resetExp.mock.calls[0][0]).toMatchObject({ reset_count: 3 });
    expect(logger.executeExp).toHaveBeenCalledWith(
      'hci_exp_page_exp_run_5',
      expect.objectContaining({ run_seq: 5 })
    );
  });

  it('lets collector-owned metadata keys win over eventMetadata overrides', () => {
    const logger = buildLogger();
    const collector = createExperimentEventCollector(
      buildOptions(logger, {
        // 保留键被 eventMetadata 覆盖时，采集器自身边界字段必须获胜
        eventMetadata: { run_seq: 999, reset_count: 999, param_snapshot: { hacked: true } },
      })
    );

    collector.execute({ temperature: 40 }, { boiled: true });
    collector.reset();

    expect(logger.executeExp.mock.calls[0][1]).toMatchObject({
      run_seq: 1,
      param_snapshot: { temperature: 40 },
    });
    expect(logger.resetExp.mock.calls[0][0]).toMatchObject({ reset_count: 1 });
  });
});

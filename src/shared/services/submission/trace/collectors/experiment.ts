import { cloneJsonLike, stableStringifyJsonLike } from './snapshot';

interface ExperimentLogger {
  setExpParam(
    _paramId: string,
    _paramName: string,
    _valueBefore: unknown,
    _valueAfter: unknown,
    _metadata?: Record<string, unknown>
  ): unknown;
  executeExp(_expRunId: string, _metadata?: Record<string, unknown>): unknown;
  resetExp(_metadata?: Record<string, unknown>): unknown;
}

export interface ExperimentEventCollectorOptions {
  standardPageId: string;
  logger: ExperimentLogger;
  nowMs: () => number;
  expRunDebounceMs: number;
  expRunIdFactory: (_standardPageId: string, _runSeq: number) => string;
  initialParamSnapshot?: Record<string, unknown>;
  /** 同一页、同一实例的恢复起点。跨页仅承接读数时不传计数。 */
  initialRunSeq?: number;
  initialResetCount?: number;
  /**
   * 可选附加事件元数据（HCI-CP-02 共享实验流程用）。
   * 合并进 SET_EXP_PARAM / EXECUTE_EXP / RESET_EXP 的 metadata，
   * 用于 actor=student 与实例归属（source_instance_id）等约定；
   * 采集器自身边界字段（param_snapshot/result_snapshot/run_seq/
   * reset_count 等）不可被覆盖。不传时既有调用事件字节不变。
   */
  eventMetadata?: Record<string, unknown>;
}

export function createExperimentEventCollector(options: ExperimentEventCollectorOptions) {
  let runSeq = options.initialRunSeq ?? 0;
  let resetCount = options.initialResetCount ?? 0;
  let lastRunAt = 0;
  let lastParamKey = '';
  const initialParamSnapshot: Record<string, unknown> = cloneJsonLike(
    options.initialParamSnapshot || {}
  );
  let paramSnapshot: Record<string, unknown> = cloneJsonLike(initialParamSnapshot);
  const extraMetadata = cloneJsonLike(options.eventMetadata || {});

  return {
    setParam(paramId: string, paramName: string, valueAfter: unknown) {
      const valueBefore = cloneJsonLike(paramSnapshot[paramName] ?? null);
      const clonedValueAfter = cloneJsonLike(valueAfter);
      paramSnapshot = { ...paramSnapshot, [paramName]: clonedValueAfter };
      const snapshot = cloneJsonLike(paramSnapshot);
      options.logger.setExpParam(paramId, paramName, valueBefore, clonedValueAfter, {
        ...extraMetadata,
        param_snapshot: snapshot,
      });
    },
    execute(params: Record<string, unknown>, resultSnapshot: Record<string, unknown>) {
      const now = options.nowMs();
      const paramsSnapshot = cloneJsonLike(params);
      const resultSnapshotClone = cloneJsonLike(resultSnapshot);
      const key = stableStringifyJsonLike(paramsSnapshot);
      if (key === lastParamKey && now - lastRunAt < options.expRunDebounceMs) {
        return false;
      }
      runSeq += 1;
      lastRunAt = now;
      lastParamKey = key;
      paramSnapshot = cloneJsonLike(paramsSnapshot);
      const expRunId = options.expRunIdFactory(options.standardPageId, runSeq);
      options.logger.executeExp(expRunId, {
        ...extraMetadata,
        param_snapshot: paramsSnapshot,
        result_snapshot: resultSnapshotClone,
        click_debounce_applied: false,
        run_seq: runSeq,
      });
      return true;
    },
    /**
     * 重置。可选 retainedParams（HCI-CP-06 C6R7）：任务语义为"重置保留
     * 参数选择"时，重置后事件侧参数源同步保留（后续 SET 的 value_before
     * 与再次 RESET 的 before 快照与 UI/ref 一致）；不传时行为与既有
     * 调用字节一致（参数源回滚 initialParamSnapshot）。
     */
    reset(retainedParams?: Record<string, unknown>) {
      resetCount += 1;
      const beforeReset = cloneJsonLike(paramSnapshot);
      paramSnapshot = retainedParams
        ? cloneJsonLike(retainedParams)
        : cloneJsonLike(initialParamSnapshot);
      lastRunAt = 0;
      lastParamKey = '';
      options.logger.resetExp({
        ...extraMetadata,
        param_snapshot_before_reset: beforeReset,
        reset_count: resetCount,
      });
    },
    dispose() {
      paramSnapshot = cloneJsonLike(initialParamSnapshot);
      lastRunAt = 0;
      lastParamKey = '';
    },
  };
}

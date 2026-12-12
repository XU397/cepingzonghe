import React, { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { useAssemblyPage } from '@shared/assembly/runtime/AssemblyPageProvider';
import { formatTimestamp } from '@shared/services/submission/createMarkObject.js';
import {
  createExperimentEventCollector,
  EXP_RUN_DEBOUNCE_MS,
} from '@shared/services/submission/trace';
import type { ExperimentSnapshot, Parameters, ShortExperimentPanelProps, ShortRun } from './types';
import { useExperimentClock, useReducedMotion } from './ShortExperimentClock';
import ShortExperimentScene from './ShortExperimentScene';
import styles from './ShortExperimentPanel.module.css';

export default function ShortExperimentPanel(props: ShortExperimentPanelProps) {
  const { pageDeclaration } = useAssemblyPage();
  const { instance, model } = props;
  const scope = `${pageDeclaration.pageId}::${instance.instanceId}::${model.modelId}@${model.modelVersion}`;
  return <ExperimentScope key={scope} {...props} />;
}

function ExperimentScope({ instance, model, initial, onSnapshot }: ShortExperimentPanelProps) {
  const { traceLogger, pageDeclaration, updateInstanceValue } = useAssemblyPage();
  const { instanceId } = instance;
  const [defaults] = useState<Parameters>(() =>
    Object.fromEntries(model.parameters.map(p => [p.id, p.initial]))
  );
  const [state, setState] = useState<ExperimentSnapshot>(() => ({
    params: defaults,
    current: null,
    runs: [],
    resetCount: 0,
    ...initial,
    busy: false,
  }));
  const latest = useRef(state);
  const clock = useExperimentClock();
  const reducedMotion = useReducedMotion();
  const callbacks = useRef({ onSnapshot, traceLogger, updateInstanceValue });
  useLayoutEffect(() => {
    callbacks.current = { onSnapshot, traceLogger, updateInstanceValue };
  });

  // The collector and the answer share one run identity, including recovered attempts.
  const identity = useRef({ runIndex: 0, expRunId: '' });
  const [collector] = useState(() =>
    createExperimentEventCollector({
      standardPageId: pageDeclaration.pageId,
      initialParamSnapshot: state.params,
      initialRunSeq: state.runs.length,
      initialResetCount: state.resetCount,
      expRunIdFactory: (_, seq) => {
        identity.current = { runIndex: seq, expRunId: `${instanceId}_exp_run_${seq}` };
        return identity.current.expRunId;
      },
      expRunDebounceMs: EXP_RUN_DEBOUNCE_MS,
      nowMs: Date.now,
      eventMetadata: { actor: 'student', source_instance_id: instanceId },
      logger: {
        setExpParam: (...args) => callbacks.current.traceLogger?.setExpParam(...args),
        executeExp: (...args) => callbacks.current.traceLogger?.executeExp(...args),
        resetExp: (...args) => callbacks.current.traceLogger?.resetExp(...args),
      },
    })
  );

  const publish = useCallback(
    (snapshot: ExperimentSnapshot) => {
      latest.current = snapshot;
      setState(snapshot);
      callbacks.current.updateInstanceValue(instanceId, snapshot);
      callbacks.current.onSnapshot(snapshot);
    },
    [instanceId]
  );

  useLayoutEffect(() => {
    publish(latest.current);
  }, [publish]);

  function change(id: string, value: number) {
    const current = latest.current;
    if (current.busy || current.params[id] === value) return;
    clock.stop();
    collector.setParam(id, id, value);
    publish({ ...current, params: { ...current.params, [id]: value }, current: null });
  }

  function adjust(id: string, values: number[], direction: number) {
    const index = values.indexOf(latest.current.params[id]);
    const next = values[index + direction];
    if (next !== undefined) change(id, next);
  }

  function run() {
    const current = latest.current;
    if (current.busy || !model.canRun(current.params)) return;
    const params = { ...current.params };
    if (model.durationMs > 0) {
      clock.start(model.durationMs, () => complete(params));
      publish({ ...current, busy: true, current: null });
    } else {
      complete(params);
    }
  }

  function complete(params: Parameters) {
    const current = latest.current;
    const result = model.compute(params);
    if (!collector.execute(params, result)) {
      if (current.busy) publish({ ...current, busy: false });
      return;
    }
    const record: ShortRun = {
      ...identity.current,
      params,
      result,
      timestamp: formatTimestamp(new Date()),
    };
    if (!model.durationMs && !reducedMotion) clock.start(500);
    publish({ ...current, busy: false, current: record, runs: [...current.runs, record] });
  }

  function reset() {
    if (latest.current.busy && !model.allowResetWhileRunning) return;
    clock.stop();
    collector.reset(defaults);
    publish({
      params: defaults,
      runs: latest.current.runs,
      current: null,
      resetCount: latest.current.resetCount + 1,
      busy: false,
    });
  }

  const scene = {
    params: state.params,
    result: state.current?.result ?? null,
    running: state.busy || clock.progress !== null,
    progress: clock.progress ?? (state.current ? 1 : 0),
    reducedMotion,
  };
  const unset = model.parameters.find(p => !p.values.includes(state.params[p.id]));
  const runnable = model.canRun(state.params);
  const singleStepper = model.parameters.length === 1 && model.parameters[0].control === 'stepper';
  return (
    <section
      className={styles.panel}
      data-declarative-instance={instanceId}
      data-experiment-model={model.modelId}
      data-busy={state.busy}
      data-run-count={state.runs.length}
      aria-label={instance.questionText || '实验台'}
    >
      <div className={`${styles.workbench} ${singleStepper ? styles.singleStepper : ''}`}>
        <div className={styles.observation}>
          <ShortExperimentScene model={model} scene={scene} />
          <div className={styles.reading} data-experiment-result role="status" aria-atomic="true">
            {state.current && !state.runs.length && (
              <span className={styles.carried}>上次实验读数</span>
            )}
            {model.renderReading(scene)}
          </div>
        </div>
        <div className={styles.controls}>
          <div className={styles.settings}>
            {model.parameters.map(p => (
              <div
                key={p.id}
                role="group"
                aria-label={p.label}
                data-experiment-param={p.id}
                data-param-value={state.params[p.id]}
                className={styles.parameter}
              >
                <span className={styles.label}>{p.label}</span>
                {p.control === 'stepper' ? (
                  <div className={styles.stepper}>
                    <button
                      type="button"
                      aria-label={`减少${p.label}`}
                      data-action="decrease"
                      disabled={state.busy || p.values.indexOf(state.params[p.id]) <= 0}
                      onClick={() => adjust(p.id, p.values, -1)}
                    >
                      −
                    </button>
                    <output aria-label={p.label}>
                      {state.params[p.id]} {p.unit}
                    </output>
                    <button
                      type="button"
                      aria-label={`增加${p.label}`}
                      data-action="increase"
                      disabled={state.busy || p.values[p.values.length - 1] === state.params[p.id]}
                      onClick={() => adjust(p.id, p.values, 1)}
                    >
                      +
                    </button>
                  </div>
                ) : (
                  <div className={styles.choices}>
                    {p.values.map(value => (
                      <button
                        key={value}
                        type="button"
                        aria-pressed={state.params[p.id] === value}
                        data-value={value}
                        disabled={state.busy}
                        onClick={() => change(p.id, value)}
                      >
                        {value} {p.unit}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
          <div className={styles.footer}>
            <div className={styles.status} role="status">
              {state.busy ? '实验进行中' : !runnable && unset ? `请先设置${unset.label}` : null}
              <span>
                本页已完成 <b>{state.runs.length}</b> 次
              </span>
            </div>
            <div className={styles.actions}>
              <button
                type="button"
                className={styles.run}
                data-action="run"
                disabled={state.busy || !runnable}
                onClick={run}
              >
                {model.runLabel}
                {state.busy && !reducedMotion && (
                  <i
                    aria-hidden="true"
                    className={styles.progress}
                    style={{ transform: `scaleX(${scene.progress})` }}
                  />
                )}
              </button>
              <button
                type="button"
                data-action="reset"
                disabled={state.busy && !model.allowResetWhileRunning}
                onClick={reset}
              >
                重置
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

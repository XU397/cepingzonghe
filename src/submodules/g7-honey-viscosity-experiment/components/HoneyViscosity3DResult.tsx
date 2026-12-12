import React from 'react';
import type { ExperimentRunRecord } from '@shared/experiment/types';
import { Gallery, ViewTools } from '@shared/experiment/observation/Observation';
import {
  createSceneLoader,
  useObservation,
  usePlayback,
} from '@shared/experiment/observation/useObservation';
import styles from '@shared/experiment/observation/Observation.module.css';
import { Thermometer, RotateCcw } from 'lucide-react';
import HoneyViscosityResultDom, { type HoneyBeakerVisual } from './HoneyViscosityResultDom';
import { fallProgress } from './honey3d/drop';

const loader = createSceneLoader(() => import('./honey3d/HoneyViscosity3DChunk'));
export const __resetHoney3DForTests = loader.resetForTests;
export const __setHoney3DLoaderForTests = loader.setForTests;

export default function HoneyViscosity3DResult({
  current,
  beakers,
  temperature,
}: {
  current: ExperimentRunRecord | null;
  beakers: HoneyBeakerVisual[];
  temperature: number;
}) {
  const runId = current?.expRunId;
  const view = useObservation(loader, runId);
  const svg = view.phase !== '3d';
  const duration = runId ? Math.round(1000 * Math.max(0, ...beakers.map(b => b.fallTime))) : 0;
  const { elapsed, running, startedAt, reduced, playingAgain, replay, stop } = usePlayback(
    runId,
    duration
  );
  const values = beakers.map(b =>
    runId && b.fallTime ? fallProgress(elapsed / 1000, b.fallTime) : 0
  );
  const snapshot = runId
    ? { temperature, fallTimes: Object.fromEntries(beakers.map(b => [b.waterContent, b.fallTime])) }
    : null;
  const animation = { key: runId ?? 'idle', startedAt: runId ? startedAt : undefined, snapshot };
  return (
    <div
      className={styles.honey}
      data-testid="honey-viscosity-3d-result"
      data-honey-3d-state={view.phase}
      data-honey-view-control=""
    >
      <div className={styles.toolbar}>
        <strong>
          <Thermometer size={20} />
          恒温箱 {temperature}℃
        </strong>
        {running ? (
          <div className={styles.progress}>
            <span>
              {playingAgain ? '¼ 倍速 · ' : '已用时 '}
              {(elapsed / 1000).toFixed(1)} 秒
            </span>
            <i>
              <b style={{ width: (elapsed / duration) * 100 + '%' }} />
            </i>
          </div>
        ) : (
          <span className={styles.hint}>{svg ? '落球时间' : '落球时间 · 拖动旋转'}</span>
        )}
        {runId && (!running || playingAgain) && (
          <button type="button" className={styles.replay} onClick={running ? stop : replay}>
            <RotateCcw size={16} />
            {running ? '结束回看' : '慢放回看'}
          </button>
        )}
        <ViewTools view={view} />
      </div>
      <Gallery
        key={svg ? animation.key : '3d'}
        layout={styles.glassGrid}
        description="四组蜂蜜落球实验"
        view={view}
        values={values}
        data-testid={svg ? 'honey-viscosity-result' : undefined}
        data-honey-dom-fallback={svg ? '' : undefined}
        sceneProps={{
          animation,
          readout: running ? null : snapshot,
          running,
          reducedMotion: reduced,
          temperature,
        }}
      >
        <HoneyViscosityResultDom
          beakers={runId ? beakers : beakers.map(b => ({ ...b, fallTime: 0 }))}
          {...{ values, running, svg }}
        />
      </Gallery>
      {view.phase === 'loading' && (
        <span role="status" className={styles.hidden}>
          正在准备落球实验室…
        </span>
      )}
      {!svg && (
        <dl className={styles.hidden} data-testid="honey-3d-accessible-times">
          {beakers.map(b => (
            <div key={b.waterContent}>
              <dt>含水量 {b.waterContent}%</dt>
              <dd data-accessible-time={b.waterContent}>
                {(!runId || running ? 0 : b.fallTime).toFixed(1)} s
              </dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}

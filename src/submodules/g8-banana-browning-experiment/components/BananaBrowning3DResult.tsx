import React, { useMemo, useState } from 'react';
import type { ExperimentRunRecord } from '@shared/experiment/types';
import { Gallery, ViewTools } from '@shared/experiment/observation/Observation';
import {
  createSceneLoader,
  useObservation,
  usePlayback,
} from '@shared/experiment/observation/useObservation';
import styles from '@shared/experiment/observation/Observation.module.css';
import { CalendarDays } from 'lucide-react';
import BananaConditionCards, { type BrowningResultRow } from './BananaConditionCards';
import {
  createTimeLapseFrames,
  durationForDay,
  snapshotAtElapsed,
  timeLapseState,
  formatClock,
  formatPercent,
  CONDITIONS,
} from './banana3d/banana3dGeometry';

const loader = createSceneLoader(() => import('./banana3d/BananaBrowning3DChunk'));
export const __resetBanana3DForTests = loader.resetForTests;
export const __setBanana3DLoaderForTests = loader.setForTests;
export interface Banana3DSnapshot {
  day: number;
  results: BrowningResultRow[];
}

export default function BananaBrowning3DResult({
  current,
  snapshot,
}: {
  current: ExperimentRunRecord | null;
  snapshot: Banana3DSnapshot;
}) {
  const runId = current?.expRunId;
  const view = useObservation(loader, runId);
  const duration = durationForDay(snapshot.day);
  const { elapsed, running, startedAt, reduced } = usePlayback(runId, duration);
  const frames = useMemo(
    () => createTimeLapseFrames(snapshot.day) as Banana3DSnapshot[],
    [snapshot.day]
  );
  const [review, setReview] = useState<{ key: string; day: number } | null>(null);
  const day = !running && review && review.key === runId ? review.day : snapshot.day;
  const ms = running ? elapsed : durationForDay(day);
  const record: Banana3DSnapshot = ms === duration ? snapshot : snapshotAtElapsed(frames, ms);
  const animation = {
    key: runId ?? 'idle',
    from: frames[0],
    to: snapshot,
    frames,
    startedAt,
    duration,
  };
  const time = timeLapseState(animation, ms);
  const svg = view.phase !== '3d';
  // 每三天更新一次照片和数字，仅在换片前短暂过渡果皮颜色。
  const step = frames.findIndex(item => item.day === record.day);
  const next = frames[step + 1];
  const fade = next ? Math.max(0, Math.min(1, 1 - (durationForDay(next.day) - ms) / 700)) : 0;
  const values = record.results.map(
    (item, i) =>
      item.browning +
      ((next?.results[i].browning ?? item.browning) - item.browning) * fade * fade * (3 - 2 * fade)
  );
  return (
    <div
      className={styles.banana}
      data-testid="banana-browning-3d-result"
      data-banana-3d-state={view.phase}
      data-banana-view-control=""
    >
      <div
        className={styles.toolbar}
        data-time-lapse=""
        data-phase={time.isDay ? 'day' : 'night'}
        data-elapsed-day={time.elapsedDay.toFixed(2)}
      >
        <strong>
          <CalendarDays size={20} />第 {record.day} 天{running ? '照片' : ''}
        </strong>
        {running ? (
          <div className={styles.progress}>
            <span>
              储存进度 {time.elapsedDay.toFixed(1)} / {snapshot.day} 天
            </span>
            <i>
              <b style={{ width: time.progress * 100 + '%' }} />
            </i>
          </div>
        ) : runId && snapshot.day > 0 ? (
          <div className={styles.photos}>
            <span>回看</span>
            {frames.map(f => (
              <button
                type="button"
                key={f.day}
                aria-pressed={day === f.day}
                aria-label={'回看第 ' + f.day + ' 天'}
                onClick={() => setReview({ key: runId, day: f.day })}
              >
                {f.day} 天
              </button>
            ))}
          </div>
        ) : (
          <span className={styles.hint}>
            {runId ? '点 + 增加储存天数' : svg ? '黑变比例' : '黑变比例 · 拖动旋转'}
          </span>
        )}
        <ViewTools view={view} />
        <span className={styles.hidden}>
          <span data-testid="elapsed-day-value" aria-live="off">
            第 {time.elapsedDay.toFixed(1)} 天
          </span>
          <span data-clock-time="">{formatClock(time.hour)}</span>
        </span>
      </div>
      <Gallery
        layout={styles.fruitGrid}
        description={'第 ' + record.day + ' 天香蕉黑变结果'}
        view={view}
        values={values}
        data-banana-svg-fallback={svg ? '' : undefined}
        sceneProps={{ animation, displayedSnapshot: record, running, reducedMotion: reduced }}
      >
        <BananaConditionCards results={record.results} values={values} svg={svg} />
      </Gallery>
      {!svg && (
        <dl className={styles.hidden} data-testid="banana-3d-accessible-results">
          {record.results.map((g, i) => (
            <div key={i}>
              <dt>
                {g.origin}香蕉，恒温箱温度 {g.temperature}
              </dt>
              <dd data-accessible-browning={CONDITIONS[i].id}>{formatPercent(g.browning)}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}

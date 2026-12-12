import { useState, useEffect, useLayoutEffect, useCallback } from 'react';
import type { ComponentType } from 'react';

type SceneProps = {
  values: number[];
  angle: [number, number];
  elevation: number;
  onFallback: () => void;
};
type SceneModule = { default: ComponentType<SceneProps> };
type Loader = () => Promise<SceneModule>;

function supportsWebGL() {
  if (typeof WebGL2RenderingContext === 'undefined') return false;
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return false;
    gl.getExtension?.('WEBGL_lose_context')?.loseContext();
    return true;
  } catch {
    return false;
  }
}

// 每种实验独立缓存加载结果。失败只影响本实验的绘制方式，不重置运行记录或播放时钟。
export function createSceneLoader(initial: Loader) {
  let loader = initial,
    cached: Promise<SceneModule> | undefined,
    failed = false;
  return {
    setForTests(next: Loader) {
      loader = next;
    },
    resetForTests() {
      loader = initial;
      cached = undefined;
      failed = false;
    },
    fail() {
      failed = true;
    },
    supported() {
      return !failed && supportsWebGL();
    },
    async load() {
      return (cached ??= loader());
    },
  };
}

export function useObservation(loader: ReturnType<typeof createSceneLoader>, runId?: string) {
  const [available, setAvailable] = useState(loader.supported);
  const [scene, setScene] = useState<SceneModule | null>(null);
  const [prefer3d, choose3d] = useState(true);
  const [angle, rotate] = useState<[number, number]>([0, 0]);
  const front = useCallback(() => rotate([0, 0]), []);
  const fallback = useCallback(() => {
    loader.fail();
    setAvailable(false);
    front();
  }, [loader, front]);
  useEffect(() => {
    if (!available) return;
    let alive = true;
    loader.load().then(
      module => {
        if (alive) setScene(module);
      },
      () => {
        if (alive) fallback();
      }
    );
    return () => {
      alive = false;
    };
  }, [loader, available, fallback]);
  useLayoutEffect(() => {
    if (!runId) front();
  }, [runId, front]);
  const phase = !available || !prefer3d ? 'svg' : scene ? '3d' : 'loading';
  return {
    available,
    phase,
    angle,
    rotate,
    front,
    fallback,
    Canvas: phase === '3d' ? scene?.default : null,
    select: (n: number) => {
      choose3d(n === 3);
      front();
    },
  };
}

// 由已采集的 expRunId 驱动。回看只创建本地播放状态，不调用运行、调参或重置。
export function usePlayback(runId: string | undefined, duration: number) {
  const [replay, setReplay] = useState<{ id: string; sequence: number; stopped?: boolean } | null>(
    null
  );
  const playingAgain = !!runId && replay?.id === runId;
  const [reduced, setReduced] = useState(
    () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
  );
  const [progress, tick] = useState({ key: '', elapsed: 0, startedAt: 0 });
  const key = (runId ?? '') + (playingAgain ? '_replay_' + replay.sequence : '');
  const stopped = playingAgain && !!replay.stopped;
  const rate = playingAgain ? 4 : 1;
  const motionOff = reduced && !playingAgain;
  useEffect(() => {
    if (typeof matchMedia !== 'function') return;
    const query = matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduced(query.matches);
    query.addEventListener?.('change', update);
    return () => query.removeEventListener?.('change', update);
  }, []);
  useLayoutEffect(() => {
    setReplay(null);
  }, [runId]);
  useLayoutEffect(() => {
    const startedAt = performance.now();
    if (!runId || !duration || motionOff || stopped) {
      tick({ key, elapsed: duration, startedAt });
      return;
    }
    tick({ key, elapsed: 0, startedAt });
    const interval = setInterval(() => {
      tick({ key, startedAt, elapsed: Math.min(duration, (performance.now() - startedAt) / rate) });
    }, 25);
    const finish = setTimeout(() => {
      clearInterval(interval);
      tick({ key, startedAt, elapsed: duration });
    }, duration * rate);
    return () => {
      clearTimeout(finish);
      clearInterval(interval);
    };
  }, [runId, duration, key, rate, motionOff, stopped]);
  const elapsed = progress.key === key ? progress.elapsed : 0;
  const running = !!runId && elapsed < duration;
  return {
    elapsed,
    startedAt: progress.startedAt,
    running,
    reduced: motionOff,
    playingAgain,
    replay: () => setReplay(prev => ({ id: runId ?? '', sequence: (prev?.sequence ?? 0) + 1 })),
    stop: () => setReplay(prev => prev && { ...prev, stopped: true }),
  };
}

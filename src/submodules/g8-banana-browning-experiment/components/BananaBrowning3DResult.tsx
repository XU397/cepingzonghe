import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { ComponentType } from 'react';
import type { ExperimentRunRecord } from '@shared/experiment/types';
import BananaConditionCards from './BananaConditionCards';
import type { BrowningResultRow } from './BananaConditionCards';
import styles from './banana3d/BananaBrowning3D.module.css';

/**
 * banana 3D 正式结果区（纯呈现扩展，不改采集语义）。
 *
 * 边界（香蕉 3D 集成票）：
 * - 输入只复用共享实验流程的 current/runCount 语义（本组件吃 current，
 *   runCount 计数行仍由模型 renderResult 外层渲染）；调参（params）不
 *   提前推算任何结果；
 * - 时间轴完全由 current.expRunId 驱动：新 expRunId 创建
 *   createTimeLapseFrames(current.result.day) 并从头播放；连续 run 自然
 *   打断重启；current=null（重置）回零并取消时钟；数字读数（3D 场景内
 *   百分比与统一可读读数）只用 snapshotAtElapsed（三天观察点精确值），
 *   果皮插值在 Canvas 内部（browningAtElapsed）；
 * - 几何/时间轴 API 不静态导入（banana3dGeometry 反向依赖正式模型，
 *   静态导入会形成 model → Result → geometry → model 循环），一律来自
 *   已加载 chunk 的命名空间（Chunk 复导出 banana3dGeometry）；SVG 模式
 *   不触发任何 chunk/几何依赖，卡片直接呈现运行快照；
 * - 正式实验初始为 0° 正面视角，不显示视角按钮栏；画布内可直接
 *   拖拽旋转和俯仰。视角、时钟和昼夜均为纯呈现状态，不
 *   updateInstanceValue、不 logOperation、不 collectAnswer、不影响 PAGE_IDLE；
 * - 同步 WebGL 预检：不支持时直接 SVG 卡片，绝不触发 chunk 加载；
 * - chunk 用可 catch 的手动动态 import（无裸 React.lazy）：加载期间显示
 *   SVG 占位；Canvas/chunk/useGLTF/必需资产/渲染异常/context lost 统一
 *   onFallback → SVG 回退，并置模块级会话失败标记：本会话（Page09–12
 *   挂载的实验位）固定 SVG，不重复加载、不写 storage、不提供重试；
 * - three/@react-three/fiber/@react-three/drei 只经本模块的动态 import
 *   进入生产 chunk，不进主包；
 * - 测试注入：__setBanana3DLoaderForTests / __resetBanana3DForTests 仅
 *   替换本模块的 loader 与失败标记，不进入任何采集状态。
 */

export interface Banana3DSnapshot {
  day: number;
  results: BrowningResultRow[];
}

interface Banana3DFrame {
  day: number;
  results: BrowningResultRow[];
}

interface Banana3DAnimation {
  key: string;
  from: Banana3DFrame;
  to: Banana3DFrame;
  frames: Banana3DFrame[];
  startedAt: number;
  duration: number;
}

export interface BananaBrowning3DCanvasProps {
  animation: Banana3DAnimation;
  displayedSnapshot: Banana3DSnapshot;
  running: boolean;
  reducedMotion: boolean;
  rotationRequest?: { direction: number; key: number };
  elevation: number;
  onElevationChange?: (value: number) => void;
  onFallback?: (error: unknown) => void;
}

/** chunk 命名空间内可用的几何/时间轴 API（Chunk 复导出 banana3dGeometry） */
interface Banana3DTimeState {
  elapsedDay: number;
  hour: number;
  daylight: number;
  isDay: boolean;
  progress: number;
}

interface Banana3DGeometryApi {
  BANANA_VIEW: { min: number; default: number; max: number };
  CONDITIONS: Array<{ id: string; origin: string; temperature: string }>;
  createTimeLapseFrames: (day: number) => Banana3DFrame[];
  durationForDay: (day: number) => number;
  snapshotAtElapsed: (frames: Banana3DFrame[], elapsedMs: number) => Banana3DSnapshot;
  timeLapseState: (animation: Banana3DAnimation, elapsedMs: number) => Banana3DTimeState;
  formatClock: (hour: number) => string;
  formatPercent: (value: number) => string;
}

type Banana3DChunkModule = { default: ComponentType<BananaBrowning3DCanvasProps> } &
  Banana3DGeometryApi;
type Banana3DChunkLoader = () => Promise<Banana3DChunkModule>;
type Phase = 'loading' | '3d' | 'svg';

const TICK_MS = 50;
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

const defaultChunkLoader: Banana3DChunkLoader = () =>
  import('./banana3d/BananaBrowning3DChunk') as Promise<Banana3DChunkModule>;

let chunkLoader: Banana3DChunkLoader = defaultChunkLoader;
/** 已发起的 chunk 加载 promise（成功后跨挂载复用，不重复 import） */
let chunkPromise: Promise<Banana3DChunkModule> | null = null;
/**
 * 会话级失败标记：任一失败路径（chunk reject / Canvas throw / GLB 失败 /
 * 资产缺失 / 渲染异常 / context lost）后置位。置位后本会话内所有挂载
 * 固定 SVG，不再发起加载。仅内存态：不写 storage、不自动重试。
 */
let sessionFailed = false;

/** 测试注入：替换 chunk loader（生产默认为 BananaBrowning3DChunk 动态 import） */
export function __setBanana3DLoaderForTests(loader: Banana3DChunkLoader): void {
  chunkLoader = loader;
}

/** 测试重置：恢复默认 loader 并清空会话失败标记与缓存 promise */
export function __resetBanana3DForTests(): void {
  chunkLoader = defaultChunkLoader;
  chunkPromise = null;
  sessionFailed = false;
}

/** 同步 WebGL 预检（每次挂载评估，不做模块级缓存以免污染同会话测试/降级恢复） */
function detectWebGLSupport(): boolean {
  if (typeof WebGL2RenderingContext === 'undefined') {
    return false;
  }
  try {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('webgl2') ?? canvas.getContext('webgl');
    if (!context) {
      return false;
    }
    // 预检上下文仅用于能力判断，主动释放，避免 Page09–12 重挂时累计上下文。
    context.getExtension?.('WEBGL_lose_context')?.loseContext();
    return true;
  } catch {
    return false;
  }
}

function prefersReducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia(REDUCED_MOTION_QUERY).matches;
}

function skyColor(daylight: number): string {
  const night = [22, 34, 60];
  const day = [139, 199, 222];
  const channels = night.map((value, index) => Math.round(value + (day[index] - value) * daylight));
  return `rgb(${channels.join(',')})`;
}

/**
 * Result 级错误边界：承接 chunk 模块/Canvas 渲染抛错（真实 Canvas 内部
 * 另有 SceneErrorBoundary → onFallback，两路都汇聚到统一回退）。
 */
class Banana3DErrorBoundary extends React.Component<
  { onError: (error: unknown) => void; children: React.ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    this.props.onError(error);
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}

const idleAnimationKey = (day: number) => `banana_idle_${day}`;

function buildIdleAnimation(snapshot: Banana3DSnapshot): Banana3DAnimation {
  return {
    key: idleAnimationKey(snapshot.day),
    from: snapshot,
    to: snapshot,
    frames: [snapshot],
    startedAt: 0,
    duration: 0,
  };
}

export default function BananaBrowning3DResult({
  current,
  snapshot,
}: {
  current: ExperimentRunRecord | null;
  snapshot: Banana3DSnapshot;
}) {
  const [webglSupported] = useState(detectWebGLSupport);
  const [fallbackToSvg, setFallbackToSvg] = useState(() => !webglSupported || sessionFailed);
  const [chunk, setChunk] = useState<Banana3DChunkModule | null>(null);
  const [animation, setAnimation] = useState<Banana3DAnimation | null>(null);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [elevation, setElevation] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(prefersReducedMotion);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const phase: Phase = fallbackToSvg ? 'svg' : chunk ? '3d' : 'loading';

  const clearTimelineTimers = useCallback(() => {
    if (intervalRef.current !== null) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    if (timeoutRef.current !== null) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  }, []);

  useEffect(() => clearTimelineTimers, [clearTimelineTimers]);

  useEffect(() => {
    if (typeof matchMedia !== 'function') {
      return undefined;
    }
    const query = matchMedia(REDUCED_MOTION_QUERY);
    const update = () => setReducedMotion(query.matches);
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);

  // chunk 加载：WebGL 不可用或会话已失败时绝不发起；成功跨挂载复用
  useEffect(() => {
    if (!webglSupported || sessionFailed) {
      return undefined;
    }
    let cancelled = false;
    if (!chunkPromise) {
      try {
        chunkPromise = Promise.resolve(chunkLoader());
      } catch (loaderError) {
        chunkPromise = Promise.reject(loaderError);
      }
    }
    chunkPromise
      .then(module => {
        if (cancelled) {
          return;
        }
        setChunk(module);
      })
      .catch(() => {
        chunkPromise = null;
        sessionFailed = true;
        if (!cancelled) {
          setFallbackToSvg(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [webglSupported]);

  const handleFallback = useCallback(() => {
    clearTimelineTimers();
    sessionFailed = true;
    setFallbackToSvg(true);
  }, [clearTimelineTimers]);

  // 时间轴唯一驱动：current.expRunId（result.day 只决定帧序列）。
  // current=null（未运行/重置）回零并取消陈旧时钟；新 run 打断旧时钟。
  // 时间轴 API 来自 chunk：加载完成前后到达的 run 都能以同一 effect 启动。
  const expRunId = current?.expRunId ?? null;
  const runDay = current ? Number((current.result as { day?: unknown }).day ?? 0) : null;

  useEffect(() => {
    clearTimelineTimers();
    if (!chunk || phase !== '3d') {
      setAnimation(null);
      setElapsedMs(0);
      return undefined;
    }
    if (expRunId === null || runDay === null) {
      setAnimation(null);
      setElapsedMs(0);
      return undefined;
    }
    const frames = chunk.createTimeLapseFrames(runDay);
    const duration = chunk.durationForDay(runDay);
    const to = frames[frames.length - 1];
    if (reducedMotion || duration <= 0) {
      // reduced-motion（或零天运行）直出终态，不启动任何时钟
      setAnimation({ key: expRunId, from: frames[0], to, frames, startedAt: 0, duration });
      setElapsedMs(duration);
      return undefined;
    }
    const startedAt = performance.now();
    setAnimation({ key: expRunId, from: frames[0], to, frames, startedAt, duration });
    setElapsedMs(0);
    intervalRef.current = setInterval(() => {
      setElapsedMs(Math.min(duration, performance.now() - startedAt));
    }, TICK_MS);
    timeoutRef.current = setTimeout(() => {
      if (intervalRef.current !== null) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      timeoutRef.current = null;
      setElapsedMs(duration);
    }, duration);
    return undefined;
  }, [chunk, expRunId, runDay, reducedMotion, clearTimelineTimers, phase]);

  const running =
    chunk !== null && animation !== null && !reducedMotion && elapsedMs < animation.duration;

  const canvasAnimation = useMemo<Banana3DAnimation>(
    () => animation ?? buildIdleAnimation(snapshot),
    [animation, snapshot]
  );

  const displayedSnapshot = useMemo<Banana3DSnapshot>(
    () => (chunk && animation ? chunk.snapshotAtElapsed(animation.frames, elapsedMs) : snapshot),
    [chunk, animation, elapsedMs, snapshot]
  );

  const CanvasComponent = chunk?.default ?? null;
  const timeState = chunk && phase === '3d'
    ? chunk.timeLapseState(canvasAnimation, elapsedMs)
    : null;

  return (
    <div data-testid="banana-browning-3d-result" data-banana-3d-state={phase}>
      {phase === '3d' && chunk && timeState && (
        <section
          className={styles.timeLapseDeck}
          aria-label="恒温箱外的时间流逝显示"
          data-time-lapse
          data-elapsed-day={timeState.elapsedDay.toFixed(2)}
          data-phase={timeState.isDay ? 'day' : 'night'}
        >
          <div className={styles.clockCluster}>
            <div className={styles.clockFace} aria-hidden="true">
              <span className={styles.clockMarker}>24</span>
              <span
                className={styles.clockHand}
                style={{ transform: `translateX(-50%) rotate(${timeState.hour * 15}deg)` }}
              />
              <span className={styles.clockPin} />
            </div>
            <div className={styles.clockReadout}>
              <span className={styles.timeKicker}>储存时间</span>
              <output data-testid="elapsed-day-value" aria-live="off">第 {timeState.elapsedDay.toFixed(1)} 天</output>
              <span>目标第 {canvasAnimation.to.day} 天</span>
            </div>
          </div>
          <div className={styles.dayNightWindow} style={{ backgroundColor: skyColor(timeState.daylight) }}>
            <span className={styles.celestialIcon} aria-hidden="true">{timeState.isDay ? '☀' : '☾'}</span>
            <div className={styles.dayNightReadout}>
              <strong>{timeState.isDay ? '白昼' : '夜晚'} · <span data-clock-time>{chunk.formatClock(timeState.hour)}</span></strong>
              <span>实验室昼夜同步</span>
            </div>
            <span className={styles.timeRate}>1 秒 = 1 天</span>
            <div className={styles.timeTrack} aria-hidden="true">
              <span style={{ width: `${timeState.progress * 100}%` }} />
            </div>
          </div>
        </section>
      )}
      <div className={styles.resultStage} data-phase={phase}>
        {phase !== '3d' && (
          <div data-banana-svg-fallback aria-hidden={phase === 'loading' ? true : undefined}>
            <BananaConditionCards results={snapshot.results} day={snapshot.day} />
          </div>
        )}
        {phase === '3d' && CanvasComponent && chunk && (
          <Banana3DErrorBoundary onError={handleFallback}>
            <CanvasComponent
              animation={canvasAnimation}
              displayedSnapshot={displayedSnapshot}
              running={running}
              reducedMotion={reducedMotion}
              elevation={elevation}
              onElevationChange={setElevation}
              onFallback={handleFallback}
            />
          </Banana3DErrorBoundary>
        )}
        {phase === 'loading' && (
          <div className={styles.loading} role="status">
            <strong>正在准备香蕉观察实验室</strong>
            <span>加载恒温箱、玻璃门与香蕉果皮…</span>
          </div>
        )}
      </div>
      {phase === '3d' && chunk && (
        <div className={styles.accessibleData} data-testid="banana-3d-accessible-results">
          <h3>当前香蕉黑变比例读数</h3>
          <dl>
            {chunk.CONDITIONS.map((condition, index) => (
              <div key={condition.id}>
                <dt>{condition.origin}香蕉，恒温箱温度 {condition.temperature}</dt>
                <dd data-accessible-browning={condition.id}>
                  {chunk.formatPercent(displayedSnapshot.results[index]?.browning)}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </div>
  );
}

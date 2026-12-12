import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ComponentType } from 'react';
import type { ExperimentRunRecord } from '@shared/experiment/types';
import BunCylindersResult from './BunCylindersResult';
import type { BunCylinderVisual, LabView } from './BunCylindersResult';
import styles from '../styles/ExperimentPresentation.module.css';

// SVG 先就绪。只在支持 WebGL2 的浏览器里按需加载 Three，两个版本共享同一份运行快照。
/** 体积快照（温度→体积 ml；Canvas readout 与插值共用形态） */
type BunVolumeMap = Record<string, number>;

interface Bun3DAnimation {
  key: string;
  from: BunVolumeMap;
  to: BunVolumeMap;
  /** 运行真实开始时钟（performance.now()；冷加载接续锚点，可缺省） */
  startedAt?: number;
}

export interface BunFermentation3DCanvasProps {
  animation: Bun3DAnimation;
  readout: { volumes: BunVolumeMap };
  running: boolean;
  reducedMotion: boolean;
  view: LabView;
  runDurationMs: number;
  initialVolumeMl: number;
  elevation: number;
  onFallback: (_error: unknown) => void;
}

type Bun3DChunkModule = { default: ComponentType<BunFermentation3DCanvasProps> };
type Bun3DChunkLoader = () => Promise<Bun3DChunkModule>;
type Phase = 'loading' | '3d' | 'svg';

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

const defaultChunkLoader: Bun3DChunkLoader = () =>
  import('./bun3d/BunFermentation3DChunk') as Promise<Bun3DChunkModule>;

let chunkLoader: Bun3DChunkLoader = defaultChunkLoader;
/** 已发起的 chunk 加载 promise（成功后跨挂载复用，不重复 import） */
let chunkPromise: Promise<Bun3DChunkModule> | null = null;
/**
 * 会话级失败标记：任一失败路径（chunk reject / Canvas throw /
 * 资产缺失 / 渲染异常 / context lost）后置位。置位后本会话内所有挂载
 * 固定SVG 回退，不再发起加载。仅内存态：不写 storage、不自动重试。
 */
let sessionFailed = false;

/** 测试注入：替换 chunk loader（生产默认为 BunFermentation3DChunk 动态 import） */
export function __setBun3DLoaderForTests(loader: Bun3DChunkLoader): void {
  chunkLoader = loader;
}

/** 测试重置：恢复默认 loader 并清空会话失败标记与缓存 promise */
export function __resetBun3DForTests(): void {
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
    const context = canvas.getContext('webgl2');
    if (!context || context.isContextLost?.()) {
      return false;
    }
    // 预检上下文仅用于能力判断，主动释放，避免实验位重挂时累计上下文。
    context.getExtension?.('WEBGL_lose_context')?.loseContext();
    return true;
  } catch {
    return false;
  }
}

function prefersReducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia(REDUCED_MOTION_QUERY).matches;
}

// 捕获懒加载组件的渲染异常。
class Bun3DErrorBoundary extends React.Component<
  { onError: (_error: unknown) => void; children: React.ReactNode },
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

export default function BunFermentation3DResult({
  current,
  cylinders,
  startVolumes,
  runDurationMs,
  maxVolumeMl,
  initialVolumeMl,
}: {
  current: ExperimentRunRecord | null;
  /** 零态（初始体积）/该次运行的量筒呈现数据（模型 renderResult 计算） */
  cylinders: BunCylinderVisual[];
  /** 动画起始体积（上一运行各温度体积；无上一运行=初始体积） */
  startVolumes: BunVolumeMap;
  /** 一次运行的膨胀动画时长（=原面板 1500ms 锁窗） */
  runDurationMs: number;
  /** 量筒满量程（高度百分比换算） */
  maxVolumeMl: number;
  /** 初始体积（零态/无上一运行的起点） */
  initialVolumeMl: number;
}) {
  const [webglSupported] = useState(() => !sessionFailed && detectWebGLSupport());
  const [fallbackToSvg, setFallbackToSvg] = useState(() => !webglSupported || sessionFailed);
  const [chunk, setChunk] = useState<Bun3DChunkModule | null>(null);
  const [animation, setAnimation] = useState<Bun3DAnimation | null>(null);
  const [settled, setSettled] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(prefersReducedMotion);
  const settleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const phase: Phase = fallbackToSvg ? 'svg' : chunk ? '3d' : 'loading';
  const runKey = current?.expRunId ?? 'idle';
  const [interruptedRun, setInterruptedRun] = useState<string | null>(null);

  /**
   * 运行真实开始时钟（冷加载接续锚点）：运行身份到达即记录，与
   * AssemblyPage 运行锁同拍（先点击后加载的场景 settle 不推迟）。
   * 锚定运行身份（expRunId）而非 current 对象身份——同 run 的重渲染
   * 不得重置锚点。
   */
  const runStartedAtRef = useRef<number | null>(null);
  const activeRun = useRef(runKey);

  React.useLayoutEffect(() => {
    activeRun.current = runKey;
    runStartedAtRef.current = current === null ? null : performance.now();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runKey]);

  const volumes = useMemo<BunVolumeMap>(
    () => Object.fromEntries(cylinders.map(item => [String(item.temperature), item.volume])),
    [cylinders]
  );
  const startMap = useMemo<BunVolumeMap>(
    () =>
      Object.fromEntries(
        cylinders.map(item => [
          String(item.temperature),
          startVolumes[String(item.temperature)] ?? initialVolumeMl,
        ])
      ),
    [cylinders, startVolumes, initialVolumeMl]
  );

  const clearSettleTimer = useCallback(() => {
    if (settleTimerRef.current !== null) {
      clearTimeout(settleTimerRef.current);
      settleTimerRef.current = null;
    }
  }, []);

  useEffect(() => clearSettleTimer, [clearSettleTimer]);

  useEffect(() => {
    if (typeof matchMedia !== 'function') {
      return undefined;
    }
    const query = matchMedia(REDUCED_MOTION_QUERY);
    const update = () => setReducedMotion(query.matches);
    if (!query.addEventListener) {
      query.addListener?.(update);
      return () => query.removeListener?.(update);
    }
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
    clearSettleTimer();
    sessionFailed = true;
    setInterruptedRun(activeRun.current);
    setFallbackToSvg(true);
  }, [clearSettleTimer]);

  // 时间轴唯一驱动：current.expRunId。current=null（未运行/重置）回零并
  // 取消陈旧时钟；新 run 打断旧时钟（从上一运行高度重新膨胀）。
  // 冷加载接续：settle 时钟以 runStartedAt 为锚计算剩余时间；chunk 晚到
  // 不从 t0 重播（面团按已耗进度定位），已超时则直达终态。
  React.useLayoutEffect(() => {
    clearSettleTimer();
    if (!chunk || phase !== '3d' || current === null) {
      setAnimation(null);
      setSettled(true);
      return undefined;
    }
    const startedAt = runStartedAtRef.current;
    const elapsedMs = startedAt === null ? 0 : Math.max(0, performance.now() - startedAt);
    setAnimation({
      key: current.expRunId,
      from: startMap,
      to: volumes,
      startedAt: startedAt ?? undefined,
    });
    if (reducedMotion || runDurationMs <= 0 || elapsedMs >= runDurationMs) {
      // reduced-motion / 零时长 / 加载期已超过总时长：直出终态高度
      setSettled(true);
      return undefined;
    }
    setSettled(false);
    settleTimerRef.current = setTimeout(() => {
      settleTimerRef.current = null;
      setSettled(true);
    }, runDurationMs - elapsedMs);
    return undefined;
    // startMap/volumes 由 runKey 派生（同 run 快照稳定）
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chunk, phase, current, reducedMotion, runDurationMs, clearSettleTimer]);

  const running = chunk !== null && animation !== null && !reducedMotion && !settled;

  const CanvasComponent = chunk?.default ?? null;

  return (
    <div data-testid="bun-fermentation-3d-result" data-bun-3d-state={phase}>
      <BunCylindersResult
        cylinders={cylinders}
        startVolumes={startMap}
        runKey={runKey}
        hours={current?.result.fermentation_time as number | undefined}
        initialVolumeMl={initialVolumeMl}
        maxVolumeMl={maxVolumeMl}
        duration={!current || reducedMotion || interruptedRun === runKey ? 0 : runDurationMs}
        renderCanvas={
          phase === '3d' && CanvasComponent
            ? view => (
                <Bun3DErrorBoundary onError={handleFallback}>
                  <CanvasComponent
                    animation={animation ?? { key: runKey, from: startMap, to: volumes }}
                    readout={{ volumes }}
                    running={running}
                    reducedMotion={reducedMotion}
                    elevation={view.tilt}
                    view={view}
                    initialVolumeMl={initialVolumeMl}
                    runDurationMs={runDurationMs}
                    onFallback={handleFallback}
                  />
                </Bun3DErrorBoundary>
              )
            : undefined
        }
      />
      {phase === 'loading' && (
        <span className={styles.status} role="status">
          正在准备恒温实验室…
        </span>
      )}
    </div>
  );
}

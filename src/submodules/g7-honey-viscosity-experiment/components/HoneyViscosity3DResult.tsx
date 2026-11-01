import React, {
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import type { ComponentType } from 'react';
import type { ExperimentRunRecord } from '@shared/experiment/types';
import HoneyViscosityResultDom from './HoneyViscosityResultDom';
import type { HoneyBeakerVisual } from './HoneyViscosityResultDom';
import styles from './honey3d/HoneyViscosity3D.module.css';

/**
 * honey 3D 正式结果区（纯呈现扩展，不改采集语义；形态承接香蕉 3D 集成）。
 *
 * 边界（蜂蜜 3D 集成票）：
 * - 输入只复用共享实验流程的 current 语义与模型 renderResult 预计算的
 *   beakers（零态/该次运行快照）；调参（params）不提前推算任何结果，
 *   恒温环境标签只为呈现当前设置，不是结果计算；
 * - 时间轴完全由 current.expRunId 驱动：新 expRunId 把小球重置到量筒
 *   顶部并按各自真实落球时间下落（Canvas 内部连续插值）；读数只在
 *   该次运行最长下落时间后统一显示（原 hasCompleted 语义，正式读数
 *   不用插值替代）；current=null（重置）回零并取消时钟；连续 run 自然
 *   打断重启；
 * - 冷加载接续（与 AssemblyPage 运行锁同一锚点）：运行身份到达即记录
 *   真实开始时间（runStartedAt，不依赖 chunk 就绪）；chunk/GLB 晚到时
 *   3D 按剩余时间接续（reveal 时钟=时长-已耗），加载超过总时长则直达
 *   终态——读数不晚于原"最长下落时间"契约，也不从 t0 重播（Canvas 的
 *   小球按同一运行时钟定位）；加载期间原 DOM 结果保持可见并继续其
 *   原 CSS 动画（loading 为非遮挡小徽标，不做不透明全屏覆盖）；
 * - 几何 API 不静态导入（honey3dGeometry 反向依赖正式模型，静态导入
 *   会形成 model → Result → geometry → model 循环），一律来自已加载
 *   chunk 的命名空间；DOM 回退模式不触发任何 chunk/几何依赖；
 * - 正式实验初始为 0° 正面视角，不显示视角按钮栏；画布内可直接拖拽
 *   旋转和俯仰。视角为纯呈现状态，不 updateInstanceValue、不
 *   logOperation、不 collectAnswer、不影响 PAGE_IDLE；
 * - 同步 WebGL 预检（预检 context 主动释放）：不支持时直接原 DOM 结果，
 *   绝不触发 chunk 加载；
 * - chunk 用可 catch 的手动动态 import（无裸 React.lazy）：加载期间显示
 *   原 DOM 结果占位；Canvas/chunk/useGLTF/必需资产/渲染异常/context
 *   lost 统一 onFallback → 原 DOM 回退，并置模块级会话失败标记：本会话
 *   （Page09–12 挂载的实验位）固定 DOM 回退，不重复加载、不写 storage、
 *   不提供重试；
 * - three/@react-three/fiber/@react-three/drei 只经本模块的动态 import
 *   进入生产 chunk，不进主包；
 * - 测试注入：__setHoney3DLoaderForTests / __resetHoney3DForTests 仅
 *   替换本模块的 loader 与失败标记，不进入任何采集状态。
 */

/** 该次运行的落球快照（chunk 命名空间与 Canvas 共用形态） */
interface Honey3DRunSnapshot {
  temperature: number;
  fallTimes: Record<string, number>;
}

interface Honey3DAnimation {
  key: string;
  snapshot: Honey3DRunSnapshot | null;
  /** 运行真实开始时钟（performance.now()；冷加载接续锚点，可缺省） */
  startedAt?: number;
}

export interface HoneyViscosity3DCanvasProps {
  animation: Honey3DAnimation;
  readout: Honey3DRunSnapshot | null;
  running: boolean;
  reducedMotion: boolean;
  rotationRequest?: { direction: number; key: number };
  elevation: number;
  temperature: number;
  onElevationChange?: (value: number) => void;
  onFallback?: (error: unknown) => void;
}

type Honey3DChunkModule = { default: ComponentType<HoneyViscosity3DCanvasProps> };
type Honey3DChunkLoader = () => Promise<Honey3DChunkModule>;
type Phase = 'loading' | '3d' | 'svg';

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

const defaultChunkLoader: Honey3DChunkLoader = () =>
  import('./honey3d/HoneyViscosity3DChunk') as Promise<Honey3DChunkModule>;

let chunkLoader: Honey3DChunkLoader = defaultChunkLoader;
/** 已发起的 chunk 加载 promise（成功后跨挂载复用，不重复 import） */
let chunkPromise: Promise<Honey3DChunkModule> | null = null;
/**
 * 会话级失败标记：任一失败路径（chunk reject / Canvas throw / GLB 失败 /
 * 资产缺失 / 渲染异常 / context lost）后置位。置位后本会话内所有挂载
 * 固定原 DOM 回退，不再发起加载。仅内存态：不写 storage、不自动重试。
 */
let sessionFailed = false;

/** 测试注入：替换 chunk loader（生产默认为 HoneyViscosity3DChunk 动态 import） */
export function __setHoney3DLoaderForTests(loader: Honey3DChunkLoader): void {
  chunkLoader = loader;
}

/** 测试重置：恢复默认 loader 并清空会话失败标记与缓存 promise */
export function __resetHoney3DForTests(): void {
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

/**
 * Result 级错误边界：承接 chunk 模块/Canvas 渲染抛错（真实 Canvas 内部
 * 另有 SceneErrorBoundary → onFallback，两路都汇聚到统一回退）。
 */
class Honey3DErrorBoundary extends React.Component<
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

export default function HoneyViscosity3DResult({
  current,
  beakers,
  temperature,
}: {
  current: ExperimentRunRecord | null;
  /** 零态（fallTime=0）/该次运行的量筒呈现数据（模型 renderResult 计算） */
  beakers: HoneyBeakerVisual[];
  /** 恒温环境标签（当前设置或该次运行温度，仅呈现） */
  temperature: number;
}) {
  const [webglSupported] = useState(detectWebGLSupport);
  const [fallbackToSvg, setFallbackToSvg] = useState(() => !webglSupported || sessionFailed);
  const [chunk, setChunk] = useState<Honey3DChunkModule | null>(null);
  const [animation, setAnimation] = useState<Honey3DAnimation | null>(null);
  const [readout, setReadout] = useState<Honey3DRunSnapshot | null>(null);
  const [elevation, setElevation] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(prefersReducedMotion);
  const revealTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const phase: Phase = fallbackToSvg ? 'svg' : chunk ? '3d' : 'loading';
  const runKey = current?.expRunId ?? 'idle';
  const animating = current !== null;

  /**
   * 运行真实开始时钟（冷加载接续锚点）：运行身份到达即记录，与
   * AssemblyPage 运行锁同拍（先点击后加载的场景读数不推迟）。
   * 锚定运行身份（expRunId）而非 current 对象身份——同 run 的重渲染
   * 不得重置锚点。
   */
  const runStartedAtRef = useRef<number | null>(null);

  useEffect(() => {
    runStartedAtRef.current = current === null ? null : performance.now();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runKey]);

  const clearRevealTimer = useCallback(() => {
    if (revealTimerRef.current !== null) {
      clearTimeout(revealTimerRef.current);
      revealTimerRef.current = null;
    }
  }, []);

  useEffect(() => clearRevealTimer, [clearRevealTimer]);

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
    clearRevealTimer();
    sessionFailed = true;
    setFallbackToSvg(true);
  }, [clearRevealTimer]);

  // 时间轴唯一驱动：current.expRunId。current=null（未运行/重置）回零并
  // 取消陈旧时钟；新 run 打断旧时钟。读数在最长下落时间后统一显示。
  // 冷加载接续：reveal 时钟以 runStartedAt 为锚计算剩余时间；chunk 晚到
  // 不从 t0 重播，已超时则直达终态。
  useEffect(() => {
    clearRevealTimer();
    if (!chunk || phase !== '3d' || current === null) {
      setAnimation(null);
      setReadout(null);
      return undefined;
    }
    const fallTimes: Record<string, number> = {};
    beakers.forEach(beaker => {
      fallTimes[String(beaker.waterContent)] = beaker.fallTime;
    });
    const snapshot: Honey3DRunSnapshot = {
      temperature: Number((current.result as { temperature?: unknown }).temperature ?? temperature),
      fallTimes,
    };
    const durationMs = Math.round(Math.max(0, ...Object.values(fallTimes)) * 1000);
    const startedAt = runStartedAtRef.current;
    const elapsedMs = startedAt === null ? 0 : Math.max(0, performance.now() - startedAt);
    setAnimation({ key: current.expRunId, snapshot, startedAt: startedAt ?? undefined });
    if (reducedMotion || durationMs <= 0 || elapsedMs >= durationMs) {
      // reduced-motion / 零时长 / 加载期已超过总时长：直出终态
      //（小球到底+读数就位），不启动时钟
      setReadout(snapshot);
      return undefined;
    }
    setReadout(null);
    revealTimerRef.current = setTimeout(() => {
      revealTimerRef.current = null;
      setReadout(snapshot);
    }, durationMs - elapsedMs);
    return undefined;
    // beakers 由 runKey 派生（同 run 快照稳定）；temperature 仅作缺省回退
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chunk, phase, current, reducedMotion, clearRevealTimer]);

  const running = chunk !== null && animation !== null && !reducedMotion && readout === null;

  const CanvasComponent = chunk?.default ?? null;

  return (
    <div data-testid="honey-viscosity-3d-result" data-honey-3d-state={phase}>
      <div className={styles.resultStage} data-phase={phase}>
        {phase !== '3d' && (
          <div data-honey-dom-fallback>
            <HoneyViscosityResultDom
              beakers={beakers}
              animating={animating}
              revealDelayMs={Math.round(Math.max(0, ...beakers.map(item => item.fallTime)) * 1000)}
              runKey={runKey}
            />
          </div>
        )}
        {phase === '3d' && CanvasComponent && (
          <Honey3DErrorBoundary onError={handleFallback}>
            <CanvasComponent
              animation={animation ?? { key: runKey, snapshot: null }}
              readout={readout}
              running={running}
              reducedMotion={reducedMotion}
              elevation={elevation}
              temperature={temperature}
              onElevationChange={setElevation}
              onFallback={handleFallback}
            />
          </Honey3DErrorBoundary>
        )}
        {phase === 'loading' && (
          <div className={styles.loading} role="status">
            <span className={styles.loadingDot} aria-hidden="true" />
            正在准备落球实验室…
          </div>
        )}
      </div>
      {phase === '3d' && (
        <div className={styles.accessibleData} data-testid="honey-3d-accessible-times">
          <h3>当前落球时间读数</h3>
          <dl>
            {beakers.map(beaker => (
              <div key={beaker.waterContent}>
                <dt>含水量 {beaker.waterContent}%</dt>
                <dd data-accessible-time={beaker.waterContent}>
                  {(readout?.fallTimes?.[String(beaker.waterContent)] ?? 0).toFixed(1)} s
                </dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </div>
  );
}

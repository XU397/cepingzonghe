import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { ComponentType } from 'react';
import type { ExperimentRunRecord } from '@shared/experiment/types';
import BunCylindersResult from './BunCylindersResult';
import type { BunCylinderVisual } from './BunCylindersResult';
import styles from './bun3d/BunFermentation3D.module.css';

/**
 * bun 3D 正式结果区（纯呈现扩展，不改采集语义；形态承接香蕉 3D 集成）。
 *
 * 边界（馒头 3D 集成票）：
 * - 输入只复用共享实验流程的 current/previous 语义与模型 renderResult
 *   预计算的 cylinders/startVolumes（上一运行→当前运行的连续高度来源）；
 *   调参（params）不提前推算任何结果；
 * - 时间轴完全由 current.expRunId 驱动：新 expRunId 从上一运行（无上一
 *   运行=初始 70ml）高度起按 1.5s 连续膨胀到本次运行目标体积（Canvas
 *   内部缓动插值，不在节点突跳）；体积读数即时显示目标值（原面板语义，
 *   正式读数不用插值替代）；current=null（重置）回零并取消时钟；连续
 *   run 自然打断重启；
 * - 冷加载接续（与 AssemblyPage 运行锁同一锚点）：运行身份到达即记录
 *   真实开始时间（runStartedAt，不依赖 chunk 就绪）；chunk/GLB 晚到时
 *   3D 按剩余时间接续（settle 时钟=时长-已耗；面团按已耗进度定位），
 *   加载超过总时长则直达终态——settle 不晚于原 1500ms 契约，也不从
 *   t0 重播；加载期间原 DOM 结果保持可见并继续其原 CSS 过渡（loading
 *   为非遮挡小徽标，不做不透明全屏覆盖）；
 * - 几何 API 不静态导入（bun3dGeometry 反向依赖正式模型，静态导入会
 *   形成 model → Result → geometry → model 循环），一律来自已加载
 *   chunk 的命名空间；DOM 回退模式不触发任何 chunk/几何依赖；
 * - 正式实验初始为 0° 正面视角，不显示视角按钮栏；画布内可直接拖拽
 *   旋转和俯仰。视角为纯呈现状态，不 updateInstanceValue、不
 *   logOperation、不 collectAnswer、不影响 PAGE_IDLE；
 * - 同步 WebGL 预检（预检 context 主动释放）：不支持时直接原 DOM 结果，
 *   绝不触发 chunk 加载；
 * - chunk 用可 catch 的手动动态 import（无裸 React.lazy）：加载期间显示
 *   原 DOM 结果占位；Canvas/chunk/useGLTF/必需资产/渲染异常/context
 *   lost 统一 onFallback → 原 DOM 回退，并置模块级会话失败标记：本会话
 *   （挂载实验位的页面）固定 DOM 回退，不重复加载、不写 storage、
 *   不提供重试；
 * - three/@react-three/fiber/@react-three/drei 只经本模块的动态 import
 *   进入生产 chunk，不进主包；
 * - 测试注入：__setBun3DLoaderForTests / __resetBun3DForTests 仅替换
 *   本模块的 loader 与失败标记，不进入任何采集状态。
 */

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
  rotationRequest?: { direction: number; key: number };
  elevation: number;
  onElevationChange?: (value: number) => void;
  onFallback?: (error: unknown) => void;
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
 * 会话级失败标记：任一失败路径（chunk reject / Canvas throw / GLB 失败 /
 * 资产缺失 / 渲染异常 / context lost）后置位。置位后本会话内所有挂载
 * 固定原 DOM 回退，不再发起加载。仅内存态：不写 storage、不自动重试。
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
    const context = canvas.getContext('webgl2') ?? canvas.getContext('webgl');
    if (!context) {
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

/**
 * Result 级错误边界：承接 chunk 模块/Canvas 渲染抛错（真实 Canvas 内部
 * 另有 SceneErrorBoundary → onFallback，两路都汇聚到统一回退）。
 */
class Bun3DErrorBoundary extends React.Component<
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
  const [webglSupported] = useState(detectWebGLSupport);
  const [fallbackToSvg, setFallbackToSvg] = useState(() => !webglSupported || sessionFailed);
  const [chunk, setChunk] = useState<Bun3DChunkModule | null>(null);
  const [animation, setAnimation] = useState<Bun3DAnimation | null>(null);
  const [settled, setSettled] = useState(true);
  const [elevation, setElevation] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(prefersReducedMotion);
  const settleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const phase: Phase = fallbackToSvg ? 'svg' : chunk ? '3d' : 'loading';
  const runKey = current?.expRunId ?? 'idle';
  const animating = current !== null;

  /**
   * 运行真实开始时钟（冷加载接续锚点）：运行身份到达即记录，与
   * AssemblyPage 运行锁同拍（先点击后加载的场景 settle 不推迟）。
   * 锚定运行身份（expRunId）而非 current 对象身份——同 run 的重渲染
   * 不得重置锚点。
   */
  const runStartedAtRef = useRef<number | null>(null);

  useEffect(() => {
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
        cylinders.map(item => [String(item.temperature), startVolumes[String(item.temperature)] ?? initialVolumeMl])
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
    setFallbackToSvg(true);
  }, [clearSettleTimer]);

  // 时间轴唯一驱动：current.expRunId。current=null（未运行/重置）回零并
  // 取消陈旧时钟；新 run 打断旧时钟（从上一运行高度重新膨胀）。
  // 冷加载接续：settle 时钟以 runStartedAt 为锚计算剩余时间；chunk 晚到
  // 不从 t0 重播（面团按已耗进度定位），已超时则直达终态。
  useEffect(() => {
    clearSettleTimer();
    if (!chunk || phase !== '3d' || current === null) {
      setAnimation(null);
      setSettled(true);
      return undefined;
    }
    const startedAt = runStartedAtRef.current;
    const elapsedMs = startedAt === null ? 0 : Math.max(0, performance.now() - startedAt);
    setAnimation({ key: current.expRunId, from: startMap, to: volumes, startedAt: startedAt ?? undefined });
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
      <div className={styles.resultStage} data-phase={phase}>
        {phase !== '3d' && (
          <div data-bun-dom-fallback>
            <BunCylindersResult
              cylinders={cylinders}
              animating={animating}
              runKey={runKey}
              startVolumes={startVolumes}
              maxVolumeMl={maxVolumeMl}
            />
          </div>
        )}
        {phase === '3d' && CanvasComponent && (
          <Bun3DErrorBoundary onError={handleFallback}>
            <CanvasComponent
              animation={animation ?? { key: runKey, from: startMap, to: volumes }}
              readout={{ volumes }}
              running={running}
              reducedMotion={reducedMotion}
              elevation={elevation}
              onElevationChange={setElevation}
              onFallback={handleFallback}
            />
          </Bun3DErrorBoundary>
        )}
        {phase === 'loading' && (
          <div className={styles.loading} role="status">
            <span className={styles.loadingDot} aria-hidden="true" />
            正在准备恒温实验室…
          </div>
        )}
      </div>
      {phase === '3d' && (
        <div className={styles.accessibleData} data-testid="bun-3d-accessible-volumes">
          <h3>当前体积读数</h3>
          <dl>
            {cylinders.map(cylinder => (
              <div key={cylinder.temperature}>
                <dt>{cylinder.temperature}°C</dt>
                <dd data-accessible-volume={cylinder.temperature}>
                  {cylinder.volume.toFixed(1)} ml
                </dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </div>
  );
}

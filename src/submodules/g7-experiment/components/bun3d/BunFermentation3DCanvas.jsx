/* eslint-disable react/no-unknown-property */
/**
 * bun 发酵 3D 场景 Canvas（自 g7 dev 小样提升为任务私有正式实现）。
 *
 * 仅经 components/BunFermentation3DResult.tsx 的手动动态 import 进入
 * 生产 chunk（three/@react-three/fiber/@react-three/drei 不进主包）。
 * 相对 dev 小样的差异（呈现层接线，不改采集与结果语义）：
 * - 新增 onFallback：Canvas/chunk/useGLTF/必需资产/渲染异常统一上报，
 *   由调用方回退原 DOM 结果；onCreated 内注册 webglcontextlost 同样
 *   走该出口（卸载时移除监听）。
 * - 必需资产校验移到渲染期（useMemo）——任何缺资产在错误边界内确定
 *   性失败，而不是依赖 passive effect 的错误路由。
 * - 相机同步 onChange 回写俯仰（正式初始 0° 正面，画布内可拖拽旋转
 *   和俯仰；极角约束 minPolar=rad(90-maxElevation) <= maxPolar=rad
 *   (90-minElevation)）。
 * - 面团从上一运行高度到当前运行高度连续膨胀（useFrame 按
 *   RUN_ANIMATION_MS 缓动插值，不在节点突跳）。
 * - 画布宿主暴露 E2E 可观测属性：data-bun-view-control（拖拽锁豁免
 *   标记）、data-camera-elevation、data-scene-ready、data-run-key、
 *   data-running；每个量筒面团带 data-dough-marker 连续体积探针。
 * 保留：相机/视角、DPR/demand、SceneErrorBoundary、资产校验、
 * aria 读数与刻度标签。
 */
import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Html, OrbitControls, OrthographicCamera, useGLTF } from '@react-three/drei';
import { DoubleSide, MathUtils, Spherical, Vector3 } from 'three';
import modelUrl from './assets/bun-fermentation-kit.glb?url';
import { RUN_ANIMATION_MS } from '../../models/bunFermentationModel';
import {
  BENCH_LAYOUT,
  BUN_ORBIT_POLAR,
  BUN_VIEW,
  DISPLAY_MAX_VOLUME_ML,
  doughMarkerState,
  easeInOutCubic,
  interpolateVolumes,
  stationPositions,
  volumeToHeight,
} from './bun3dGeometry';
import styles from './BunFermentation3D.module.css';

const CAMERA_TARGET = [0, 1.15, 0];
const CAMERA_AZIMUTH = 0.18;
const CAMERA_MIN_AZIMUTH = -0.42;
const CAMERA_MAX_AZIMUTH = 0.72;
// 正式初始 0° 正面机位（与 dev 默认 28° 俯仰共存：按 elevation 选择）
const CAMERA_FRONT_POSITION = [2.4, CAMERA_TARGET[1], 13.53];
const CAMERA_TILT_POSITION = [2.4, 7.4, 12];
const CAMERA_POLAR = MathUtils.degToRad(90 - BUN_VIEW.default);
// 正式 elevation 域为 0..max（初始 0° 正面）：minPolar=rad(90-max)、
// maxPolar=rad(90-0)=90°——保证初始机位在约束内，首次拖拽无视角突跳
const MIN_POLAR = BUN_ORBIT_POLAR.minPolar;
const MAX_POLAR = BUN_ORBIT_POLAR.maxPolar;
const ROTATION_STEP = Math.PI / 12;
const STATIONS = stationPositions();
// 刻度与原 DOM 量筒一致：满量程 250ml、50ml 步进（顶部 250 为量筒口）
const SCALE_MARKS = [50, 100, 150, 200];
const REQUIRED_ASSETS = ['LabBench', 'Incubator', 'CylinderTray', 'CylinderGlass', 'CylinderScale', 'Dough'];

class SceneErrorBoundary extends React.Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error) {
    this.props.onError?.(error);
  }

  render() {
    return this.state.error ? null : this.props.children;
  }
}

function ResponsiveCamera({ elevation }) {
  const camera = useRef(null);
  const size = useThree(state => state.size);
  const [initialPosition] = useState(() => (
    elevation === 0 ? CAMERA_FRONT_POSITION : CAMERA_TILT_POSITION
  ));
  useEffect(() => {
    if (!camera.current) return;
    const currentElevation = Number.isFinite(elevation) ? elevation : BUN_VIEW.default;
    const topRatio = Math.max(0, (currentElevation - BUN_VIEW.default) / (BUN_VIEW.max - BUN_VIEW.default));
    camera.current.zoom = Math.min(size.width / 10.7, size.height / 5.55) * (1 - topRatio * 0.08);
    camera.current.lookAt(...CAMERA_TARGET);
    camera.current.updateProjectionMatrix();
  }, [size, elevation]);
  return (
    <OrthographicCamera
      ref={camera}
      makeDefault
      position={initialPosition}
      near={0.1}
      far={100}
    />
  );
}

function applyCameraView(camera, controls, spherical) {
  const target = new Vector3(...CAMERA_TARGET);
  camera.position.copy(target).add(new Vector3().setFromSpherical(spherical));
  camera.lookAt(target);
  controls?.update();
}

function CameraController({ request, elevation, onElevationChange }) {
  const controls = useRef(null);
  const camera = useThree(state => state.camera);

  useEffect(() => {
    if (!controls.current) return;
    const target = new Vector3(...CAMERA_TARGET);
    const spherical = new Spherical().setFromVector3(camera.position.clone().sub(target));
    spherical.phi = MathUtils.degToRad(90 - elevation);
    applyCameraView(camera, controls.current, spherical);
  }, [camera, elevation]);

  useEffect(() => {
    if (!controls.current || !request?.key) return;
    const target = new Vector3(...CAMERA_TARGET);
    const spherical = new Spherical().setFromVector3(camera.position.clone().sub(target));
    spherical.theta = request.direction === 0
      ? CAMERA_AZIMUTH
      : MathUtils.clamp(
          spherical.theta + request.direction * ROTATION_STEP,
          CAMERA_MIN_AZIMUTH,
          CAMERA_MAX_AZIMUTH
        );
    if (request.direction === 0) spherical.phi = CAMERA_POLAR;
    applyCameraView(camera, controls.current, spherical);
    if (request.direction === 0) onElevationChange?.(BUN_VIEW.default);
  }, [camera, request, onElevationChange]);

  const syncElevation = () => {
    const target = new Vector3(...CAMERA_TARGET);
    const spherical = new Spherical().setFromVector3(camera.position.clone().sub(target));
    const next = Math.round(90 - MathUtils.radToDeg(spherical.phi));
    // 与极角约束同域：正式 elevation 域 0..max（dev 滑杆 12..56 为其子集）
    onElevationChange?.(MathUtils.clamp(next, 0, BUN_VIEW.max));
  };

  return (
    <OrbitControls
      ref={controls}
      makeDefault
      target={CAMERA_TARGET}
      enableZoom={false}
      enablePan={false}
      enableDamping={false}
      rotateSpeed={0.55}
      minPolarAngle={MIN_POLAR}
      maxPolarAngle={MAX_POLAR}
      minAzimuthAngle={CAMERA_MIN_AZIMUTH}
      maxAzimuthAngle={CAMERA_MAX_AZIMUTH}
      onChange={syncElevation}
    />
  );
}

function ModelAsset({ scene, asset, castShadow = true, glass = false, ...props }) {
  const object = useMemo(() => {
    const source = scene.getObjectByName(asset);
    if (!source) return null;
    const clone = source.clone(true);
    clone.position.set(0, 0, 0);
    clone.traverse(node => {
      if (!node.isMesh) return;
      node.castShadow = castShadow && !glass;
      node.receiveShadow = !glass;
      if (glass) {
        // 克隆材质：玻璃单独调透明度，不污染 GLTF 共享原材质
        node.material = node.material.clone();
        node.material.transparent = true;
        node.material.depthWrite = false;
        node.material.opacity = 0.16;
        node.material.side = DoubleSide;
        node.material.renderOrder = 4;
      }
    });
    return clone;
  }, [asset, castShadow, glass, scene]);

  // 克隆材质随克隆对象卸载释放；GLTF 共享原材质交还 useGLTF 缓存管理
  useEffect(() => () => {
    if (!glass || !object) return;
    object.traverse(node => {
      if (!node.isMesh) return;
      const materials = Array.isArray(node.material) ? node.material : [node.material];
      materials.forEach(material => material.dispose());
    });
  }, [glass, object]);

  return object ? <primitive object={object} {...props} /> : null;
}

function Dough({ scene, temperature, position, animation, running, reducedMotion }) {
  const group = useRef(null);
  const marker = useRef(null);
  const elapsed = useRef(0);
  const invalidate = useThree(state => state.invalidate);
  const key = String(temperature);
  const declarativeMarker = doughMarkerState(animation, running, reducedMotion, key);

  const syncMarker = volume => {
    if (!marker.current) return;
    marker.current.setAttribute('data-dough-volume', Number(volume).toFixed(2));
    marker.current.setAttribute('data-dough-height', volumeToHeight(volume).toFixed(3));
  };

  const applyVolume = volume => {
    if (!group.current) return;
    group.current.scale.y = volumeToHeight(volume) / BENCH_LAYOUT.doughModelHeight;
    syncMarker(volume);
  };

  useEffect(() => {
    // 冷加载接续：优先用 Result 传入的真实运行开始时钟——chunk/GLB 晚到
    // 时面团按已耗进度定位后继续膨胀，不从起始高度重播；无锚点场景
    //（dev Harness）退回从 0 起步。
    const anchor = animation.startedAt ?? null;
    if (running && !reducedMotion && anchor !== null) {
      const offsetMs = Math.min(RUN_ANIMATION_MS, Math.max(0, performance.now() - anchor));
      elapsed.current = offsetMs;
      const volumes = interpolateVolumes(
        animation.from,
        animation.to,
        easeInOutCubic(offsetMs / RUN_ANIMATION_MS)
      );
      applyVolume(volumes[key]);
    } else {
      elapsed.current = 0;
      applyVolume(reducedMotion || !running ? animation.to[key] : animation.from[key]);
    }
    invalidate();
    // The animation identity deliberately controls the start snapshot.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [animation, running, reducedMotion, invalidate]);

  useFrame((_, delta) => {
    if (!running || reducedMotion || !group.current) return;
    elapsed.current = Math.min(RUN_ANIMATION_MS, elapsed.current + Math.min(delta, 0.1) * 1000);
    const progress = easeInOutCubic(elapsed.current / RUN_ANIMATION_MS);
    const volumes = interpolateVolumes(animation.from, animation.to, progress);
    applyVolume(volumes[key]);
  });

  return (
    <group ref={group} position={position} scale={[1, volumeToHeight(animation.to[key]) / BENCH_LAYOUT.doughModelHeight, 1]}>
      <ModelAsset scene={scene} asset="Dough" castShadow={false} />
      {/* 连续过程探针（aria 隐藏；供 E2E 观察面团高度连续不突跳）。属性
          从当前 props 声明式计算（终态/零态直达正确），运行中的连续值仍由
          useFrame 命令式覆盖，格式与 syncMarker 一致。 */}
      <Html position={[0, 0, 0]} zIndexRange={[90, 0]} style={{ pointerEvents: 'none' }}>
        <div
          ref={marker}
          data-dough-marker={temperature}
          data-dough-volume={declarativeMarker.volume.toFixed(2)}
          data-dough-height={declarativeMarker.height.toFixed(3)}
          style={{ display: 'none' }}
          aria-hidden="true"
        />
      </Html>
    </group>
  );
}

function FermentationStation({ scene, temperature, position, readout, animation, running, reducedMotion }) {
  const volume = readout.volumes[String(temperature)] ?? 70;
  return (
    <group position={position}>
      <ModelAsset scene={scene} asset="Incubator" />
      <ModelAsset scene={scene} asset="CylinderTray" position={[0, 0.34, 0.10]} />
      <Dough
        scene={scene}
        temperature={temperature}
        position={[0, BENCH_LAYOUT.cylinderBaseY, 0.10]}
        animation={animation}
        running={running}
        reducedMotion={reducedMotion}
      />
      <ModelAsset scene={scene} asset="CylinderScale" position={[0, BENCH_LAYOUT.cylinderBaseY, 0.10]} castShadow={false} />
      <ModelAsset scene={scene} asset="CylinderGlass" position={[0, 0.46, 0.10]} glass />
      {SCALE_MARKS.map(mark => (
        <Html
          key={mark}
          position={[
            -0.40,
            BENCH_LAYOUT.cylinderBaseY + (mark / DISPLAY_MAX_VOLUME_ML) * BENCH_LAYOUT.cylinderHeight,
            0.58,
          ]}
          center
          occlude={false}
          zIndexRange={[99, 0]}
          style={{ pointerEvents: 'none' }}
        >
          <span className={styles.scaleLabel} aria-hidden="true">{mark}</span>
        </Html>
      ))}
      <Html position={[0, 3.60, 0]} center occlude={false} zIndexRange={[100, 0]} style={{ pointerEvents: 'none' }}>
        <div className={styles.temperatureLabel} data-temperature-label={temperature}>{temperature}°C</div>
      </Html>
      <Html position={[0, 0.23, 1.02]} center occlude={false} zIndexRange={[100, 0]} style={{ pointerEvents: 'none' }}>
        <div className={styles.volumeLabel} data-volume-reading={temperature} data-running={running}>
          {volume.toFixed(1)} ml
        </div>
      </Html>
    </group>
  );
}

function LabScene({ animation, readout, running, reducedMotion, rotationRequest, elevation, onElevationChange, onReady }) {
  const { scene } = useGLTF(modelUrl);
  const gl = useThree(state => state.gl);

  // 必需资产校验在渲染期执行：缺资产直接抛错并被 SceneErrorBoundary
  // 捕获（统一 onFallback），不依赖 passive effect 的错误路由。
  useMemo(() => {
    const missing = REQUIRED_ASSETS.filter(name => !scene.getObjectByName(name));
    if (missing.length) throw new Error(`Missing fermentation assets: ${missing.join(', ')}`);
    return null;
  }, [scene]);

  useEffect(() => {
    gl.shadowMap.needsUpdate = true;
    onReady?.();
  }, [gl, onReady]);

  return (
    <>
      <color attach="background" args={['#eef4e8']} />
      <fog attach="fog" args={['#eef4e8', 18, 34]} />
      <ResponsiveCamera elevation={elevation} />
      <CameraController
        request={rotationRequest}
        elevation={elevation}
        onElevationChange={onElevationChange}
      />
      <ambientLight intensity={0.85} />
      <hemisphereLight args={['#fffdf2', '#82977d', 0.85]} />
      <directionalLight
        position={[-4, 9, 7]}
        intensity={1.8}
        color="#fff7e8"
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-left={-7}
        shadow-camera-right={7}
        shadow-camera-top={7}
        shadow-camera-bottom={-5}
        shadow-normalBias={0.035}
      />
      <directionalLight position={[6, 4, -4]} intensity={0.65} color="#d8ebe5" />
      <ModelAsset scene={scene} asset="LabBench" />
      {STATIONS.map(({ temperature, position }) => (
        <FermentationStation
          key={temperature}
          scene={scene}
          temperature={temperature}
          position={position}
          readout={readout}
          animation={animation}
          running={running}
          reducedMotion={reducedMotion}
        />
      ))}
      <ContactShadows position={[0, 0.012, 0]} opacity={0.10} scale={13} blur={2.4} far={5} frames={1} />
      <mesh position={[0, -1.72, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[60, 60]} />
        {/* 地面与背景/雾同色 + 不受光照的基础材质：斜俯视时保持浅 sage 不变暗（同香蕉修复） */}
        <meshBasicMaterial color="#eef4e8" toneMapped={false} />
      </mesh>
    </>
  );
}

export default function BunFermentation3DCanvas(props) {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState(null);
  const contextLostCleanupRef = useRef(null);
  const failedRef = useRef(false);
  const onFallbackRef = useRef(props.onFallback);
  onFallbackRef.current = props.onFallback;
  const handleFallback = useMemo(() => value => {
    if (failedRef.current) return;
    failedRef.current = true;
    setError(value);
    onFallbackRef.current?.(value);
  }, []);
  const handleReady = useMemo(() => () => setReady(true), []);
  useEffect(
    () => () => {
      contextLostCleanupRef.current?.();
      contextLostCleanupRef.current = null;
    },
    []
  );
  const handleCreated = useMemo(() => ({ gl }) => {
    gl.shadowMap.autoUpdate = false;
    gl.shadowMap.needsUpdate = true;
    const handleContextLost = () => handleFallback(new Error('webglcontextlost'));
    gl.domElement.addEventListener('webglcontextlost', handleContextLost);
    contextLostCleanupRef.current = () => {
      gl.domElement?.removeEventListener('webglcontextlost', handleContextLost);
    };
  }, [handleFallback]);
  const volumes = TEMPERATURES_FOR_ARIA(props.readout);

  return (
    <div
      className={styles.canvasHost}
      data-bun-3d-canvas
      data-scene-ready={ready && !error ? 'true' : 'false'}
      data-camera-view="interactive"
      data-camera-elevation={props.elevation ?? 0}
      data-run-key={props.animation?.key ?? 'idle'}
      data-running={props.running ? 'true' : 'false'}
      data-bun-view-control
    >
      {!error && (
        <SceneErrorBoundary onError={handleFallback}>
          <Canvas
            shadows
            dpr={[1, 1.5]}
            frameloop={props.running ? 'always' : 'demand'}
            gl={{ antialias: true, alpha: false, powerPreference: 'high-performance' }}
            onCreated={handleCreated}
            role="img"
            aria-label={`五个恒温发酵量筒，当前读数：${volumes}`}
          >
            <SceneErrorBoundary onError={handleFallback}>
              <Suspense fallback={null}>
                <LabScene {...props} onReady={handleReady} />
              </Suspense>
            </SceneErrorBoundary>
          </Canvas>
        </SceneErrorBoundary>
      )}
      {!ready && !error && (
        <div className={styles.sceneLoading} role="status">
          <strong>正在准备恒温实验室</strong><span>加载玻璃量筒与发酵模型…</span>
        </div>
      )}
      {error && (
        <div className={styles.sceneError} role="alert">
          <strong>3D 场景未能启动</strong><span>请确认浏览器已启用 WebGL，或使用支持三维渲染的浏览器。</span>
        </div>
      )}
    </div>
  );
}

function TEMPERATURES_FOR_ARIA(readout) {
  return Object.entries(readout.volumes)
    .map(([temperature, volume]) => `${temperature}°C ${Number(volume).toFixed(1)} ml`)
    .join('，');
}

useGLTF.preload(modelUrl);

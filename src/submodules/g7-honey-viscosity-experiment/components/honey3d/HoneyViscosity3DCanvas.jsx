/* eslint-disable react/no-unknown-property */
/**
 * honey 落球黏度 3D 场景 Canvas（自 g7 dev 小样提升为任务私有正式实现）。
 *
 * 仅经 components/HoneyViscosity3DResult.tsx 的手动动态 import 进入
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
 * - 画布宿主暴露 E2E 可观测属性：data-honey-view-control（拖拽锁豁免
 *   标记）、data-camera-elevation、data-scene-ready、data-run-key、
 *   data-running；每个量筒小球带 data-ball-marker 连续位置探针。
 * 保留：相机/视角、蜂蜜液体材质、DPR/demand、SceneErrorBoundary、
 * 资产校验、aria 读数与刻度标签。
 */
import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Html, OrbitControls, OrthographicCamera, useGLTF } from '@react-three/drei';
import { DoubleSide, MathUtils, Spherical, Vector3 } from 'three';
import modelUrl from './assets/honey-viscosity-kit.glb?url';
import {
  HONEY_LAYOUT,
  HONEY_ORBIT_POLAR,
  HONEY_VIEW,
  ballMarkerState,
  ballYAtTime,
  fallProgress,
  stationPositions,
} from './honey3dGeometry';
import styles from './HoneyViscosity3D.module.css';

const CAMERA_TARGET = [0, 1.72, 0];
const CAMERA_AZIMUTH = 0.12;
const CAMERA_MIN_AZIMUTH = -0.38;
const CAMERA_MAX_AZIMUTH = 0.62;
// 正式初始 0° 正面机位（与 dev 默认 26° 俯仰共存：按 elevation 选择）
const CAMERA_FRONT_POSITION = [2.1, CAMERA_TARGET[1], 13.19];
const CAMERA_TILT_POSITION = [2.1, 7.2, 12];
const CAMERA_POLAR = MathUtils.degToRad(90 - HONEY_VIEW.default);
// 正式 elevation 域为 0..max（初始 0° 正面）：minPolar=rad(90-max)、
// maxPolar=rad(90-0)=90°——保证初始机位在约束内，首次拖拽无视角突跳
const MIN_POLAR = HONEY_ORBIT_POLAR.minPolar;
const MAX_POLAR = HONEY_ORBIT_POLAR.maxPolar;
const ROTATION_STEP = Math.PI / 12;
const STATIONS = stationPositions();
const SCALE_MARKS = [50, 100, 150, 200];
const REQUIRED_ASSETS = [
  'LabBench',
  'ConstantTemperatureRig',
  'CylinderTray',
  'CylinderGlass',
  'HoneyLiquid',
  'CylinderScale',
  'ReleaseClip',
  'SteelBall',
];

// Scene-only material palette; canonical experiment values come from the formal model.
const HONEY_COLORS = {
  15: '#D99A2B',
  17: '#E5AD35',
  19: '#F0C64E',
  21: '#F6D86B',
};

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
    const currentElevation = Number.isFinite(elevation) ? elevation : HONEY_VIEW.default;
    const topRatio = Math.max(0, (currentElevation - HONEY_VIEW.default) / (HONEY_VIEW.max - HONEY_VIEW.default));
    camera.current.zoom = Math.min(size.width / 8.7, size.height / 5.75) * (1 - topRatio * 0.08);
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
    if (request.direction === 0) onElevationChange?.(HONEY_VIEW.default);
  }, [camera, request, onElevationChange]);

  const syncElevation = () => {
    const target = new Vector3(...CAMERA_TARGET);
    const spherical = new Spherical().setFromVector3(camera.position.clone().sub(target));
    const next = Math.round(90 - MathUtils.radToDeg(spherical.phi));
    // 与极角约束同域：正式 elevation 域 0..max（dev 滑杆 12..52 为其子集）
    onElevationChange?.(MathUtils.clamp(next, 0, HONEY_VIEW.max));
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

function ModelAsset({ scene, asset, castShadow = true, glass = false, liquidColor, ...props }) {
  const object = useMemo(() => {
    const source = scene.getObjectByName(asset);
    if (!source) return null;
    const clone = source.clone(true);
    clone.position.set(0, 0, 0);
    clone.traverse(node => {
      if (!node.isMesh) return;
      node.castShadow = castShadow && !glass && !liquidColor;
      node.receiveShadow = !glass && !liquidColor;
      if (glass || liquidColor) {
        // 克隆材质：玻璃/蜂蜜液体单独调透明度与颜色，不污染 GLTF 共享原材质
        node.material = node.material.clone();
        node.material.transparent = true;
        node.material.depthWrite = false;
      }
      if (glass) {
        node.material.opacity = 0.16;
        node.material.side = DoubleSide;
        node.material.renderOrder = 5;
      }
      if (liquidColor) {
        node.material.color.set(liquidColor);
        if (/surface|meniscus/i.test(node.name)) node.material.color.offsetHSL(0, 0, 0.055);
        node.material.opacity = /surface|meniscus/i.test(node.name) ? 0.80 : 0.72;
        node.material.roughness = 0.24;
        node.material.renderOrder = 2;
      }
    });
    return clone;
  }, [asset, castShadow, glass, liquidColor, scene]);

  // 克隆材质随克隆对象卸载释放；GLTF 共享原材质交还 useGLTF 缓存管理
  const cloned = glass || liquidColor;
  useEffect(() => () => {
    if (!cloned || !object) return;
    object.traverse(node => {
      if (!node.isMesh) return;
      const materials = Array.isArray(node.material) ? node.material : [node.material];
      materials.forEach(material => material.dispose());
    });
  }, [cloned, object]);

  return object ? <primitive object={object} {...props} /> : null;
}

function FallingBall({ scene, waterContent, animation, running, reducedMotion }) {
  const group = useRef(null);
  const marker = useRef(null);
  const startedAt = useRef(0);
  const invalidate = useThree(state => state.invalidate);
  const key = String(waterContent);
  const snapshot = animation.snapshot;
  const fallTime = snapshot?.fallTimes?.[key] ?? 0;
  const declarativeMarker = ballMarkerState(animation, running, reducedMotion);

  const syncMarker = useCallback((y, progress) => {
    if (!marker.current) return;
    marker.current.setAttribute('data-ball-y', y.toFixed(3));
    marker.current.setAttribute('data-ball-progress', String(progress));
  }, []);

  useEffect(() => {
    if (!group.current) return;
    // 运行时钟锚点：优先使用 Result 传入的真实运行开始时间（冷加载
    // 接续——chunk/GLB 晚到时小球按已耗时间定位，不从顶部重播）；
    // dev Harness 等无锚点场景退回挂载时刻。
    startedAt.current = animation.startedAt ?? performance.now();
    if (!snapshot || (running && !reducedMotion)) {
      const elapsed = (performance.now() - startedAt.current) / 1000;
      const anchored = running && !reducedMotion && animation.startedAt != null;
      group.current.position.y = anchored ? ballYAtTime(elapsed, fallTime) : HONEY_LAYOUT.ballStartY;
      syncMarker(group.current.position.y, anchored ? fallProgress(elapsed, fallTime) : 0);
    } else {
      group.current.position.y = HONEY_LAYOUT.ballEndY;
      syncMarker(HONEY_LAYOUT.ballEndY, 1);
    }
    invalidate();
  }, [animation, running, reducedMotion, snapshot, invalidate, syncMarker, fallTime]);

  useFrame(() => {
    if (!running || reducedMotion || !snapshot || !group.current) return;
    const elapsed = (performance.now() - startedAt.current) / 1000;
    const progress = fallProgress(elapsed, fallTime);
    group.current.position.y = ballYAtTime(elapsed, fallTime);
    syncMarker(group.current.position.y, progress);
  });

  return (
    <group ref={group} position={[0, HONEY_LAYOUT.ballStartY, 0.10]}>
      <ModelAsset scene={scene} asset="SteelBall" castShadow={false} />
      {/* 连续过程探针（aria 隐藏；供 E2E 观察小球位置连续不突跳）。属性
          从当前 props 声明式计算（终态/零态直达正确），运行中的连续值仍由
          useFrame 命令式覆盖，格式与 syncMarker 一致。 */}
      <Html position={[0, 0, 0]} zIndexRange={[90, 0]} style={{ pointerEvents: 'none' }}>
        <div
          ref={marker}
          data-ball-marker={waterContent}
          data-ball-y={declarativeMarker.y.toFixed(3)}
          data-ball-progress={String(declarativeMarker.progress)}
          style={{ display: 'none' }}
          aria-hidden="true"
        />
      </Html>
    </group>
  );
}

function HoneyStation({ scene, waterContent, position, animation, readout, running, reducedMotion }) {
  const fallTime = readout?.fallTimes?.[String(waterContent)];
  return (
    <group position={position}>
      <ModelAsset scene={scene} asset="CylinderTray" position={[0, 0.38, 0.10]} />
      <ModelAsset
        scene={scene}
        asset="HoneyLiquid"
        position={[0, HONEY_LAYOUT.cylinderBaseY, 0.10]}
        liquidColor={HONEY_COLORS[waterContent]}
      />
      <FallingBall
        scene={scene}
        waterContent={waterContent}
        animation={animation}
        running={running}
        reducedMotion={reducedMotion}
      />
      <ModelAsset
        scene={scene}
        asset="CylinderScale"
        position={[0, HONEY_LAYOUT.cylinderBaseY, 0.10]}
        castShadow={false}
      />
      <ModelAsset
        scene={scene}
        asset="CylinderGlass"
        position={[0, HONEY_LAYOUT.cylinderBaseY, 0.10]}
        glass
      />
      <ModelAsset scene={scene} asset="ReleaseClip" position={[0, 0, 0.10]} castShadow={false} />
      {SCALE_MARKS.map(mark => (
        <Html
          key={mark}
          position={[
            -0.43,
            HONEY_LAYOUT.cylinderBaseY + (mark / 200) * HONEY_LAYOUT.liquidHeight,
            0.60,
          ]}
          center
          occlude={false}
          zIndexRange={[99, 0]}
          style={{ pointerEvents: 'none' }}
        >
          <span className={styles.scaleLabel} aria-hidden="true">{mark}</span>
        </Html>
      ))}
      <Html position={[0, 3.48, 0.10]} center occlude={false} zIndexRange={[100, 0]} style={{ pointerEvents: 'none' }}>
        <div className={styles.concentrationLabel} data-water-content={waterContent}>{waterContent}%</div>
      </Html>
      <Html position={[0, 0.20, 1.03]} center occlude={false} zIndexRange={[100, 0]} style={{ pointerEvents: 'none' }}>
        <div className={styles.timeValue} data-time-reading={waterContent} data-running={running}>
          {Number.isFinite(fallTime) ? fallTime.toFixed(1) : '0.0'} s
        </div>
      </Html>
    </group>
  );
}

function LabScene({ animation, readout, running, reducedMotion, rotationRequest, elevation, temperature, onElevationChange, onReady }) {
  const { scene } = useGLTF(modelUrl);
  const gl = useThree(state => state.gl);

  // 必需资产校验在渲染期执行：缺资产直接抛错并被 SceneErrorBoundary
  // 捕获（统一 onFallback），不依赖 passive effect 的错误路由。
  useMemo(() => {
    const missing = REQUIRED_ASSETS.filter(name => !scene.getObjectByName(name));
    if (missing.length) throw new Error(`Missing honey viscosity assets: ${missing.join(', ')}`);
    return null;
  }, [scene]);

  useEffect(() => {
    gl.shadowMap.needsUpdate = true;
    onReady?.();
  }, [gl, onReady]);

  return (
    <>
      <color attach="background" args={['#edf3f3']} />
      <fog attach="fog" args={['#edf3f3', 18, 34]} />
      <ResponsiveCamera elevation={elevation} />
      <CameraController
        request={rotationRequest}
        elevation={elevation}
        onElevationChange={onElevationChange}
      />
      <ambientLight intensity={0.80} />
      <hemisphereLight args={['#fffdf2', '#82959b', 0.85]} />
      <directionalLight
        position={[-4, 9, 7]}
        intensity={1.75}
        color="#fff7e8"
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-left={-6}
        shadow-camera-right={6}
        shadow-camera-top={6}
        shadow-camera-bottom={-5}
        shadow-normalBias={0.035}
      />
      <directionalLight position={[6, 4, -4]} intensity={0.70} color="#dcecf1" />
      <ModelAsset scene={scene} asset="LabBench" />
      <ModelAsset scene={scene} asset="ConstantTemperatureRig" />
      {STATIONS.map(({ waterContent, position }) => (
        <HoneyStation
          key={waterContent}
          scene={scene}
          waterContent={waterContent}
          position={position}
          animation={animation}
          readout={readout}
          running={running}
          reducedMotion={reducedMotion}
        />
      ))}
      <Html position={[0, 4.18, -0.52]} center occlude={false} zIndexRange={[101, 0]} style={{ pointerEvents: 'none' }}>
        <div className={styles.temperatureLabel} data-temperature-setting={temperature}>恒温环境 · {temperature}°C</div>
      </Html>
      <ContactShadows position={[0, 0.012, 0]} opacity={0.10} scale={12} blur={2.4} far={5} frames={1} />
      <mesh position={[0, -1.72, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[60, 60]} />
        {/* 地面与背景/雾同色 + 不受光照的基础材质：斜俯视时保持浅色不变暗（同香蕉修复） */}
        <meshBasicMaterial color="#edf3f3" toneMapped={false} />
      </mesh>
    </>
  );
}

export default function HoneyViscosity3DCanvas(props) {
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
  const times = TIMES_FOR_ARIA(props.readout);

  return (
    <div
      className={styles.canvasHost}
      data-honey-3d-canvas
      data-scene-ready={ready && !error ? 'true' : 'false'}
      data-camera-view="interactive"
      data-camera-elevation={props.elevation ?? 0}
      data-run-key={props.animation?.key ?? 'idle'}
      data-running={props.running ? 'true' : 'false'}
      data-honey-view-control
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
            aria-label={`四个蜂蜜量筒，当前落球时间读数：${times}`}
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
          <strong>正在准备落球实验室</strong><span>加载玻璃量筒、蜂蜜与释放装置…</span>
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

function TIMES_FOR_ARIA(readout) {
  return STATIONS.map(({ waterContent }) => {
    const value = readout?.fallTimes?.[String(waterContent)];
    return `${waterContent}% ${Number.isFinite(value) ? value.toFixed(1) : '0.0'} 秒`;
  }).join('，');
}

useGLTF.preload(modelUrl);

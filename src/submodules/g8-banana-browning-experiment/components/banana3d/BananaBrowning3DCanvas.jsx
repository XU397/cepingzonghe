/* eslint-disable react/no-unknown-property */
/**
 * banana 变黑 3D 场景 Canvas（自 g8 dev 小样提升为任务私有正式实现）。
 *
 * 仅经 components/BananaBrowning3DResult.jsx 的手动动态 import 进入
 * 生产 chunk（three/@react-three/fiber/@react-three/drei 不进主包）。
 * 相对 dev 小样的差异（呈现层接线，不改采集）：
 * - 新增 onFallback：Canvas/chunk/useGLTF/必需资产/渲染异常统一上报，
 *   由调用方回退 SVG；onCreated 内注册 webglcontextlost 同样走该出口。
 * - 必需资产校验移到渲染期（useMemo）——任何缺资产在错误边界内确定性
 *   失败，而不是依赖 passive effect 的错误路由。
 * 保留：相机/视角、果皮 CanvasTexture、昼夜光照、DPR/demand、
 * SceneErrorBoundary、资产校验、aria 读数。
 */
import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Html, OrbitControls, OrthographicCamera, useGLTF } from '@react-three/drei';
import {
  CanvasTexture,
  Color,
  DoubleSide,
  MathUtils,
  SRGBColorSpace,
  Spherical,
  Vector3,
} from 'three';
import modelUrl from './assets/banana-browning-kit.glb?url';
import {
  BANANA_VIEW,
  browningAtElapsed,
  elevationToPolar,
  formatPercent,
  stationPositions,
  timeLapseState,
} from './banana3dGeometry';
import styles from './BananaBrowning3D.module.css';

const CAMERA_TARGET = [0, 1.78, 0];
const CAMERA_AZIMUTH = 0.10;
const CAMERA_MIN_AZIMUTH = -0.42;
const CAMERA_MAX_AZIMUTH = 0.50;
const CAMERA_POLAR = elevationToPolar(BANANA_VIEW.default);
const MIN_POLAR = elevationToPolar(BANANA_VIEW.max);
const MAX_POLAR = elevationToPolar(BANANA_VIEW.min);
const ROTATION_STEP = Math.PI / 12;
const STATIONS = stationPositions();
const REQUIRED_ASSETS = [
  'LabBench',
  'IncubatorHousing',
  'IncubatorDoor',
  'IncubatorDisplay',
  'IncubatorLight',
  'Banana',
];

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
    elevation === 0 ? [0, CAMERA_TARGET[1], 11.5] : [0, 5.3, 11.5]
  ));
  useEffect(() => {
    if (!camera.current) return;
    const currentElevation = Number.isFinite(elevation) ? elevation : BANANA_VIEW.default;
    const topRatio = Math.max(0, (currentElevation - BANANA_VIEW.default) / (BANANA_VIEW.max - BANANA_VIEW.default));
    camera.current.zoom = Math.min(size.width / 7.7, size.height / 5.15) * (1 - topRatio * 0.07);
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
    if (request.direction === 0) onElevationChange?.(BANANA_VIEW.default);
  }, [camera, request, onElevationChange]);

  const syncElevation = () => {
    const target = new Vector3(...CAMERA_TARGET);
    const spherical = new Spherical().setFromVector3(camera.position.clone().sub(target));
    const next = Math.round(90 - MathUtils.radToDeg(spherical.phi));
    onElevationChange?.(MathUtils.clamp(next, BANANA_VIEW.min, BANANA_VIEW.max));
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
        node.material = node.material.clone();
        node.material.transparent = true;
        node.material.opacity = 0.13;
        node.material.depthWrite = false;
        node.material.side = DoubleSide;
        node.renderOrder = 5;
      }
    });
    return clone;
  }, [asset, castShadow, glass, scene]);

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

function seededRandom(seed) {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

const SPOTS = (() => {
  const random = seededRandom(20261101);
  return Array.from({ length: 84 }, (_, index) => ({
    x: 0.04 + random() * 0.92,
    y: random(),
    radius: index < 42 ? 0.006 + random() * 0.015 : 0.018 + random() * 0.042,
    threshold: index < 42 ? 0.02 + random() * 0.50 : 0.18 + random() * 0.75,
    dark: random() > 0.58,
  }));
})();

const NATURAL_SPECKLES = (() => {
  const random = seededRandom(805);
  return Array.from({ length: 42 }, () => ({
    x: random(),
    y: random(),
    radius: 0.35 + random() * 0.8,
  }));
})();

const PEEL_RAMPS = {
  light: [[0, [247, 223, 105]], [0.35, [226, 198, 92]], [0.65, [161, 129, 67]], [0.85, [101, 80, 51]], [1, [43, 36, 30]]],
  middle: [[0, [234, 194, 63]], [0.35, [209, 173, 59]], [0.65, [135, 102, 50]], [0.85, [75, 56, 37]], [1, [23, 21, 20]]],
  dark: [[0, [201, 148, 37]], [0.35, [181, 133, 44]], [0.65, [101, 71, 35]], [0.85, [55, 39, 28]], [1, [16, 15, 14]]],
};

function rampColor(stops, value) {
  const amount = MathUtils.clamp(Number(value) || 0, 0, 1);
  for (let index = 1; index < stops.length; index += 1) {
    const [endAt, end] = stops[index];
    if (amount > endAt) continue;
    const [startAt, start] = stops[index - 1];
    const progress = (amount - startAt) / (endAt - startAt);
    const channels = start.map((channel, channelIndex) => Math.round(channel + (end[channelIndex] - channel) * progress));
    return `rgb(${channels.join(',')})`;
  }
  const last = stops[stops.length - 1][1];
  return `rgb(${last.join(',')})`;
}

function paintBrowning(texture, browning) {
  const canvas = texture.image;
  const context = canvas.getContext('2d');
  const width = canvas.width;
  const height = canvas.height;
  const base = context.createLinearGradient(0, 0, width, height);
  base.addColorStop(0, rampColor(PEEL_RAMPS.light, browning));
  base.addColorStop(0.45, rampColor(PEEL_RAMPS.middle, browning));
  base.addColorStop(1, rampColor(PEEL_RAMPS.dark, browning));
  context.globalAlpha = 1;
  context.fillStyle = base;
  context.fillRect(0, 0, width, height);

  context.fillStyle = '#75511e';
  NATURAL_SPECKLES.forEach(speckle => {
    context.globalAlpha = 0.18;
    context.beginPath();
    context.arc(speckle.x * width, speckle.y * height, speckle.radius, 0, Math.PI * 2);
    context.fill();
  });

  SPOTS.forEach(spot => {
    const linear = MathUtils.clamp((browning - spot.threshold) / 0.20, 0, 1);
    const progress = linear * linear * (3 - 2 * linear);
    if (progress <= 0) return;
    const x = spot.x * width;
    const y = spot.y * height;
    const radius = spot.radius * width * (0.12 + progress * 0.88);
    const gradient = context.createRadialGradient(x, y, radius * 0.08, x, y, radius);
    gradient.addColorStop(0, spot.dark ? '#211713' : '#493022');
    gradient.addColorStop(0.62, spot.dark ? '#38241b' : '#624127');
    gradient.addColorStop(1, 'rgba(103, 70, 35, 0)');
    // 新斑点从完全透明、较小的状态连续生长，避免越过阈值时突然黑一块。
    context.globalAlpha = progress * (spot.dark ? 0.92 : 0.78);
    context.fillStyle = gradient;
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fill();
  });

  context.globalAlpha = 1;
  texture.needsUpdate = true;
}

function BananaAsset({ scene, index, animation, running, reducedMotion, ...props }) {
  const paintedValue = useRef(-1);
  const invalidate = useThree(state => state.invalidate);
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 384;
    canvas.height = 192;
    const value = new CanvasTexture(canvas);
    value.colorSpace = SRGBColorSpace;
    value.flipY = false;
    return value;
  }, []);
  const target = animation.to.results[index]?.browning ?? 0;

  const object = useMemo(() => {
    const source = scene.getObjectByName('Banana');
    if (!source) return null;
    const clone = source.clone(true);
    clone.position.set(0, 0, 0);
    clone.traverse(node => {
      if (!node.isMesh) return;
      node.castShadow = true;
      node.receiveShadow = true;
      if (node.name === 'BananaPeel') {
        node.material = node.material.clone();
        node.material.map = texture;
        node.material.color.set('#ffffff');
        node.material.roughness = 0.48;
        node.material.needsUpdate = true;
      }
    });
    return clone;
  }, [scene, texture]);

  const paint = useCallback(value => {
    if (Math.abs(paintedValue.current - value) < 0.002) return;
    paintedValue.current = value;
    paintBrowning(texture, value);
  }, [texture]);

  useEffect(() => () => {
    object?.traverse(node => {
      if (node.isMesh && node.name === 'BananaPeel') {
        node.material.dispose();
      }
    });
    texture.dispose();
  }, [object, texture]);

  useEffect(() => {
    paintedValue.current = -1;
    const initial = running && !reducedMotion
      ? animation.frames[0].results[index]?.browning ?? 0
      : target;
    paint(initial);
    invalidate();
  }, [animation, index, invalidate, paint, reducedMotion, running, target]);

  useFrame(() => {
    if (!running || reducedMotion) return;
    const elapsed = Math.min(animation.duration, performance.now() - animation.startedAt);
    paint(browningAtElapsed(animation.frames, index, elapsed));
  });

  return object ? <primitive object={object} {...props} /> : null;
}

function IncubatorStation({ scene, station, index, animation, displayedSnapshot, running, reducedMotion }) {
  const result = displayedSnapshot.results[index];
  return (
    <group position={station.position}>
      <ModelAsset scene={scene} asset="IncubatorHousing" />
      <BananaAsset
        scene={scene}
        index={index}
        animation={animation}
        running={running}
        reducedMotion={reducedMotion}
        position={[0, 0.59, 0.04]}
        rotation={[0, (index % 3 - 1) * 0.08, 0]}
      />
      <ModelAsset scene={scene} asset="IncubatorLight" castShadow={false} />
      <pointLight
        position={[0, 1.18, 0.28]}
        color="#fff1d0"
        intensity={0.85}
        distance={2.1}
        decay={2}
      />
      <ModelAsset scene={scene} asset="IncubatorDisplay" castShadow={false} />
      <ModelAsset scene={scene} asset="IncubatorDoor" glass />
      <Html position={[0, 1.55, 0.80]} center occlude={false} zIndexRange={[100, 0]} style={{ pointerEvents: 'none' }}>
        <div className={styles.temperatureLabel} data-temperature-label={station.id}>{station.temperature}</div>
      </Html>
      <Html position={[0, 0.18, 0.86]} center occlude={false} zIndexRange={[100, 0]} style={{ pointerEvents: 'none' }}>
        <div className={styles.percentageFrame} data-browning-reading={station.id} data-running={running}>
          <span className={styles.percentageDisplay}>{formatPercent(result?.browning)}</span>
          <span className={styles.percentageCaption}>黑变比例</span>
        </div>
      </Html>
    </group>
  );
}

const NIGHT_SKY = new Color('#273b52');
const DAY_SKY = new Color('#f4f7ef');
const NIGHT_LIGHT = new Color('#8ea6d8');
const DAY_LIGHT = new Color('#fff5df');

function DayNightLighting({ animation, running, reducedMotion, groundMaterialRef }) {
  const scene = useThree(state => state.scene);
  const invalidate = useThree(state => state.invalidate);
  const ambient = useRef(null);
  const hemisphere = useRef(null);
  const keyLight = useRef(null);
  const fillLight = useRef(null);
  const scratch = useMemo(() => ({ sky: new Color(), key: new Color() }), []);

  const update = useCallback(elapsed => {
    const { daylight, hour } = timeLapseState(animation, elapsed);
    // 背景与照明分离：白昼保持明亮暖白，黎明/黄昏再平滑转入夜空，
    // 避免时钟显示白昼时背景仍是深灰。
    const dawn = MathUtils.smoothstep(hour, 4.5, 6);
    const dusk = 1 - MathUtils.smoothstep(hour, 18, 19.5);
    const skyDaylight = dawn * dusk;
    scratch.sky.copy(NIGHT_SKY).lerp(DAY_SKY, skyDaylight);
    scratch.key.copy(NIGHT_LIGHT).lerp(DAY_LIGHT, daylight);
    if (scene.background?.isColor) scene.background.copy(scratch.sky);
    if (scene.fog) scene.fog.color.copy(scratch.sky);
    if (groundMaterialRef?.current) groundMaterialRef.current.color.copy(scratch.sky);
    if (ambient.current) ambient.current.intensity = 0.30 + daylight * 0.48;
    if (hemisphere.current) hemisphere.current.intensity = 0.34 + daylight * 0.58;
    if (keyLight.current) {
      keyLight.current.intensity = 0.32 + daylight * 1.38;
      keyLight.current.color.copy(scratch.key);
    }
    if (fillLight.current) fillLight.current.intensity = 0.22 + daylight * 0.42;
  }, [animation, groundMaterialRef, scene, scratch]);

  useEffect(() => {
    update(running && !reducedMotion ? 0 : animation.duration);
    invalidate();
  }, [animation.duration, invalidate, reducedMotion, running, update]);

  useFrame(() => {
    if (!running || reducedMotion) return;
    update(Math.min(animation.duration, performance.now() - animation.startedAt));
  });

  return (
    <>
      <ambientLight ref={ambient} intensity={0.72} />
      <hemisphereLight ref={hemisphere} args={['#fff9e8', '#7b9188', 0.88]} />
      <directionalLight
        ref={keyLight}
        position={[-4, 9, 7]}
        intensity={1.65}
        color="#fff5df"
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-left={-6}
        shadow-camera-right={6}
        shadow-camera-top={6}
        shadow-camera-bottom={-5}
        shadow-normalBias={0.035}
      />
      <directionalLight ref={fillLight} position={[6, 4, -4]} intensity={0.62} color="#dcece7" />
    </>
  );
}

function LabScene({ animation, displayedSnapshot, running, reducedMotion, rotationRequest, elevation = BANANA_VIEW.default, onElevationChange, onReady }) {
  const { scene } = useGLTF(modelUrl);
  const gl = useThree(state => state.gl);
  const groundMaterialRef = useRef(null);

  // 必需资产校验在渲染期执行：缺资产直接抛错并被 SceneErrorBoundary
  // 捕获（统一 onFallback），不依赖 passive effect 的错误路由。
  useMemo(() => {
    const missing = REQUIRED_ASSETS.filter(name => !scene.getObjectByName(name));
    if (missing.length) throw new Error(`Missing banana browning assets: ${missing.join(', ')}`);
    return null;
  }, [scene]);

  useEffect(() => {
    gl.shadowMap.needsUpdate = true;
    onReady?.();
  }, [gl, onReady]);

  return (
    <>
      <color attach="background" args={['#f4f7ef']} />
      <fog attach="fog" args={['#f4f7ef', 18, 34]} />
      <ResponsiveCamera elevation={elevation} />
      <CameraController
        request={rotationRequest}
        elevation={elevation}
        onElevationChange={onElevationChange}
      />
      <DayNightLighting
        animation={animation}
        running={running}
        reducedMotion={reducedMotion}
        groundMaterialRef={groundMaterialRef}
      />
      <ModelAsset scene={scene} asset="LabBench" />
      {STATIONS.map((station, index) => (
        <IncubatorStation
          key={station.id}
          scene={scene}
          station={station}
          index={index}
          animation={animation}
          displayedSnapshot={displayedSnapshot}
          running={running}
          reducedMotion={reducedMotion}
        />
      ))}
      {[STATIONS[0], STATIONS[3]].map(station => (
        <Html
          key={station.origin}
          position={[-3.32, station.position[1] + 0.90, 0.64]}
          center
          occlude={false}
          zIndexRange={[101, 0]}
          style={{ pointerEvents: 'none' }}
        >
          <div className={styles.originLabel}>{station.origin}香蕉</div>
        </Html>
      ))}
      <ContactShadows position={[0, 0.008, 0]} opacity={0.10} scale={12} blur={2.4} far={5} frames={1} />
      <mesh position={[0, -1.64, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[60, 60]} />
        <meshBasicMaterial ref={groundMaterialRef} color="#f4f7ef" toneMapped={false} />
      </mesh>
    </>
  );
}

export default function BananaBrowning3DCanvas(props) {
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
  const results = RESULTS_FOR_ARIA(props.displayedSnapshot);

  return (
    <div
      className={styles.canvasHost}
      data-banana-3d-canvas
      data-scene-ready={ready && !error ? 'true' : 'false'}
      data-camera-view="interactive"
      data-camera-elevation={props.elevation ?? BANANA_VIEW.default}
      data-banana-view-control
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
            aria-label={`六个恒温箱中的香蕉，当前黑变比例：${results}`}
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
        <div className={styles.loading} role="status">
          <strong>正在准备香蕉观察实验室</strong><span>加载恒温箱、玻璃门与香蕉果皮…</span>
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

function RESULTS_FOR_ARIA(snapshot) {
  return STATIONS.map((station, index) =>
    `${station.origin}${station.temperature} ${formatPercent(snapshot.results[index]?.browning)}`
  ).join('，');
}

useGLTF.preload(modelUrl);

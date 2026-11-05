/* eslint-disable react/no-unknown-property */
import React, { Suspense, useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Html, OrbitControls, OrthographicCamera, useGLTF } from '@react-three/drei';
import { BoxGeometry, CylinderGeometry, MathUtils, Spherical, Vector3 } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import modelUrl from './assets/route-sandbox-kit.glb?url';
import {
  ROUTE_WORLD,
  VIEW_ELEVATION,
  routeDistanceLabels,
  routePose3D,
  routeWorldPoints,
  stationWorldPoints,
} from './route3dGeometry';
import styles from './RouteSandbox3D.module.css';

const LANDMARKS = {
  nanchong_north: { asset: 'NorthStation', offset: [-0.55, -0.72], scale: 0.88, labelY: 1.75 },
  xiaoming: { asset: 'House', offset: [0.75, -0.65], scale: 0.92, labelY: 1.72 },
  nanchong: { asset: 'SouthStation', offset: [0.28, 0.72], scale: 0.86, labelY: 1.75 },
};

const TREES = [
  [-7.1, -4.5, 'TreePine', 0.95], [-6.1, -4.7, 'TreeRound', 0.90],
  [-4.8, -4.5, 'TreePine', 0.78], [-2.7, -4.6, 'TreeRound', 0.82],
  [0.2, -4.5, 'TreePine', 0.88], [2.2, -4.4, 'TreeRound', 0.86],
  [5.6, -4.1, 'TreePine', 1.05], [7.0, -3.4, 'TreeRound', 0.92],
  [-7.2, -0.8, 'TreeRound', 0.84], [-7.0, 1.1, 'TreePine', 0.88],
  [-6.7, 4.3, 'TreeRound', 0.96], [-3.0, 4.6, 'TreePine', 0.84],
  [-1.4, 4.7, 'TreeRound', 0.75], [1.3, 4.6, 'TreePine', 0.84],
  [3.4, 4.7, 'TreeRound', 0.78], [7.0, 4.1, 'TreePine', 0.90],
  [7.2, 1.4, 'TreeRound', 0.82],
];

const CAMERA_TARGET = [0, 0.25, 0];
const CAMERA_AZIMUTH = Math.atan2(10, 20);
const CAMERA_POLAR = MathUtils.degToRad(90 - VIEW_ELEVATION.default);
const MIN_POLAR = MathUtils.degToRad(90 - VIEW_ELEVATION.max);
const MAX_POLAR = MathUtils.degToRad(90 - VIEW_ELEVATION.min);
const ROTATION_STEP = Math.PI / 6;

function ResponsiveCamera({ elevation }) {
  const camera = useRef(null);
  const size = useThree(state => state.size);
  useEffect(() => {
    if (!camera.current) return;
    const topRatio = Math.max(
      0,
      (elevation - VIEW_ELEVATION.default) / (VIEW_ELEVATION.max - VIEW_ELEVATION.default)
    );
    const fitFactor = 1 - topRatio * 0.32;
    camera.current.zoom = Math.min(size.width / 20.5, size.height / 12.5) * fitFactor;
    camera.current.lookAt(...CAMERA_TARGET);
    camera.current.updateProjectionMatrix();
  }, [size, elevation]);
  return (
    <OrthographicCamera
      ref={camera}
      makeDefault
      position={[10, 15, 20]}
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
    if (!controls.current || !request.key) return;
    const target = new Vector3(...CAMERA_TARGET);
    const spherical = new Spherical().setFromVector3(camera.position.clone().sub(target));
    spherical.theta = request.direction === 0
      ? CAMERA_AZIMUTH
      : spherical.theta + request.direction * ROTATION_STEP;
    if (request.direction === 0) spherical.phi = CAMERA_POLAR;
    applyCameraView(camera, controls.current, spherical);
    if (request.direction === 0) onElevationChange?.(VIEW_ELEVATION.default);
  }, [camera, request, onElevationChange]);
  const syncElevation = () => {
    const target = new Vector3(...CAMERA_TARGET);
    const spherical = new Spherical().setFromVector3(camera.position.clone().sub(target));
    const next = Math.round(90 - MathUtils.radToDeg(spherical.phi));
    onElevationChange?.(MathUtils.clamp(next, VIEW_ELEVATION.min, VIEW_ELEVATION.max));
  };
  return (
    <OrbitControls
      ref={controls}
      makeDefault
      target={CAMERA_TARGET}
      enableZoom={false}
      enablePan={false}
      enableDamping={false}
      rotateSpeed={0.7}
      minPolarAngle={MIN_POLAR}
      maxPolarAngle={MAX_POLAR}
      onEnd={syncElevation}
    />
  );
}

function ModelAsset({ scene, asset, castShadow = true, ...props }) {
  const object = useMemo(() => {
    const source = scene.getObjectByName(asset);
    if (!source) return null;
    const clone = source.clone(true);
    clone.position.set(0, 0, 0);
    clone.traverse(node => {
      if (node.isMesh) {
        node.castShadow = castShadow;
        node.receiveShadow = true;
      }
    });
    return clone;
  }, [asset, castShadow, scene]);
  return object ? <primitive object={object} {...props} /> : null;
}

function segmentBox(a, b, width, height, y, fraction = null, dashCount = null) {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const length = Math.hypot(dx, dz);
  const t = fraction ?? 0.5;
  const geometry = new BoxGeometry(
    dashCount === null ? length : Math.min(0.18, (length / dashCount) * 0.46),
    height,
    width
  );
  geometry.rotateY(-Math.atan2(dz, dx));
  geometry.translate(a.x + dx * t, y, a.z + dz * t);
  return geometry;
}

function RoadLayer({ segments, width, color, y, height = 0.035, dashes = false }) {
  const geometry = useMemo(() => {
    const parts = [];
    for (const { a, b } of segments) {
      if (dashes) {
        const length = Math.hypot(b.x - a.x, b.z - a.z);
        const count = Math.max(1, Math.floor(length / 0.43));
        for (let index = 0; index < count; index += 1) {
          parts.push(segmentBox(a, b, width, height, y, (index + 0.5) / count, count));
        }
      } else {
        parts.push(segmentBox(a, b, width, height, y));
        for (const point of [a, b]) {
          const cap = new CylinderGeometry(width / 2, width / 2, height, 24);
          cap.translate(point.x, y, point.z);
          parts.push(cap);
        }
      }
    }
    if (!parts.length) return null;
    const merged = mergeGeometries(parts, false);
    parts.forEach(part => part.dispose());
    return merged;
  }, [segments, width, y, height, dashes]);
  useEffect(() => () => geometry?.dispose(), [geometry]);
  if (!geometry) return null;
  return (
    <mesh geometry={geometry} receiveShadow>
      <meshStandardMaterial color={color} roughness={0.9} />
    </mesh>
  );
}

function RouteRoads({ baseLines, points, activeRoute }) {
  const baseSegments = useMemo(() => baseLines.flatMap(edge => {
    const a = points[edge.from];
    const b = points[edge.to];
    return a && b ? [{ a, b }] : [];
  }), [baseLines, points]);
  const activePoints = useMemo(() => routeWorldPoints(activeRoute, points), [activeRoute, points]);
  const activeSegments = useMemo(() => activePoints.slice(0, -1).map((a, index) => ({
    a,
    b: activePoints[index + 1],
  })), [activePoints]);
  return (
    <group>
      <RoadLayer segments={baseSegments} width={0.48} color="#929e94" y={0.105} height={0.05} />
      <RoadLayer segments={baseSegments} width={0.36} color="#bdbeb2" y={0.137} />
      <RoadLayer segments={baseSegments} width={0.025} color="#f5f2e5" y={0.165} height={0.018} dashes />
      <RoadLayer segments={activeSegments} width={0.34} color="#fff9e9" y={0.178} height={0.028} />
      <RoadLayer segments={activeSegments} width={0.24} color={activeRoute.color} y={0.199} height={0.027} />
      <RoadLayer segments={activeSegments} width={0.035} color="#fff9e8" y={0.222} height={0.018} dashes />
      {Object.entries(points).map(([id, point]) => {
        const active = activeRoute?.path.includes(id);
        return (
          <mesh key={id} position={[point.x, 0.24, point.z]}>
            <cylinderGeometry args={[active ? 0.105 : 0.075, active ? 0.105 : 0.075, 0.035, 24]} />
            <meshStandardMaterial
              color="#fffdf2"
              emissive={active ? activeRoute.color : '#000000'}
              emissiveIntensity={active ? 0.15 : 0}
            />
          </mesh>
        );
      })}
    </group>
  );
}

function BaseBlock({ width, height, depth, radius, position, color }) {
  const geometry = useMemo(
    () => new RoundedBoxGeometry(width, height, depth, 4, radius),
    [width, height, depth, radius]
  );
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <mesh geometry={geometry} position={position} receiveShadow>
      <meshStandardMaterial color={color} roughness={0.88} />
    </mesh>
  );
}

function Ground() {
  return (
    <group>
      <BaseBlock width={17.1} height={0.38} depth={11.7} radius={0.18} position={[0, -0.34, 0]} color="#9b7956" />
      <BaseBlock width={16.9} height={0.38} depth={11.5} radius={0.18} position={[0, -0.11, 0]} color="#b9cf96" />
      <mesh position={[-4.9, 0.087, 3.25]} rotation={[-Math.PI / 2, 0, 0]} scale={[1.45, 0.83, 1]}>
        <circleGeometry args={[1, 48]} />
        <meshStandardMaterial color="#91ad83" roughness={1} />
      </mesh>
      <mesh position={[-4.9, 0.094, 3.25]} rotation={[-Math.PI / 2, 0, 0]} scale={[1.30, 0.69, 1]}>
        <circleGeometry args={[1, 48]} />
        <meshStandardMaterial color="#78aeb2" roughness={0.38} metalness={0.05} />
      </mesh>
      {[[-5.8, 2.1], [-3.9, 4.3], [5.8, -2.8], [3.9, -3.6]].map(([x, z], index) => (
        <mesh key={index} position={[x, 0.085, z]} rotation={[-Math.PI / 2, 0, 0]} scale={[0.75, 0.45, 1]}>
          <circleGeometry args={[1, 32]} />
          <meshStandardMaterial color="#a7c188" roughness={1} />
        </mesh>
      ))}
    </group>
  );
}

function Vehicle({ scene, route, points, replayKey, playing }) {
  const group = useRef(null);
  const progress = useRef(0);
  const path = useMemo(() => routeWorldPoints(route, points), [points, route]);
  useEffect(() => {
    progress.current = 0;
    if (group.current && path.length) {
      const pose = routePose3D(path, 0);
      group.current.position.set(pose.x, 0.19, pose.z);
      group.current.rotation.y = pose.rotation;
    }
  }, [path, replayKey]);
  useFrame((_, delta) => {
    if (!playing || document.hidden || path.length < 2 || !group.current) return;
    progress.current = (progress.current + Math.min(delta, 0.1) / 7.4) % 1;
    const pose = routePose3D(path, progress.current);
    group.current.position.set(pose.x, 0.19, pose.z);
    group.current.rotation.y = pose.rotation;
  });
  return (
    <group ref={group} scale={0.72}>
      <ModelAsset scene={scene} asset="Bus" castShadow={false} />
    </group>
  );
}

function SceneContent({ routes, stations, baseLines, activeRoute, replayKey, playing, rotationRequest, elevation, onElevationChange, onReady }) {
  const { scene } = useGLTF(modelUrl);
  const gl = useThree(state => state.gl);
  const points = useMemo(() => stationWorldPoints(stations), [stations]);
  const labels = useMemo(() => routeDistanceLabels(activeRoute, points), [activeRoute, points]);
  useEffect(() => {
    gl.shadowMap.needsUpdate = true;
    onReady?.();
  }, [gl, onReady]);
  return (
    <>
      <ResponsiveCamera elevation={elevation} />
      <CameraController request={rotationRequest} elevation={elevation} onElevationChange={onElevationChange} />
      <hemisphereLight args={['#f8f3df', '#718065', 1.35]} />
      <ambientLight intensity={0.28} />
      <directionalLight
        castShadow
        position={[-7, 14, 9]}
        intensity={1.9}
        color="#fff3da"
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-left={-12}
        shadow-camera-right={12}
        shadow-camera-top={12}
        shadow-camera-bottom={-12}
        shadow-camera-near={1}
        shadow-camera-far={40}
        shadow-bias={-0.00035}
      />
      <Ground />
      <RouteRoads baseLines={baseLines} points={points} activeRoute={activeRoute} />
      {TREES.map(([x, z, asset, scale], index) => (
        <ModelAsset
          key={`${asset}-${index}`}
          scene={scene}
          asset={asset}
          position={[x, ROUTE_WORLD.groundY, z]}
          scale={scale}
          rotation={[0, index * 0.73, 0]}
        />
      ))}
      {stations.filter(station => station.isCore).map(station => {
        const id = station.stationId ?? station.id;
        const point = points[id];
        const landmark = LANDMARKS[id];
        if (!point || !landmark) return null;
        const x = point.x + landmark.offset[0];
        const z = point.z + landmark.offset[1];
        return (
          <group key={id}>
            <ModelAsset
              scene={scene}
              asset={landmark.asset}
              position={[x, ROUTE_WORLD.groundY, z]}
              scale={landmark.scale}
            />
            <Html position={[x, landmark.labelY, z]} center zIndexRange={[30, 0]} style={{ pointerEvents: 'none' }}>
              <div className={styles.stationLabel} data-station-label={id}>{station.name}</div>
            </Html>
          </group>
        );
      })}
      {[[-5.9, -2.7], [-2.5, 2.7], [4.8, 2.6], [5.8, 0.2]].map(([x, z], index) => (
        <ModelAsset key={index} scene={scene} asset="Lamp" position={[x, 0.08, z]} scale={0.85} />
      ))}
      <Vehicle scene={scene} route={activeRoute} points={points} replayKey={replayKey} playing={playing} />
      {labels.map(label => (
        <Html key={label.index} position={label.position} center occlude={false} zIndexRange={[100, 0]} style={{ pointerEvents: 'none' }}>
          <div
            className={styles.distanceLabel}
            style={{ '--route-color': activeRoute.color }}
            data-segment-distance={`dist-${activeRoute.id}-${label.index}`}
          >
            {label.text}
          </div>
        </Html>
      ))}
      <ContactShadows position={[0, -0.55, 0]} opacity={0.28} scale={30} blur={2.6} far={12} frames={1} />
      <group name="route-count" userData={{ count: routes.length }} />
    </>
  );
}

class SceneErrorBoundary extends React.Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onError?.();
  }
  render() {
    if (this.state.failed) {
      return (
        <div className={styles.sceneError} role="alert">
          <strong>3D 场景未能启动</strong>
          <span>请确认浏览器已启用 WebGL。正式替换时会保留 SVG 降级方案。</span>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function RouteSandbox3DCanvas(props) {
  const [ready, setReady] = React.useState(false);
  const onReady = React.useCallback(() => setReady(true), []);
  return (
    <div
      className={styles.canvas}
      data-g4-sandbox-3d
      data-active-route={props.activeRoute.id}
      data-replay-key={props.replayKey}
      data-route-count={props.routes.length}
    >
      {!ready && <div className={styles.loading} role="status">正在布置 3D 沙盘…</div>}
      <SceneErrorBoundary onError={onReady}>
        <Canvas
          shadows
          orthographic
          frameloop={props.playing ? 'always' : 'demand'}
          dpr={[1, 1.6]}
          gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
          onCreated={({ gl }) => {
            gl.shadowMap.autoUpdate = false;
            gl.shadowMap.needsUpdate = true;
          }}
          role="img"
          aria-label={`三维路线沙盘，当前路线 ${props.activeRoute.id}，${props.activeRoute.station}到小明家，分段里程 ${props.activeRoute.segments.join('、')} 千米`}
        >
          <Suspense fallback={null}>
            <SceneContent {...props} onReady={onReady} />
          </Suspense>
        </Canvas>
      </SceneErrorBoundary>
    </div>
  );
}

useGLTF.preload(modelUrl);

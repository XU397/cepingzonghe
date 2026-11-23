/* eslint-disable react/no-unknown-property */
import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Html, OrbitControls, OrthographicCamera, useGLTF } from '@react-three/drei';
import { BoxGeometry, BufferGeometry, CylinderGeometry, Float32BufferAttribute, MathUtils, Spherical, Vector3 } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import modelUrl from './assets/campus-kit.glb?url';
import { CAMPUS_EDGES, CAMPUS_NODES, CAMPUS_VIEW, CAMPUS_WORLD } from './campusData';
import {
  NODE_BY_ID,
  availableNodeIds,
  campusEdge,
  distanceLabelsFor,
  edgeKey,
  journeyPose,
  modelPoint,
  pathLength,
  pathPoseAt,
  routePointsForEdge,
  teamPosesAt,
  worldPoint,
} from './campus3dGeometry';
import styles from './CampusMap3D.module.css';

const CAMERA_TARGET = [0, 0.35, 0];
const CAMERA_AZIMUTH = 0.20;
const CAMERA_MIN_AZIMUTH = -0.55;
const CAMERA_MAX_AZIMUTH = 0.78;
const CAMERA_POLAR = MathUtils.degToRad(90 - CAMPUS_VIEW.default);
const MIN_POLAR = MathUtils.degToRad(90 - CAMPUS_VIEW.max);
const MAX_POLAR = MathUtils.degToRad(90 - CAMPUS_VIEW.min);
const ROTATION_STEP = Math.PI / 12;
const RUNNER_ASSETS = ['RunnerBlue', 'RunnerOrange', 'RunnerPurple'];
const REQUIRED_ASSETS = [
  ...CAMPUS_NODES.map(node => node.asset),
  'StarMarker', 'TreeRound', 'TreePine', 'FlowerPatch', 'Lamp', ...RUNNER_ASSETS,
];

const TREES = [
  [-7.3, -5.9, 'TreePine', 0.90], [-5.4, -6.1, 'TreeRound', 0.88],
  [-3.4, -6.0, 'TreePine', 0.78], [2.2, -6.0, 'TreeRound', 0.82],
  [4.3, -5.9, 'TreePine', 0.88], [6.7, -5.4, 'TreeRound', 0.96],
  [-7.1, -3.1, 'TreeRound', 0.90], [-7.0, 1.7, 'TreePine', 0.82],
  [-6.9, 5.6, 'TreeRound', 0.94], [-3.1, 6.1, 'TreePine', 0.82],
  [2.6, 6.0, 'TreeRound', 0.82], [7.0, 5.4, 'TreePine', 0.88],
  [7.1, 1.6, 'TreeRound', 0.90], [6.9, -2.7, 'TreePine', 0.85],
  [-3.0, -2.8, 'TreeRound', 0.68], [1.8, 2.2, 'TreeRound', 0.62],
];

const FLOWERS = [
  [-2.4, 4.0, 0.2], [1.9, 4.0, -0.3], [-2.7, -2.0, 0.4],
  [1.8, -3.0, -0.2], [5.9, 1.6, 0.5], [-5.9, -1.7, -0.4],
];

const LAMPS = [[-1.2, 2.6], [1.2, 2.5], [-2.7, -0.5], [1.7, -1.4], [2.2, 4.5]];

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

function ResponsiveCamera({ elevation, zoomRatio = 1 }) {
  const camera = useRef(null);
  const size = useThree(state => state.size);
  useEffect(() => {
    if (!camera.current) return;
    const topRatio = Math.max(0, (elevation - CAMPUS_VIEW.default) / (CAMPUS_VIEW.max - CAMPUS_VIEW.default));
    camera.current.zoom = Math.min(size.width / 24.5, size.height / 23.0) * (1 - topRatio * 0.22) * zoomRatio;
    camera.current.lookAt(...CAMERA_TARGET);
    camera.current.updateProjectionMatrix();
  }, [size, elevation, zoomRatio]);
  return <OrthographicCamera ref={camera} makeDefault position={[6, 16, 20]} near={0.1} far={100} />;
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
      : MathUtils.clamp(
          spherical.theta + request.direction * ROTATION_STEP,
          CAMERA_MIN_AZIMUTH,
          CAMERA_MAX_AZIMUTH
        );
    if (request.direction === 0) spherical.phi = CAMERA_POLAR;
    applyCameraView(camera, controls.current, spherical);
    if (request.direction === 0) onElevationChange?.(CAMPUS_VIEW.default);
  }, [camera, request, onElevationChange]);

  const syncElevation = () => {
    const target = new Vector3(...CAMERA_TARGET);
    const spherical = new Spherical().setFromVector3(camera.position.clone().sub(target));
    const next = Math.round(90 - MathUtils.radToDeg(spherical.phi));
    onElevationChange?.(MathUtils.clamp(next, CAMPUS_VIEW.min, CAMPUS_VIEW.max));
  };

  return (
    <OrbitControls
      ref={controls}
      makeDefault
      target={CAMERA_TARGET}
      enableZoom={false}
      enablePan={false}
      enableDamping={false}
      rotateSpeed={0.60}
      minPolarAngle={MIN_POLAR}
      maxPolarAngle={MAX_POLAR}
      minAzimuthAngle={CAMERA_MIN_AZIMUTH}
      maxAzimuthAngle={CAMERA_MAX_AZIMUTH}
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
      if (!node.isMesh) return;
      node.castShadow = castShadow;
      node.receiveShadow = true;
    });
    return clone;
  }, [asset, castShadow, scene]);
  return object ? <primitive object={object} {...props} /> : null;
}

function ribbonGeometry(points, width, y) {
  const positions = [];
  const uvs = [];
  const indices = [];
  points.forEach((point, index) => {
    const before = points[Math.max(0, index - 1)];
    const after = points[Math.min(points.length - 1, index + 1)];
    const dx = after.x - before.x;
    const dz = after.z - before.z;
    const length = Math.hypot(dx, dz) || 1;
    const nx = -dz / length;
    const nz = dx / length;
    positions.push(point.x + nx * width / 2, y, point.z + nz * width / 2);
    positions.push(point.x - nx * width / 2, y, point.z - nz * width / 2);
    uvs.push(0, index / (points.length - 1), 1, index / (points.length - 1));
    if (index < points.length - 1) {
      const a = index * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function RoadLayer({ paths, width, color, y, height = 0.035, dashes = false }) {
  const geometry = useMemo(() => {
    const parts = [];
    for (const points of paths) {
      if (dashes) {
        const length = pathLength(points);
        const count = Math.max(1, Math.floor(length / 0.43));
        for (let index = 0; index < count; index += 1) {
          const pose = pathPoseAt(points, (index + 0.5) / count);
          const part = new BoxGeometry(Math.min(0.20, (length / count) * 0.48), height, width);
          part.rotateY(-(Math.PI / 2 - pose.rotation));
          part.translate(pose.x, y, pose.z);
          parts.push(part);
        }
      } else {
        parts.push(ribbonGeometry(points, width, y));
        for (const point of [points[0], points[points.length - 1]]) {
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
  }, [paths, width, y, height, dashes]);
  useEffect(() => () => geometry?.dispose(), [geometry]);
  if (!geometry) return null;
  return (
    <mesh geometry={geometry} receiveShadow>
      <meshStandardMaterial color={color} roughness={0.9} side={2} />
    </mesh>
  );
}

function CampusRoads({ traversal, freeNavigation, allowedNodeIds }) {
  const basePaths = useMemo(() => CAMPUS_EDGES.map(routePointsForEdge), []);
  const activePaths = useMemo(() => {
    const active = new Set(traversal.edgeKeys);
    return CAMPUS_EDGES.filter(edge => active.has(edgeKey(edge.from, edge.to))).map(routePointsForEdge);
  }, [traversal.edgeKeys]);
  const available = freeNavigation
    ? new Set(CAMPUS_NODES.map(node => node.id))
    : new Set(availableNodeIds(traversal.currentId));
  const labels = distanceLabelsFor(traversal.edgeKeys);

  return (
    <group>
      <RoadLayer paths={basePaths} width={0.55} color="#d7c9a9" y={0.105} height={0.05} />
      <RoadLayer paths={basePaths} width={0.42} color="#f2ead7" y={0.137} />
      <RoadLayer paths={activePaths} width={0.46} color="#fff5c9" y={0.178} height={0.028} />
      <RoadLayer paths={activePaths} width={0.32} color="#ffad42" y={0.201} height={0.028} />
      <RoadLayer paths={activePaths} width={0.042} color="#fffdf2" y={0.225} height={0.018} dashes />
      {CAMPUS_NODES.map(node => {
        const point = worldPoint(node.id);
        const current = traversal.currentId === node.id;
        const next = available.has(node.id) && (!allowedNodeIds || allowedNodeIds.includes(node.id));
        return (
          <mesh key={node.id} position={[point.x, 0.245, point.z]}>
            <cylinderGeometry args={[current ? 0.16 : 0.11, current ? 0.16 : 0.11, 0.04, 24]} />
            <meshStandardMaterial
              color={current ? '#54a98a' : next ? '#ffd45e' : '#fffdf2'}
              emissive={current ? '#54a98a' : next ? '#ffca42' : '#000000'}
              emissiveIntensity={current || next ? 0.18 : 0}
            />
          </mesh>
        );
      })}
      {labels.map(label => (
        <Html key={label.id} position={label.position} center occlude={false} zIndexRange={[80, 0]} style={{ pointerEvents: 'none' }}>
          <span className={styles.distanceLabel} data-distance-edge={label.id}>{label.text}</span>
        </Html>
      ))}
    </group>
  );
}

function CampusBuildings({ scene, traversal, movement, onVisit, freeNavigation, allowedNodeIds, highlightedNodeId }) {
  const moving = movement?.active === true;
  const available = freeNavigation
    ? new Set(CAMPUS_NODES.map(node => node.id))
    : new Set(availableNodeIds(traversal.currentId));
  return (
    <group>
      {CAMPUS_NODES.map(node => {
        const [x, z] = modelPoint(node);
        const current = traversal.currentId === node.id;
        const next = available.has(node.id) && (!allowedNodeIds || allowedNodeIds.includes(node.id));
        const state = current ? 'current' : next ? 'available' : 'locked';
        const guided = highlightedNodeId === node.id;
        const ariaLabel = current
          ? `${node.name}，当前位置`
          : freeNavigation
            ? `点击${node.name}`
            : next
              ? guided
                ? `点击${node.name}完成当前教学步骤`
                : `前往${node.name}`
              : `${node.name}，需先到达相邻地点`;
        return (
          <group key={node.id}>
            <ModelAsset scene={scene} asset={node.asset} position={[x, 0.08, z]} scale={node.scale} />
            {node.marker === 'star' && (
              <ModelAsset
                scene={scene}
                asset="StarMarker"
                position={[x + (node.markerOffset?.[0] ?? 0.8), node.id === 'playground' ? 0.08 : 0.82, z + (node.markerOffset?.[1] ?? 0)]}
                scale={0.80}
              />
            )}
            <Html
              position={[x, node.labelY, z + 0.08]}
              center
              occlude={false}
              zIndexRange={freeNavigation ? [100, 100] : next || current ? [100, 70] : [70, 0]}
              style={{ pointerEvents: 'auto' }}
            >
              <button
                type="button"
                className={`${styles.nodeButton} ${guided ? styles.tutorialTarget : ''}`}
                data-campus-node={node.id}
                data-node-state={state}
                data-tutorial-target={guided ? 'true' : undefined}
                aria-label={ariaLabel}
                title={moving ? '三人小队正在跑动' : current ? '从这里出发' : freeNavigation ? `点击${node.name}` : next ? `前往${node.name}` : '需先到达相邻地点'}
                disabled={moving || (!next && !freeNavigation)}
                onClick={() => onVisit(node.id)}
              >
                {node.marker === 'flag' && <span className={`${styles.nodeMarker} ${styles.flag}`} aria-hidden="true">🚩</span>}
                {node.marker === 'star' && <span className={`${styles.nodeMarker} ${styles.star}`} aria-hidden="true">★</span>}
                <span>{node.name}</span>
                {current && <span className={styles.nodeState}>当前</span>}
              </button>
            </Html>
          </group>
        );
      })}
    </group>
  );
}

function RunnerTeam({ scene, movement }) {
  const groups = [useRef(null), useRef(null), useRef(null)];
  const startedAt = useRef(0);
  const invalidate = useThree(state => state.invalidate);

  useEffect(() => {
    startedAt.current = performance.now();
    invalidate();
  }, [movement?.key, movement?.active, invalidate]);

  useFrame(() => {
    if (!movement) return;
    const elapsed = performance.now() - startedAt.current;
    const progress = movement.active ? Math.min(1, elapsed / movement.durationMs) : 1;
    const edge = campusEdge(movement.from, movement.to);
    const poses = teamPosesAt(journeyPose(edge, movement.from, progress));
    poses.forEach((pose, index) => {
      const group = groups[index].current;
      if (!group) return;
      const phase = elapsed * 0.018 + index * 1.4;
      group.position.set(pose.x, 0.16 + (movement.active ? Math.abs(Math.sin(phase)) * 0.055 : 0), pose.z);
      group.rotation.y = pose.rotation;
      const swing = movement.active ? Math.sin(phase) * 0.55 : 0;
      const armLeft = group.getObjectByName(`${RUNNER_ASSETS[index]}_ArmLeft`);
      const armRight = group.getObjectByName(`${RUNNER_ASSETS[index]}_ArmRight`);
      const legLeft = group.getObjectByName(`${RUNNER_ASSETS[index]}_LegLeft`);
      const legRight = group.getObjectByName(`${RUNNER_ASSETS[index]}_LegRight`);
      if (armLeft) armLeft.rotation.x = swing;
      if (armRight) armRight.rotation.x = -swing;
      if (legLeft) legLeft.rotation.x = -swing * 0.75;
      if (legRight) legRight.rotation.x = swing * 0.75;
    });
  });

  if (!movement) return null;
  return (
    <group>
      {RUNNER_ASSETS.map((asset, index) => (
        <group key={asset} ref={groups[index]}>
          <ModelAsset scene={scene} asset={asset} scale={0.72} castShadow={false} />
        </group>
      ))}
    </group>
  );
}

function CampusGround() {
  const geometry = useMemo(
    () => new RoundedBoxGeometry(CAMPUS_WORLD.width, 0.22, CAMPUS_WORLD.depth, 5, 0.24),
    []
  );
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <mesh geometry={geometry} position={[0, -0.03, 0]} receiveShadow>
      <meshStandardMaterial color="#a9d58d" roughness={0.95} />
    </mesh>
  );
}

function CampusScene({ traversal, movement, rotationRequest, elevation, onElevationChange, onVisit, onReady, freeNavigation, zoomRatio, allowedNodeIds, highlightedNodeId }) {
  const { scene } = useGLTF(modelUrl);
  const gl = useThree(state => state.gl);

  useEffect(() => {
    const missing = REQUIRED_ASSETS.filter(name => !scene.getObjectByName(name));
    if (missing.length) throw new Error(`Missing campus assets: ${missing.join(', ')}`);
    gl.shadowMap.needsUpdate = true;
    onReady?.();
  }, [gl, onReady, scene]);

  useEffect(() => {
    gl.shadowMap.needsUpdate = true;
  }, [gl, traversal.currentId]);

  return (
    <>
      <color attach="background" args={['#dff3fb']} />
      <fog attach="fog" args={['#dff3fb', 25, 46]} />
      <ResponsiveCamera elevation={elevation} zoomRatio={zoomRatio} />
      <CameraController request={rotationRequest} elevation={elevation} onElevationChange={onElevationChange} />
      <ambientLight intensity={0.90} />
      <hemisphereLight args={['#fffdf2', '#79a16d', 0.90]} />
      <directionalLight
        position={[-7, 13, 9]}
        intensity={1.65}
        color="#fff5df"
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-left={-14}
        shadow-camera-right={14}
        shadow-camera-top={14}
        shadow-camera-bottom={-14}
        shadow-normalBias={0.035}
      />
      <directionalLight position={[8, 7, -6]} intensity={0.50} color="#d9efff" />
      <CampusGround />
      <CampusRoads traversal={traversal} freeNavigation={freeNavigation} allowedNodeIds={allowedNodeIds} />
      <CampusBuildings scene={scene} traversal={traversal} movement={movement} onVisit={onVisit} freeNavigation={freeNavigation} allowedNodeIds={allowedNodeIds} highlightedNodeId={highlightedNodeId} />
      {TREES.map(([x, z, asset, scale], index) => (
        <ModelAsset key={`${asset}-${index}`} scene={scene} asset={asset} position={[x * 1.42, 0.08, z * 1.42]} scale={scale} />
      ))}
      {FLOWERS.map(([x, z, rotation], index) => (
        <ModelAsset key={index} scene={scene} asset="FlowerPatch" position={[x, 0.08, z]} rotation={[0, rotation, 0]} castShadow={false} />
      ))}
      {LAMPS.map(([x, z], index) => <ModelAsset key={index} scene={scene} asset="Lamp" position={[x, 0.08, z]} scale={0.75} />)}
      <RunnerTeam scene={scene} movement={movement} />
      <ContactShadows position={[0, 0.02, 0]} opacity={0.20} scale={25} blur={2.5} far={6} frames={1} />
      <mesh position={[0, -0.18, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[60, 60]} />
        <meshStandardMaterial color="#d9edcf" roughness={1} />
      </mesh>
    </>
  );
}

export default function CampusMap3DCanvas(props) {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState(null);
  const handleError = useMemo(() => value => setError(value), []);
  const handleReady = useMemo(() => () => setReady(true), []);
  const current = NODE_BY_ID[props.traversal.currentId];

  return (
    <div className={styles.canvasHost} data-campus-3d-canvas data-scene-ready={ready && !error ? 'true' : 'false'}>
      {!error && (
        <SceneErrorBoundary onError={handleError}>
          <Canvas
            shadows
            dpr={[1, 1.5]}
            frameloop={props.movement?.active ? 'always' : 'demand'}
            gl={{ antialias: true, alpha: false, powerPreference: 'high-performance' }}
            onCreated={({ gl }) => {
              gl.shadowMap.autoUpdate = false;
              gl.shadowMap.needsUpdate = true;
            }}
            role="group"
            aria-label={`卡通校园地图，当前位置${current.name}，已点亮${props.traversal.edgeKeys.length}段道路`}
          >
            <SceneErrorBoundary onError={handleError}>
              <Suspense fallback={null}>
                <CampusScene {...props} onReady={handleReady} />
              </Suspense>
            </SceneErrorBoundary>
          </Canvas>
        </SceneErrorBoundary>
      )}
      {!ready && !error && (
        <div className={styles.loading} role="status">
          <strong>正在搭建精细卡通校园</strong><span>铺设比例道路并安排三人探索小队…</span>
        </div>
      )}
      {error && (
        <div className={styles.sceneError} role="alert">
          <strong>3D 校园未能启动</strong><span>请确认浏览器已启用 WebGL，或使用支持三维渲染的浏览器。</span>
        </div>
      )}
    </div>
  );
}

useGLTF.preload(modelUrl);

import React, { useLayoutEffect, useRef } from 'react';
import * as THREE from 'three';
import type { SceneProps, WebGLSceneProps } from '@shared/shortInquiry/types';
import { FlightView } from './FlightView';
import { droneY, fieldWidth, projection } from './flightGeometry';
import { makeAircraft, makeBlades, makeTerrain } from './flightObjects';

function createFrustum() {
  // Unit pyramid, apex one unit above its rectangular footprint.
  const group = new THREE.Group();
  const corners = [
    [-0.5, 0, -0.375],
    [0.5, 0, -0.375],
    [0.5, 0, 0.375],
    [-0.5, 0, 0.375],
  ];
  const faces: number[] = [];
  const rays: number[] = [];
  for (let i = 0; i < 4; i++) {
    const a = corners[i],
      b = corners[(i + 1) % 4];
    faces.push(...a, ...b, 0, 1, 0);
    rays.push(...a, 0, 1, 0);
  }
  const shell = new THREE.BufferGeometry();
  shell.setAttribute('position', new THREE.Float32BufferAttribute(faces, 3));
  const light = new THREE.MeshBasicMaterial({
    color: '#ffed87',
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.09,
    depthWrite: false,
  });
  group.add(new THREE.Mesh(shell, light));
  const rayGeometry = new THREE.BufferGeometry();
  rayGeometry.setAttribute('position', new THREE.Float32BufferAttribute(rays, 3));
  group.add(new THREE.LineSegments(rayGeometry, new THREE.LineBasicMaterial({ color: '#087a9a' })));
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 0.75),
    new THREE.MeshBasicMaterial({
      color: '#ffe864',
      transparent: true,
      opacity: 0.18,
      depthWrite: false,
    })
  );
  ground.rotation.x = -Math.PI / 2;
  group.add(ground);
  // A contrasting double edge stays visible against grass, the landing pad and road.
  for (const s of [-1, 1]) {
    for (const [thickness, color] of [
      [0.029, '#055777'],
      [0.013, '#fff68d'],
    ] as const) {
      const mat = new THREE.MeshBasicMaterial({ color });
      const edge = new THREE.Mesh(new THREE.BoxGeometry(1 + thickness, 0.001, thickness), mat);
      const side = new THREE.Mesh(new THREE.BoxGeometry(thickness, 0.001, 0.75), mat);
      const y = thickness > 0.02 ? 0.001 : 0.003;
      edge.position.set(0, y, 0.375 * s);
      side.position.set(0.5 * s, y, 0);
      group.add(edge, side);
    }
  }
  return { group, light, ground };
}

function populate(world: THREE.Scene) {
  const terrain = makeTerrain();
  const aircraft = makeAircraft();
  const frustum = createFrustum();
  const blades = makeBlades();
  const rotors: THREE.Mesh[] = [];
  for (const x of [-2.08, 2.08]) {
    for (const z of [-1.25, 1.25]) {
      const rotor = blades.clone();
      rotor.position.set(x, 0.61, z);
      aircraft.add(rotor);
      rotors.push(rotor);
    }
  }
  const sun = new THREE.DirectionalLight('#fff0d5', 2.12);
  sun.position.set(-6, 13, 6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, {
    left: -12,
    right: 12,
    top: 13,
    bottom: -10,
    near: 0.2,
    far: 36,
  });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = 0.018;
  sun.shadow.bias = -0.00036;
  const fill = new THREE.HemisphereLight('#deefff', '#efd7ac', 1.78);
  world.add(terrain, aircraft, frustum.group, sun, fill);

  return (snapshot: SceneProps) => {
    const width = fieldWidth(snapshot.params);
    const y = droneY(snapshot.params.height);
    aircraft.position.y = y;
    rotors.forEach((rotor, index) => {
      const phase =
        snapshot.running && !snapshot.reducedMotion ? snapshot.progress * Math.PI * 4 : 0;
      rotor.rotation.y = (index % 2 ? -0.54 : 0.41) + (index === 1 || index === 2 ? phase : -phase);
    });
    frustum.group.visible = width > 0;
    if (width) {
      frustum.group.position.y = 0.11;
      frustum.group.scale.set(width, y - 0.815 - 0.11, width);
      frustum.light.opacity = snapshot.running ? 0.23 : 0.085;
      frustum.ground.material.opacity = snapshot.running ? 0.46 : 0.14;
    }
  };
}

function release(world: THREE.Scene) {
  const materials = new Set<THREE.Material>();
  const geometries = new Set<THREE.BufferGeometry>();
  world.traverse(obj => {
    if (obj instanceof THREE.DirectionalLight) obj.shadow.dispose();
    if (obj instanceof THREE.Mesh || obj instanceof THREE.LineSegments) {
      geometries.add(obj.geometry);
      materials.add(obj.material);
    }
  });
  materials.forEach(mat => mat.dispose());
  geometries.forEach(geometry => geometry.dispose());
  world.clear();
}

export default function DroneScene(props: WebGLSceneProps) {
  const ref = useRef<HTMLCanvasElement>(null);
  const latest = useRef(props);
  const repaint = useRef<(() => void) | null>(null);
  useLayoutEffect(() => {
    latest.current = props;
  });
  useLayoutEffect(() => {
    repaint.current?.();
  }, [
    props.params.height,
    props.params.focalLength,
    props.running,
    props.progress,
    props.reducedMotion,
  ]);

  useLayoutEffect(() => {
    const canvas = ref.current!;
    const world = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 75);
    const { azimuth, elevation, centerY, width, height } = projection;
    camera.position.set(
      Math.sin(azimuth) * 25,
      centerY + Math.tan(elevation) * 25,
      Math.cos(azimuth) * 25
    );
    camera.lookAt(0, centerY, 0);
    let renderer: THREE.WebGLRenderer | undefined;
    let observer: ResizeObserver | undefined;
    let ready = false,
      stopped = false;
    let previousWidth = 0,
      previousHeight = 0,
      previousAltitude = -1;

    function fallback(error: unknown) {
      if (stopped) return;
      stopped = true;
      latest.current.onFallback(error);
    }
    canvas.addEventListener('webglcontextlost', fallback);
    try {
      const gl = canvas.getContext('webgl2', {
        alpha: true,
        antialias: true,
        powerPreference: 'low-power',
      });
      if (!gl) throw new Error('WebGL2 unavailable');
      renderer = new THREE.WebGLRenderer({ canvas, context: gl, alpha: true, antialias: true });
      const webgl = renderer;
      webgl.debug.onShaderError = () => {
        throw new Error('Drone shader failed');
      };
      webgl.setPixelRatio(Math.min(1.5, window.devicePixelRatio || 1));
      webgl.shadowMap.enabled = true;
      webgl.shadowMap.type = THREE.PCFSoftShadowMap;
      webgl.shadowMap.autoUpdate = false;
      const update = populate(world);

      function draw() {
        if (stopped || document.hidden) return;
        try {
          const w = canvas.clientWidth,
            h = canvas.clientHeight;
          if (!w || !h) return;
          if (w !== previousWidth || h !== previousHeight) {
            previousWidth = w;
            previousHeight = h;
            webgl.setSize(w, h, false);
            const scale = Math.max(width / w, height / h);
            camera.right = (w * scale) / 2;
            camera.left = -camera.right;
            camera.top = (h * scale) / 2;
            camera.bottom = -camera.top;
            camera.updateProjectionMatrix();
          }
          const current = latest.current;
          update(current);
          if (current.params.height !== previousAltitude) {
            webgl.shadowMap.needsUpdate = true;
            previousAltitude = current.params.height;
          }
          webgl.render(world, camera);
          if (!ready && !stopped) {
            if (webgl.getContext().isContextLost() || webgl.info.render.calls === 0) {
              throw new Error('Drone scene first frame failed');
            }
            ready = true;
            current.onReady();
          }
        } catch (error) {
          fallback(error);
        }
      }
      repaint.current = draw;
      observer = new ResizeObserver(draw);
      observer.observe(canvas);
      document.addEventListener('visibilitychange', draw);
      draw();
    } catch (error) {
      fallback(error);
    }
    return () => {
      stopped = true;
      observer?.disconnect();
      if (repaint.current) document.removeEventListener('visibilitychange', repaint.current);
      repaint.current = null;
      canvas.removeEventListener('webglcontextlost', fallback);
      release(world);
      renderer?.dispose();
      renderer?.forceContextLoss();
    };
  }, []);
  return (
    <FlightView scene={props}>
      <canvas ref={ref} role="img" aria-label="无人机与地面取景范围示意" />
    </FlightView>
  );
}

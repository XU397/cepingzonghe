import React, { useLayoutEffect, useRef } from 'react';
import * as T from 'three';
import styles from './Observation.module.css';

// 共用一个 WebGL 上下文，按 DOM 里的样品位置裁切各自的正交视口。
function createStudio(canvas, sceneSpec, fail) {
  const area = canvas.parentElement;
  const context = canvas.getContext('webgl2', {
    alpha: true,
    antialias: true,
    premultipliedAlpha: true,
  });
  if (!context) throw new Error('WebGL2 unavailable');
  const renderer = new T.WebGLRenderer({ canvas, context, alpha: true, antialias: true });
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 1, 1600);
  camera.position.z = 800;
  const models = [];
  let common, observer;
  function model(i) {
    const scene = new T.Scene(),
      root = new T.Group();
    const sky = new T.HemisphereLight(0xfffafa, 0xffdbc0, 1.55);
    const key = new T.DirectionalLight(0xfff9ed, 2.16);
    key.position.set(-3, 5, 4);
    const rim = new T.DirectionalLight(0xffffff, 2.23);
    rim.position.set(2, 2, -4);
    scene.add(root, key, sky, rim);
    // 先登记场景，便于构建中途失败时一起释放已创建的网格。
    models[i] = { scene, root };
    models[i].update = sceneSpec.populate(root, i, common);
    return models[i];
  }
  let state,
    closed = false,
    size = {};
  function draw(values, angle) {
    if (closed) return;
    state = [values, angle];
    const box = canvas.getBoundingClientRect();
    if (box.width <= 0 || box.height <= 0) return;
    if (size.width !== box.width || size.height !== box.height) {
      renderer.setSize(box.width, box.height, false);
      size = box;
    }
    renderer.setScissorTest(false);
    renderer.clear();
    renderer.setScissorTest(true);
    const { width, height, center, pitch } = sceneSpec.fit(common, ...angle);
    const cells = area.querySelectorAll('[data-sample]');
    for (const cell of cells) {
      const i = Number(cell.dataset.sample),
        value = values[i];
      const rect = cell.getBoundingClientRect();
      const w = rect.width,
        h = rect.height;
      if (!w || !h) continue;
      const { root, scene, update } = models[i] ?? model(i);
      update(value);
      const x = rect.left - box.left,
        y = box.bottom - rect.bottom;
      renderer.setScissor(x, y, w, h);
      renderer.setViewport(x, y, w, h);
      const scale = Math.min(w / width, h / height);
      root.rotation.set(pitch, angle[0], 0, 'XYZ');
      camera.left = -w / (2 * scale);
      camera.right = -camera.left;
      camera.bottom = center - h / (2 * scale);
      camera.top = center + h / (2 * scale);
      camera.updateProjectionMatrix();
      renderer.render(scene, camera);
    }
  }
  function dispose() {
    closed = true;
    observer?.disconnect();
    canvas.removeEventListener('webglcontextlost', fail);
    const resources = new Set();
    if (common) resources.add(common);
    for (const item of models)
      item?.root.traverse(part => {
        if (!part.isMesh) return;
        resources.add(part.geometry);
        resources.add(part.material);
        if (part.material.map) resources.add(part.material.map);
      });
    resources.forEach(r => r.dispose());
    renderer.dispose();
    if (!context.isContextLost?.()) renderer.forceContextLoss();
  }
  try {
    renderer.autoClear = false;
    renderer.setClearColor(0, 0);
    renderer.setPixelRatio(Math.min(2, Math.max(1.4, window.devicePixelRatio)));
    common = sceneSpec.createResource();
    observer = new ResizeObserver(() => {
      try {
        if (state) draw(...state);
      } catch {
        fail();
      }
    });
    observer.observe(area);
    canvas.addEventListener('webglcontextlost', fail);
    return { draw, dispose };
  } catch (error) {
    dispose();
    throw error;
  }
}
export function StudioCanvas({ values, angle, sceneSpec, onFallback }) {
  const node = useRef(null),
    engine = useRef(null);
  useLayoutEffect(() => {
    try {
      engine.current = createStudio(node.current, sceneSpec, onFallback);
    } catch (error) {
      onFallback(error);
      return;
    }
    return () => {
      engine.current?.dispose();
      engine.current = null;
    };
  }, [sceneSpec, onFallback]);
  useLayoutEffect(() => {
    try {
      engine.current?.draw(values, angle);
    } catch (error) {
      onFallback(error);
    }
  }, [angle, values, onFallback]);
  return <canvas ref={node} className={styles.canvas} aria-hidden="true" />;
}

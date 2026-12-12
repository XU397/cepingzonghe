import * as T from 'three';
import {
  skin,
  W,
  H,
  profile,
  ballY,
  releaseY,
  ballRadius,
  jawTravel,
  marks,
  tickY,
  randomSource,
} from './profile';

function paint(width, height, fn) {
  const surface = document.createElement('canvas');
  surface.width = width;
  surface.height = height;
  const ctx = surface.getContext('2d');
  fn?.(ctx, width, height);
  const map = new T.CanvasTexture(surface);
  map.colorSpace = T.SRGBColorSpace;
  return map;
}
// 转到长轴朝向屏幕上方时按投影高度缩放，避免两端超出观察区。
function verticalFit(geo, pitch, yaw) {
  const vertex = geo.attributes.position;
  const m = new T.Matrix4().makeRotationFromEuler(new T.Euler(pitch, yaw, 0)).elements;
  let hi = 0,
    lo = 0;
  for (let i = 0; i < vertex.count; i++) {
    const y = m[1] * vertex.getX(i) + m[5] * vertex.getY(i) + m[9] * vertex.getZ(i);
    hi = Math.max(hi, y);
    lo = Math.min(lo, y);
  }
  return { height: Math.max(150, hi - lo + 32), center: (hi + lo) / 2 };
}
function fruitGeometry() {
  const positions = [],
    uv = [],
    indices = [];
  const rings = 112,
    sides = 48;
  for (let j = 0; j <= rings; j++) {
    const u = j / rings,
      { x, y, r, dx, dy } = profile(u);
    for (let k = 0; k <= sides; k++) {
      const v = k / sides,
        t = (v - 0.5) * 2 * Math.PI;
      const radius = r * (1 + 0.04 * Math.cos(5 * t + 0.7 + u * 1.7));
      const lateral = radius * Math.sin(t);
      positions.push(x - 150 + dy * lateral, 74 - y + dx * lateral, radius * Math.cos(t));
      uv.push(u, v);
      const a = j * (sides + 1) + k,
        b = a + sides + 1;
      if (j < rings && k < sides) indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const mesh = new T.BufferGeometry();
  mesh.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  mesh.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  mesh.setIndex(indices);
  mesh.computeVertexNormals();
  // 接缝处的两列顶点共享法线，让翻转后仍是一整片果皮。
  const normal = mesh.attributes.normal;
  for (let j = 0; j <= rings; j++) {
    const a = j * (sides + 1),
      b = a + sides;
    const n = new T.Vector3()
      .fromBufferAttribute(normal, a)
      .add(new T.Vector3().fromBufferAttribute(normal, b))
      .normalize();
    normal.setXYZ(a, n.x, n.y, n.z);
    normal.setXYZ(b, n.x, n.y, n.z);
  }
  return mesh;
}
function put(root, geo, material, y = 0) {
  const part = new T.Mesh(geo, material);
  part.position.y = y;
  root.add(part);
  return part;
}
function banana(root, index, body) {
  const map = paint(W, H);
  map.flipY = false;
  map.wrapT = T.RepeatWrapping;
  const ctx = map.image.getContext('2d'),
    pixels = ctx.createImageData(W, H);
  const buffer = new Uint32Array(pixels.data.buffer);
  const { gold, dark, rank } = skin(index);
  const lightPixels = new Uint32Array(gold.buffer),
    darkPixels = new Uint32Array(dark.buffer);
  put(root, body, new T.MeshStandardMaterial({ map, roughness: 0.61 }));
  for (const u of [0, 1]) {
    const { x, y, r, dx, dy } = profile(u);
    const cap = put(
      root,
      new T.SphereGeometry(r * 1.05, 24, 14),
      new T.MeshStandardMaterial({ color: 0x50311d, roughness: 1 })
    );
    cap.position.set(x - 150, 74 - y, 0);
    cap.scale.set(0.66, 1, 1);
    cap.rotation.z = Math.atan2(-dy, dx);
  }
  let last = -1;
  return value => {
    const count = Math.round(value * 100);
    if (last === count) return;
    last = count;
    for (let i = 0; i < rank.length; i++)
      buffer[i] = rank[i] < count ? darkPixels[i] : lightPixels[i];
    ctx.putImageData(pixels, 0, 0);
    map.needsUpdate = true;
  };
}
function chrome() {
  return paint(256, 256, (ctx, w, h) => {
    const room = ctx.createLinearGradient(0, 0, 0, h);
    [
      [0, '#4c6585'],
      [0.12, '#bbd5e9'],
      [0.31, '#f5fdff'],
      [0.49, '#7791a8'],
      [0.51, '#233244'],
      [0.64, '#3c4857'],
      [0.83, '#b6ceda'],
      [0.94, '#f7ffff'],
      [1, '#657988'],
    ].forEach(([n, c]) => room.addColorStop(n, c));
    ctx.fillStyle = room;
    ctx.fillRect(0, 0, w, h);
    const border = ctx.createRadialGradient(128, 128, 78, 128, 128, 128);
    border.addColorStop(0, '#10294100');
    border.addColorStop(0.77, '#1a334359');
    border.addColorStop(0.92, '#ffffffab');
    border.addColorStop(1, '#1d2734');
    ctx.fillStyle = border;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.ellipse(84, 74, 34, 19, -0.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(202, 93, 8, 56);
  });
}
const simple = (color, opacity = 1, other = {}) =>
  new T.MeshBasicMaterial({
    color,
    opacity,
    transparent: opacity < 1,
    depthWrite: opacity === 1,
    ...other,
  });
function releaseClip(root, matcap) {
  const coating = new T.MeshStandardMaterial({ color: 0x2c78b8, roughness: 0.4 });
  const rubber = new T.MeshStandardMaterial({ color: 0x314557, roughness: 0.8 });
  const metal = new T.MeshMatcapMaterial({ matcap });
  // 两个夹座从外侧扣住卷边。滑杆和夹垫沿同一根轴移动。
  const contact = new T.Shape();
  contact.moveTo(14, -9);
  contact.quadraticCurveTo(19, 0, 14, 9);
  contact.lineTo(20, 9);
  contact.lineTo(24, 5);
  contact.lineTo(24, -5);
  contact.lineTo(20, -9);
  contact.closePath();
  const pad = new T.ExtrudeGeometry(contact, {
    depth: 9,
    bevelThickness: 0.55,
    bevelSize: 0.45,
    bevelSegments: 3,
  });
  pad.translate(0, 0, -4.5);
  const arms = [];
  for (const sign of [-1, 1]) {
    const mount = new T.Group();
    mount.rotation.y = sign === 1 ? 0 : Math.PI;
    mount.position.y = 180 - releaseY;
    root.add(mount);
    function block(x, y, w, h, d, material) {
      const mesh = put(mount, new T.BoxGeometry(w, h, d), material, -y);
      mesh.position.x = x;
      return mesh;
    }
    block(48, 15, 18, 4, 18, coating);
    block(54.7, 21, 5, 11, 18, coating);
    block(42.5, 21, 4, 10, 18, rubber);
    block(48.5, 10, 11, 7, 12, metal);
    block(48.5, 0, 19, 17, 16, coating);
    const bolt = put(mount, new T.CylinderGeometry(4.3, 4.3, 18, 24), metal);
    bolt.rotation.x = Math.PI / 2;
    bolt.position.x = 48.5;
    const slot = block(48.5, 0, 5.4, 1.2, 18.3, rubber);
    slot.rotation.z = Math.PI / 4;
    const arm = new T.Group();
    mount.add(arm);
    const piston = put(arm, new T.CylinderGeometry(3.6, 3.6, 23, 24), metal);
    piston.rotation.z = Math.PI / 2;
    piston.position.x = 32.5;
    put(arm, pad, rubber);
    arms.push(arm);
  }
  return value => {
    for (const arm of arms) arm.position.x = jawTravel(value);
  };
}
function cylinder(root, index, matcap) {
  function tube(radius, yTop, yBottom, material, open = false, order = 0) {
    const part = put(
      root,
      new T.CylinderGeometry(radius, radius, yBottom - yTop, 80, 1, open, -Math.PI),
      material,
      180 - (yTop + yBottom) / 2
    );
    part.renderOrder = order;
    return part;
  }
  function ring(radius, thickness, y, color, order = 1) {
    const part = put(
      root,
      new T.TorusGeometry(radius, thickness, 16, 96),
      new T.MeshStandardMaterial({ color, roughness: 0.25, metalness: 0.13 }),
      180 - y
    );
    part.rotation.x = Math.PI / 2;
    part.renderOrder = order;
    return part;
  }
  // 加厚底座和卷边
  tube(62, 335, 343, simple('#9cc5d9'));
  tube(62, 334, 336, simple('#e6f7ff'));
  ring(61, 1.7, 343, '#85adc8');
  ring(61, 1.6, 335, '#badeef');
  tube(49, 322, 333, simple('#94c0d5', 0.68));
  ring(47, 2.6, 329, '#bbdcea');
  ring(49, 3.2, 29, '#9ec6de');
  ring(49, 1.2, 26.5, '#e5f9ff');
  const tint = paint(1024, 384, (c, w, h) => {
    const grad = c.createLinearGradient(0, 0, w, 0);
    for (const offset of [0, 0.5]) {
      for (const [f, color] of [
        [0, '#ffbd17'],
        [0.12, '#ffce36'],
        [0.22, '#ffad07'],
        [0.32, '#f38702'],
        [0.41, '#b44e01'],
        [0.5, '#ffbd17'],
      ]) {
        grad.addColorStop(offset + f, color);
      }
    }
    c.fillStyle = grad;
    c.fillRect(0, 0, w, h);
    const rand = randomSource(index);
    for (let i = 0; i < 150; i++) {
      c.beginPath();
      c.arc(rand() * w, rand() * h, rand() * 2.6 + 0.6, 0, Math.PI * 2);
      c.fillStyle = '#ffdd6388';
      c.fill();
      c.strokeStyle = '#b670194d';
      c.stroke();
    }
  });
  // 背面给出琥珀色，正面保留透明度，钢球在液体内仍清楚可见。
  tube(45, 106, 322, simple('white', 1, { map: tint, side: T.BackSide }), true);
  tube(45, 106, 322, simple('#ef8a00', 0.13), true, 2);
  tube(45, 106, 107, simple('#ffce3d', 0.85), false, 1);
  tube(45, 321, 325, simple('#a7560e'));
  ring(44.5, 1.15, 106, '#ffbd1b');
  const glass = paint(1024, 1024, (ctx, w, h) => {
    const gx = ctx.createLinearGradient(0, 0, w, 0);
    for (const offset of [0, 0.5]) {
      for (const [x, c] of [
        [0, '#d2f2ff16'],
        [0.108, '#d2f2ff10'],
        [0.131, '#ffffff5c'],
        [0.137, '#ffffffb8'],
        [0.154, '#abbeca21'],
        [0.176, '#f5fdffb0'],
        [0.198, '#a0cce050'],
        [0.228, '#3880aaad'],
        [0.25, '#447eacc9'],
        [0.27, '#6099ba99'],
        [0.312, '#a5d5e956'],
        [0.334, '#fffffff2'],
        [0.35, '#f9fcff20'],
        [0.367, '#ffffffaa'],
        [0.39, '#e0faff08'],
        [0.5, '#d2f2ff16'],
      ])
        gx.addColorStop(offset + x, c);
    }
    ctx.fillStyle = gx;
    ctx.fillRect(0, 0, w, h);
    ctx.scale(w / (Math.PI * 98), h / 299);
    ctx.translate(Math.PI * 49, -29);
    ctx.fillStyle = '#48361e';
    ctx.font = 'bold 11.7px Arial';
    ctx.fillText('mL', -8, 52);
    for (const ml of marks) {
      ctx.fillRect(-47, tickY(ml), ml % 50 ? 11 : 24, ml % 50 ? 0.9 : 1.65);
      if (ml % 50 === 0) ctx.fillText(String(ml), -45, tickY(ml) - 2.5);
    }
  });
  glass.anisotropy = 4;
  tube(49, 29, 328, simple('#acd4eb', 0.3, { side: T.BackSide }), true, 0);
  tube(49, 29, 328, simple('white', 0.99, { map: glass }), true, 4);
  const moveClip = releaseClip(root, matcap);
  const ball = put(
    root,
    new T.SphereGeometry(ballRadius, 48, 32),
    new T.MeshMatcapMaterial({ matcap })
  );
  return value => {
    moveClip(value);
    ball.position.y = 180 - ballY(value);
  };
}

// 共用一个 WebGL 上下文，按 DOM 里的样品位置裁切各自的正交视口。
export function createStudio(canvas, area, fail) {
  const context = canvas.getContext('webgl2', {
    alpha: true,
    antialias: true,
    premultipliedAlpha: true,
  });
  if (!context) throw new Error('WebGL2 unavailable');
  const renderer = new T.WebGLRenderer({ canvas, context, alpha: true, antialias: true });
  renderer.autoClear = false;
  renderer.setClearColor(0, 0);
  renderer.setPixelRatio(Math.min(2, Math.max(1.4, window.devicePixelRatio)));
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 1, 1600);
  camera.position.z = 800;
  const models = [],
    common = BANANA ? fruitGeometry() : chrome();
  function model(i) {
    const scene = new T.Scene(),
      root = new T.Group();
    const sky = new T.HemisphereLight(0xfffafa, 0xffdbc0, 1.55);
    const key = new T.DirectionalLight(0xfff9ed, 2.16);
    key.position.set(-3, 5, 4);
    const rim = new T.DirectionalLight(0xffffff, 2.23);
    rim.position.set(2, 2, -4);
    scene.add(root, key, sky, rim);
    const update = BANANA ? banana(root, i, common) : cylinder(root, i, common);
    return { scene, root, update };
  }
  let state,
    closed = false,
    size = {};
  function draw(frame, angle) {
    if (closed) return;
    state = [frame, angle];
    const box = canvas.getBoundingClientRect();
    if (box.width <= 0 || box.height <= 0) return;
    if (size.width !== box.width || size.height !== box.height) {
      renderer.setSize(box.width, box.height, false);
      size = box;
    }
    renderer.setScissorTest(false);
    renderer.clear();
    renderer.setScissorTest(true);
    const detail = area.classList.contains('detail');
    const fruitFit = BANANA ? verticalFit(common, angle[1], angle[0]) : null;
    const cells = area.querySelectorAll('.model');
    for (const cell of cells) {
      const i = Number(cell.dataset.index),
        value = frame.values[i];
      const rect = cell.getBoundingClientRect();
      const w = rect.width,
        h = rect.height;
      if (!w || !h) continue;
      const { root, scene, update } = models[i] ?? (models[i] = model(i));
      update(value);
      const x = rect.left - box.left,
        y = box.bottom - rect.bottom;
      renderer.setScissor(x, y, w, h);
      renderer.setViewport(x, y, w, h);
      const scale = Math.min(
        w / (BANANA ? 300 : 160),
        h / (BANANA ? fruitFit.height : detail ? 220 : 384)
      );
      const pitch = angle[1] + (BANANA ? 0 : 0.105);
      root.rotation.set(pitch, angle[0], 0, 'XYZ');
      const offset = BANANA
        ? fruitFit.center
        : detail
          ? Math.max(-70, Math.min(94, 180 - ballY(value))) * Math.cos(pitch)
          : 12 * Math.cos(pitch);
      camera.left = -w / (2 * scale);
      camera.right = -camera.left;
      camera.bottom = offset - h / (2 * scale);
      camera.top = offset + h / (2 * scale);
      camera.updateProjectionMatrix();
      renderer.render(scene, camera);
    }
  }
  const observer = new ResizeObserver(() => {
    try {
      if (state) draw(...state);
    } catch {
      fail();
    }
  });
  observer.observe(area);
  canvas.addEventListener('webglcontextlost', fail);
  function dispose() {
    closed = true;
    observer.disconnect();
    canvas.removeEventListener('webglcontextlost', fail);
    const resources = new Set([common]);
    for (const item of models)
      item?.root.traverse(part => {
        if (!part.isMesh) return;
        resources.add(part.geometry);
        resources.add(part.material);
        if (part.material.map) resources.add(part.material.map);
      });
    resources.forEach(r => r.dispose());
    renderer.dispose();
    if (!context.isContextLost()) renderer.forceContextLoss();
  }
  return { draw, dispose };
}

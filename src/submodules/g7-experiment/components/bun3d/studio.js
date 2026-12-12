// 在同一个 WebGL2 画布里绘制五个独立转台。使用正交投影，避免透视改变各组的相对大小。
import * as T from 'three';

const polar = a => (Math.PI * a) / 180;
// 量筒纵轴每个坐标单位代表 1 mL，刻度、面团和初始参考线共用零点。
const zeroY = 49;
const frontArc = (2 * Math.PI) / 3;
const color = (c, extra = {}) =>
  new T.MeshStandardMaterial({ color: c, roughness: 0.36, metalness: 0.06, ...extra });
const basic = (c, extra = {}) => new T.MeshBasicMaterial({ color: c, ...extra });
function canvasMap(w, h, paint) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  paint(c.getContext('2d'), w, h);
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}
const shadowMap = () =>
  canvasMap(256, 64, (ctx, w, h) => {
    ctx.scale(w / 2, h / 2);
    ctx.translate(1, 1);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, '#233f58ab');
    g.addColorStop(0.5, '#17365176');
    g.addColorStop(0.75, '#38597440');
    g.addColorStop(1, '#48647e00');
    ctx.fillStyle = g;
    ctx.fillRect(-1, -1, 2, 2);
  });
const scaleMap = (compact = false, detail = false) =>
  canvasMap(552, 1350, (ctx, w, h) => {
    ctx.scale(w / 115, h / 270);
    ctx.strokeStyle = '#173b50';
    ctx.lineWidth = 1.7;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.textBaseline = 'middle';
    function mark(text, x, y, size) {
      ctx.font = 'bold ' + size + 'px Arial';
      ctx.lineWidth = 2.8;
      ctx.strokeStyle = '#ffffffcb';
      ctx.strokeText(text, x, y);
      ctx.fillStyle = '#163648';
      ctx.fillText(text, x, y);
    }
    for (let v = 0; v <= 250; v += 10) {
      const major = v % 50 === 0,
        y = 260 - v,
        x1 = 9,
        x2 = major ? 36 : 22;
      ctx.beginPath();
      ctx.moveTo(x1, y);
      ctx.lineTo(x2, y);
      ctx.strokeStyle = '#ffffffe3';
      ctx.lineWidth = major ? 4 : 3;
      ctx.stroke();
      ctx.strokeStyle = '#204255';
      ctx.lineWidth = major ? 2.2 : 1.3;
      ctx.stroke();
      if (!compact && major && v > 0 && (!detail || v <= 150)) mark(v, 41, y + 0.6, 16);
    }
    if (!compact) mark('mL', 77, 10.5, 14);
  });
const doughMap = () =>
  canvasMap(1024, 420, (ctx, w, h) => {
    let seed = 485;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const bits = ctx.createImageData(w, h);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const n =
          (random() - 0.5) * 14 +
          (Math.sin(x / 8 + y / 5) + Math.sin(y / 12 - x / 14) + Math.cos(y / 23 + x / 8)) * 1.9;
        const i = (y * w + x) * 4;
        // 白面团的细微暖色与底部接触阴影。使用同一明度扰动，保留面粉的细小颗粒。
        const shade = 13 * Math.pow(y / h, 3);
        bits.data[i] = 248 - shade + n;
        bits.data[i + 1] = 236 - shade + n;
        bits.data[i + 2] = 217 - shade + n;
        bits.data[i + 3] = 255;
      }
    ctx.putImageData(bits, 0, 0);
    for (let i = 0; i < 1030; i++) {
      const x = random() * w,
        y = random() * h,
        r = 1 + Math.pow(random(), 4) * 8.1;
      const g = ctx.createRadialGradient(x - 1, y - 1, r * 0.08, x, y, r);
      g.addColorStop(0, '#88765e82');
      g.addColorStop(0.6, '#ae9e8666');
      g.addColorStop(0.85, '#fffdf5ae');
      g.addColorStop(1, '#fffdf500');
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
  });
function surface() {
  const pts = [
    [0, 0],
    [45, 0],
    [49, 0.012],
    [51, 0.045],
    [52, 0.08],
    [52, 0.14],
    [52, 0.32],
    [52, 0.5],
    [52, 0.63],
    [52, 0.77],
    [51.6, 0.84],
    [50, 0.88],
    [47, 0.906],
    [43, 0.932],
    [34, 0.96],
    [23, 0.985],
    [10, 0.997],
    [0, 1],
  ];
  const geom = lathe(pts);
  const pos = geom.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i),
      z = pos.getZ(i),
      y = pos.getY(i);
    const a = Math.atan2(x, z),
      r = Math.hypot(x, z) / 52;
    if (y > 0.8) y += 0.006 * r * (Math.sin(4 * a) + Math.cos(a * 3) + Math.sin(8 * a));
    const k = 1 + 0.0035 * (Math.sin(a * 7 + y * 9) + Math.cos(a * 11 - y * 7));
    pos.setXYZ(i, x * k, y, z * k);
    // 将顶部的纹理平铺，避免所有颗粒在圆心收窄成射线。
    if (y > 0.93) {
      geom.attributes.uv.setXY(i, 0.5 + x / 305, 0.5 + z / 140);
    } else geom.attributes.uv.setY(i, y * 0.93 + 0.03);
  }
  geom.computeVertexNormals();
  return geom;
}
function lathe(points) {
  return new T.LatheGeometry(
    points.map(([x, y]) => new T.Vector2(x, y)),
    96
  );
}
function clearGlass() {
  return new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec3 normalView;
      varying vec3 local;
      void main(){
        normalView = normalize(normalMatrix * normal);
        local=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec3 normalView;
      varying vec3 local;
      float band(float n,float center,float size,float blend){
        return 1.-smoothstep(size,size+blend,abs(n-center));
      }
      void main(){
        vec3 n=normalize(normalView);
        float x=n.x, y=local.y/270.;
        float edge=pow(1.-abs(n.z),2.);
        float stripes = band(x,-.79,.015,.022)*.77 + band(x,-.68,.025,.042)*.5
                    +band(x,.72,.032,.035)*.82 + band(x,.83,.007,.02)*.7
                    +band(x,.53,.06,.06)*.17;
        float film=band(x,.23+.06*y,.35,.29)*.04;
        vec3 cyan=mix(vec3(.82,.94,.975),vec3(.16,.42,.52),smoothstep(.15,.8,edge));
        vec3 color=mix(cyan,vec3(1.),min(1.,stripes*1.6));
        float alpha=.055+edge*.85+stripes*.94+film;
        gl_FragColor=vec4(color,min(.98,alpha));
      }`,
  });
}
function mesh(parent, geometry, material, y = 0, z = 0, order = 0) {
  const obj = new T.Mesh(geometry, material);
  obj.position.set(0, y, z);
  obj.renderOrder = order;
  parent.add(obj);
  return obj;
}
export function makeLab(mount, fail, initialVolumeMl) {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2', {
    antialias: true,
    alpha: true,
    premultipliedAlpha: true,
  });
  if (!gl || gl.isContextLost()) throw Error('WebGL2 unavailable');
  const renderer = new T.WebGLRenderer({ canvas, context: gl, alpha: true, antialias: true });
  renderer.setClearColor(0x000000, 0);
  canvas.addEventListener('webglcontextlost', fail);
  renderer.debug.onShaderError = () => {
    queueMicrotask(fail);
  };
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-100, 100, 100, -100, 1, 2000);
  camera.position.set(0, 0, 800);
  const ambient = new T.HemisphereLight(0xfffef9, 0xbeccde, 1.53);
  const sun = new T.DirectionalLight(0xfff9e9, 1.88);
  sun.position.set(-350, 570, 430);
  const fill = new T.DirectionalLight(0xd3f7ff, 1.18);
  fill.position.set(420, 260, -320);
  const face = new T.DirectionalLight(0xfffbee, 0.44);
  face.position.set(230, -80, 510);
  scene.add(ambient, sun, fill, face);
  const atlas = scaleMap(),
    grain = doughMap(),
    blur = shadowMap();
  let sparse, detail;
  const glass = clearGlass();
  const plastic = color(0xf1ffff),
    steel = color(0xabc6d1, { metalness: 0.24 }),
    base = color(0x188084);
  const edge = color(0x51cfc3),
    deep = color(0x0b4356),
    white = basic(0xffffff);
  const rubber = color(0x314d5c),
    ring = color(0x8fc5d3, { roughness: 0.18, metalness: 0.18 });
  const dash = canvasMap(64, 8, ctx => {
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, 40, 8);
  });
  dash.wrapS = T.RepeatWrapping;
  dash.repeat.x = 13;
  dash.offset.x = -0.1875;
  const ref = basic(0x007976, { map: dash, alphaTest: 0.5 });
  const text = basic(0xffffff, { map: atlas, transparent: true, depthWrite: false });
  const shade = basic(0xffffff, { map: blur, transparent: true, depthWrite: false });
  const bread = color(0xffffff, { map: grain, roughness: 0.96, metalness: 0 });
  // 正交视图中，靠近轮廓的法线与视线接近垂直。仅加深这些像素，不改变面团高度。
  bread.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
      float doughRim = 1.0 - smoothstep(0.02, 0.42, abs(normal.z));
      outgoingLight = mix(outgoingLight, vec3(0.26, 0.21, 0.16), 0.72 * doughRim);
      #include <opaque_fragment>
    `
    );
  };
  const cream = basic(0xc0fff3);
  const sheet = basic(0xf1ffff, {
    transparent: true,
    opacity: 0.085,
    depthWrite: false,
    side: T.DoubleSide,
  });
  const light = basic(0xf6ffff, { transparent: true, opacity: 0.78, depthWrite: false });
  const shadow = new T.PlaneGeometry(215, 31);
  const breadGeo = surface();
  const stations = [];
  for (let i = 0; i < 5; i++) {
    const group = new T.Group();
    scene.add(group);
    const pivot = new T.Group();
    group.add(pivot);
    const table = new T.Group();
    pivot.add(table);
    table.position.y = -170;
    const ao = mesh(group, shadow, shade, -151, -110, -3);
    const cylinder = (rt, rb, h, y, mat) =>
      mesh(table, new T.CylinderGeometry(rt, rb, h, 96), mat, y);
    const torus = (r, t, y, mat, order = 0) => {
      const part = mesh(table, new T.TorusGeometry(r, t, 12, 96), mat, y, 0, order);
      part.rotation.x = Math.PI / 2;
      return part;
    };
    // 独立控温底座，底部为防滑圈和散热孔。
    cylinder(78, 76, 5, 13, rubber);
    mesh(
      table,
      lathe([
        [0, 14],
        [78, 14],
        [82, 15],
        [83, 17],
        [83, 27],
        [82, 30],
        [80, 31],
        [0, 31],
      ]),
      base
    );
    torus(82.6, 1.2, 25, edge);
    mesh(
      table,
      lathe([
        [0, 27],
        [82, 27],
        [83, 28],
        [83, 33],
        [81, 36],
        [77, 37],
        [0, 37],
      ]),
      plastic
    );
    torus(79, 0.9, 36.5, steel);
    cylinder(68, 69, 2.6, 37, deep);
    cylinder(66, 67, 2.5, 38.5, ring);
    for (let j = -3; j <= 3; j++) {
      const a = j * 0.075;
      const vent = mesh(table, new T.BoxGeometry(3.7, 3.3, 2.3), deep, 20);
      vent.position.x = Math.sin(a) * 82;
      vent.position.z = Math.cos(a) * 82;
      vent.rotation.y = a;
    }
    const lamp = mesh(table, new T.CylinderGeometry(2.5, 2.5, 2, 16), cream, 20, 0);
    lamp.rotation.x = Math.PI / 2;
    lamp.position.x = 36;
    lamp.position.z = 74.6;
    mesh(
      table,
      lathe([
        [0, 39],
        [55, 39],
        [58, 42],
        [58, 47],
        [55, 49],
        [0, 49],
      ]),
      ring
    );
    torus(57, 0.95, 45, white);
    cylinder(53.8, 53.8, 2, 49, steel);
    const dough = mesh(table, breadGeo, bread, zeroY);
    dough.rotation.y = 0.85 * i;
    mesh(table, new T.CylinderGeometry(57, 57, 270, 112, 1, true), glass, 182, 0, 3);
    mesh(table, new T.CylinderGeometry(54, 54, 269, 96, 1, true), sheet, 182, 0, 2);
    torus(57.5, 3.4, 317, ring, 1);
    torus(58.4, 1.6, 319.1, white, 2);
    torus(54.2, 0.92, 317.3, steel);
    torus(60.3, 0.86, 315, light, 4);
    torus(55.5, 0.75, 47.4, light, 4);
    // 刻度贴在量筒外壁上，与容积同步使用同一个纵轴。
    const strip = mesh(
      table,
      new T.CylinderGeometry(57.8, 57.8, 270, 80, 1, true, -1, 2),
      text,
      zeroY + 125,
      0,
      5
    );
    // 只在近侧筒壁标出初始刻度。完整圆环的远侧在俯视时会投影到面团上方。
    const marks = mesh(
      table,
      new T.CylinderGeometry(58, 58, 2.1, 48, 1, true, -frontArc / 2, frontArc),
      ref,
      zeroY + initialVolumeMl,
      0,
      6
    );
    stations.push({ group, pivot, table, ao, dough, marks, strip });
  }
  let last = '';
  function draw(indices, volumes, yaw, tilt, baseline) {
    const w = mount.clientWidth,
      h = mount.clientHeight;
    if (!w || !h) return;
    const count = indices.length;
    const zoom = count === 1,
      pocket = w < 530 && !zoom;
    const px = Math.min(h / (zoom ? 228 : 340), w / count / 187);
    const worldWidth = w / px,
      worldHeight = zoom ? h / px : Math.max(340, (h / px) * 0.86);
    if (pocket && !sparse) sparse = scaleMap(true);
    if (zoom && !detail) detail = scaleMap(false, true);
    text.map = pocket ? sparse : zoom ? detail : atlas;
    if (last !== [w, h, count, devicePixelRatio].join('-')) {
      renderer.setPixelRatio(Math.min(2, Math.max(1.4, devicePixelRatio)));
      renderer.setSize(w, h, false);
      camera.left = -worldWidth / 2;
      camera.right = worldWidth / 2;
      camera.top = worldHeight / 2 - (zoom ? 56 : 0);
      camera.bottom = -worldHeight / 2 - (zoom ? 56 : 0);
      camera.updateProjectionMatrix();
      last = [w, h, count, devicePixelRatio].join('-');
    }
    for (const [i, s] of stations.entries()) {
      const k = indices.indexOf(i);
      s.group.visible = k >= 0;
      if (k < 0) continue;
      s.group.position.x = worldWidth * ((k + 0.5) / count - 0.5);
      s.pivot.rotation.set(polar(tilt), polar(yaw), 0, 'XYZ');
      const t = polar(tilt);
      const floor = Math.cos(t) * 159 + Math.sin(t) * 79;
      s.pivot.position.y = Math.max(0, floor - 166);
      s.ao.position.y = s.pivot.position.y - 157 * Math.cos(t) - Math.sin(t) * 8;
      s.ao.scale.y = 0.82 + 5.2 * Math.sin(t);
      s.dough.scale.y = volumes[i];
      s.marks.visible = baseline;
      s.marks.rotation.y = -polar(yaw);
      s.strip.rotation.y = polar(-yaw * 0.68 - 5);
    }
    renderer.render(scene, camera);
    if (gl.isContextLost()) throw Error('context lost');
  }
  function dispose() {
    canvas.removeEventListener('webglcontextlost', fail);
    const items = new Set([atlas, sparse, detail, grain, blur, dash].filter(Boolean));
    scene.traverse(o => {
      if (o.isMesh) {
        items.add(o.geometry);
        items.add(o.material);
      }
    });
    items.forEach(item => item.dispose());
    renderer.dispose();
    renderer.forceContextLoss();
    canvas.remove();
  }
  mount.appendChild(canvas);
  return { draw, dispose };
}

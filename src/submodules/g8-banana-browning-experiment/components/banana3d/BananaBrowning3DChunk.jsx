import React from 'react';
import * as T from 'three';
import { paint, put } from '@shared/experiment/observation/sceneMesh';
import { StudioCanvas } from '@shared/experiment/observation/StudioCanvas';
import { profile, skin, W, H } from './peel';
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

const spec = {
  createResource: fruitGeometry,
  populate: banana,
  fit: (geo, yaw, pitch) => ({ width: 300, pitch, ...verticalFit(geo, pitch, yaw) }),
};
export default function BananaScene(props) {
  return <StudioCanvas sceneSpec={spec} {...props} />;
}

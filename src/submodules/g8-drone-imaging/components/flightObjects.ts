import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { cottage, trees } from './flightGeometry';

type Point = [number, number, number];

// Bake fixed pieces into a single vertex-coloured mesh. Each assembly then costs
// just one draw call, including the trees, roof tiles, road markings and windows.
class Assembly {
  private positions: number[] = [];
  private normals: number[] = [];
  private colors: number[] = [];

  private add(geometry: THREE.BufferGeometry, color: string, [x, y, z]: Point) {
    const rgb = new THREE.Color(color);
    const vertices = geometry.translate(x, y, z).getAttribute('position');
    const normals = geometry.getAttribute('normal');
    const count = geometry.index?.count ?? vertices.count;
    for (let i = 0; i < count; i++) {
      const k = geometry.index?.getX(i) ?? i;
      this.positions.push(vertices.getX(k), vertices.getY(k), vertices.getZ(k));
      this.normals.push(normals.getX(k), normals.getY(k), normals.getZ(k));
      this.colors.push(rgb.r, rgb.g, rgb.b);
    }
    geometry.dispose();
  }

  box(center: Point, [w, h, d]: Point, color: string, radius = 0, angle = 0) {
    const shape = radius
      ? new RoundedBoxGeometry(w, h, d, 2, radius)
      : new THREE.BoxGeometry(w, h, d);
    this.add(shape.rotateZ(angle), color, center);
  }

  cylinder(center: Point, top: number, bottom: number, h: number, color: string, segments = 20) {
    this.add(new THREE.CylinderGeometry(top, bottom, h, segments), color, center);
  }

  rod(from: Point, to: Point, radius: number, color: string) {
    const origin = new THREE.Vector3(...from);
    const axis = new THREE.Vector3(...to).sub(origin);
    const cylinder = new THREE.CylinderGeometry(radius, radius, axis.length(), 10);
    const midpoint = origin.addScaledVector(axis, 0.5);
    cylinder.applyQuaternion(
      new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis.normalize())
    );
    this.add(cylinder, color, [midpoint.x, midpoint.y, midpoint.z]);
  }

  gable(x: number, z: number) {
    const profile = new THREE.Shape();
    profile.moveTo(-1.5, 0);
    profile.lineTo(0, 1.12);
    profile.lineTo(1.5, 0);
    profile.closePath();
    this.add(new THREE.ExtrudeGeometry(profile, { depth: 2.6, bevelEnabled: false }), '#ffe2b3', [
      x,
      1.8,
      z - 1.3,
    ]);
  }

  mesh(roughness = 0.8, metalness = 0) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(this.normals, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    const mesh = new THREE.Mesh(
      geometry,
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness, metalness })
    );
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }
}

function addCottage(site: Assembly) {
  const { x, z } = cottage;
  site.box([x, 0.9, z], [3, 1.8, 2.6], '#ffebc9');
  site.gable(x, z);
  site.box([x, 0.1, z], [3.15, 0.2, 2.73], '#b89368');
  site.box([x, 0.68, z + 1.33], [0.67, 1.35, 0.12], '#83533f');
  site.box([x, 0.7, z + 1.41], [0.5, 1.21, 0.07], '#b57043');
  site.box([x + 0.17, 0.67, z + 1.47], [0.09, 0.09, 0.05], '#ffe598');
  site.box([x, 0.075, z + 1.57], [0.94, 0.15, 0.43], '#f7e1c0');
  for (const side of [-1, 1]) {
    const wx = x + side * 0.93;
    site.box([wx, 1.04, z + 1.32], [0.71, 0.77, 0.1], '#8e624e');
    site.box([wx, 1.04, z + 1.38], [0.59, 0.66, 0.05], '#478ba8');
    site.box([wx, 1.04, z + 1.42], [0.04, 0.66, 0.04], '#ffefd6');
    site.box([wx, 1.04, z + 1.42], [0.59, 0.04, 0.04], '#ffefd6');
    site.box([wx, 0.62, z + 1.4], [0.85, 0.1, 0.25], '#eee6d2');
    const slope = -side * Math.atan(1.12 / 1.5);
    site.box([x + side * 0.85, 2.3, z], [2.16, 0.18, 3], '#c7482d', 0, slope);
    for (let i = 0; i <= 10; i++) {
      site.box(
        [x + side * 0.85, 2.4, z + i * 0.29 - 1.45],
        [2.1, 0.06, 0.065],
        '#e0633c',
        0,
        slope
      );
    }
  }
  site.rod([x, 3, z - 1.53], [x, 3, z + 1.53], 0.1, '#ec794b');
  site.box([x + 0.85, 2.68, z - 0.68], [0.39, 0.98, 0.4], '#98543a');
  site.box([x + 0.85, 3.18, z - 0.68], [0.54, 0.12, 0.54], '#64392b');
  site.box([x + 1.51, 0.98, z], [0.09, 0.8, 1.19], '#925a3a');
  site.box([x + 1.57, 0.98, z], [0.06, 0.69, 1.04], '#4a88a9');
  site.box([x + 1.61, 0.98, z], [0.04, 0.69, 0.06], '#fff1d4');
  site.box([x, 0.025, 1.35], [0.8, 0.05, 3.3], '#e5d1a7');
}

export function makeTerrain() {
  const site = new Assembly();
  site.box([0, -0.45, 0], [18, 0.7, 12], '#b88d57', 0.14);
  site.box([0, -0.11, 0], [18, 0.22, 12], '#9fcc75', 0.1);
  for (let x = -8; x <= 8; x += 4) site.box([x, 0.002, 0], [1.8, 0.006, 11.8], '#abd380');
  site.box([0, 0.011, 3.8], [18, 0.018, 1.7], '#ddd7b5');
  site.box([0, 0.026, 3.8], [18, 0.016, 1.46], '#6b7a80');
  for (let x = -8.45; x < 9; x += 1.1) site.box([x, 0.043, 3.8], [0.66, 0.015, 0.09], '#fffbee');
  site.cylinder([0, 0.025, 0], 1.46, 1.46, 0.05, '#637e8a', 48);
  site.cylinder([0, 0.057, 0], 1.325, 1.325, 0.015, '#fcf6dc', 48);
  site.cylinder([0, 0.071, 0], 1.235, 1.235, 0.016, '#637e8a', 48);
  for (const side of [-1, 1]) {
    site.box([side * 0.48, 0.088, 0], [0.25, 0.015, 1.38], '#fffceb');
    for (const t of [-1, 1]) {
      const x = side * 1.44,
        z = t * 1.1;
      site.box([x, 0.02, z], [0.42, 0.04, 0.42], '#fffceb');
      for (const sign of [-1, 1])
        site.box([x + 0.105 * sign, 0.047, z + 0.105 * sign], [0.21, 0.014, 0.21], '#27363d');
    }
  }
  site.box([0, 0.088, 0], [0.74, 0.015, 0.25], '#fffceb');
  addCottage(site);
  for (const [x, z, s] of trees) {
    site.cylinder([x, 0.58 * s, z], 0.092 * s, 0.14 * s, 1.16 * s, '#875438', 8);
    for (let level = 0; level < 3; level++) {
      site.cylinder(
        [x, (1.18 + level * 0.55) * s, z],
        0.025 * s,
        (0.89 - level * 0.16) * s,
        1.24 * s,
        ['#29724a', '#449452', '#7ab64c'][level],
        9
      );
    }
  }
  return site.mesh();
}

export function makeAircraft() {
  const frame = new Assembly();
  const ivory = '#f4f7fa',
    graphite = '#273947',
    titanium = '#607485';
  frame.box([0, 0.08, 0], [1.98, 0.63, 1.49], ivory, 0.26);
  frame.box([0, -0.17, 0], [1.7, 0.36, 1.28], graphite, 0.15);
  frame.box([0, 0.4, 0], [1.18, 0.19, 1.18], '#e1e8ed', 0.09);
  frame.box([0, 0.502, -0.07], [0.56, 0.018, 0.1], titanium);
  frame.box([0, 0.502, 0.09], [0.56, 0.018, 0.1], titanium);
  frame.box([0, 0.1, 0.745], [1.31, 0.23, 0.07], graphite, 0.03);
  for (const side of [-1, 1]) {
    frame.box([side * 0.43, 0.12, 0.79], [0.25, 0.097, 0.04], '#74ecff');
    frame.rod([side * 0.93, -0.95, -0.93], [side * 0.93, -0.95, 0.93], 0.095, graphite);
    for (const end of [-1, 1]) {
      const x = side * 2.08,
        z = end * 1.25;
      frame.rod([side * 0.54, -0.1, end * 0.39], [side * 0.93, -0.93, end * 0.59], 0.09, titanium);
      frame.rod([side * 0.58, 0.06, end * 0.29], [x, 0.24, z], 0.16, graphite);
      frame.rod([side * 0.73, 0.16, end * 0.38], [x, 0.31, z], 0.095, ivory);
      frame.cylinder([x, 0.24, z], 0.28, 0.23, 0.53, titanium);
      frame.cylinder([x, 0.15, z], 0.277, 0.265, 0.09, end > 0 ? '#fe651b' : '#52dbb0');
      frame.cylinder([x, 0.52, z], 0.22, 0.24, 0.15, graphite);
      frame.cylinder([x, 0.69, z], 0.107, 0.145, 0.16, ivory);
      frame.rod([side * 0.4, -0.17, end * 0.13], [side * 0.33, -0.53, end * 0.13], 0.06, titanium);
    }
  }
  frame.box([0, -0.47, 0], [0.76, 0.4, 0.7], graphite, 0.105);
  frame.cylinder([0, -0.65, 0], 0.3, 0.29, 0.22, titanium);
  frame.cylinder([0, -0.77, 0], 0.26, 0.26, 0.055, '#11242d');
  frame.cylinder([0, -0.806, 0], 0.185, 0.185, 0.02, '#0394ac');
  frame.box([0, -0.47, 0.355], [0.32, 0.13, 0.025], '#3cb7d6');
  return frame.mesh(0.44, 0.16);
}

export function makeBlades() {
  const blades = new Assembly();
  for (const side of [-1, 1]) {
    blades.box([side * 0.59, 0, 0], [1.02, 0.057, 0.157], '#23333e', 0.027);
    blades.box([side * 1.03, 0.001, 0], [0.1, 0.065, 0.16], '#ff8447');
  }
  const mesh = blades.mesh(0.58, 0.1);
  mesh.castShadow = false;
  return mesh;
}

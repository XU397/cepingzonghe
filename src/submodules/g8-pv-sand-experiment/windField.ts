import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { SceneProps } from '@shared/shortInquiry/types';
import { observation, zones } from './observation';

const tau = 2 * Math.PI;
const steel = '#b6cbd3', dark = '#203848', gold = '#fab12d';

// 用顶点色合并静态部件，两台仪器复用几何；仅风杯、伸缩杆与气流在测量中更新。
class Parts {
  private pieces: THREE.BufferGeometry[] = [];
  add(shape: THREE.BufferGeometry, color: string, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) {
    const data = shape.index ? shape.toNonIndexed() : shape;
    if (data !== shape) shape.dispose();
    data.deleteAttribute('uv');
    data.rotateX(rx).rotateZ(rz).rotateY(ry).translate(x, y, z);
    const tint = new THREE.Color(color);
    const values = new Float32Array(data.attributes.position.count * 3);
    for (let k = 0; k < values.length; k += 3) tint.toArray(values, k);
    data.setAttribute('color', new THREE.BufferAttribute(values, 3));
    this.pieces.push(data);
  }
  box(color: string, x: number, y: number, z: number, w: number, h: number, depth: number, rx = 0, ry = 0, rz = 0) {
    this.add(new THREE.BoxGeometry(w, h, depth), color, x, y, z, rx, ry, rz);
  }
  ring(color: string, y: number, r: number, length: number, top = r) {
    this.add(new THREE.CylinderGeometry(top, r, length, 24), color, 0, y, 0);
  }
  build() {
    const geometry = mergeGeometries(this.pieces)!;
    this.pieces.forEach(part => part.dispose());
    return new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: 0.68, metalness: 0.1, side: THREE.DoubleSide,
    }));
  }
}

function instrument() {
  const base = new Parts();
  for (let k = 0; k < 3; k++) {
    const a = k * tau / 3;
    base.box(dark, .28 * Math.sin(a), .14, .28 * Math.cos(a), .1, .09, .64, .36, a);
    base.add(new THREE.CylinderGeometry(.076, .12, .08, 12), dark, .55 * Math.sin(a), .05, .55 * Math.cos(a));
    base.add(new THREE.CylinderGeometry(.034, .034, .026, 10), steel, .55 * Math.sin(a), .103, .55 * Math.cos(a));
  }
  base.ring(dark, .21, .19, .22, .16);
  base.ring(gold, .31, .16, .05);
  base.ring(steel, .38, .115, .10);
  base.ring(dark, .45, .138, .07);
  base.box('#74868a', 1.01, 1.45, 0, .053, 2.23, .055);
  for (let k = 0; k <= 10; k++) {
    const major = [2, 5, 10].includes(k);
    base.box(dark, 1.06, .78 + k * .165, .035, major ? .24 : .12, major ? .036 : .018, .03);
  }
  const head = new Parts();
  head.ring(dark, -.25, .16, .145);
  head.ring(gold, -.18, .18, .15, .145);
  head.ring(steel, -.094, .103, .038);
  head.ring(dark, -.048, .047, .09);
  head.box(gold, .89, 0, .02, .19, .048, .055);
  const rotor = new Parts();
  rotor.ring(dark, 0, .095, .17);
  rotor.ring(gold, .086, .089, .038, .065);
  for (let k = 0; k < 3; k++) {
    const a = k * tau / 3;
    const x = .55 * Math.sin(a), z = .55 * Math.cos(a);
    rotor.box(dark, x * .5, 0, z * .5, .055, .051, .55, 0, a);
    // 开口朝切线方向，浅色口沿、深色内衬。
    rotor.add(new THREE.SphereGeometry(.156, 20, 10, 0, Math.PI), '#35566d', x, 0, z, 0, a + Math.PI / 2);
    const lipX = x - .017 * Math.cos(a), lipZ = z + .017 * Math.sin(a);
    rotor.add(new THREE.SphereGeometry(.144, 20, 10, 0, Math.PI), '#102736', lipX, 0, lipZ, 0, a + Math.PI / 2);
    rotor.add(new THREE.TorusGeometry(.151, .014, 6, 24), steel, lipX, 0, lipZ, 0, a + Math.PI / 2);
  }
  return {
    base: base.build(), head: head.build(), rotor: rotor.build(),
    pole: new THREE.Mesh(new THREE.CylinderGeometry(.063, .089, 1, 20), new THREE.MeshStandardMaterial({ color: steel, metalness: .28 })),
  };
}

function canopy() {
  const frame = new Parts();
  for (const x of [-1.72, 1.72]) {
    frame.box('#938673', x, .095, -.68, .48, .19, .51);
    frame.box('#667b8c', x, 1.68, -.68, .13, 3.14, .14);
    frame.box(steel, x - .045, 1.68, -.60, .035, 3.14, .025);
    frame.box('#627985', x, 2.73, -.091, .095, .09, 1.65, -.64);
    frame.box('#8298a2', x, 2.78, -1.26, .09, .09, 1.57, .92);
  }
  frame.box('#485d6e', 0, 3.08, .43, 4.23, .10, .1);
  const roof = new Parts();
  roof.box('#b5c8d1', 0, 0, 0, 4.23, .105, 2.82);
  for (let col = 0; col < 16; col++) {
    const x = (col - 7.5) * .26;
    for (let row = 0; row < 8; row++) {
      const color = ['#194472', '#245486', '#203f6e', '#23507e'][(row * 5 + col) % 4];
      roof.box(color, x, .061, (row - 3.5) * .344, col % 4 === 0 ? .24 : .252, .018, .334);
    }
    roof.box('#78a6c3', x, .074, 0, .006, .003, 2.75);
  }
  for (const x of [-2.095, -1.04, 0, 1.04, 2.095]) roof.box(steel, x, .088, 0, .034, .058, 2.8);
  const rack = frame.build(), glass = roof.build();
  rack.position.x = -2.45;
  glass.position.set(-2.45, 3.58, -.78);
  glass.rotation.x = .352;
  return [rack, glass];
}

function desert() {
  const terrain = new Parts();
  // Keep the horizon fixed and extend the foreground for tall viewports.
  terrain.box('#ecc68c', 0, -.064, 2, 30, .12, 24);
  // 确定性沙纹、细砾和远处沙丘，重绘不更换参照物。
  for (let k = 0; k < 13; k++) {
    const dune = new THREE.SphereGeometry(1, 20, 10).scale(2.37, .32 + .39 * Math.cos(k * 3) ** 2, 1.65);
    terrain.add(dune, k % 2 ? '#eac48e' : '#d6a86d', k * 1.45 - 9, -.08, -6.05 - Math.sin(k));
  }
  for (let k = 0; k < 470; k++) {
    const x = Math.sin(13.33 * k) * 6, z = Math.sin(k * 5.17) * 4.4;
    const grain = new THREE.IcosahedronGeometry(.009 + .026 * (k % 7) / 7).scale(k % 8 ? 1.3 : 5, .55, 1);
    terrain.add(grain, k % 3 ? '#c5955e' : '#f8dea6', x, .003, z);
  }
  return terrain.build();
}

export function createField() {
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-5, 5, 3, -3, .1, 80);
  camera.position.set(0, 6.85, 19);
  camera.lookAt(0, 1.92, 0);
  const sun = new THREE.DirectionalLight('#fff3dc', 2.12);
  sun.position.set(-4, 9, 6);
  scene.add(new THREE.HemisphereLight('#e8f6ff', '#ffdeb1', 1.66), sun, desert(), ...canopy());
  const shadow = new THREE.MeshBasicMaterial({ color: '#634e3d', transparent: true, opacity: .22, depthWrite: false });
  const shade = new THREE.Mesh(new THREE.PlaneGeometry(4.23, 2.62), shadow);
  shade.position.set(-2.18, .014, -.68);
  shade.rotation.x = -Math.PI / 2;
  scene.add(shade);
  const instrumentParts = instrument();
  const air = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 5), new THREE.MeshBasicMaterial({
    color: '#ffffff', transparent: true, opacity: .8, depthWrite: false,
  }), 28);
  air.frustumCulled = false;
  scene.add(air);
  const stations = zones.map((zone, i) => {
    const x = i ? 2.45 : -2.45;
    const base = instrumentParts.base.clone(), pole = instrumentParts.pole.clone();
    const head = instrumentParts.head.clone(), rotor = instrumentParts.rotor.clone();
    const contact = new THREE.Mesh(new THREE.CircleGeometry(1, 32), shadow);
    contact.scale.set(.88, .49, 1);
    contact.rotation.x = -Math.PI / 2;
    contact.position.set(.19, .018, 0);
    const group = new THREE.Group();
    group.position.set(x, 0, .93);
    group.add(contact, base, pole, head, rotor);
    scene.add(group);
    return { x, zone, pole, head, rotor };
  });
  const transform = new THREE.Matrix4();
  return {
    scene, camera,
    update(props: SceneProps, aspect: number) {
      const width = Math.max(9.6, aspect * 6.18);
      camera.left = -width / 2;
      camera.right = width / 2;
      // Leave headroom for the two zone labels on wider observation panels.
      const halfHeight = width / (2 * aspect);
      camera.top = halfHeight + .33;
      camera.bottom = -halfHeight + .33;
      camera.updateProjectionMatrix();
      let count = 0;
      for (const station of stations) {
        const view = observation(props, station.zone);
        const y = .78 + 1.65 * view.rise;
        station.head.position.y = station.rotor.position.y = y;
        station.rotor.rotation.y = view.angle;
        station.pole.scale.y = y - .59;
        station.pole.position.y = .4 + station.pole.scale.y / 2;
        for (const streak of view.air) {
          transform.makeScale(streak.length * .5, .014, .012);
          transform.setPosition(station.x + streak.x, streak.y, .32);
          air.setMatrixAt(count++, transform);
        }
      }
      air.count = count;
      air.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      air.dispose();
      const resources = new Set<THREE.BufferGeometry | THREE.Material>();
      scene.traverse(node => {
        if (node instanceof THREE.Mesh) { resources.add(node.geometry); resources.add(node.material); }
      });
      resources.forEach(resource => resource.dispose());
      scene.clear();
    },
  };
}

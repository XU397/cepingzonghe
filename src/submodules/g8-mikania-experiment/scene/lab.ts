import * as THREE from 'three';
import type { SceneProps } from '@shared/shortInquiry/types';
import { SEEDS, VIEW, observe } from './observation';

type Surface = THREE.Material;

/** Orthographic camera and shared projection keep each seed under the same marker in SVG. */
export function buildLab(scene: THREE.Scene) {
  const camera = new THREE.OrthographicCamera(-370, 370, 192, -192, 1, 2400);
  const focus = new THREE.Vector3(
    VIEW.width / 2 - VIEW.centerX,
    0,
    (VIEW.height / 2 - VIEW.centerY) / VIEW.sin
  );
  camera.position.set(0, VIEW.sin * 1000, VIEW.cos * 1000).add(focus);
  camera.lookAt(focus);

  const lamp = new THREE.DirectionalLight(0xfff8ed, 2.05);
  lamp.position.set(-300, 510, -180);
  const fill = new THREE.DirectionalLight(0xe6fbff, 0.85);
  fill.position.set(180, 230, 310);
  scene.add(lamp, fill, new THREE.HemisphereLight(0xf5fbff, 0xc9b393, 1.55));

  const matte = (color: number) => new THREE.MeshStandardMaterial({ color, roughness: 0.89 });
  const gloss = (color: number) =>
    new THREE.MeshPhongMaterial({ color, specular: 0xabbfc8, shininess: 48 });
  const glass = new THREE.MeshPhongMaterial({
    color: 0xb2e6ea,
    transparent: true,
    opacity: 0.26,
    depthWrite: false,
    specular: 0xffffff,
    shininess: 64,
    side: THREE.DoubleSide,
  });
  const rim = gloss(0xa0cbd3);
  const highlight = new THREE.MeshBasicMaterial({ color: 0xf7ffff });
  const steel = gloss(0x4f7179);
  const water = gloss(0x248fb2);
  const ball = new THREE.SphereGeometry(1, 16, 10);

  function mesh(
    parent: THREE.Object3D,
    shape: THREE.BufferGeometry,
    surface: Surface,
    x = 0,
    y = 0,
    z = 0
  ) {
    const object = new THREE.Mesh(shape, surface);
    object.position.set(x, y, z);
    parent.add(object);
    return object;
  }
  function cylinder(
    parent: THREE.Object3D,
    material: Surface,
    top: number,
    bottom: number,
    height: number,
    y: number,
    open = false
  ) {
    return mesh(
      parent,
      new THREE.CylinderGeometry(top, bottom, height, top > 100 ? 96 : 36, 1, open),
      material,
      0,
      y
    );
  }
  function ring(
    parent: THREE.Object3D,
    radius: number,
    thickness: number,
    y: number,
    material: Surface,
    arc = Math.PI * 2
  ) {
    const object = mesh(
      parent,
      new THREE.TorusGeometry(radius, thickness, 8, 96, arc),
      material,
      0,
      y
    );
    object.rotation.x = -Math.PI / 2;
    return object;
  }

  // A soft radial contact shadow without a second render pass or downloaded textures.
  const pixels = new Uint8Array(64 * 64 * 4);
  for (let i = 0; i < pixels.length; i += 4) {
    const r = Math.hypot(((i / 4) % 64) - 31.5, Math.floor(i / 256) - 31.5) / 32;
    pixels.set([255, 255, 255, Math.round(255 * Math.min(1, Math.max(0, (1 - r) * 5)))], i);
  }
  const shadowMap = new THREE.DataTexture(pixels, 64, 64);
  shadowMap.needsUpdate = true;
  const shadow = new THREE.MeshBasicMaterial({
    color: 0x173939,
    map: shadowMap,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });
  const plane = new THREE.PlaneGeometry(1, 1);
  function shade(
    parent: THREE.Object3D,
    x: number,
    y: number,
    z: number,
    width: number,
    depth: number
  ) {
    const object = mesh(parent, plane, shadow, x, y, z);
    object.rotation.x = -Math.PI / 2;
    object.scale.set(width, depth, 1);
  }

  // Pale laboratory countertop with a rolled front edge, folded gauze and two glass vessels.
  mesh(scene, new THREE.BoxGeometry(2000, 12, 1400), matte(0xb6d1d0), 0, -6, 0);
  for (const z of [-216, 193]) {
    mesh(scene, new THREE.BoxGeometry(2000, 1, 5), rim, 0, 0.1, z);
    mesh(scene, new THREE.BoxGeometry(2000, 1, 1.4), highlight, 0, 0.15, z + 3);
  }
  const cloth = new THREE.Group();
  cloth.position.set(-281, 1, 22);
  cloth.rotation.y = 0.19;
  scene.add(cloth);
  const cotton = matte(0xeaf0e8);
  mesh(cloth, new THREE.BoxGeometry(122, 3, 273), cotton);
  mesh(cloth, new THREE.BoxGeometry(129, 1.6, 269), cotton, -4, 2, -2);
  for (const x of [-60, -54]) mesh(cloth, new THREE.BoxGeometry(2, 0.4, 268), rim, x, 3, -2);
  const bottle = new THREE.Group();
  bottle.position.set(0, 3, -47);
  cloth.add(bottle);
  shade(bottle, 6, 0.3, 4, 94, 90);
  const amber = gloss(0x9c5219);
  cylinder(bottle, amber, 36, 36, 55, 28);
  cylinder(bottle, amber, 20, 36, 14, 62);
  cylinder(bottle, steel, 22, 22, 20, 78);
  cylinder(bottle, matte(0xe5d6b1), 36.4, 36.4, 23, 26, true);
  ring(bottle, 21, 1.3, 88, rim);
  const beaker = new THREE.Group();
  beaker.position.set(-1, 3, 70);
  cloth.add(beaker);
  shade(beaker, 4, 0.3, 4, 94, 90);
  cylinder(beaker, glass, 40, 37, 65, 33, true);
  cylinder(beaker, gloss(0x87c8d5), 37, 36, 25, 14);
  ring(beaker, 39, 1.9, 66, rim);
  ring(beaker, 39, 0.9, 68, highlight);
  for (let i = 0; i < 5; i++) {
    const tick = ring(beaker, 38 + i * 0.38, 0.95, 16 + i * 8, highlight, i % 2 ? 0.27 : 0.52);
    tick.rotateZ(-2.0);
  }

  shade(scene, 6, 0.15, 7, 440, 434);
  cylinder(scene, glass, 190, 188, 40, 23, true);
  ring(scene, 187, 4.5, 5, rim);
  ring(scene, 187, 1, 7, highlight);
  ring(scene, 190, 3.4, 43, rim);
  ring(scene, 190, 1.35, 46, highlight);
  for (const angle of [-0.62, 2.49]) {
    const glint = ring(scene, 190, 1.85, 33, highlight, 0.43);
    glint.rotateZ(angle);
  }
  const soil = matte(0x745038);
  cylinder(scene, soil, 179, 180, 16, 11);
  ring(scene, 178, 1.7, 19, matte(0x462d1d));

  // Instanced details keep draw calls independent of seed count, even with 78 open pairs of leaves.
  function batch(shape: THREE.BufferGeometry, material: Surface, count: number) {
    const group = new THREE.InstancedMesh(shape, material, count);
    group.frustumCulled = false;
    scene.add(group);
    return group;
  }
  const pose = new THREE.Object3D();
  const gravel = batch(new THREE.IcosahedronGeometry(1, 0), matte(0xffffff), 1650);
  const colours = [0x452e22, 0x865c42, 0x573e2b, 0x674732, 0x956949].map(c => new THREE.Color(c));
  for (let i = 0; i < gravel.count; i++) {
    const a = i * 2.399963,
      r = Math.sqrt(i / gravel.count) * 175;
    pose.position.set(Math.cos(a) * r, 18.82, Math.sin(a) * r);
    pose.scale.set(1.2 + (i % 4), 0.75 + (i % 7) / 6, 1.1 + (i % 13) / 6);
    pose.rotation.set(0, a, 0);
    pose.updateMatrix();
    gravel.setMatrixAt(i, pose.matrix);
    gravel.setColorAt(i, colours[i % colours.length]);
  }

  const husks = batch(ball, matte(0xde9d52), SEEDS.length);
  const ribs = batch(ball, matte(0xffdf94), SEEDS.length);
  const contacts = batch(plane, shadow, SEEDS.length);
  const leaves = batch(ball, matte(0xffffff), 2 * SEEDS.length);
  const stem = batch(
    new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(-7, 2, 9),
        new THREE.Vector3(-5, 3, 6),
        new THREE.Vector3(0, 7, 3),
        new THREE.Vector3(0, 10, -1),
        new THREE.Vector3(0, 14, -2),
      ]),
      8,
      1.4,
      6,
      false
    ),
    matte(0xe0e87e),
    SEEDS.length
  );
  husks.name = 'seeds';
  stem.name = 'stems';
  leaves.name = 'leaves';
  const pale = new THREE.Color(0xafd844),
    dark = new THREE.Color(0x74c337);
  for (const { id, x, z, angle, rank } of SEEDS) {
    pose.position.set(x + 0.7, 20.4, z + 1);
    pose.scale.set(16, 22, 1);
    pose.rotation.set(-Math.PI / 2, 0, angle);
    pose.updateMatrix();
    contacts.setMatrixAt(id, pose.matrix);
    pose.position.set(x, 23.1, z);
    pose.scale.set(6.4, 4.4, 9.2);
    pose.rotation.set(0, -angle, 0);
    pose.updateMatrix();
    husks.setMatrixAt(id, pose.matrix);
    pose.position.set(x - 1.5 * Math.cos(angle), 27, z - 1.5 * Math.sin(angle));
    pose.scale.set(1.2, 0.78, 6.45);
    pose.updateMatrix();
    ribs.setMatrixAt(id, pose.matrix);
    pose.position.set(x, 19, z);
    pose.scale.setScalar(1);
    pose.rotation.set(0, 0, 0);
    pose.updateMatrix();
    stem.setMatrixAt(rank, pose.matrix);
    for (const side of [-1, 1]) {
      pose.position.set(x + side * 4.55, 33.8, z - 4.25);
      pose.scale.set(6.25, 1.85, 3.65);
      pose.rotation.set(-0.18, side * 0.52, side * 0.26);
      pose.updateMatrix();
      const index = rank * 2 + (side === 1 ? 1 : 0);
      leaves.setMatrixAt(index, pose.matrix);
      leaves.setColorAt(index, side === 1 ? pale : dark);
    }
  }

  const pipette = new THREE.Group();
  pipette.quaternion.setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    new THREE.Vector3(0.704, 0.53, -0.474).normalize()
  );
  scene.add(pipette);
  cylinder(pipette, glass, 5, 3, 27, 13.5, true);
  cylinder(pipette, glass, 11, 5, 17, 35.5, true);
  cylinder(pipette, glass, 11, 11, 79, 83.5, true);
  cylinder(pipette, water, 3, 2, 27, 13.5);
  cylinder(pipette, water, 8, 3, 17, 35.5);
  cylinder(pipette, water, 8, 8, 48, 68);
  for (let i = 0; i < 6; i++) ring(pipette, 11, i % 2 ? 0.7 : 1.15, 50 + 10 * i, steel);
  const rubber = gloss(0xe15e3d);
  cylinder(pipette, steel, 16, 14, 15, 125);
  cylinder(pipette, rubber, 17, 17, 9, 137);
  const bulb = mesh(pipette, ball, rubber, 0, 162);
  const drop = mesh(scene, ball, water);
  const ripple = ring(
    scene,
    1,
    0.04,
    22,
    new THREE.MeshBasicMaterial({ color: 0xb4f1ff, transparent: true })
  );
  ripple.position.set(20, 22, 23);
  const dry = new THREE.Color(0x745038),
    wet = new THREE.Color(0x503728);
  return {
    camera,
    resize(aspect: number) {
      const half = Math.max(VIEW.height / 2, 330 / aspect);
      camera.top = half;
      camera.bottom = -half;
      camera.left = -half * aspect;
      camera.right = half * aspect;
      camera.updateProjectionMatrix();
    },
    apply(props: SceneProps) {
      const frame = observe(props);
      stem.count = frame.sprouts;
      leaves.count = frame.sprouts * 2;
      soil.color.lerpColors(dry, wet, frame.moisture);
      pipette.position.set(frame.x, frame.y, frame.z);
      const radius = 20 - 7 * frame.squeeze;
      bulb.scale.set(radius, 32, radius);
      drop.visible = frame.dropSize > 0;
      drop.position.set(frame.x, frame.dropY, frame.z);
      drop.scale.set(7, 11, 7).multiplyScalar(frame.dropSize);
      ripple.visible = frame.ripple > 0 && frame.ripple < 1;
      ripple.scale.setScalar(39 * frame.ripple);
      (ripple.material as THREE.Material).opacity = 1 - frame.ripple;
    },
  };
}

export function disposeLab(scene: THREE.Scene) {
  const resources = new Set<THREE.BufferGeometry | THREE.Material | THREE.Texture>();
  scene.traverse(node => {
    if (!(node instanceof THREE.Mesh)) return;
    if (node instanceof THREE.InstancedMesh) node.dispose();
    resources.add(node.geometry);
    resources.add(node.material);
    if (node.material.map) resources.add(node.material.map);
  });
  resources.forEach(item => item.dispose());
  scene.clear();
}

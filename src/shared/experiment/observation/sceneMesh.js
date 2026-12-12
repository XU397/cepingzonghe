import * as T from 'three';

export function paint(width, height, fn) {
  const surface = document.createElement('canvas');
  surface.width = width;
  surface.height = height;
  const ctx = surface.getContext('2d');
  fn?.(ctx, width, height);
  const map = new T.CanvasTexture(surface);
  map.colorSpace = T.SRGBColorSpace;
  return map;
}

export function put(root, geo, material, y = 0) {
  const part = new T.Mesh(geo, material);
  part.position.y = y;
  root.add(part);
  return part;
}

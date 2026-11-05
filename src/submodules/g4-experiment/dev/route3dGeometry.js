export const ROUTE_WORLD = Object.freeze({ width: 15.2, depth: 9.8, groundY: 0.08 });
export const VIEW_ELEVATION = Object.freeze({ min: 5, default: 33, max: 78 });

// Mirrors the shipped SVG composition; only the rendering coordinate system changes.
const NORMALIZED_POSITIONS = {
  nanchong_north: [0.17, 0.29],
  nn_a: [0.39, 0.35],
  nn_b: [0.27, 0.51],
  xiaoming: [0.46, 0.65],
  nanchong: [0.9, 0.89],
  n1: [0.77, 0.89],
  n2a: [0.7, 0.75],
  n2b: [0.65, 0.89],
  n3a: [0.6, 0.66],
  n3b: [0.55, 0.81],
};

export const edgeKey = (from, to) => [from, to].sort().join('|');

export function stationWorldPoints(stations, { width, depth } = ROUTE_WORLD) {
  return Object.fromEntries(
    stations.map(station => {
      const id = station.stationId ?? station.id;
      const [x, y] = NORMALIZED_POSITIONS[id] ?? [station.x / 100, station.y / 100];
      return [id, { x: (x - 0.5) * width, z: (y - 0.5) * depth }];
    })
  );
}

export function routeWorldPoints(route, points) {
  return (route?.path ?? []).map(id => points[id]).filter(Boolean);
}

export function activeEdgeKeys(route) {
  return new Set(
    (route?.path ?? [])
      .slice(0, -1)
      .map((id, index) => edgeKey(id, route.path[index + 1]))
  );
}

export function routePose3D(points, progress) {
  if (!points.length) return { x: 0, z: 0, rotation: 0 };
  if (points.length === 1) return { ...points[0], rotation: 0 };
  const lengths = points.slice(1).map((point, index) =>
    Math.hypot(point.x - points[index].x, point.z - points[index].z)
  );
  const total = lengths.reduce((sum, length) => sum + length, 0);
  const at = distance => {
    let remaining = Math.max(0, Math.min(total, distance));
    for (let index = 0; index < lengths.length; index += 1) {
      if (remaining <= lengths[index] || index === lengths.length - 1) {
        const t = lengths[index] ? remaining / lengths[index] : 0;
        return {
          x: points[index].x + (points[index + 1].x - points[index].x) * t,
          z: points[index].z + (points[index + 1].z - points[index].z) * t,
        };
      }
      remaining -= lengths[index];
    }
    return points[0];
  };
  const clamped = Math.max(0, Math.min(1, progress));
  const point = at(clamped * total);
  const before = at(clamped * total - 0.08);
  const after = at(clamped * total + 0.08);
  return {
    ...point,
    rotation: Math.atan2(after.x - before.x, after.z - before.z),
  };
}

export function routeDistanceLabels(route, points) {
  if (!route) return [];
  return route.path.slice(0, -1).flatMap((from, index) => {
    const a = points[from];
    const b = points[route.path[index + 1]];
    if (!a || !b) return [];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const length = Math.hypot(dx, dz) || 1;
    const side = index % 2 === 0 ? 1 : -1;
    const offset = 0.46 * side;
    const t = index === 0 && from === 'nanchong' ? 0.30 : 0.5;
    return [{
      index,
      text: `${route.segments[index]}km`,
      anchor: [a.x + dx * t, 0.24, a.z + dz * t],
      position: [
        a.x + dx * t - (dz / length) * offset,
        0.64,
        a.z + dz * t + (dx / length) * offset,
      ],
    }];
  });
}

import {
  CAMPUS_EDGES,
  CAMPUS_NODES,
  ROAD_METERS_TO_WORLD,
} from './campusData';

const CURVE_SEGMENTS = 48;
const PATH_CACHE = new Map();
const METRICS_CACHE = new WeakMap();

export const edgeKey = (from, to) => [from, to].sort().join('|');

export const NODE_BY_ID = Object.fromEntries(CAMPUS_NODES.map(node => [node.id, node]));

export function campusEdge(from, to) {
  const key = edgeKey(from, to);
  return CAMPUS_EDGES.find(edge => edgeKey(edge.from, edge.to) === key) ?? null;
}

export function availableNodeIds(currentId) {
  return CAMPUS_EDGES.flatMap(edge => {
    if (edge.from === currentId) return [edge.to];
    if (edge.to === currentId) return [edge.from];
    return [];
  });
}

export function createTraversal() {
  return { currentId: 'gate', path: ['gate'], edgeKeys: [] };
}

export function visitNode(traversal, targetId) {
  if (!NODE_BY_ID[targetId] || targetId === traversal.currentId) return traversal;
  const edge = campusEdge(traversal.currentId, targetId);
  if (!edge) return traversal;
  return {
    currentId: targetId,
    path: [...traversal.path, targetId],
    edgeKeys: traversal.edgeKeys.includes(edgeKey(edge.from, edge.to))
      ? traversal.edgeKeys
      : [...traversal.edgeKeys, edgeKey(edge.from, edge.to)],
  };
}

export function revealEdge(traversal, fromId, toId) {
  const edge = campusEdge(fromId, toId);
  if (!edge || traversal.currentId !== fromId) return traversal;
  const key = edgeKey(edge.from, edge.to);
  return traversal.edgeKeys.includes(key)
    ? traversal
    : { ...traversal, edgeKeys: [...traversal.edgeKeys, key] };
}

export function lastTravelledEdge(traversal) {
  if (traversal.path.length < 2) return null;
  return campusEdge(
    traversal.path[traversal.path.length - 2],
    traversal.path[traversal.path.length - 1]
  );
}

export function worldPoint(nodeId) {
  const node = NODE_BY_ID[nodeId];
  return node ? { x: node.position[0], z: node.position[1] } : null;
}

export function modelPoint(node) {
  return [
    node.position[0] + node.modelOffset[0],
    node.position[1] + node.modelOffset[1],
  ];
}

function quadraticPoints(a, b, bend, side) {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const length = Math.hypot(dx, dz) || 1;
  const control = {
    x: (a.x + b.x) / 2 - (dz / length) * bend * side,
    z: (a.z + b.z) / 2 + (dx / length) * bend * side,
  };
  return Array.from({ length: CURVE_SEGMENTS + 1 }, (_, index) => {
    const t = index / CURVE_SEGMENTS;
    const u = 1 - t;
    return {
      x: u * u * a.x + 2 * u * t * control.x + t * t * b.x,
      z: u * u * a.z + 2 * u * t * control.z + t * t * b.z,
    };
  });
}

function metricsFor(points) {
  let metrics = METRICS_CACHE.get(points);
  if (metrics) return metrics;
  const cumulative = [0];
  points.slice(1).forEach((point, index) => {
    cumulative.push(cumulative[index] + Math.hypot(point.x - points[index].x, point.z - points[index].z));
  });
  metrics = { cumulative, length: cumulative[cumulative.length - 1] };
  METRICS_CACHE.set(points, metrics);
  return metrics;
}

export function pathLength(points) {
  return metricsFor(points).length;
}

export function routePointsForEdge(edge) {
  const key = edgeKey(edge.from, edge.to);
  const cached = PATH_CACHE.get(key);
  if (cached) return cached;
  const a = worldPoint(edge.from);
  const b = worldPoint(edge.to);
  const target = edge.distance * ROAD_METERS_TO_WORLD;
  const straight = Math.hypot(b.x - a.x, b.z - a.z);
  const curved = edge.shape === 'curve';
  if (!curved) {
    if (Math.abs(straight - target) > 0.001) {
      throw new Error(`Straight road anchors do not match scaled distance: ${key}`);
    }
    const points = [a, b];
    PATH_CACHE.set(key, points);
    return points;
  }
  if (straight >= target - 0.0001) {
    throw new Error(`Curved road anchors must be shorter than scaled distance: ${key}`);
  }
  let low = 0;
  let high = 1;
  while (pathLength(quadraticPoints(a, b, high, edge.curveSide ?? 1)) < target) high *= 2;
  for (let index = 0; index < 28; index += 1) {
    const middle = (low + high) / 2;
    const length = pathLength(quadraticPoints(a, b, middle, edge.curveSide ?? 1));
    if (length < target) low = middle;
    else high = middle;
  }
  const points = quadraticPoints(a, b, (low + high) / 2, edge.curveSide ?? 1);
  PATH_CACHE.set(key, points);
  return points;
}

export function routeLengthForEdge(edge) {
  return pathLength(routePointsForEdge(edge));
}

export function pathPoseAt(points, progress) {
  const { cumulative, length } = metricsFor(points);
  const target = Math.min(1, Math.max(0, progress)) * length;
  let index = 0;
  while (index < points.length - 2 && cumulative[index + 1] < target) index += 1;
  const a = points[index];
  const b = points[index + 1];
  const segmentLength = cumulative[index + 1] - cumulative[index] || 1;
  const t = (target - cumulative[index]) / segmentLength;
  return {
    x: a.x + (b.x - a.x) * t,
    z: a.z + (b.z - a.z) * t,
    rotation: Math.atan2(b.x - a.x, b.z - a.z),
  };
}

export function journeyPose(edge, fromId, progress) {
  const points = routePointsForEdge(edge);
  const forward = fromId === edge.from;
  const pose = pathPoseAt(points, forward ? progress : 1 - progress);
  return { ...pose, rotation: forward ? pose.rotation : pose.rotation + Math.PI };
}

export function teamPosesAt(pose) {
  const offsets = [[0, 0.13], [-0.18, -0.16], [0.18, -0.16]];
  const cosine = Math.cos(pose.rotation);
  const sine = Math.sin(pose.rotation);
  return offsets.map(([x, z]) => ({
    x: pose.x + x * cosine + z * sine,
    z: pose.z - x * sine + z * cosine,
    rotation: pose.rotation,
  }));
}

export function distanceLabelsFor(edgeKeys) {
  const active = new Set(edgeKeys);
  return CAMPUS_EDGES.filter(edge => active.has(edgeKey(edge.from, edge.to))).map(edge => {
    const pose = pathPoseAt(routePointsForEdge(edge), 0.5);
    const offset = 0.42 * (edge.labelSide ?? 1);
    return {
      id: edgeKey(edge.from, edge.to),
      text: `${edge.distance} 米`,
      position: [
        pose.x - Math.cos(pose.rotation) * offset,
        0.64,
        pose.z + Math.sin(pose.rotation) * offset,
      ],
    };
  });
}

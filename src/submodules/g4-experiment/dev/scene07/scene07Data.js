import { CAMPUS_EDGES, CAMPUS_NODES } from '../campus/campusData';

const WALK_METERS_PER_MINUTE = 50;

export const SCENE7_ROUTES = [
  { id: 'route1', label: '路线1', nodes: ['gate', 'teaching', 'library'] },
  { id: 'route2', label: '路线2', nodes: ['gate', 'teaching', 'cafeteria', 'library'] },
  { id: 'route3', label: '路线3', nodes: ['gate', 'teaching', 'lab', 'library'] },
  { id: 'route4', label: '路线4', nodes: ['gate', 'teaching', 'playground', 'cafeteria', 'library'] },
  { id: 'route5', label: '路线5', nodes: ['gate', 'gym', 'playground', 'cafeteria', 'library'] },
];

const NODE_BY_ID = Object.fromEntries(CAMPUS_NODES.map(node => [node.id, node]));
const DISTANCE_BY_EDGE = Object.fromEntries(
  CAMPUS_EDGES.map(edge => [[edge.from, edge.to].sort().join('|'), edge.distance]),
);

function segmentDistance(fromId, toId) {
  const distance = DISTANCE_BY_EDGE[[fromId, toId].sort().join('|')];
  if (distance === undefined) throw new Error(`场景7路线包含未知道路：${fromId}-${toId}`);
  return distance;
}

export function nodeName(nodeId) {
  return NODE_BY_ID[nodeId]?.name ?? nodeId;
}

export function routePathText(route) {
  return route.nodes.map(nodeName).join('—');
}

export function routeDistance(route) {
  let total = 0;
  for (let index = 0; index < route.nodes.length - 1; index += 1) {
    total += segmentDistance(route.nodes[index], route.nodes[index + 1]);
  }
  return total;
}

export function formatWalkingMinutes(distance) {
  const minutes = distance / WALK_METERS_PER_MINUTE;
  return Number.isInteger(minutes) ? String(minutes) : minutes.toFixed(1);
}

export function routeFacts(route) {
  const distance = routeDistance(route);
  return {
    distance,
    time: formatWalkingMinutes(distance),
    checkin: route.nodes.includes('teaching') ? '是' : '否',
    checkpoints: route.nodes.filter(id => NODE_BY_ID[id]?.marker === 'star').length,
  };
}

export const SCENE7_FACTS = Object.fromEntries(
  SCENE7_ROUTES.map(route => [route.id, routeFacts(route)]),
);

export const SCENE7_ROUTE_BY_ID = Object.fromEntries(
  SCENE7_ROUTES.map(route => [route.id, route]),
);

// 教学使用路线1的真实地图操作，但练习路径与正式路线记录完全分离。
export const SCENE7_TUTORIAL_NODES = SCENE7_ROUTE_BY_ID.route1.nodes.slice(1);

// 地图点选组合（不含起点校门口）如果正好是某条路线的完整走法，返回该路线；否则返回 null。
export function matchComposedRoute(steps) {
  if (!steps.length) return null;
  return SCENE7_ROUTES.find(route => route.nodes.length === steps.length + 1
    && route.nodes.slice(1).every((nodeId, index) => nodeId === steps[index])) ?? null;
}

// 组合仍是至少一条路线的前缀时返回 true；否则该次点击无效。
export function isComposablePrefix(steps) {
  if (!steps.length) return true;
  return SCENE7_ROUTES.some(route => route.nodes.length > steps.length
    && route.nodes.slice(1, steps.length + 1).every((nodeId, index) => nodeId === steps[index]));
}

export function judgeCount(state) {
  return SCENE7_ROUTES.filter(route => state.judgments[route.id]).length;
}

export function allJudged(state) {
  return judgeCount(state) === SCENE7_ROUTES.length;
}

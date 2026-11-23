import { edgeKey } from '../campus/campus3dGeometry';
import {
  SCENE7_FACTS,
  SCENE7_ROUTE_BY_ID,
  routePathText,
} from '../scene07/scene07Data';

// 场景8 只对照路线2/3：直接引用场景7 的全局五条路线数据并保留原编号，
// 不复制、不删改五条路线集合，也不重新编号为路线1/路线2。
export const SCENE8_ROUTE_IDS = ['route2', 'route3'];

// 两条路线的优势文案来自本页原稿，是场景8 的叙事信息，不是系统推荐或合规结论。
export const SCENE8_ADVANTAGES = {
  route2: '可拿水',
  route3: '可看展览',
};

export const SCENE8_ROWS = SCENE8_ROUTE_IDS.map(id => {
  const route = SCENE7_ROUTE_BY_ID[id];
  const facts = SCENE7_FACTS[id];
  return {
    id,
    label: route.label,
    pathText: routePathText(route),
    distance: facts.distance,
    time: facts.time,
    advantage: SCENE8_ADVANTAGES[id],
  };
});

export const SCENE8_ROW_BY_ID = Object.fromEntries(SCENE8_ROWS.map(row => [row.id, row]));

// 地图查看高亮：每条路线仅点亮自身经过的道路段（路线2 为校门口—教学楼、
// 教学楼—食堂、食堂—图书馆三段；路线3 为校门口—教学楼、教学楼—实验楼、
// 实验楼—图书馆三段），不会额外点亮其他道路。
export const SCENE8_ROUTE_EDGES = Object.fromEntries(
  SCENE8_ROUTE_IDS.map(id => {
    const route = SCENE7_ROUTE_BY_ID[id];
    const edges = [];
    for (let index = 0; index < route.nodes.length - 1; index += 1) {
      edges.push(edgeKey(route.nodes[index], route.nodes[index + 1]));
    }
    return [id, edges];
  }),
);

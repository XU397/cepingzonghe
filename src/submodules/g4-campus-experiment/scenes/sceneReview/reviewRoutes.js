import { edgeKey } from '../campus/campus3dGeometry';
import {
  SCENE7_FACTS,
  SCENE7_ROUTES,
  routePathText,
} from '../scene07/scene07Data';

// 场景9/10/11 共用的五行路线对照表：直接引用场景7 的全局五条路线与事实数据，
// 保留原编号与完整经过地点，不复制第二份事实源、不省略成"……"。不设优势列。
export const REVIEW_COLUMNS = ['路线', '经过地点', '距离（米）', '步行时间（分）'];

export const REVIEW_ROWS = SCENE7_ROUTES.map(route => {
  const facts = SCENE7_FACTS[route.id];
  return {
    id: route.id,
    label: route.label,
    pathText: routePathText(route),
    distance: facts.distance,
    time: facts.time,
  };
});

// 查看高亮：每条路线仅点亮自身实际经过的道路段（如路线2 不含教学楼—图书馆直连段）。
export const REVIEW_ROUTE_EDGES = Object.fromEntries(
  SCENE7_ROUTES.map(route => {
    const edges = [];
    for (let index = 0; index < route.nodes.length - 1; index += 1) {
      edges.push(edgeKey(route.nodes[index], route.nodes[index + 1]));
    }
    return [route.id, edges];
  }),
);

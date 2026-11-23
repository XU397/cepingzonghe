import { describe, expect, it } from 'vitest';
import { SCENE7_FACTS, SCENE7_ROUTES } from '../../scene07/scene07Data';
import { REVIEW_ROWS, REVIEW_ROUTE_EDGES } from '../reviewRoutes';

describe('scene9/10/11 review route table', () => {
  it('lists all five routes with full paths from the scene7 contract', () => {
    expect(REVIEW_ROWS.map(row => row.id)).toEqual(['route1', 'route2', 'route3', 'route4', 'route5']);
    expect(REVIEW_ROWS[0]).toMatchObject({
      label: '路线1', pathText: '校门口—教学楼—图书馆', distance: 250, time: '5',
    });
    expect(REVIEW_ROWS[1]).toMatchObject({
      label: '路线2', pathText: '校门口—教学楼—食堂—图书馆', distance: 510, time: '10.2',
    });
    expect(REVIEW_ROWS[2]).toMatchObject({
      label: '路线3', pathText: '校门口—教学楼—实验楼—图书馆', distance: 510, time: '10.2',
    });
    expect(REVIEW_ROWS[3]).toMatchObject({
      label: '路线4', pathText: '校门口—教学楼—操场—食堂—图书馆', distance: 630, time: '12.6',
    });
    expect(REVIEW_ROWS[4]).toMatchObject({
      label: '路线5', pathText: '校门口—体育馆—操场—食堂—图书馆', distance: 760, time: '15.2',
    });
    // 数字必须来自场景7 全局事实，不硬编码第二份口径。
    for (const row of REVIEW_ROWS) {
      expect(row.distance).toBe(SCENE7_FACTS[row.id].distance);
      expect(row.time).toBe(SCENE7_FACTS[row.id].time);
    }
    expect(SCENE7_ROUTES).toHaveLength(5);
  });

  it('highlights only the edges each route actually passes', () => {
    // 路线1 两段；路线2 三段且不含教学楼—图书馆直连段（100 米）。
    expect(REVIEW_ROUTE_EDGES.route1).toEqual(['gate|teaching', 'library|teaching']);
    expect(REVIEW_ROUTE_EDGES.route2).toEqual(['gate|teaching', 'cafeteria|teaching', 'cafeteria|library']);
    expect(REVIEW_ROUTE_EDGES.route2).not.toContain('library|teaching');
    expect(REVIEW_ROUTE_EDGES.route3).toEqual(['gate|teaching', 'lab|teaching', 'lab|library']);
    expect(REVIEW_ROUTE_EDGES.route4).toEqual(['gate|teaching', 'playground|teaching', 'cafeteria|playground', 'cafeteria|library']);
    expect(REVIEW_ROUTE_EDGES.route5).toEqual(['gate|gym', 'gym|playground', 'cafeteria|playground', 'cafeteria|library']);
  });
});

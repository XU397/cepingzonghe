import { describe, expect, it } from 'vitest';
import { ROUTES, STATIONS } from '../../constants/routeData';
import {
  activeEdgeKeys,
  routeDistanceLabels,
  routePose3D,
  routeWorldPoints,
  stationWorldPoints,
} from '../route3dGeometry';

describe('G4 3D route geometry', () => {
  it('maps every existing station to a finite world position', () => {
    const points = stationWorldPoints(STATIONS);
    expect(Object.keys(points)).toHaveLength(STATIONS.length);
    for (const station of STATIONS) {
      expect(Number.isFinite(points[station.id].x)).toBe(true);
      expect(Number.isFinite(points[station.id].z)).toBe(true);
    }
  });

  it('keeps route traversal interpolation and heading independent of screen pixels', () => {
    const path = [{ x: 0, z: 0 }, { x: 2, z: 0 }, { x: 2, z: 2 }];
    expect(routePose3D(path, 0)).toMatchObject({ x: 0, z: 0 });
    expect(routePose3D(path, 0.5)).toMatchObject({ x: 2, z: 0 });
    expect(routePose3D(path, 1)).toMatchObject({ x: 2, z: 2 });
    expect(routePose3D(path, 0.25).rotation).toBeCloseTo(Math.PI / 2);
    expect(routePose3D(path, 0.75).rotation).toBeCloseTo(0);
  });

  it('preserves route facts and reverse-independent active edges', () => {
    const points = stationWorldPoints(STATIONS);
    const route = ROUTES[2];
    expect(routeWorldPoints(route, points)).toHaveLength(route.path.length);
    expect(activeEdgeKeys(route).has('n1|nanchong')).toBe(true);
    const labels = routeDistanceLabels(route, points);
    expect(labels.map(label => label.text)).toEqual(['2.3km', '2.4km', '3km', '2.5km']);
    expect(labels.map(label => label.index)).toEqual([0, 1, 2, 3]);
  });

  it('derives exact segment labels for every route', () => {
    const points = stationWorldPoints(STATIONS);
    const expected = {
      1: ['4.26km', '3.64km'],
      2: ['3.33km', '5.32km'],
      3: ['2.3km', '2.4km', '3km', '2.5km'],
      4: ['2.3km', '2.4km', '2.93km', '2km'],
      5: ['2.3km', '1.49km', '2.09km', '2km'],
    };
    for (const route of ROUTES) {
      expect(routeDistanceLabels(route, points).map(label => label.text)).toEqual(expected[route.id]);
    }
  });
});

import { describe, expect, it } from 'vitest';
import {
  CAMPUS_EDGES,
  CAMPUS_NODES,
  ROAD_METERS_TO_WORLD,
} from '../campusData';
import {
  availableNodeIds,
  campusEdge,
  createTraversal,
  distanceLabelsFor,
  edgeKey,
  journeyPose,
  lastTravelledEdge,
  pathPoseAt,
  revealEdge,
  routeLengthForEdge,
  routePointsForEdge,
  teamPosesAt,
  visitNode,
} from '../campus3dGeometry';

describe('campus3dGeometry', () => {
  it('matches the reference graph and assigns flag/star markers correctly', () => {
    expect(CAMPUS_NODES.map(node => node.id)).toEqual([
      'gate', 'teaching', 'gym', 'playground', 'cafeteria', 'library', 'lab',
    ]);
    expect(CAMPUS_EDGES).toHaveLength(10);
    const expectedDistances = {
      'cafeteria|playground': 150,
      'playground|teaching': 150,
      'gym|playground': 250,
      'cafeteria|teaching': 180,
      'cafeteria|library': 180,
      'library|teaching': 100,
      'lab|teaching': 180,
      'gate|teaching': 150,
      'lab|library': 180,
      'gate|gym': 180,
    };
    expect(Object.fromEntries(CAMPUS_EDGES.map(edge => [edgeKey(edge.from, edge.to), edge.distance]))).toEqual(expectedDistances);
    expect(Math.min(...CAMPUS_EDGES.map(edge => edge.distance))).toBe(100);
    expect(CAMPUS_NODES.find(node => node.id === 'teaching').marker).toBe('flag');
    // 图书馆自 2026-11-05 起计入星标打卡点。
    expect(CAMPUS_NODES.filter(node => node.marker === 'star').map(node => node.id)).toEqual([
      'gym', 'playground', 'cafeteria', 'library', 'lab',
    ]);
  });

  it('uses one exact centerline scale for every straight or curved road', () => {
    CAMPUS_EDGES.forEach(edge => {
      expect(routeLengthForEdge(edge) / edge.distance).toBeCloseTo(ROAD_METERS_TO_WORLD, 4);
    });
    const oneFifty = routeLengthForEdge(campusEdge('playground', 'teaching'));
    const twoFifty = routeLengthForEdge(campusEdge('gym', 'playground'));
    const oneEighty = routeLengthForEdge(campusEdge('library', 'lab'));
    expect(twoFifty / oneFifty).toBeCloseTo(250 / 150, 4);
    expect(oneEighty / twoFifty).toBeCloseTo(180 / 250, 4);
  });

  it('keeps seven roads straight and bends only playground-cafeteria-library-lab outwards', () => {
    const curvedKeys = new Set(['cafeteria|playground', 'cafeteria|library', 'lab|library']);
    expect(CAMPUS_EDGES.filter(edge => edge.shape === 'curve').map(edge => edgeKey(edge.from, edge.to)).sort()).toEqual([...curvedKeys].sort());
    CAMPUS_EDGES.forEach(edge => {
      const points = routePointsForEdge(edge);
      const from = CAMPUS_NODES.find(node => node.id === edge.from).position;
      const to = CAMPUS_NODES.find(node => node.id === edge.to).position;
      expect(points[0]).toEqual({ x: from[0], z: from[1] });
      expect(points[points.length - 1]).toEqual({ x: to[0], z: to[1] });
      if (!curvedKeys.has(edgeKey(edge.from, edge.to))) {
        expect(points).toHaveLength(2);
        return;
      }
      expect(points.length).toBeGreaterThan(2);
      const middle = pathPoseAt(points, 0.5);
      const straightMiddle = { x: (from[0] + to[0]) / 2, z: (from[1] + to[1]) / 2 };
      expect(Math.hypot(middle.x - straightMiddle.x, middle.z - straightMiddle.z)).toBeGreaterThan(0.2);
      expect(Math.hypot(middle.x, middle.z)).toBeGreaterThan(Math.hypot(straightMiddle.x, straightMiddle.z));
    });
  });

  it('starts at the gate with only teaching and gym available', () => {
    expect(availableNodeIds('gate').sort()).toEqual(['gym', 'teaching']);
    expect(availableNodeIds('teaching').sort()).toEqual([
      'cafeteria', 'gate', 'lab', 'library', 'playground',
    ]);
  });

  it('reveals a road without moving early, then completes the visit once', () => {
    const initial = createTraversal();
    const revealed = revealEdge(initial, 'gate', 'teaching');
    expect(revealed.currentId).toBe('gate');
    expect(revealed.path).toEqual(['gate']);
    expect(revealed.edgeKeys).toEqual(['gate|teaching']);
    const teaching = visitNode(revealed, 'teaching');
    expect(teaching.currentId).toBe('teaching');
    expect(teaching.edgeKeys).toEqual(['gate|teaching']);
    expect(visitNode(initial, 'library')).toBe(initial);
    const library = visitNode(teaching, 'library');
    expect(lastTravelledEdge(library).distance).toBe(100);
  });

  it('allows backtracking without duplicating a highlighted road', () => {
    let traversal = visitNode(createTraversal(), 'gym');
    traversal = visitNode(traversal, 'playground');
    traversal = visitNode(traversal, 'gym');
    traversal = visitNode(traversal, 'playground');
    expect(traversal.edgeKeys).toEqual(['gate|gym', 'gym|playground']);
  });

  it('places three runners in a stable formation along the curve in either direction', () => {
    const edge = campusEdge('library', 'lab');
    const forward = journeyPose(edge, 'library', 0.5);
    const team = teamPosesAt(forward);
    expect(team).toHaveLength(3);
    team.forEach(pose => {
      expect(pose.rotation).toBe(forward.rotation);
      expect(Number.isFinite(pose.x)).toBe(true);
      expect(Number.isFinite(pose.z)).toBe(true);
    });
    const start = journeyPose(edge, 'lab', 0);
    const [labX, labZ] = CAMPUS_NODES.find(node => node.id === 'lab').position;
    expect(start.x).toBeCloseTo(labX);
    expect(start.z).toBeCloseTo(labZ);
  });

  it('creates labels only for highlighted roads at finite curve-midpoint anchors', () => {
    expect(distanceLabelsFor([])).toEqual([]);
    const labels = distanceLabelsFor([edgeKey('gate', 'teaching'), edgeKey('gym', 'playground')]);
    expect(labels.map(label => label.text)).toEqual(['150 米', '250 米']);
    labels.forEach(label => label.position.forEach(value => expect(Number.isFinite(value)).toBe(true)));
  });
});

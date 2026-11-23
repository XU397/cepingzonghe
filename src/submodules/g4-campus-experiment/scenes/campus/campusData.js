export const CAMPUS_WORLD = Object.freeze({ width: 22.0, depth: 21.5, groundY: 0.08 });
export const CAMPUS_VIEW = Object.freeze({ min: 18, default: 38, max: 68 });
export const ROAD_METERS_TO_WORLD = 0.05;

export const CAMPUS_NODES = [
  {
    id: 'gate', name: '校门口', asset: 'SchoolGate', marker: null,
    position: [2.00, 7.228416], modelOffset: [0, 0.35], labelY: 1.80, scale: 0.90,
  },
  {
    id: 'teaching', name: '教学楼', asset: 'TeachingBuilding', marker: 'flag',
    position: [0, 0], modelOffset: [0.65, 0.45], labelY: 3.15, scale: 0.90,
  },
  {
    id: 'gym', name: '体育馆', asset: 'Gymnasium', marker: 'star',
    position: [-6.970028, 7.962305], modelOffset: [-1.38, 0.75], labelY: 2.65, scale: 0.90,
    markerOffset: [0.82, 0.05],
  },
  {
    id: 'playground', name: '操场', asset: 'Playground', marker: 'star',
    position: [-6.00, -4.50], modelOffset: [-1.45, -1.00], labelY: 1.90, scale: 0.95,
    markerOffset: [0.88, 0.30],
  },
  {
    id: 'cafeteria', name: '食堂', asset: 'Cafeteria', marker: 'star',
    position: [-1.50, -8.874120], modelOffset: [0, -0.55], labelY: 2.75, scale: 0.92,
    markerOffset: [0.82, 0.10],
  },
  {
    id: 'library', name: '图书馆', asset: 'Library', marker: 'star',
    position: [3.75, -3.307189], modelOffset: [0.55, -0.20], labelY: 2.50, scale: 0.90,
    markerOffset: [0.80, 0.08],
  },
  {
    id: 'lab', name: '实验楼', asset: 'ScienceLab', marker: 'star',
    position: [8.40, 3.231099], modelOffset: [0.55, 0.35], labelY: 2.75, scale: 0.90,
    markerOffset: [0.80, 0.08],
  },
];

export const CAMPUS_EDGES = [
  { from: 'gate', to: 'teaching', distance: 150, labelSide: 1 },
  { from: 'gate', to: 'gym', distance: 180, labelSide: -1 },
  { from: 'gym', to: 'playground', distance: 250, labelSide: -1 },
  { from: 'playground', to: 'cafeteria', distance: 150, shape: 'curve', curveSide: -1, labelSide: -1 },
  { from: 'playground', to: 'teaching', distance: 150, labelSide: -1 },
  { from: 'teaching', to: 'cafeteria', distance: 180, labelSide: 1 },
  { from: 'teaching', to: 'library', distance: 100, labelSide: -1 },
  { from: 'cafeteria', to: 'library', distance: 180, shape: 'curve', curveSide: -1, labelSide: 1 },
  { from: 'library', to: 'lab', distance: 180, shape: 'curve', curveSide: -1, labelSide: -1 },
  { from: 'teaching', to: 'lab', distance: 180, labelSide: 1 },
];

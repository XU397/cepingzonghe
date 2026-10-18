import directions from '../assets/route-sandbox/bus-directions.json';
import landmarkBounds from '../assets/route-sandbox/landmark-bounds.json';

const overlaps = (a, b, gap = 0) =>
  a.x < b.x + b.w + gap && a.x + a.w > b.x - gap && a.y < b.y + b.h + gap && a.y + a.h > b.y - gap;

export function lineHitsRect(a, b, r) {
  let lo = 0,
    hi = 1;
  for (const [p, d, min, max] of [
    [a.x, b.x - a.x, r.x, r.x + r.w],
    [a.y, b.y - a.y, r.y, r.y + r.h],
  ]) {
    if (Math.abs(d) < 1e-8) {
      if (p < min || p > max) return false;
    } else {
      const t1 = (min - p) / d,
        t2 = (max - p) / d;
      lo = Math.max(lo, Math.min(t1, t2));
      hi = Math.min(hi, Math.max(t1, t2));
      if (lo > hi) return false;
    }
  }
  return true;
}
export const headingIndex = angle => Math.round(((angle + 360) % 360) / 45) % 8;
export function vehicleFootprint(angle) {
  const [x1, y1, x2, y2] = directions.sprites[headingIndex(angle)].box;
  const scale = Math.min(44 / (x2 - x1), 34 / (y2 - y1));
  return { w: (x2 - x1) * scale, h: (y2 - y1) * scale };
}

/** Display coordinates only; route facts remain in the existing declaration. */
export function sandboxGeometry(width, height, stations, table) {
  const compact = width < 800,
    scale = Math.min(compact ? 0.78 : 0.92, Math.max(0.58, (height / 565) * 0.9));
  const positions = {
    nanchong_north: [0.17, 0.29],
    nn_a: [0.39, 0.35],
    nn_b: [0.27, 0.51],
    xiaoming: [0.46, 0.65],
    nanchong: [compact ? 0.87 : 0.9, 0.89],
    n1: [0.77, 0.89],
    n2a: [0.7, 0.75],
    n2b: [0.65, 0.89],
    n3a: [0.6, 0.66],
    n3b: [0.55, 0.81],
  };
  const points = Object.fromEntries(
    stations.map(s => {
      const [x, y] = positions[s.stationId] ?? [s.x / 100, s.y / 100];
      return [s.stationId, { x: x * width, y: y * height }];
    })
  );
  if (points.nanchong_north)
    points.nanchong_north.y = Math.max(points.nanchong_north.y, 111 * scale + 26);
  if (points.nanchong) points.nanchong.x = Math.min(points.nanchong.x, width - 110 * scale - 9);
  const obstacles = table ? [table] : [];
  const places = stations
    .filter(s => s.isCore)
    .map(s => {
      const point = points[s.stationId],
        home = s.stationId === 'xiaoming',
        south = s.stationId === 'nanchong';
      const label = {
        x: point.x + (home ? 45 : 0),
        y: point.y - (home ? 124 : south ? 140 : 111) * scale,
        w: s.name.length * 21 + 20,
        h: 36,
      };
      const rect = () => ({ x: label.x - label.w / 2, y: label.y - 18, w: label.w, h: 36 });
      // Keep the station name above its building and clear of the departing car.
      const labelShift =
        south && table && overlaps(rect(), table, 4)
          ? Math.max(0, table.y + table.h + 6 - (label.y - 18))
          : 0;
      const imageOffsetY = labelShift + (south ? 4 : 0);
      label.y += labelShift;
      if (home && table && overlaps(rect(), table, 6)) label.x = point.x - 100;
      const asset = landmarkBounds[home ? 'home' : south ? 'south' : 'north'];
      const [left, top, right, bottom] = asset.alpha;
      const image = {
        x: point.x + (asset.x + (left / asset.width) * asset.displayWidth) * scale,
        y: point.y + (asset.y + (top / asset.height) * asset.displayHeight) * scale + imageOffsetY,
        w: ((right - left) / asset.width) * asset.displayWidth * scale,
        h: ((bottom - top) / asset.height) * asset.displayHeight * scale,
      };
      obstacles.push(image, rect());
      return { ...s, point, scale, home, south, label, image, imageOffsetY };
    });
  return { points, places, obstacles };
}

export function distanceAnnotations(route, points, width, height, obstacles) {
  if (!route) return [];
  const segments = route.path
      .slice(0, -1)
      .map((id, i) => ({
        a: points[id],
        b: points[route.path[i + 1]],
        distance: route.segments[i],
        index: i,
      }))
      .filter(s => s.a && s.b),
    labels = [];
  for (const { a, b, distance, index } of segments) {
    const text = `${distance}km`,
      w = text.length * 10.6 + 20,
      h = 32,
      dx = b.x - a.x,
      dy = b.y - a.y,
      len = Math.hypot(dx, dy) || 1;
    let best;
    for (const shift of [0, -36, 36, -72, 72]) {
      if (shift !== 0 && best?.penalty < 100) break;
      for (const offset of [33, -33, 35, -35, 44, -44, 56, -56, 70, -70, 84, -84, 100, -100])
        for (const t of [0.5, 0.36, 0.64, 0.24, 0.76, 0.12, 0.88, 0.06, 0.94]) {
          const x = a.x + dx * t - (dy / len) * offset + (dx / len) * shift,
            y = a.y + dy * t + (dx / len) * offset + (dy / len) * shift,
            rect = { x: x - w / 2, y: y - h / 2, w, h };
          let penalty = Math.abs(offset) * 0.04 + Math.abs(t - 0.5) * 5 + Math.abs(shift) * 0.05;
          if (rect.x < 4 || rect.y < 4 || rect.x + w > width - 4 || rect.y + h > height - 4)
            penalty += 10000;
          for (const o of [...obstacles, ...labels.map(l => l.rect)])
            if (overlaps(rect, o, 5)) penalty += 1000;
          for (const s of segments) {
            const fp = vehicleFootprint((Math.atan2(s.b.y - s.a.y, s.b.x - s.a.x) * 180) / Math.PI),
              hx = fp.w / 2 + 2,
              hy = fp.h / 2 + 2;
            if (
              lineHitsRect(s.a, s.b, {
                x: rect.x - hx,
                y: rect.y - hy,
                w: w + 2 * hx,
                h: h + 2 * hy,
              })
            )
              penalty += 120;
          }
          if (!best || penalty < best.penalty)
            best = {
              x,
              y,
              w,
              h,
              rect,
              text,
              distance,
              index,
              penalty,
              anchor: { x: a.x + dx * t, y: a.y + dy * t },
            };
        }
    }
    labels.push(best);
  }
  return labels;
}

export function routePose(points, progress) {
  const lengths = points.slice(1).map((p, i) => Math.hypot(p.x - points[i].x, p.y - points[i].y)),
    total = lengths.reduce((a, b) => a + b, 0);
  const at = distance => {
    let remaining = Math.max(0, Math.min(total, distance));
    for (let i = 0; i < lengths.length; i++) {
      if (remaining <= lengths[i] || i === lengths.length - 1) {
        const t = lengths[i] ? remaining / lengths[i] : 0;
        return {
          x: points[i].x + (points[i + 1].x - points[i].x) * t,
          y: points[i].y + (points[i + 1].y - points[i].y) * t,
        };
      }
      remaining -= lengths[i];
    }
    return points[0] ?? { x: 0, y: 0 };
  };
  const distance = progress * total,
    p = at(distance),
    before = at(distance - 5),
    after = at(distance + 5);
  return { ...p, angle: (Math.atan2(after.y - before.y, after.x - before.x) * 180) / Math.PI };
}

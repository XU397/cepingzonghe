import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import northImage from '../assets/route-sandbox/station.png';
import southImage from '../assets/route-sandbox/station-south.png';
import homeImage from '../assets/route-sandbox/house.png';
import landmarkBounds from '../assets/route-sandbox/landmark-bounds.json';
import SandboxVehicle from './SandboxVehicle';
import useImageFailed from './useImageFailed';
import { distanceAnnotations, sandboxGeometry } from './routeMapGeometry';
import styles from './RouteSandbox.module.css';

const motionQuery = () =>
  typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;

function Landmark({ place }) {
  const { point, scale, home, south } = place;
  const source = home ? homeImage : south ? southImage : northImage;
  const asset = landmarkBounds[home ? 'home' : south ? 'south' : 'north'];
  const failed = useImageFailed(source);
  return (
    <g
      transform={`translate(${point.x},${point.y + place.imageOffsetY}) scale(${scale})`}
      data-landmark={place.stationId}
      aria-hidden="true"
    >
      {failed ? (
        <g>
          <path d="M-40-20V-65L0-90 40-65V-20Z" fill="#fff0d2" />
          <path
            d="M-46-64 0-98 46-64"
            stroke={home ? '#e38755' : '#58babb'}
            strokeWidth="12"
            fill="none"
          />
          <rect x="-10" y="-45" width="20" height="25" fill="#75bccc" />
        </g>
      ) : (
        <image
          href={source}
          x={asset.x}
          y={asset.y}
          width={asset.displayWidth}
          height={asset.displayHeight}
          preserveAspectRatio="xMidYMid meet"
        />
      )}
    </g>
  );
}

export default function G4RouteCanvas({
  routes,
  stations,
  baseLines,
  activeRoute,
  replayKey,
  disabled,
}) {
  const ref = useRef(null);
  const [size, setSize] = useState({ width: 900, height: 450, table: null });
  const [playing, setPlaying] = useState(() => !motionQuery()?.matches);
  useLayoutEffect(() => {
    const node = ref.current,
      table = node?.closest('[data-declarative-instance]')?.querySelector('[data-route-table]');
    const measure = () => {
      if (!node) return;
      const canvas = node.getBoundingClientRect(),
        tr = table?.getBoundingClientRect();
      if (!canvas.width || !canvas.height) return;
      const next = {
        width: node.clientWidth,
        height: node.clientHeight,
        table: tr ? { x: tr.x - canvas.x, y: tr.y - canvas.y, w: tr.width, h: tr.height } : null,
      };
      setSize(current => (JSON.stringify(current) === JSON.stringify(next) ? current : next));
    };
    measure();
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null;
    observer?.observe(node);
    if (table) observer?.observe(table);
    window.addEventListener('resize', measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, []);
  useLayoutEffect(() => {
    const query = motionQuery(),
      update = () => setPlaying(!query.matches);
    query?.addEventListener('change', update);
    return () => query?.removeEventListener('change', update);
  }, []);
  const geometry = useMemo(
    () => sandboxGeometry(size.width, size.height, stations, size.table),
    [size, stations]
  );
  const labels = useMemo(
    () =>
      distanceAnnotations(
        activeRoute,
        geometry.points,
        size.width,
        size.height,
        geometry.obstacles
      ),
    [activeRoute, geometry, size]
  );
  const activePath = activeRoute?.path.map(id => geometry.points[id]).filter(Boolean) ?? [];
  const color = activeRoute?.color || '#3B82F6';
  const edges = new Set(
    activeRoute?.path.slice(0, -1).map((id, i) => [id, activeRoute.path[i + 1]].sort().join('|'))
  );
  const selectedPath = activePath.map((p, i) => `${i ? 'L' : 'M'}${p.x},${p.y}`).join(' ');
  return (
    <div
      ref={ref}
      className={styles.canvas}
      data-g4-sandbox
      data-route-count={routes.length}
      style={{ '--route-color': color }}
    >
      <svg
        className={styles.svg}
        viewBox={`0 0 ${size.width} ${size.height}`}
        aria-label="南充北站、南充站与小明家的路线地图"
      >
        <title>南充北站、南充站与小明家的路线地图</title>
        <g aria-hidden="true">
          <ellipse
            cx={size.width * 0.13}
            cy={size.height * 0.86}
            rx={size.width * 0.12}
            ry="22"
            fill="#e5edcc"
          />
          {[
            [0.07, 0.8, 0.8],
            [0.12, 0.89, 1],
            [0.19, 0.84, 0.65],
          ].map(([x, y, s], i) => (
            <g key={i} transform={`translate(${size.width * x},${size.height * y}) scale(${s})`}>
              <ellipse cy="3" rx="18" ry="6" fill="#b7c6a1" opacity=".3" />
              <path d="M0-20V0" stroke="#8f7755" strokeWidth="4" />
              <ellipse cy="-26" rx="16" ry="21" fill="#81a957" />
              <circle cx="-5" cy="-35" r="12" fill="#a6c86f" />
              <circle cx="10" cy="-24" r="10" fill="#8db45d" />
            </g>
          ))}
        </g>
        {baseLines.map(edge => {
          const a = geometry.points[edge.from],
            b = geometry.points[edge.to];
          if (!a || !b) return null;
          const d = `M${a.x},${a.y}L${b.x},${b.y}`;
          return (
            <g
              key={`${edge.from}-${edge.to}`}
              data-road-edge={`${edge.from}--${edge.to}`}
              data-active-edge={edges.has([edge.from, edge.to].sort().join('|'))}
            >
              <path d={d} className={styles.baseRoad} />
              <path d={d} className={styles.baseCenter} />
            </g>
          );
        })}
        <path d={selectedPath} className={styles.activeRim} />
        <path
          d={selectedPath}
          className={styles.activeRoad}
          data-active-route={activeRoute?.routeId}
        />
        <path d={selectedPath} className={styles.activeCenter} />
        {labels.map(l => (
          <path
            key={l.index}
            d={`M${l.anchor.x},${l.anchor.y}L${l.x},${l.y}`}
            className={styles.leader}
            data-distance-link={l.distance}
          />
        ))}
        {stations.map(s => {
          const p = geometry.points[s.stationId],
            active = activeRoute?.path.includes(s.stationId);
          return (
            <circle
              key={s.stationId}
              cx={p.x}
              cy={p.y}
              r={active ? 6 : 4}
              className={active ? styles.activeNode : styles.node}
              data-station={s.stationId}
            />
          );
        })}
        {geometry.places.map(p => (
          <Landmark key={p.stationId} place={p} />
        ))}
        <SandboxVehicle
          points={activePath}
          routeId={activeRoute?.routeId}
          replayKey={replayKey}
          playing={playing}
          disabled={disabled}
        />
        {geometry.places.map(p => (
          <g
            key={p.stationId}
            className={styles.place}
            transform={`translate(${p.label.x},${p.label.y})`}
            data-station-label={p.stationId}
          >
            <rect x={-p.label.w / 2} y="-18" width={p.label.w} height="36" rx="7" />
            <text>{p.name}</text>
          </g>
        ))}
        {labels.map(l => (
          <g
            key={l.index}
            className={styles.distance}
            transform={`translate(${l.x},${l.y})`}
            data-segment-distance={`dist-${activeRoute.routeId}-${l.index}`}
          >
            <rect x={-l.w / 2} y="-16" width={l.w} height="32" rx="7" />
            <text>{l.text}</text>
          </g>
        ))}
      </svg>
      <button
        type="button"
        className={styles.play}
        onClick={() => setPlaying(v => !v)}
        disabled={disabled}
        aria-label={playing ? '暂停车辆演示' : '播放车辆演示'}
        aria-pressed={!playing}
      >
        <span aria-hidden="true" className={playing ? styles.pauseIcon : styles.playIcon} />
        {playing ? '暂停' : '播放'}
      </button>
    </div>
  );
}

import React from 'react';
import type { SceneProps } from '@shared/shortInquiry/types';
import { FlightView, GroundPlan } from './FlightView';
import { cottage, droneY, fieldWidth, project, projection, trees } from './flightGeometry';

const { width, height, azimuth, elevation } = projection;
const groundMatrix = [
  Math.cos(azimuth),
  Math.sin(azimuth) * Math.sin(elevation),
  -Math.sin(azimuth),
  Math.cos(azimuth) * Math.sin(elevation),
  ...project(0, 0, 0),
];

function Cottage() {
  return (
    <g transform={`translate(${project(cottage.x, 0, cottage.z)})`}>
      <path d="M-1.8 .34L1.1 .68 2 -.4V-2L-1.8 -1.3Z" fill="#e2c9a4" />
      <path d="M-1.8 .34V-1.3L-.36 -2.46 1.1 -1V.68Z" fill="#fff1cf" />
      <path d="M-2.12 -1.23L-.46 -2.7 .48 -3.78 2.2 -2.04 1.34 -.85 -.4 -2.36Z" fill="#c75539" />
      <path d="M-2.12 -1.23L-.46 -2.7 1.34 -.85" fill="none" stroke="#f58953" strokeWidth={0.17} />
      <path d="M1.05 -2.93V-3.57H1.48V-2.5Z" fill="#a35438" />
      <path d="M.95 -3.62h.6" stroke="#743e33" strokeWidth={0.16} />
      <g transform="matrix(1 .11 0 1 0 0)" stroke="#724734" strokeWidth={0.065}>
        <rect x={-0.65} y={-0.58} width={0.59} height={1.13} fill="#955c3d" />
        {[-1.55, 0.25].map(x => (
          <g key={x}>
            <rect x={x} y={-0.85} width={0.56} height={0.66} fill="#85c8d5" />
            <path d={`M${x} -.51h.56 M${x + 0.28} -.85v.66`} stroke="#fff9dd" />
          </g>
        ))}
      </g>
    </g>
  );
}

function Aircraft({ altitude }: { altitude: number }) {
  return (
    <g transform={`translate(${project(0, droneY(altitude), 0)})`}>
      <path
        d="M-.51 0L-.88 .86H-1.25 M.51 .1L.88 1.03H1.25"
        stroke="#273646"
        strokeWidth={0.12}
        fill="none"
        strokeLinecap="round"
      />
      {[-1, 1].flatMap(s =>
        [-1, 1].map(t => {
          const x = 1.92 * s + t * 0.35;
          const y = 0.52 * t + 0.19 * s;
          return (
            <g key={s + ':' + t}>
              <path d={`M0 0L${x} ${y}`} stroke="#354454" strokeWidth={0.26} />
              <g transform={`translate(${x} ${y})`}>
                <rect x={-0.23} y={-0.35} width={0.46} height={0.5} rx={0.1} fill="#4a5b6a" />
                <path d="M-.2 -.15h.4" stroke={t === 1 ? '#ff7335' : '#75ffd7'} strokeWidth={0.1} />
                {altitude > 0 && (
                  <ellipse cy={-0.5} rx={1.05} ry={0.34} fill="#15394b" opacity={0.12} />
                )}
                <path
                  d={`M-.93 ${s * t * 0.14 - 0.51}L.93 ${-s * t * 0.14 - 0.51}`}
                  stroke="#233444"
                  strokeWidth={0.12}
                  strokeLinecap="round"
                />
                <circle cy={-0.52} r={0.14} fill="#f0f2ed" />
              </g>
            </g>
          );
        })
      )}
      <path
        d="M-1 -.16L-.68 -.53 .63 -.45 1 -.04 .8 .31 .15 .42 -.79 .27Z"
        fill="#d3e2e6"
        stroke="#253f50"
        strokeWidth={0.06}
      />
      <path d="M-.92 -.18L-.5 -.56 .63 -.45 .96 -.06 .16 .04Z" fill="#fff" />
      <rect x={-0.42} y={0.18} width={0.84} height={0.54} rx={0.17} fill="#1c303f" />
      <ellipse cy={0.56} rx={0.29} ry={0.21} fill="#085578" stroke="#a3caf0" strokeWidth={0.06} />
      <circle cx={-0.09} cy={0.5} r={0.06} fill="#cbfcff" />
    </g>
  );
}

export function DroneIllustration(scene: SceneProps) {
  const { height: altitude } = scene.params;
  const w = fieldWidth(scene.params) / 2;
  const d = w * 0.75;
  const lens = project(0, droneY(altitude) - 0.7, 0);
  const corners = [
    [-w, -d],
    [w, -d],
    [w, d],
    [-w, d],
  ].map(([x, z]) => project(x, 0, z));
  return (
    <FlightView scene={scene}>
      <svg
        viewBox={`${-width / 2} ${-height / 2} ${width} ${height}`}
        role="img"
        aria-label="无人机与地面取景范围示意"
      >
        <g transform={`matrix(${groundMatrix.join(' ')})`}>
          <rect x={-9} y={-5.38} width={18} height={12} rx={0.3} fill="#927b54" />
          <GroundPlan />
          {trees.map(([x, z, s]) => (
            <ellipse
              key={x}
              cx={x + 0.52}
              cy={z - 0.32}
              rx={s * 1.5}
              ry={s * 0.8}
              fill="#1c4937"
              opacity={0.2}
            />
          ))}
          <ellipse rx={2.04} ry={1.01} fill="#18413c" opacity={altitude ? 0.15 : 0.37} />
        </g>
        <Cottage />
        {trees.map(([x, z, s]) => (
          <g key={x} transform={`translate(${project(x, 0, z)}) scale(${s})`}>
            <rect x={-0.13} y={-1.13} width={0.26} height={1.18} fill="#795338" />
            {[-0.2, -0.72, -1.23].map((y, i) => (
              <g key={i} transform={`translate(0,${y - 0.18}) scale(${1 - i * 0.2})`}>
                <path d="M-.93 -.29L0 -1.8 .92 -.29 0 -.07Z" fill="#418650" />
                <path d="M-.93 -.29L0 -1.8 -.16 -.13Z" fill="#8ebc5c" />
                <path d="M.92 -.29L0 -1.8 .42 -.17Z" fill="#215941" />
              </g>
            ))}
          </g>
        ))}
        {w > 0 && (
          <g>
            <polygon
              points={corners.join(' ')}
              fill="#fff370"
              fillOpacity={scene.running ? 0.5 : 0.18}
              stroke="#005672"
              strokeWidth={0.13}
            />
            <polygon points={corners.join(' ')} fill="none" stroke="#fff8a5" strokeWidth={0.065} />
            {corners.map(([x, y], i) => (
              <g key={i}>
                <polygon
                  points={`${lens} ${x},${y} ${corners[(i + 1) % 4]}`}
                  fill="#ffe987"
                  opacity={scene.running ? 0.21 : 0.065}
                />
                <path
                  d={`M${lens}L${x} ${y}`}
                  stroke="#066487"
                  strokeWidth={0.053}
                  strokeDasharray=".2 .12"
                />
              </g>
            ))}
          </g>
        )}
        <Aircraft altitude={altitude} />
      </svg>
    </FlightView>
  );
}

import React, { useId, type ReactNode } from 'react';
import type { SceneProps } from '@shared/shortInquiry/types';
import { calculateBlurAmount } from '../utils/gsdLookup';
import { cottage, fieldWidth, trees } from './flightGeometry';
import styles from '../styles/Flight.module.css';

// Aerial view, local horizontal axes in the same units as the ground in both scenes.
export function GroundPlan() {
  return (
    <>
      <rect x={-9} y={-6} width={18} height={12} rx={0.35} fill="#9ac673" />
      {[-8, -4, 0, 4, 8].map(x => (
        <path key={x} d={`M${x} -6v12`} stroke="#a3cb7d" strokeWidth={1.8} />
      ))}
      <path d="M-9 3.8H9" stroke="#eee4b7" strokeWidth={1.7} />
      <path d="M-9 3.8H9" stroke="#6b7a80" strokeWidth={1.46} />
      <path d="M-9 3.8H9" stroke="#fffcef" strokeDasharray=".66 .44" strokeWidth={0.09} />
      <path d={`M${cottage.x} -1V3`} stroke="#e5d1a7" strokeWidth={0.8} />
      <circle r={1.46} fill="#677e89" />
      <circle r={1.28} stroke="#f8f6e6" strokeWidth={0.09} fill="none" />
      <path d="M-.48 -.69V.69M.48 -.69V.69M-.48 0H.48" stroke="#fffbe9" strokeWidth={0.25} />
      {[-1, 1].flatMap(s =>
        [-1, 1].map(t => (
          <g key={s + ':' + t} transform={`translate(${s * 1.44},${t * 1.1})`}>
            <rect x={-0.21} y={-0.21} width={0.42} height={0.42} fill="#fcfbf3" />
            <path d="M-.21 -.21H0V0H.21V.21H0V0H-.21Z" fill="#27363d" />
          </g>
        ))
      )}
    </>
  );
}

function AerialView() {
  return (
    <>
      <GroundPlan />
      <g transform={`translate(${cottage.x} ${cottage.z})`}>
        <rect x={-1.32} y={-1.76} width={3.45} height={3.04} fill="#354934" opacity={0.28} />
        <rect x={-1.7} y={-1.5} width={3.4} height={3} fill="#df6e44" />
        <rect y={-1.5} width={1.7} height={3} fill="#a74232" />
        {Array.from({ length: 10 }, (_, i) => (
          <path
            key={i}
            d={`M-1.7 ${i * 0.3 - 1.5}h3.4`}
            stroke="#81352b"
            opacity={0.46}
            strokeWidth={0.04}
          />
        ))}
        <path d="M0 -1.5V1.5" stroke="#ffc488" strokeWidth={0.15} />
        <rect
          x={0.7}
          y={-0.92}
          width={0.48}
          height={0.5}
          fill="#643b32"
          stroke="#ffcc9f"
          strokeWidth={0.08}
        />
      </g>
      {trees.map(([x, z, s]) => (
        <g key={x} transform={`translate(${x},${z}) scale(${s})`}>
          <ellipse cx={0.42} cy={-0.31} rx={1} ry={0.85} fill="#3d583f" opacity={0.32} />
          <circle r={0.86} fill="#317650" />
          <circle cx={-0.16} cy={0.1} r={0.61} fill="#569650" />
          <circle cx={-0.24} cy={0.23} r={0.37} fill="#8dba55" />
        </g>
      ))}
    </>
  );
}

export function FlightView({ scene, children }: { scene: SceneProps; children: ReactNode }) {
  const blurId = 'photo' + useId().replace(/:/g, '');
  const { params, result } = scene;
  const width = fieldWidth(params);
  const captured = width > 0 && result !== null;
  return (
    <div className={styles.flight}>
      <div className={styles.view}>{children}</div>
      <div className={styles.monitor}>
        <div className={styles.status + (captured ? ' ' + styles.captured : '')}>
          {captured ? '航拍照片' : width ? '等待拍照' : '等待起飞'}
        </div>
        <svg viewBox="0 0 320 240" role="img" aria-label={captured ? '航拍照片' : '尚未拍照'}>
          {captured ? (
            <>
              <defs>
                <filter
                  id={blurId}
                  filterUnits="userSpaceOnUse"
                  x={-24}
                  y={-24}
                  width={368}
                  height={288}
                  colorInterpolationFilters="sRGB"
                >
                  <feGaussianBlur stdDeviation={calculateBlurAmount(result.gsd)} />
                </filter>
              </defs>
              <g filter={`url(#${blurId})`}>
                <g transform={`translate(160 120) scale(${320 / width})`}>
                  <AerialView />
                </g>
              </g>
            </>
          ) : (
            <g fill="none" stroke="#cbe8ed">
              <path d="M107 0V240M213 0V240M0 80H320M0 160H320" opacity={0.18} />
              <path d="M160 100V140M140 120H180" strokeWidth={2.5} />
              <circle cx={160} cy={120} r={36} strokeWidth={1.4} />
            </g>
          )}
          <path
            d="M16 52V16H52M268 16H304V52M304 188V224H268M52 224H16V188"
            strokeWidth={4}
            stroke="#fff"
            fill="none"
          />
        </svg>
      </div>
    </div>
  );
}

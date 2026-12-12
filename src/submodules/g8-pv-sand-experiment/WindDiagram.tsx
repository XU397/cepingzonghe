import React, { useId } from 'react';
import type { SceneProps } from '@shared/shortInquiry/types';
import { observation, zones, zoneName } from './observation';
import styles from './styles/Wind.module.css';

function Canopy({ id }: { id: string }) {
  return <g>
    <path d="M28 295L297 295 348 333 75 333Z" fill="#745538" opacity=".23" />
    {[54, 301].map(x => <g key={x} transform={'translate(' + x + ' 0)'}>
      <path d="M0 100V299M0 185L26 98M0 139L-18 107" stroke="#536375" strokeWidth="9" />
      <path d="M-2 100V299" stroke="#c2d2d6" strokeWidth="4" />
      <path d="M-13 298H12L16 307H-17Z" fill="#7e7a70" />
    </g>)}
    <path d="M15 112H336L360 47H38Z" fill={'url(#' + id + 'pv)'} stroke="#45576b" strokeWidth="6" />
    <g transform="matrix(1 0 -.354 1 38 47)" stroke="#b5def0" fill="none">
      <rect width="321" height="65" strokeWidth="3" />
      {Array.from({ length: 17 }, (_, i) => <path key={i} d={'M' + i * 20.06 + ' 0v65'} strokeWidth={i % 4 ? 0.9 : 3} />)}
      {Array.from({ length: 5 }, (_, i) => <path key={i} d={'M0 ' + (i + 1) * 10.83 + 'h321'} />)}
      <path d="M55 1H100L63 64H18Z M239 1H260L223 64H202Z" fill="white" opacity=".12" stroke="none" />
    </g>
    <path d="M15 116H337L359 52" stroke="#b2c8d5" strokeWidth="5" fill="none" />
  </g>;
}

function Rotor({ angle }: { angle: number }) {
  const cups = [0, 1, 2].map(index => {
    const phase = angle + index * 2 * Math.PI / 3;
    return { index, x: 47 * Math.cos(phase), y: 11 * Math.sin(phase), face: Math.cos(phase) };
  }).sort((a, b) => a.y - b.y);
  return <g>
    {cups.map(({ x, y, face, index }) => <g key={index}>
      <line x2={x} y2={y} stroke="#223d50" strokeWidth="5" />
      <circle cx={x} cy={y} r="12" fill="#243f52" stroke="#142938" strokeWidth="1.8" />
      <ellipse cx={x - 2} cy={y - 5} rx="8" ry="4" fill="#658091" />
      {face > 0 && <ellipse cx={x} cy={y} rx={11 * face} ry="11" fill="#112739" stroke="#92afc3" strokeWidth="2" />}
    </g>)}
    <rect x="-8" y="-6" width="16" height="16" rx="5" fill="#30495c" />
    <ellipse rx="8" ry="4" cy="-5" fill="#f7b641" />
  </g>;
}

export function WindDiagram(scene: SceneProps) {
  const id = useId().replace(/:/g, '');
  return <svg className={styles.scene} role="img" aria-label="并排的有板区与无板区，两台相同的风速仪同步调整高度">
    <defs>
      <linearGradient id={id + 'sky'} x2="0" y2="1">
        <stop stopColor="#93cce3"/><stop offset="1" stopColor="#fff3cf"/>
      </linearGradient>
      <linearGradient id={id + 'sand'} x2="0" y2="1">
        <stop stopColor="#f6dfa5"/><stop offset="1" stopColor="#deb074"/>
      </linearGradient>
      <linearGradient id={id + 'pv'} x2="0.4" y2="1">
        <stop stopColor="#467eae"/><stop offset="1" stopColor="#132d56"/>
      </linearGradient>
      <linearGradient id={id + 'metal'}>
        <stop stopColor="#5f7483"/><stop offset=".4" stopColor="#fff"/><stop offset="1" stopColor="#425a69"/>
      </linearGradient>
    </defs>
    {zones.map((zone, i) => {
      const { rise, angle, air } = observation(scene, zone);
      const y = 272 - rise * 132;
      return <svg key={zone} x={i * 50 + '%'} width="50%" height="100%">
        <svg width="100%" height="100%" viewBox="0 0 380 370" preserveAspectRatio="none">
          <rect width="380" height="370" fill={'url(#' + id + 'sky)'} />
          <path d="M0 205Q62 156 122 193T234 176Q288 137 380 191V370H0Z" fill="#e3bf87"/>
          <path d="M0 195Q98 236 180 204T380 195V370H0Z" fill={'url(#' + id + 'sand)'}/>
          <path d="M0 215Q90 249 177 219T380 217M0 254Q68 270 144 248M204 290Q288 269 380 257" fill="none" stroke="#f9e2b0" strokeWidth="5"/>
          {Array.from({ length: 80 }, (_, k) => <ellipse key={k} cx={8 + (k * 137) % 365} cy={235 + (k * 37) % 131}
            rx={1 + k % 4} ry={1} fill={k % 3 ? '#c79152' : '#fff2cd'} opacity=".6" />)}
          {!i && <Canopy id={id}/>}
          <ellipse cx="218" cy="325" rx="82" ry="10" fill="#7e5b39" opacity=".3" />
          {air.map(({ x, y: h, length }, n) => <path key={n} d={'M' + (160 + 79 * x) + ' ' + (315 - h * 74) + 'q18 -4 ' + length * 72 + ' 0'}
            fill="none" stroke="#fff" strokeWidth="3" opacity=".86" strokeLinecap="round" />)}
          <g transform="translate(190 0)">
            <path d="M-12 311L-47 329M12 311L47 329M0 310V340" stroke="#394c56" strokeWidth="7" strokeLinecap="round"/>
            <rect x="-15" y="290" width="30" height="30" rx="6" fill="#263f50" />
            <rect x="-9" y={y + 12} width="18" height={292 - y} fill={'url(#' + id + 'metal)'} />
            <rect x="-14" y={y + 13} width="28" height="20" rx="4" fill="#f8ac32" stroke="#965a20"/>
            <path d={'M0 ' + y + 'v14'} stroke="#213848" strokeWidth="6" />
            <path d="M80 140V272" stroke="#725f47" strokeWidth="2" />
            {Array.from({ length: 11 }, (_, k) => <path key={k} d={'M80 ' + (272 - k * 13.2) + 'h' + ([2,5,10].includes(k) ? 13 : 6)}
              stroke="#725f47" strokeWidth="2" />)}
            <path d={'M78 ' + y + 'l-12 -6v12Z'} fill="#1d485a" />
          </g>
        </svg>
        {/* The ruler fills the panel, while the rotor keeps its circular cups. */}
        <svg y={(y / 370 - 0.5) * 100 + '%'} width="100%" height="100%"
          viewBox="-190 -185 380 370" preserveAspectRatio="xMidYMid meet">
          <Rotor angle={angle}/>
        </svg>
        <text x="50%" y="6%" textAnchor="middle" fill="#14374b" fontWeight="600">{zoneName[zone]}</text>
      </svg>;
    })}
    <line x1="50%" x2="50%" y2="100%" stroke="white" strokeWidth="2"/>
  </svg>;
}

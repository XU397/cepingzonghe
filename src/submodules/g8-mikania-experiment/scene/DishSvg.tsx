import { useId } from 'react';
import type { SceneProps } from '@shared/shortInquiry/types';
import { SEEDS, VIEW, observe, projectY } from './observation';

export default function DishSvg(props: SceneProps) {
  const key = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const url = (name: string) => `url(#${key}-${name})`;
  const frame = observe(props);
  const { centerX, sin } = VIEW;
  const ground = projectY(19, 0);
  const top = projectY(44, 0);
  return (
    <svg
      role="img"
      aria-label="实验台上的滴管和培养皿，皿内有100颗薇甘菊种子"
      viewBox="40 0 660 384"
      width="100%"
      height="100%"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id={key + '-stone'} x2=".8" y2="1">
          <stop stopColor="#e6f3ef" />
          <stop offset="1" stopColor="#b6d4d7" />
        </linearGradient>
        <linearGradient id={key + '-glass'}>
          <stop stopColor="#477987" />
          <stop offset=".12" stopColor="#f4ffff" />
          <stop offset=".32" stopColor="#8bbfc9" />
          <stop offset=".65" stopColor="#daf8ff" />
          <stop offset=".86" stopColor="#81a9b5" />
          <stop offset="1" stopColor="#45778c" />
        </linearGradient>
        <radialGradient id={key + '-soil'} cx=".32" cy=".3" r=".76">
          <stop stopColor="#886146" />
          <stop offset=".8" stopColor="#644431" />
          <stop offset="1" stopColor="#473225" />
        </radialGradient>
        <radialGradient id={key + '-bulb'} cx=".35" cy=".24" r=".8">
          <stop stopColor="#ffb084" />
          <stop offset=".48" stopColor="#e56948" />
          <stop offset="1" stopColor="#943735" />
        </radialGradient>
        <pattern id={key + '-crumbs'} width="33" height="31" patternUnits="userSpaceOnUse">
          <path
            d="M1 5l7 2 3-3-4-3zM14 21l5-4 4 6-6 2zM26 13l2-4 4 2-2 4z"
            fill="#170e06"
            opacity=".23"
          />
          <path d="M10 17l2-2m13 12 3-2M17 8h3" stroke="#d8a379" strokeWidth="1.6" opacity=".34" />
        </pattern>
        <g id={key + '-seed'}>
          <ellipse cx="1" cy="2.2" rx="6.8" ry="8.4" fill="#211508" opacity=".44" />
          <path
            d="M0-9Q9-4 5 5Q0 11-5 5Q-9-2 0-9"
            fill="#e5b776"
            stroke="#643819"
            strokeWidth="1.1"
          />
          <path
            d="M0-7Q-4-1-2 4"
            fill="none"
            stroke="#ffebae"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <path d="M1-6Q4 0 1 6" fill="none" stroke="#a96839" strokeWidth="1.3" />
        </g>
        <g id={key + '-sprout'}>
          <path
            d="M-1 4Q-7 5-6 9T-9 12"
            fill="none"
            stroke="#f7ecc7"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <path d="M1 4Q-2-3 0-6" fill="none" stroke="#ddeb65" strokeWidth="3" />
          <path d="M0-3Q-11-1-10-12Q-1-13 0-3" fill="#79c938" stroke="#324f13" />
          <path d="M0-4Q0-14 10-13Q10-3 0-4" fill="#acdf49" stroke="#39651a" />
          <path d="M-7-9L0-4 7-10" fill="none" stroke="#def789" strokeWidth="1.2" />
        </g>
      </defs>
      <rect x="-400" y="-240" width="1540" height="864" fill={url('stone')} />
      <path d="M-400 25H1140M-400 367H1140" stroke="#8ab2b9" strokeWidth="4" opacity=".5" />
      <path d="M-400 29H1140M-400 371H1140" stroke="#f9ffff" strokeWidth="3" opacity=".7" />
      <g transform="translate(88 230) rotate(-12)">
        <rect x="-65" y="-135" width="126" height="238" rx="8" fill="#69898a" opacity=".25" />
        <rect x="-69" y="-140" width="126" height="238" rx="8" fill="#eff9f6" />
        <path d="M-59-140V98M-54-140V98" stroke="#8ebac1" strokeWidth="2" />
        <g transform="translate(0 -68)">
          <ellipse cy="17" rx="38" ry="35" fill="#5a7374" opacity=".3" />
          <rect x="-36" y="-32" width="72" height="76" rx="31" fill="#713916" />
          <ellipse rx="35" ry="32" fill="#bc7025" stroke="#94521b" strokeWidth="3" />
          <ellipse cy="-8" rx="22" ry="20" fill="#2d5457" />
          <ellipse cy="-14" rx="22" ry="19" fill="#47727a" stroke="#b2d0d3" strokeWidth="2" />
          <path
            d="M-30 0Q-29 12-20 16"
            stroke="#ffe39b"
            strokeWidth="4"
            fill="none"
            strokeLinecap="round"
          />
        </g>
        <g transform="translate(-2 38)">
          <ellipse cy="7" rx="38" ry="33" fill="#a5cbce" stroke="#668f99" strokeWidth="2" />
          <ellipse cy="-5" rx="34" ry="28" fill="#73b8cf" stroke="white" strokeWidth="2" />
          <path d="M-39-22V8M39-22V8" stroke="#64929d" strokeWidth="3" />
          <ellipse
            cy="-23"
            rx="39"
            ry="33"
            fill="#e9ffff"
            fillOpacity=".28"
            stroke="white"
            strokeWidth="4"
          />
          <path d="M-27-4V13M-20 6h10M-20 0h5M-20-6h10" stroke="#fff" strokeWidth="2" />
        </g>
      </g>
      <ellipse cx={centerX + 8} cy="216" rx="196" ry="162" fill="#446967" opacity=".23" />
      <ellipse
        cx={centerX}
        cy="207"
        rx="190"
        ry={190 * sin}
        fill={url('glass')}
        stroke="#608f99"
        strokeWidth="3"
      />
      <ellipse
        cx={centerX}
        cy={top}
        rx="190"
        ry={190 * sin}
        fill="#f0ffff"
        fillOpacity=".44"
        stroke="#65909d"
        strokeWidth="6"
      />
      <ellipse
        cx={centerX}
        cy={ground}
        rx="179"
        ry={179 * sin}
        fill={url('soil')}
        stroke="#513325"
        strokeWidth="4"
      />
      <ellipse cx={centerX} cy={ground} rx="179" ry={179 * sin} fill={url('crumbs')} />
      <ellipse
        cx={centerX}
        cy={ground}
        rx="179"
        ry={179 * sin}
        fill="#251b1a"
        opacity={frame.moisture * 0.27}
      />
      {SEEDS.map(seed => {
        const sprouted = seed.rank < frame.sprouts;
        return (
          <g
            key={seed.id}
            data-seed={seed.id}
            data-sprouted={sprouted}
            transform={`translate(${centerX + seed.x} ${projectY(24, seed.z)})`}
          >
            <use href={'#' + key + '-seed'} transform={`rotate(${(seed.angle * 180) / Math.PI})`} />
            {sprouted && <use href={'#' + key + '-sprout'} />}
          </g>
        );
      })}
      <ellipse
        cx={centerX}
        cy={top}
        rx="190"
        ry={190 * sin}
        fill="none"
        stroke="#f4ffff"
        strokeWidth="3.4"
      />
      <path
        d="M178 190Q178 236 213 277M508 286Q548 250 552 199"
        fill="none"
        stroke="white"
        strokeWidth="5"
        opacity=".76"
        strokeLinecap="round"
      />
      {frame.ripple > 0 && frame.ripple < 1 && (
        <ellipse
          cx={centerX + 20}
          cy={projectY(23, 23)}
          rx={39 * frame.ripple}
          ry={31 * frame.ripple}
          fill="none"
          stroke="#e0fcff"
          strokeWidth="3"
          opacity={1 - frame.ripple}
        />
      )}
      <g transform={`translate(${centerX + frame.x} ${projectY(frame.y, frame.z)}) rotate(-45)`}>
        <path
          d="M0-3L25-5 42-11H123V11H42L25 5 0 3Z"
          fill={url('glass')}
          stroke="#527f91"
          strokeWidth="2"
        />
        <path d="M1-1L28-3 43-7H92V7H43L28 3 1 1Z" fill="#3eaeca" />
        <path d="M41-5H111" stroke="#f9ffff" strokeWidth="3" strokeLinecap="round" />
        {[50, 60, 70, 80, 90, 100].map(x => (
          <path key={x} d={`M${x} 9v${x % 20 ? -5 : -9}`} stroke="#345c6e" strokeWidth="2" />
        ))}
        <rect x="119" y="-15" width="14" height="30" rx="3" fill="#4e7078" />
        <rect x="131" y="-18" width="8" height="36" rx="4" fill="#963931" />
        <ellipse cx="163" rx="32" ry={20 - frame.squeeze * 7} fill={url('bulb')} />
      </g>
      {frame.dropSize > 0 && (
        <g
          transform={`translate(${centerX + frame.x} ${projectY(frame.dropY, frame.z)}) scale(${frame.dropSize})`}
        >
          <path
            d="M0-11C-3-6-13 7 0 9C13 7 3-6 0-11"
            fill="#37b2d1"
            stroke="#e9feff"
            strokeWidth="2"
          />
          <ellipse cx="-2" cy="2" rx="1.5" ry="3" fill="white" />
        </g>
      )}
    </svg>
  );
}

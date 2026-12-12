const paths = {
  drop: 'M12 2C10 6 5 10 5 15a7 7 0 0 0 14 0C19 10 14 6 12 2ZM9 15q0 2 2 3',
  temp: 'M10 13V5a3 3 0 0 1 6 0v8a5 5 0 1 1-6 0ZM13 8v9m6-11h2m-2 4h1',
  flat: 'M5 4h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V6q0-2 2-2Z M7 8h10M7 12h5M7 16h3',
  cube: 'M12 2 3 7v10l9 5 9-5V7ZM3 7l9 5 9-5M12 12v10',
  zoom: 'M17 17l5 5M19 11a8 8 0 1 1-16 0 8 8 0 1 1 16 0ZM7 11h8M11 7v8',
  redo: 'M3 5v6h6M3 11a9 9 0 1 1 2 7',
  front: 'M3 8V4h4m10 0h4v4M3 16v4h4m10 0h4v-4M7 8h10v8H7z',
  compare: 'M4 7h16l-4-4m4 14H4l4 4',
  time: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 7v5l3 2',
  date: 'M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2ZM8 3v4m8-4v4M3 10h18M8 15h2m4 0h2',
  back: 'M10 5l-7 7 7 7M3 12h18',
  next: 'M9 5l7 7-7 7',
  prev: 'M15 5l-7 7 7 7',
  minus: 'M5 12h14',
  plus: 'M5 12h14M12 5v14',
  guide: 'M5 5h14v16H5zM9 3h6v4H9zM9 12h6m-6 4h4',
  play: 'M7 4v16l13-8z',
  replay: 'M4 4v6h6M4 10a9 9 0 1 1 1 7M11 9l5 3-5 3z',
  check: 'M5 12l4 4 10-10',
  hand: 'M7 13V5a1.6 1.6 0 0 1 3.2 0v6-8a1.6 1.6 0 0 1 3.2 0v8-6a1.6 1.6 0 0 1 3.2 0v7-4a1.6 1.6 0 0 1 3.2 0v7q0 7-7 7-4 0-6-3l-4-6q-1-4 2-2l2 2Z',
};
export function Icon({ name, size = 20 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={name === 'play' ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[name]} />
    </svg>
  );
}
export function Emblem() {
  return (
    <svg className="emblem" viewBox="0 0 80 80" aria-hidden="true">
      <defs>
        <linearGradient id="gold" x2=".2" y2="1">
          <stop stopColor="#fff29c" />
          <stop offset=".52" stopColor="#ffca32" />
          <stop offset="1" stopColor="#f59718" />
        </linearGradient>
      </defs>
      <circle cx="40" cy="41" r="36" fill="#e2f0ff" />
      <path
        d="M63 8v12m-6-6h12M10 36v7m-4-3.5h8"
        stroke="#478fde"
        strokeWidth="3.6"
        strokeLinecap="round"
      />
      {BANANA ? (
        <g stroke="#885423" strokeWidth="2.1" strokeLinejoin="round">
          <path d="M24 16l7-3 3 8C64 23 67 53 60 61q-5-24-29-31Z" fill="url(#gold)" />
          <path d="m24 16 7-3 2 10C55 33 51 63 16 66Q9 65 13 61 41 48 25 26Z" fill="url(#gold)" />
          <path d="m23 14 8-3 2 6-8 3Z" fill="#92b840" />
          <path
            d="M32 29Q50 48 23 60"
            fill="none"
            stroke="#fff5bd"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          <path d="M16 59l3 6-6 1-2-4z" fill="#68402c" />
        </g>
      ) : (
        <g stroke="#93521d" strokeWidth="2" strokeLinejoin="round">
          <path d="M19 29h33l1 7q5 4 5 9v16q-1 6-8 6H22q-8 0-8-8V45q0-5 5-9Z" fill="#ffefba" />
          <path d="M15 42q8-5 20-1t22 0v19q0 6-7 6H22q-7 0-7-6Z" fill="url(#gold)" />
          <rect x="16" y="23" width="39" height="10" rx="4" fill="#dc8a38" />
          <path d="M23 26h25m-27 20v12" stroke="#fff4c3" strokeLinecap="round" strokeWidth="3" />
          <path d="M36 44l8 5v9l-8 5-8-5v-9z" fill="#fff5c7" />
          <g transform="rotate(30 60 37)">
            <rect x="57" y="6" width="6" height="31" rx="3" fill="#d9964c" />
            {[28, 34, 40].map(y => (
              <rect key={y} x="50" y={y} rx="3" width="20" height="6" fill="#ffbb48" />
            ))}
          </g>
          <path d="M54 49q6 8 0 9-6 0 0-9" fill="#ec8112" />
        </g>
      )}
    </svg>
  );
}

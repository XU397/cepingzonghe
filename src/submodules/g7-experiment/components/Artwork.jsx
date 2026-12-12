import s from '../styles/Inquiry.module.css';

export function Steamer() {
  return (
    <svg
      className={s.steamer}
      role="img"
      aria-label="竹蒸笼里新出锅的白面馒头"
      viewBox="0 0 540 458"
    >
      <defs>
        <linearGradient id="wood">
          <stop stopColor="#b86229" />
          <stop offset=".13" stopColor="#e39847" />
          <stop offset=".38" stopColor="#f5c073" />
          <stop offset=".7" stopColor="#efad57" />
          <stop offset="1" stopColor="#b85f24" />
        </linearGradient>
        <radialGradient id="flour" cx=".34" cy=".22" r=".79">
          <stop stopColor="#fff" />
          <stop offset=".59" stopColor="#fffcf3" />
          <stop offset=".84" stopColor="#fcebd1" />
          <stop offset="1" stopColor="#e5ba89" />
        </radialGradient>
        <linearGradient id="rim" x2="0" y2="1">
          <stop stopColor="#ffedb3" />
          <stop offset="1" stopColor="#e49c53" />
        </linearGradient>
        <pattern
          id="linen"
          width="23"
          height="23"
          patternUnits="userSpaceOnUse"
          patternTransform="skewX(-28) scale(1.5 .8)"
        >
          <rect width="23" height="23" fill="#f8ffff" />
          <path d="M0 6h23M6 0v23" stroke="#7eb4df" strokeWidth="9" opacity=".55" />
        </pattern>
        <g id="roll">
          <ellipse rx="89" ry="34" cy="15" fill="#733815" opacity=".21" />
          <path
            d="M-85 -2C-85 -56 -54 -91 4 -91S86 -50 86 -3Q85 36 2 36T-85 -2"
            fill="url(#flour)"
            stroke="#d69763"
            strokeWidth="2.2"
          />
          <path
            d="M-58 -40Q-44 -69 -10 -73"
            fill="none"
            stroke="white"
            strokeWidth="9"
            strokeLinecap="round"
          />
          <path
            d="M61 2l4 -5m-17 7l4 1m-106 -3l4 2m30 -66l3 -1"
            stroke="#dbb48c"
            strokeWidth="3"
            strokeLinecap="round"
          />
        </g>
        <g id="ear" stroke="#b37624" strokeWidth="2.4" fill="#ffcc56" strokeLinejoin="round">
          <path d="M0 80V-45" />
          <path d="M0 -33q-18 -20 0 -42q16 19 0 42Z" />
          {[0, 1, 2, 3].map(i => (
            <path
              key={i}
              transform={'translate(0 ' + i * 18 + ')'}
              d="M0 -15q-25 -5 -24 -32Q0 -38 0 -15q25 -5 24 -32Q0 -40 0 -15Z"
            />
          ))}
        </g>
      </defs>
      <circle cx="264" cy="220" r="196" fill="#cce7ff" />
      <circle
        cx="264"
        cy="220"
        r="211"
        fill="none"
        stroke="#7ab8ee"
        strokeWidth="1.7"
        strokeDasharray="5 8"
      />
      <ellipse cx="270" cy="370" rx="243" ry="40" fill="#244971" opacity=".11" />
      <path
        d="M15 350L239 270 509 353 330 443Z"
        fill="url(#linen)"
        stroke="#95badb"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <use href="#ear" transform="translate(457 267) rotate(26)" />
      <use href="#ear" transform="translate(421 250) rotate(6)" />
      <ellipse cx="257" cy="351" rx="187" ry="39" fill="#874a25" opacity=".15" />
      <ellipse
        cx="256"
        cy="229"
        rx="184"
        ry="89"
        fill="url(#rim)"
        stroke="#995829"
        strokeWidth="3"
      />
      <ellipse cx="256" cy="230" rx="169" ry="76" fill="#9e5828" stroke="#b97231" strokeWidth="4" />
      <use href="#roll" transform="translate(193 203) scale(.88) rotate(-5)" />
      <use href="#roll" transform="translate(325 203) scale(.84) rotate(6)" />
      <use href="#roll" transform="translate(339 256) scale(.98)" />
      <use href="#roll" transform="translate(181 261) scale(1.02)" />
      <g fill="url(#wood)" stroke="#9e5723" strokeWidth="3.2">
        <path d="M72 226C74 327 434 332 440 226V321C432 425 79 421 72 321Z" />
        <path d="M68 218C74 327 437 327 444 218V241C434 344 74 344 68 241Z" />
        <path d="M70 306C80 403 427 412 442 306V326C428 426 83 419 70 326Z" />
      </g>
      <path
        d="M70 216C84 316 425 319 442 216M78 310C100 394 411 398 436 310"
        stroke="#ffe29e"
        strokeWidth="6"
        fill="none"
        strokeLinecap="round"
      />
      <g fill="none" stroke="#b06426" strokeWidth="2.5" opacity=".67" strokeLinecap="round">
        <path d="M81 270q17 45 122 53m-78 -7q42 24 128 22m33 11q91 -3 124 -33m-68 -1q60 -9 84 -38M93 300l7 11" />
        {[163, 174, 324, 335].map(x => (
          <path key={x} d={'M' + x + ' 309l0 20'} strokeWidth="5" />
        ))}
      </g>
      <path
        d="M214 99C179 70 246 57 218 24M269 116C229 79 304 63 266 17M323 98C296 75 351 60 327 36"
        fill="none"
        stroke="#fff"
        strokeWidth="13"
        strokeLinecap="round"
      />
      <g stroke="#438fcf" strokeWidth="5" strokeLinecap="round">
        <path d="M100 105v28M86 119h28M414 74v21M404 84h20" />
      </g>
      <circle cx="132" cy="79" r="7" fill="#e5a548" />
      <circle cx="460" cy="133" r="10" fill="#ffc165" />
    </svg>
  );
}

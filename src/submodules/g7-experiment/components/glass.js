// 正面刻度每 10 mL 一小格。量筒内壁 0 到 250 的距离正好是 250 个坐标单位。
const gradient = (id, colors, vertical = false) =>
  '<linearGradient id="' +
  id +
  '" ' +
  (vertical ? 'x2="0%" y2="100%"' : '') +
  '>' +
  colors
    .split(' ')
    .map(s => {
      const [at, c, o] = s.split(':');
      return '<stop offset="' + at + '%" stop-color="#' + c + '" stop-opacity="' + (o || 1) + '"/>';
    })
    .join('') +
  '</linearGradient>';

export function glass(i, prefix) {
  const key = prefix + 'unit' + i + '-';
  const g = (id, colors, y) => gradient(key + id, colors, y);
  const p = t => 'url(#' + key + t + ')';
  const oval = (y, rx, ry, fill, more = '') =>
    '<ellipse cx="104" cy="' +
    y +
    '" rx="' +
    rx +
    '" ry="' +
    ry +
    '" fill="' +
    fill +
    '" ' +
    more +
    '/>';
  const defs =
    g(
      'tube',
      '0:6dabbf:.62 4:93c9d9:.5 9:ffffff:.94 14:effbff:.56 32:ffffff:.62 62:eefbff:.28 84:b1dce6:.3 92:ffffff:.95 97:8fc0d0:.5 100:6394ab:.7'
    ) +
    g('edge', '0:6e9caf 8:e3f6ff 21:ffffff 56:daeff6 85:a7cedf 92:f4ffff 100:85b7c9') +
    g('bread', '0:c4b8a7 9:e0d6c6 23:eee6d8 50:faf5eb 73:f5eee1 91:e2d8c9 100:c4b9ab') +
    g('surface', '0:fffdf8 42:fbf6ed 80:f2ebdf 100:e8dfd0', true) +
    g('tint', '0:fffdf6:0 63:c5b7a3:.06 88:9c8e80:.12 100:897c6d:.3', true) +
    g('foot', '0:0c6773 6:19838a 14:2b9b9b 31:2cb4ac 66:1b999b 90:127381 100:105f70') +
    g('base', '0:87adb9 8:c5e2eb 22:f6ffff 59:e7f7fa 91:b3d4dc 100:7a9eb0') +
    g('shine', '0:ffffff:.8 100:ffffff:0', true);
  let graduations = '';
  for (let v = 0; v <= 250; v += 10) {
    const y = 284 - v;
    const big = v % 50 === 0;
    graduations +=
      '<path d="M49 ' +
      y +
      'h' +
      (big ? 24 : 12) +
      '" stroke="' +
      (big ? '#30576c' : '#53758a') +
      '" stroke-width="' +
      (big ? 2.1 : 1.3) +
      '" stroke-linecap="round"/>';
    if (big)
      graduations +=
        '<text x="40" y="' +
        (y + 5.4) +
        '" text-anchor="end" font-size="16" font-weight="600" fill="#3b6173">' +
        v +
        '</text>';
  }
  // 所有量筒共用相同的质感密度，避免纹理给出额外实验提示。
  let seed = 1973 + i * 3;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  let texture = '';
  for (let j = 0; j < 92; j++) {
    const x = 53 + rnd() * 102,
      y = 157 + rnd() * 130,
      r = 0.52 + Math.pow(rnd(), 2) * 2.65;
    texture +=
      '<circle cx="' +
      x.toFixed(1) +
      '" cy="' +
      y.toFixed(1) +
      '" r="' +
      r.toFixed(1) +
      '" fill="#fffdf7" opacity=".68"/><circle cx="' +
      x.toFixed(1) +
      '" cy="' +
      (y - 0.65).toFixed(1) +
      '" r="' +
      r.toFixed(1) +
      '" fill="#91816b" opacity="' +
      (rnd() * 0.16 + 0.16).toFixed(2) +
      '"/>';
  }
  return `<svg viewBox="0 0 208 340" preserveAspectRatio="xMidYMid meet" font-family="Arial,sans-serif">
  <defs>${defs}<clipPath id="${key}cut"><path data-top="${i}"/></clipPath>
    <radialGradient id="${key}shadow"><stop stop-color="#284e64" stop-opacity=".33"/><stop offset="1" stop-color="#315165" stop-opacity="0"/></radialGradient>
  </defs>
  ${oval(324, 103, 15, p('shadow'))}
  <path d="M28 310L28 318C28 333 180 333 180 318L180 310Z" fill="${p('foot')}" stroke="#136576" stroke-width="1.4"/>
  ${oval(310, 76, 11, '#76d5cb', 'stroke="#338d95" stroke-width="1.5"')}
  <path d="M35 301V310C35 324 173 324 173 310V301Z" fill="${p('base')}" stroke="#6399aa" stroke-width="1.3"/>
  ${oval(301, 69, 10, '#e6f6f8', 'stroke="#6da4b2" stroke-width="1.3"')}
  ${oval(299, 59, 8, '#91bec9')}
  <path d="M46 18V286Q46 301 58 302Q104 309 150 302Q162 301 162 286V18Z" fill="${p('tube')}" stroke="#548da6" stroke-width="1.7"/>
  ${oval(285, 54, 6, '#d3eaf2', 'stroke="#99becb" stroke-width="1.2"')}
  <g clip-path="url(#${key}cut)">
    <rect x="51" y="147" width="106" height="148" fill="${p('bread')}"/>
    <rect x="51" y="147" width="106" height="148" fill="${p('tint')}"/>
    ${texture}
    <g data-surface="${i}">
      <path d="M50 11Q55 2 78 1.2Q113 -1.5 140 1.8Q155 4 158 11Q151 18 104 17Q56 18 50 11" fill="${p('surface')}"/>
      <path d="M61 6Q97 -.4 137 4.4" stroke="#fffefa" stroke-width="2.1" fill="none" stroke-linecap="round"/>
      <ellipse cx="89" cy="8" rx="2.8" ry="1.2" fill="#cdbfac"/><ellipse cx="112" cy="6" rx="2.4" ry="1" fill="#d9cdbd"/><ellipse cx="121" cy="9" rx="1.6" ry=".7" fill="#c9bba8"/>
    </g>
  </g>
  <path data-outline="${i}" fill="none" stroke="#9b8d7a" stroke-width="1.25"/>
  <path d="M49 24V285Q49 292 55 294Q104 301 153 294Q159 292 159 285V24" fill="none" stroke="#85b6c7" stroke-width="1.9"/>
  <path d="M61 24V280M150 29V277" stroke="white" stroke-width="5.3" stroke-linecap="round" opacity=".46"/>
  <rect x="131" y="29" width="8" height="199" fill="${p('shine')}" rx="4"/>
  <path d="M47 25C50 29 140 30 162 23L169 16L169 11Q100 21 40 12V17L47 25Z" fill="${p('edge')}" stroke="#568fa6" stroke-width="1.4"/>
  ${oval(12, 64.5, 8.5, '#edfafd', 'stroke="#508ba5" stroke-width="1.7"')}
  ${oval(12, 56, 5.1, '#c4e2ed', 'stroke="#83b4c7" stroke-width="1.1"')}
  <path d="M59 15Q112 20 151 14" stroke="#fff" stroke-width="2.5" fill="none"/>
  ${graduations}
  <text x="105" y="50" font-size="14" font-weight="600" fill="#53788b" text-anchor="middle">mL</text>
  <path d="M45 322Q76 328 130 326" stroke="#8af3e0" fill="none" stroke-width="1" opacity=".45"/>
  <path data-guide d="M46 0H162" stroke="#057b78" stroke-width="2.6" stroke-dasharray="6 4"/>
  </svg>`;
}

export function updateGlass(svg, vol) {
  const y = 284 - vol;
  const bread =
    'M51 ' +
    (y + 11) +
    ' C53 ' +
    (y + 4) +
    ' 68 ' +
    (y + 1.8) +
    ' 80 ' +
    (y + 1) +
    ' Q106 ' +
    (y - 1) +
    ' 131 ' +
    (y + 1.8) +
    ' Q155 ' +
    (y + 4) +
    ' 157 ' +
    (y + 11) +
    ' V283 Q157 292 104 292 Q51 292 51 283Z';
  svg.querySelector('[data-top]').setAttribute('d', bread);
  svg.querySelector('[data-outline]').setAttribute('d', bread);
  svg.querySelector('[data-surface]').style.transform = 'translateY(' + y + 'px)';
}

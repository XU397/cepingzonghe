import React, { useState } from 'react';
import { TEMPERATURES, VOLUME_DATA } from '@bun/models/bunFermentationModel';
const hours = Array.from({ length: 8 }, (_, i) => i + 1);
const times = Array.from({ length: 15 }, (_, i) => 1 + i * 0.5);
const ticks = [65, 70, 80, 90, 95, 105, 110, 120, 130];
const color = ['#2d71cb', '#8057cb', '#0c899d', '#c37802', '#d64c38'];
const markers = [
  'M-4 0a4 4 0 1 0 8 0a4 4 0 1 0 -8 0',
  'M-4 -4H4V4H-4Z',
  'M0 -5L5 4H-5Z',
  'M0 -5L5 0L0 5L-5 0Z',
  'M0 -5V5M-5 0H5',
];
const x = h => 53 + 72 * (h - 1),
  y = v => 328 - (v - 65) * 4.25;
function Chart({ title }) {
  const [pick, choose] = useState(-1),
    [point, show] = useState(null);
  return (
    <div className="paper plot">
      <h2>{title}</h2>
      <div className="legend">
        {TEMPERATURES.map((t, i) => (
          <button
            key={t}
            onClick={() => {
              show(null);
              choose(pick === i ? -1 : i);
            }}
            aria-pressed={pick === i}
            style={{ '--series': color[i] }}
          >
            <svg width="20" height="20" viewBox="0 0 20 20">
              <path
                d={markers[i]}
                transform="translate(10 10)"
                stroke={color[i]}
                fill={color[i]}
                strokeWidth="2"
              />
            </svg>
            {t}°C
          </button>
        ))}
      </div>
      <svg
        viewBox="0 0 590 384"
        aria-label="各温度下的发酵时间与面团体积折线图"
        className="graph"
        onPointerLeave={() => show(null)}
      >
        <text x="9" y="23">
          面团体积（mL）
        </text>
        {ticks.map(v => (
          <g key={v} transform={'translate(0 ' + y(v) + ')'}>
            <line
              x1="53"
              x2="560"
              stroke={v === 105 ? '#44786f' : '#dce9ee'}
              strokeWidth={v === 105 ? 1.6 : 1}
              strokeDasharray={v === 105 ? '5 4' : undefined}
            />
            <text x="42" y="5" textAnchor="end" fontWeight={v === 105 ? 700 : 400}>
              {v}
            </text>
          </g>
        ))}
        <path d="M53 44V328H563" stroke="#7f99a6" strokeWidth="1.6" fill="none" />
        {hours.map(h => (
          <text x={x(h)} y="350" textAnchor="middle" key={h}>
            {h}
          </text>
        ))}
        <text x="310" y="379" textAnchor="middle">
          发酵时间（小时）
        </text>
        {TEMPERATURES.map((t, i) => {
          const dim = pick >= 0 && pick !== i;
          return (
            <g
              key={t}
              stroke={color[i]}
              strokeWidth="2.5"
              fill="none"
              opacity={dim ? 0.12 : 1}
              pointerEvents={dim ? 'none' : 'auto'}
            >
              <polyline points={hours.map(h => x(h) + ',' + y(VOLUME_DATA[h][t])).join(' ')} />
              {hours.map(h => {
                const v = VOLUME_DATA[h][t],
                  label = t + '°C · ' + h + ' 小时 · ' + v + ' mL';
                const inspect = () => show({ label, x: x(h), y: y(v) });
                return (
                  <g
                    key={h}
                    transform={'translate(' + x(h) + ' ' + y(v) + ')'}
                    tabIndex={dim ? -1 : 0}
                    aria-label={label}
                    role="img"
                    onPointerEnter={inspect}
                    onFocus={inspect}
                    onBlur={() => show(null)}
                    onClick={inspect}
                  >
                    <path d={markers[i]} fill="white" />
                    <circle r="9" fill="transparent" stroke="none" />
                  </g>
                );
              })}
            </g>
          );
        })}
        {point && (
          <g
            pointerEvents="none"
            transform={
              'translate(' + Math.min(368, Math.max(20, point.x - 102)) + ' ' + (point.y - 47) + ')'
            }
          >
            <rect width="208" height="33" rx="8" fill="#143c51" />
            <text x="104" y="22" fill="white" textAnchor="middle">
              {point.label}
            </text>
          </g>
        )}
      </svg>
      <p className="note">点温度可突出一条曲线，再点一次显示全部。</p>
    </div>
  );
}
let uid = 0;
export default function Plan({ items, a, set, Field }) {
  const rows = a.rows;
  const patch = (index, field, value) =>
    set({ rows: rows.map((r, i) => (i === index ? { ...r, [field]: value } : r)) });
  function add() {
    const id = ++uid;
    set({ rows: [...rows, { id, temp: 20, time: 1, best: false }] });
    requestAnimationFrame(() => document.getElementById('temp' + id)?.focus());
  }
  return (
    <>
      <p className="goal">
        面团从 <b>70 mL</b> 发到原来的 <b>1.5 倍</b>{' '}
        时，蒸出的馒头口感最佳。找出所有符合条件的温度和时间组合，点亮你推荐的方案并说明理由。
      </p>
      <div className="split final">
        <Chart title={items[1].content.title} />
        <div className="paper plan">
          <div className="line">
            <h2>我的方案</h2>
            <button className="add" onClick={add}>
              ＋ 添加方案
            </button>
          </div>
          <div className="rows">
            <table>
              <thead>
                <tr>
                  {['推荐', '温度', '时间', '操作'].map(v => (
                    <th key={v}>{v}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map(({ id, temp, time, best }, i) => (
                  <tr key={id} className={best ? 'best' : ''}>
                    <td>
                      <button
                        aria-label={'推荐方案 ' + (i + 1)}
                        aria-pressed={best}
                        onClick={() => set({ rows: rows.map((r, k) => ({ ...r, best: i === k })) })}
                      >
                        <svg
                          width="26"
                          height="28"
                          viewBox="0 0 26 30"
                          stroke="currentColor"
                          fill={best ? '#ffcf4a' : 'none'}
                          strokeWidth="2"
                          strokeLinecap="round"
                        >
                          <path d="M9 21c0-6-5-5-5-11a9 9 0 0 1 18 0c0 6-5 5-5 11ZM10 25h6m-5 3h4M13 20v-7l-3-3m3 3l3-3" />
                        </svg>
                      </button>
                    </td>
                    <td>
                      <select
                        id={'temp' + id}
                        aria-label={'方案 ' + (i + 1) + ' 温度'}
                        value={temp}
                        onChange={e => patch(i, 'temp', +e.target.value)}
                      >
                        {TEMPERATURES.map(t => (
                          <option value={t} key={t}>
                            {t}°C
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <select
                        aria-label={'方案 ' + (i + 1) + ' 时间'}
                        value={time}
                        onChange={e => patch(i, 'time', +e.target.value)}
                      >
                        {times.map(t => (
                          <option value={t} key={t}>
                            {t} 小时
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <button
                        aria-label={'删除方案 ' + (i + 1)}
                        onClick={() => set({ rows: rows.filter(r => r.id !== id) })}
                      >
                        删除
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!rows.length && <p className="empty">每行记录一组温度和时间。</p>}
          </div>
          <Field
            label="推荐理由"
            value={a.reason}
            onChange={reason => set({ reason })}
            tip="为什么推荐这个方案？"
            rows={3}
          />
        </div>
      </div>
    </>
  );
}

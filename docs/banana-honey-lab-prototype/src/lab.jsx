import React, { useEffect, useLayoutEffect, useState, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { Icon, Emblem } from './icons';
import { Fruit, Glass } from './vectors';
import { createStudio } from './studio';
import { fallProgress, surfaceProgress } from './profile';

const { rows, settings, questions, initialValue } = LAB_DATA;
const groups = rows[initialValue];
const param = BANANA ? '储存天数' : '恒温箱温度';
const runTitle = BANANA ? '开始实验' : '计时开始';
const steps = BANANA
  ? [
      '选取海南和菲律宾的香蕉各 3 根，成熟度相近，表皮完好。',
      '每根香蕉单独放一个恒温箱。每个产地的 3 根分别放在 2℃、10℃ 和 18℃ 下。',
      '每隔 3 天拍照，比较黑变比例，也就是变黑的部分占整个果皮的百分比。',
    ]
  : [
      '取含水量为 15%、17%、19%、21% 的蜂蜜各 200 mL，分别装入 4 个量筒。',
      '把 4 个量筒放入同一个恒温箱，设置温度。',
      '筒口的夹子同时松开，比较相同的小钢球落到筒底各用了多少秒。',
    ];
const names = groups.map(g =>
  BANANA ? g.origin + '香蕉 ' + g.temperature : '含水量 ' + g.water + '%'
);
const duration = value => (BANANA ? value : Math.max(...rows[value].map(r => r.seconds)));
const format = n => n.toFixed(1);
const percent = f => Math.round(f * 100) + '%';
function Intro({ question, setQuestion, answers, answer }) {
  const q = questions[question - 1];
  return (
    <aside className="card info">
      <div className="sectionTabs">
        {['实验说明', '实验问题'].map((text, i) => (
          <button
            type="button"
            key={text}
            aria-pressed={i === Number(!!q)}
            onClick={() => setQuestion(i)}
          >
            {text}
          </button>
        ))}
      </div>
      {q ? (
        <div className="quiz">
          <div className="questionNav">
            {questions.map((_, i) => (
              <button key={i} aria-pressed={question === i + 1} onClick={() => setQuestion(i + 1)}>
                问题 {i + 1}
              </button>
            ))}
          </div>
          <h2>{q.body}</h2>
          <div className="answers">
            {q.choices.map((label, i) => (
              <label key={label}>
                <input
                  name="choice"
                  type="radio"
                  checked={answers[question] === i}
                  onChange={() => answer({ ...answers, [question]: i })}
                />
                {label}
              </label>
            ))}
          </div>
        </div>
      ) : (
        <div className="instructions">
          <h2>实验步骤</h2>
          <ol>
            {steps.map((text, i) => (
              <li key={text}>
                <b>{i + 1}</b>
                <span>{text}</span>
              </li>
            ))}
          </ol>
          <div className="guide">
            <h2>怎样操作</h2>
            <div>
              <div className="example">
                <span className="gold">
                  <Icon name="minus" size={17} />
                </span>
                <span className="gold">
                  <Icon name="plus" size={17} />
                </span>
              </div>
              {BANANA ? '每次调整 3 天' : '每次调整 5℃'}
            </div>
            <div>
              <div className="example">
                <span className="primary">
                  <Icon name="play" size={13} />
                  {runTitle}
                </span>
              </div>
              {BANANA ? '观察果皮变化' : '观察钢球下落'}
            </div>
            <div>
              <div className="example">
                <span className="reset">
                  <Icon name="redo" size={15} />
                  重置
                </span>
              </div>
              {BANANA ? '回到第 0 天' : '重新夹住钢球'}
            </div>
          </div>
        </div>
      )}
    </aside>
  );
}
function Samples({ frame, mode, focus, zoom, angle, onFail, rotate }) {
  const area = useRef(null),
    canvas = useRef(null),
    engine = useRef(null),
    drag = useRef(null);
  const stereo = mode === 3,
    all = focus < 0;
  useLayoutEffect(() => {
    if (!stereo) return;
    let mounted = true;
    try {
      const fail = () => {
        if (mounted) onFail();
      };
      engine.current = createStudio(canvas.current, area.current, fail);
      return () => {
        mounted = false;
        engine.current?.dispose();
        engine.current = null;
      };
    } catch {
      onFail();
    }
  }, [stereo]);
  useLayoutEffect(() => {
    try {
      engine.current?.draw(frame, angle);
    } catch {
      onFail();
    }
  }, [frame, angle, focus]);
  function begin(e) {
    if (e.button !== 0) return;
    drag.current = { x: e.clientX, y: e.clientY, angle, turned: false };
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function move(e) {
    const d = drag.current;
    if (!d || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const dx = e.clientX - d.x,
      dy = e.clientY - d.y;
    if (Math.hypot(dx, dy) < 5 && !d.turned) return;
    d.turned = true;
    if (stereo)
      rotate([d.angle[0] + dx * 0.012, Math.min(0.92, Math.max(-0.22, d.angle[1] + dy * 0.009))]);
  }
  function key(e) {
    if (!stereo) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      rotate([angle[0] + (e.key === 'ArrowRight' ? 1 : -1) * 0.18, angle[1]]);
    }
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      rotate([
        angle[0],
        Math.min(0.92, Math.max(-0.22, angle[1] + (e.key === 'ArrowUp' ? 1 : -1) * 0.12)),
      ]);
    }
  }
  return (
    <div
      ref={area}
      className={'gallery ' + (all ? '' : 'detail')}
      data-view={stereo ? '3d' : 'svg'}
    >
      {BANANA && all && (
        <>
          <div className="corner">产地</div>
          {groups.slice(0, 3).map((g, i) => (
            <div className={'temp t' + i} key={i}>
              <span>
                <Icon name="temp" />
                {g.temperature}
              </span>
            </div>
          ))}
          {[0, 1].map(i => (
            <div key={i} className="origin" style={{ gridRow: i + 2, gridColumn: 1 }}>
              {groups[i * 3].origin}
            </div>
          ))}
        </>
      )}
      {groups.map((g, i) => {
        if (!all && focus !== i) return null;
        const readout = BANANA ? percent(frame.readings[i]) : format(frame.readings[i]);
        return (
          <button
            key={i}
            className="station"
            aria-label={
              (all ? '放大观察' : '查看全部，当前为') +
              names[i] +
              '，' +
              (BANANA
                ? '黑变比例 ' + readout
                : frame.busy
                  ? frame.values[i] === 1
                    ? '已到底'
                    : '下落中'
                  : readout + ' 秒')
            }
            onPointerDown={begin}
            onPointerMove={move}
            onKeyDown={key}
            onClick={e => {
              if (!e.detail || !drag.current?.turned) zoom(all ? i : -1);
              drag.current = null;
            }}
          >
            {(!BANANA || !all) && (
              <div className="topLabel">
                {BANANA ? (
                  <>
                    <Icon name="temp" />
                    {names[i]}
                  </>
                ) : (
                  <>
                    <Icon name="drop" />
                    含水量 <b>{g.water}%</b>
                  </>
                )}
              </div>
            )}
            <div data-index={i} className="model">
              <i className="shadow" />
              {!stereo &&
                (BANANA ? (
                  <Fruit index={i} value={frame.values[i]} />
                ) : (
                  <Glass index={i} value={frame.values[i]} detail={!all} />
                ))}
              <span className="magnifier">
                <Icon name={all ? 'zoom' : 'back'} size={17} />
              </span>
            </div>
            <div className="reading">
              {BANANA ? (
                <>
                  <span className="bar">
                    <i style={{ width: readout }} />
                  </span>
                  <output>{readout}</output>
                </>
              ) : frame.busy ? (
                <span className={'fall ' + (frame.values[i] === 1 ? 'landed' : '')}>
                  {frame.values[i] === 1 ? (
                    <>
                      <Icon name="check" size={18} />
                      已到底
                    </>
                  ) : (
                    '下落中'
                  )}
                </span>
              ) : (
                <>
                  <output>{readout}</output> 秒
                </>
              )}
            </div>
          </button>
        );
      })}
      {stereo && <canvas ref={canvas} aria-hidden="true" />}
    </div>
  );
}
const createFrame = (run, elapsed) => {
  const value = run?.value ?? initialValue;
  const busy = !!run && elapsed < run.duration;
  const time = busy ? elapsed : (run?.duration ?? 0);
  if (BANANA) {
    const day = Math.min(value, Math.floor(time / 3) * 3),
      end = Math.min(value, day + 3);
    const f = Math.max(0, Math.min(1, (time - day - 2.3) / 0.7));
    return {
      busy,
      time,
      day,
      value,
      readings: rows[day].map(r => r.browning),
      values: rows[day].map(
        (r, i) => r.browning + (rows[end][i].browning - r.browning) * f * f * (3 - 2 * f)
      ),
    };
  }
  return {
    busy,
    time,
    value,
    readings: rows[value].map(g => (run ? g.seconds : 0)),
    values: rows[value].map(g => fallProgress(time, g.seconds)),
  };
};
function Laboratory() {
  const [question, setQuestion] = useState(0),
    [answers, answer] = useState({});
  const [mode, setMode] = useState(location.hash === '#2d' ? 2 : 3);
  const [failed, failed3D] = useState(false),
    [focus, zoom] = useState(-1),
    [angle, rotate] = useState([0, 0]);
  const [value, setValue] = useState(initialValue);
  const [run, start] = useState(null),
    [elapsed, show] = useState(0);
  const [photo, review] = useState(null);
  const [reduced] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  const frame =
    photo === null
      ? createFrame(run, elapsed)
      : createFrame({ value: photo, duration: photo }, photo);
  const { busy } = frame;
  const index = settings.indexOf(value);
  const isLocked = busy && (!BANANA || elapsed < 1.2);
  const tilted = angle.some(a => Math.abs(a) > 0.001);
  function perform(replay = false) {
    const setting = replay ? run.value : value;
    review(null);
    show(0);
    start({ value: setting, duration: duration(setting), at: performance.now(), replay });
  }
  function restore() {
    review(null);
    start(null);
    show(0);
    zoom(-1);
    rotate([0, 0]);
    if (BANANA) setValue(initialValue);
  }
  useEffect(() => {
    if (!run || run.finished) return;
    let request,
      last = -100;
    const step = now => {
      const t = Math.max(0, (now - run.at) / (run.replay ? 4000 : 1000));
      if (t >= run.duration) {
        show(run.duration);
        return;
      }
      if (now - last >= 32) {
        last = now;
        show(t);
      }
      request = requestAnimationFrame(step);
    };
    request = requestAnimationFrame(step);
    return () => cancelAnimationFrame(request);
  }, [run]);
  useEffect(() => {
    const onKey = e => {
      if (e.key === 'Escape') {
        zoom(-1);
        rotate([0, 0]);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  const visibleFrame =
    reduced && busy && !run.replay
      ? {
          ...frame,
          values: frame.values.map((v, i) =>
            BANANA ? frame.readings[i] : v === 1 ? 1 : surfaceProgress
          ),
        }
      : frame;
  const setView = n => {
    setMode(n);
    rotate([0, 0]);
  };
  const canReview = BANANA && !busy && run?.value > 0 && focus < 0;
  const originLabel = mode === 3 ? '拖动旋转，点样品放大' : '点样品放大';
  return (
    <main className={BANANA ? 'banana' : 'honey'}>
      <header>
        <Emblem />
        <div className="title">
          <h1>{BANANA ? '香蕉变黑实验' : '蜂蜜黏度实验'}</h1>
          <p>
            {BANANA ? '储存温度和产地会怎样影响香蕉变黑？' : '温度和含水量会怎样影响蜂蜜黏度？'}
          </p>
        </div>
        <div className="preview">
          <div className="modes" aria-label="选择观察方式">
            {[2, 3].map(n => (
              <button
                key={n}
                onClick={() => setView(n)}
                aria-pressed={mode === n}
                aria-label={n === 3 ? '3D 立体' : '2D 平面'}
                disabled={n === 3 && failed}
              >
                <Icon name={n === 3 ? 'cube' : 'flat'} size={18} />
                {n}D {n === 3 ? '立体' : '平面'}
              </button>
            ))}
          </div>
          <a href={BANANA ? 'honey.html' : 'banana.html'}>
            <Icon name="compare" size={19} />
            {BANANA ? '蜂蜜黏度' : '香蕉变黑'}
          </a>
          {failed && (
            <span role="status" className="fallback">
              已自动使用 2D 视图
            </span>
          )}
        </div>
      </header>
      <div className={'workspace ' + (question ? 'solving' : '')}>
        <Intro {...{ question, setQuestion, answers, answer }} />
        <section className="card bench" aria-label="实验台">
          <div className="toolbar">
            <strong>
              <Icon name={BANANA ? 'date' : 'temp'} size={23} />
              {BANANA
                ? '第 ' + frame.day + (busy ? ' 天照片' : ' 天')
                : '恒温箱 ' + (run ? frame.value : value) + '℃'}
            </strong>
            {canReview ? (
              <div className="photos">
                <span>回看照片</span>
                {settings
                  .filter(day => day <= run.value)
                  .map(day => (
                    <button
                      key={day}
                      aria-label={'回看第 ' + day + ' 天'}
                      aria-pressed={frame.day === day}
                      onClick={() => review(day)}
                    >
                      {day} 天
                    </button>
                  ))}
              </div>
            ) : busy ? (
              <div className="progress">
                <span>
                  {BANANA
                    ? '储存进度 ' + format(frame.time) + ' / ' + frame.value + ' 天'
                    : (run.replay ? '¼ 倍速 · ' : '已用时 ') + format(frame.time) + ' 秒'}
                </span>
                <i>
                  <b style={{ width: percent(frame.time / run.duration) }} />
                </i>
              </div>
            ) : (
              <span className="hint">
                {BANANA && run && run.value === 0 && !value && focus < 0
                  ? '第 0 天是储存前，点 + 增加天数'
                  : focus < 0
                    ? (BANANA ? '黑变比例' : '落球时间') + ' · ' + originLabel
                    : '放大观察'}
              </span>
            )}
            <div className="tools">
              {mode === 3 && tilted && (
                <button onClick={() => rotate([0, 0])}>
                  <Icon name="front" size={18} />
                  回到正面
                </button>
              )}
              {focus >= 0 && (
                <>
                  <button
                    aria-label="上一个样品"
                    onClick={() => zoom((focus + groups.length - 1) % groups.length)}
                  >
                    <Icon name="prev" />
                  </button>
                  <button onClick={() => zoom(-1)}>查看全部</button>
                  <button aria-label="下一个样品" onClick={() => zoom((focus + 1) % groups.length)}>
                    <Icon name="next" />
                  </button>
                </>
              )}
              {!BANANA && run && !busy && (
                <button onClick={() => perform(true)}>
                  <Icon name="replay" size={18} />
                  慢放回看
                </button>
              )}
            </div>
          </div>
          <Samples
            frame={visibleFrame}
            {...{ mode, angle, rotate, focus, zoom }}
            onFail={() => {
              failed3D(true);
              setView(2);
            }}
          />
          <div className="controls">
            <button className="reset" onClick={restore} disabled={busy && !BANANA}>
              <Icon name="redo" />
              重置
            </button>
            <div className="stepper">
              <label>{param}</label>
              <div className="setting">
                <button
                  className="gold"
                  aria-label={'减少' + param}
                  disabled={isLocked || !index}
                  onClick={() => setValue(settings[index - 1])}
                >
                  <Icon name="minus" size={23} />
                </button>
                <output>
                  {value}
                  {BANANA ? ' 天' : '℃'}
                </output>
                <button
                  className="gold"
                  aria-label={'增加' + param}
                  disabled={isLocked || index === settings.length - 1}
                  onClick={() => setValue(settings[index + 1])}
                >
                  <Icon name="plus" size={23} />
                </button>
              </div>
            </div>
            {busy && run.replay ? (
              <button
                className="primary"
                onClick={() => {
                  show(run.duration);
                  start({ ...run, finished: true, replay: false });
                }}
              >
                结束回看
              </button>
            ) : (
              <button className="primary" disabled={isLocked} onClick={() => perform()}>
                <Icon name={isLocked ? 'time' : 'play'} />
                {isLocked ? (BANANA ? '储存中' : '计时中') : runTitle}
              </button>
            )}
          </div>
          <div className="sr" role="status">
            {!busy &&
              run &&
              groups
                .map(
                  (_, i) =>
                    names[i] +
                    ' ' +
                    (BANANA ? percent(frame.readings[i]) : format(frame.readings[i]) + '秒')
                )
                .join('，')}
          </div>
        </section>
      </div>
    </main>
  );
}
createRoot(document.getElementById('root')).render(<Laboratory />);

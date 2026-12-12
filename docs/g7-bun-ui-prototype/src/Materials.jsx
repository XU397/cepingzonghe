import { Fragment } from 'react';
import techniquesImage from '@/assets/images/P4-3.png';
import './materials.css';

const icons = [
  'M3 5q4-2 9 1 5-3 9-1v14q-4-2-9 1-5-3-9-1zM12 6v14',
  'M8 3h8M10 3v6L4 19q-1 2 2 2h12q3 0 2-2L14 9V3M7 14h10M11 17h.4',
  'M9 17q0-2-2-4a7 7 0 1 1 10 0q-2 2-2 4zM10 21h4M12 16v-4l-2-2m2 2 2-2',
  'M4 4h13a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H9l-5 4v-4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM7 8h7m-7 3h4M13 18h4l4 3v-9',
  'M5 4h14l3 15a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2zM7 9q5-4 10 0l-2 4H9zm5 4 2-4',
];
export function FileIcon({ kind }) {
  return (
    <svg
      aria-hidden="true"
      className="fileIcon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={icons[kind]} />
    </svg>
  );
}

const labels = ['面粉', '酵母粉', '水', '揉好的面团', '膨胀的面团', '蒸好的馒头'];
function Picture({ id }) {
  return (
    <span
      role="img"
      aria-label={labels[id]}
      className={'food food' + id}
      style={{ backgroundPosition: (id % 3) * 50 + '% ' + Math.floor(id / 3) * 50 + '%' }}
    />
  );
}

function Detail({ id }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 90 90" className="detail">
      <defs>
        <clipPath id={'lens' + id}>
          <circle cx="45" cy="45" r="40" />
        </clipPath>
      </defs>
      <circle cx="45" cy="45" r="42" fill="#fff3d9" stroke="#8cbbea" strokeWidth="3" />
      <g clipPath={'url(#lens' + id + ')'}>
        {id !== 2 && (
          <g stroke="#c08341" fill="none" strokeWidth="2">
            <path d="M6 27Q28 42 41 29T85 19M3 59Q20 46 39 57T89 50M28 1Q34 22 25 41T28 89M59 0Q47 21 59 43T61 90" />
            <path
              d="M10 18Q22 42 12 76M75 13Q66 44 78 72M8 73Q30 67 48 78T87 67M9 9Q35 22 46 12T85 9"
              stroke="#e7af67"
            />
          </g>
        )}
        {id === 1 &&
          [
            [41, 44, 11],
            [39, 21, 5],
            [67, 35, 6],
            [51, 69, 6],
            [19, 43, 6],
          ].map(([x, y, r]) => (
            <g key={x}>
              <circle cx={x} cy={y} r={r} fill="#c2e6ff" stroke="#428ac8" strokeWidth="1.5" />
              <circle cx={x - 2} cy={y - 2} r={r / 3} fill="white" />
            </g>
          ))}
        {id === 2 &&
          Array.from({ length: 55 }, (_, i) => (
            <ellipse
              key={i}
              cx={8 + (i % 8) * 11 + 4 * Math.cos(i)}
              cy={9 + Math.floor(i / 8) * 12 + 3 * Math.sin(i * 3)}
              rx={2.7 + Math.cos(i * 4)}
              ry={3 + Math.sin(i * 2)}
              fill="#daaf79"
              stroke="#edce99"
              strokeWidth="1.5"
            />
          ))}
      </g>
    </svg>
  );
}

function Process() {
  const steps = [
    ['准备材料', '面粉、水和酵母粉。'],
    ['和面、揉面', '揉成有弹性的面团，内部呈网状结构。'],
    ['发酵', '面筋网络包裹住发酵产生的二氧化碳气体，面团膨胀。'],
    ['蒸制', '蒸好的馒头内部有许多气孔。'],
  ];
  return (
    <ol className="process">
      {steps.map(([title, caption], i) => (
        <li key={title}>
          <h3>
            <span>{i + 1}</span>
            {title}
          </h3>
          <div className="stepImage">
            {i === 0 ? (
              <div className="ingredients">
                <Picture id={0} />
                <Picture id={2} />
                <Picture id={1} />
              </div>
            ) : (
              <>
                <Picture id={i + 2} />
                <Detail id={i - 1} />
              </>
            )}
          </div>
          <p>{caption}</p>
        </li>
      ))}
    </ol>
  );
}
function Principle({ body }) {
  const [label, text] = body.split('|');
  return (
    <>
      <div className="reaction" role="img" aria-label="酵母菌将糖类物质转化成二氧化碳气体和酒精">
        <div className="reactant">
          <svg viewBox="0 0 100 80" aria-hidden="true">
            {[
              [27, 48],
              [62, 48],
              [44, 21],
            ].map(([x, y]) => (
              <g
                key={x}
                transform={'translate(' + x + ' ' + y + ')'}
                stroke="#c28738"
                strokeWidth="1.7"
                strokeLinejoin="round"
              >
                <path d="M0-17l15 9v17l-15 9-15-9V-8z" fill="#ffdf8c" />
                <path d="M-15-8L0 1l15-9L0-17z" fill="#fff5d9" />
                <path d="M0 1v17" />
              </g>
            ))}
          </svg>
          糖类物质
        </div>
        <div className="via">
          酵母菌
          <svg viewBox="0 0 125 24" aria-hidden="true">
            <path d="M0 10h100V2l25 10-25 10v-8H0z" fill="#448cd8" />
          </svg>
        </div>
        <div className="reactant">
          <svg viewBox="0 0 100 80" aria-hidden="true">
            {[
              [52, 48, 22],
              [23, 24, 11],
              [78, 14, 8],
              [21, 63, 5],
            ].map(([x, y, r]) => (
              <g key={x}>
                <circle cx={x} cy={y} r={r} fill="#c4e6ff" stroke="#5196d2" strokeWidth="2" />
                <circle cx={x - r / 3} cy={y - r / 3} r={r / 3} fill="white" />
              </g>
            ))}
          </svg>
          二氧化碳气体
        </div>
        <b>＋</b>
        <div className="reactant">
          <svg viewBox="0 0 100 80" aria-hidden="true">
            <path
              d="M36 7h28m-24 0v22L18 62q-5 10 6 10h52q11 0 6-10L60 29V7"
              fill="#f7fcff"
              stroke="#6485aa"
              strokeWidth="3"
              strokeLinecap="round"
            />
            <path d="M36 43q8-4 16 0t14 0l13 21q2 4-4 4H25q-6 0-3-5z" fill="#bcdcf5" />
            <path d="M28 61l8-12" stroke="white" strokeWidth="4" strokeLinecap="round" />
          </svg>
          酒精
        </div>
      </div>
      <h3 className="topic">{label}</h3>
      <p>{text}</p>
    </>
  );
}

function Tips() {
  return (
    <img
      className="tipsPoster"
      src={techniquesImage}
      alt="发酵大讲堂。加入适量食用油能增加面团延展性，表面抹油可减少水分蒸发。适量白糖可为酵母菌繁殖提供营养、加快发酵并增加甜度。揉面可增加面团的筋度和弹性，力度要适当。酵母菌的最适温度为 10°C～38°C，超过 50°C 几乎失去活性。"
    />
  );
}
function Thread() {
  return (
    <article className="forum">
      <div className="ask">
        <b>问</b>
        <p>我做馒头时，面团膨胀得特别大，还软塌塌的，这是怎么回事呢？</p>
      </div>
      <div className="reply">
        <b>答</b>
        <div>
          <h3>
            光明烘焙中心李师傅 <time>2023-10-22</time>
          </h3>
          <p>
            这可能和多种因素有关，比如你的发酵时间。发酵时间越长，酵母菌产生的气体就越多，面筋就越容易断裂，导致面团塌陷。
          </p>
          <p>当然，也要看其它条件，如温度、湿度等是否合适。</p>
        </div>
      </div>
    </article>
  );
}
function Recipe({ body }) {
  const [text, formula, example] = body.split('|');
  return (
    <>
      <p>{text.replace('酵母粉建议用量说明：', '').replace('如下:', '如下。')}</p>
      <div className="formula">{formula.replace('×', ' × ')}</div>
      <h3>{example}</h3>
      <div className="equation">
        {['100 g 面粉', '1 g 酵母粉', '100 g 水', '约 200 g 面团'].map((text, i) => (
          <Fragment key={text}>
            {i > 0 && <b>{i === 3 ? '＝' : '＋'}</b>}
            <figure>
              <Picture id={i} />
              <figcaption>{text}</figcaption>
            </figure>
          </Fragment>
        ))}
      </div>
    </>
  );
}
const readings = [Process, Principle, Tips, Thread, Recipe];
export function Material({ file, index }) {
  const Reading = readings[index];
  return <Reading body={file.body} />;
}

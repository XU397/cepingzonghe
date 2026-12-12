import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { G7_BUN_TASK_DECLARATION } from '@bun/declaration';
import Explore from '@bun/pages/Page09SimulationExplore';
import Q1 from '@bun/pages/Page10SimulationQ1';
import Q2 from '@bun/pages/Page11SimulationQ2';
import Q3 from '@bun/pages/Page12SimulationQ3';
import { ANSWER_KEY_BY_INSTANCE_ID as keys } from '@bun/declarative/adapters';
import { INITIAL_VOLUME_ML } from '@bun/models/bunFermentationModel';
import { glass, updateGlass } from '@bun/components/glass';
import '@/styles/global.css';
import { PAGE_CONFIGS, getTotalSteps, getDefaultTimers } from '@bun/mapping';
import UserInfoBar from '@/components/common/UserInfoBar';
import AssessmentPageFrame from '@shared/ui/PageFrame/AssessmentPageFrame.jsx';
import frameStyles from '@bun/styles/Frame.module.css';
import FamilyChat from './FamilyChat';
import { Material, FileIcon } from './Materials';
import { PreviewContext } from './previewContext';
import { Steamer } from './Artwork';
import Plan from './Plan';
import child from '@/assets/images/xiaomingT.png';
import mom from '@/assets/images/mamaT.png';
import risenDough from './risen-dough.png';
import MethodFigure from './MethodFigure';
import './preview.css';

const pages = G7_BUN_TASK_DECLARATION.pages;
const labs = [Explore, Q1, Q2, Q3];
const initial = {
  factors: [],
  seen: [],
  rows: [],
  reason: '',
  lab: {},
  ideas: ['', '', ''],
  evaluation: ['', '', '', '', '', ''],
};
const valid = (n, a) => {
  if (n === 1 && !a.read) return '请仔细阅读注意事项，倒计时结束后勾选确认。';
  if (n === 3 && !a.question?.trim()) return '请写下你想探究的科学问题。';
  if (n === 4 && !a.factors.length) return '请至少选择一个因素。';
  if (n === 6 && a.ideas.some(t => t.trim().length < 2)) return '请写出三个想法，每个至少 2 个字。';
  if (n === 7 && a.evaluation.some(t => !t.trim())) return '请分别写出每种方法的优点和缺点。';
  if (n === 9 && !a.ran) return '请先点一次“计时开始”，观察面团。';
  if (n >= 10 && n <= 12 && !a.lab[keys['question_' + (n - 9)]]) return '请选择一个选项。';
  if (n === 13) {
    if (!a.rows.length) return '请先添加一个方案。';
    if (!a.rows.some(r => r.best)) return '请点亮你最推荐的方案。';
    if (!a.reason.trim()) return '请写下推荐理由。';
  }
};
function Field({ label, limit, value, onChange, tip, rows = 4 }) {
  return (
    <label className="field">
      {label && <strong>{label}</strong>}
      <textarea
        aria-label={label || tip}
        value={value || ''}
        rows={rows}
        placeholder={tip}
        maxLength={limit}
        onChange={e => onChange(e.target.value)}
      />
      {limit && (
        <small>
          {value?.length || 0} / {limit}
        </small>
      )}
    </label>
  );
}
function Dialog({ title, close, children, reading = false }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    const previous = document.activeElement;
    el.showModal();
    return () => {
      el.close();
      previous?.focus({ preventScroll: true });
    };
  }, []);
  return (
    <dialog
      className={reading ? 'reading' : 'zoom'}
      ref={ref}
      onCancel={close}
      aria-label={title}
      onClick={e => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="dialogHead">
        <h2>{title}</h2>
        <button onClick={close} aria-label="关闭">
          ×
        </button>
      </div>
      <div className="dialogBody">{children}</div>
    </dialog>
  );
}
function Start({ a, set, advance }) {
  const [seconds, wait] = useState(10);
  useEffect(() => {
    if (seconds) {
      const id = setTimeout(() => wait(seconds - 1), 1000);
      return () => clearTimeout(id);
    }
    const timeout = setTimeout(advance, 30000);
    return () => clearTimeout(timeout);
  }, [seconds, advance]);
  const instructions = [
    <>
      本次测试有两个任务，共 <strong>{getDefaultTimers().task / 60} 分钟</strong>
      。蒸馒头是第二个任务，建议用时约 <strong>30 分钟</strong>。
    </>,
    <>
      按顺序答题。<strong>完成当前页的作答后</strong>，再点“下一步”。
    </>,
    <>
      进入下一页后就<strong>不能返回</strong>，请先检查自己的回答。
    </>,
    <>
      如果电脑卡住或页面出错，<strong>请举手告诉老师</strong>。
    </>,
  ];
  return (
    <section className="paper welcome">
      <div className="cover">
        <span className="eyebrow">科学探究 · 任务二</span>
        <h1>蒸馒头</h1>
        <Steamer />
      </div>
      <article>
        <h2>注意事项</h2>
        <ol>
          {instructions.map((t, i) => (
            <li key={i}>
              <b>{i + 1}</b>
              <span>{t}</span>
            </li>
          ))}
        </ol>
        <label className="confirm">
          <input
            type="checkbox"
            disabled={seconds > 0}
            checked={!!a.read}
            onChange={e => set({ read: e.target.checked })}
          />
          我已阅读并理解上述注意事项
        </label>
        {seconds > 0 && <div className="wait">{seconds} 秒后可以勾选</div>}
      </article>
    </section>
  );
}
function Story({ items }) {
  return (
    <section className="paper story">
      <article>
        <div className="eyebrow">周末 · 小明家的厨房</div>
        <h1>第一次蒸馒头</h1>
        {items[0].content.body.split('|').map(line => <p key={line}>{line}</p>)}
      </article>
      <Steamer />
    </section>
  );
}
function Dialogue({ items, a, set }) {
  return (
    <div className="split dialogue">
      <FamilyChat content={items[0].content} />
      <section className="paper write">
        <h1>提出科学问题</h1>
        <p>{items[1].questionText}</p>
        <Field
          value={a.question}
          limit={items[1].presentation.maxLength}
          tip="写下你的科学问题"
          rows={5}
          onChange={question => set({ question })}
        />
      </section>
    </div>
  );
}
function Research({ items, a, set }) {
  const [opened, open] = useState(null);
  const files = items.slice(1, 6).map(v => v.content);
  const field = items.find(v => v.options);
  const [guide, selection] = items[0].content.body.split('单击');
  const select = i => {
    open(i);
    if (!a.seen.includes(i)) set({ seen: [...a.seen, i] });
  };
  return (
    <div className="split research">
      <section className="paper library">
        <h2>资料中心</h2>
        {files.map(({ title }, i) => (
          <button className="file" key={title} onClick={() => select(i)}>
            <FileIcon kind={i} />
            {title}
            {a.seen.includes(i) && <small>已读</small>}
            <svg width="18" height="20" viewBox="0 0 18 20" aria-hidden="true">
              <path
                d="M6 4l6 6-6 6"
                stroke="currentColor"
                fill="none"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
            </svg>
          </button>
        ))}
      </section>
      <section className="paper factors">
        <p className="readPrompt">
          {guide
            .split(/(请点击并查看资料)/)
            .map((part, i) => (i === 1 ? <strong key={i}>{part}</strong> : part))}
        </p>
        <h2>
          {field.questionText}
          {field.required && <b aria-label="必答">*</b>}
        </h2>
        <p className="choiceTip">单击{selection}</p>
        <div className="choices">
          {field.options.map(({ label, optionId: id }) => (
            <label key={id}>
              <input
                type="checkbox"
                checked={a.factors.includes(id)}
                onChange={e =>
                  set({
                    factors: e.target.checked
                      ? [...a.factors, id]
                      : a.factors.filter(x => x !== id),
                  })
                }
              />
              {label}
            </label>
          ))}
        </div>
      </section>
      {opened !== null && (
        <Dialog reading title={files[opened].title} close={() => open(null)}>
          <Material file={files[opened]} index={opened} />
        </Dialog>
      )}
    </div>
  );
}
function Guess({ items }) {
  const people = items.slice(1, 3).map(({ content }) => content);
  const conditions = people.map(({ body }) => body.split('|').map(text => text.split('：')));
  return (
    <section className="paper guess">
      <h2>妈妈和小明的做法，哪里不同？</h2>
      <p>他们用的面粉配比、酵母用量和环境湿度都一样。小明把两人的发酵条件记了下来。</p>
      <table className="comparison" aria-label="发酵条件对比">
        <thead>
          <tr>
            <th scope="col">发酵条件</th>
            {people.map(({ title }, i) => (
              <th key={title} scope="col">
                <img src={[mom, child][i]} alt="" />
                {title}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {conditions[0].map(([label], i) => (
            <tr key={label}>
              <th scope="row">{label}</th>
              {conditions.map((values, k) => (
                <td key={k}>{values[i][1]}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="callout">
        <b>小明的猜想</b>发酵温度和时间控制不当，可能是这次蒸馒头失败的原因。
      </p>
      <p>{items[3].content.body}</p>
    </section>
  );
}
function Ideas({ items, a, set }) {
  return (
    <>
      <div className="paper prompt">
        <div>
          <h1>怎样测量面团发酵后的体积？</h1>
          <p>小明想用面团的体积来判断发酵程度。</p>
          <p>
            请帮他想出<strong>三种测量方法</strong>，简要写下每种想法。
          </p>
        </div>
        <figure>
          <img src={risenDough} alt="面团在碗中膨起，表面略高于碗沿" />
          <figcaption>发酵后的面团</figcaption>
        </figure>
      </div>
      <div className="three">
        {a.ideas.map((v, i) => (
          <section className="paper idea" key={i}>
            <Field
              label={'想法 ' + (i + 1)}
              tip="写下你的方法"
              rows={7}
              limit={items[i + 1].presentation.maxLength}
              value={v}
              onChange={v => set({ ideas: a.ideas.map((s, k) => (k === i ? v : s)) })}
            />
          </section>
        ))}
      </div>
    </>
  );
}
function Evaluation({ items, a, set }) {
  const [opened, open] = useState(null);
  return (
    <>
      <p className="methodPrompt">{items[0].content.body}</p>
      <div className="three methods">
        {items.slice(1, 4).map(({ content }, i) => (
          <section key={i} className="paper">
            <h2>{content.title}</h2>
            <p>{content.body}</p>
            <button
              className="photo"
              aria-label={'放大' + content.title}
              aria-haspopup="dialog"
              onClick={() => open(i)}
            >
              <MethodFigure index={i} />
              <svg
                className="magnifier"
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              >
                <circle cx="10" cy="10" r="7" />
                <path d="M15.2 15.2 21 21M10 7v6m-3-3h6" />
              </svg>
            </button>
            {['优点', '缺点'].map((label, j) => {
              const id = i * 2 + j;
              return (
                <Field
                  key={id}
                  label={label}
                  tip={'填写' + label}
                  rows={2}
                  value={a.evaluation[id]}
                  onChange={v =>
                    set({ evaluation: a.evaluation.map((s, k) => (k === id ? v : s)) })
                  }
                />
              );
            })}
          </section>
        ))}
      </div>
      {opened !== null && (
        <Dialog title={items[opened + 1].content.title} close={() => open(null)}>
          <MethodFigure index={opened} />
        </Dialog>
      )}
    </>
  );
}
function Prepare({ items }) {
  const ref = useRef(null);
  useEffect(() => {
    updateGlass(ref.current.querySelector('svg'), INITIAL_VOLUME_ML);
  }, []);
  return (
    <section className="paper prepare">
      <div ref={ref} className="sample" dangerouslySetInnerHTML={{ __html: glass(0, 'preview') }} />
      <article>
        <h2>用量筒观察面团</h2>
        <div className="quote">
          <img alt="小明" src={child} />
          <p>{items[0].content.body}</p>
        </div>
        <p>{items[1].content.body.split('。').at(-1)}</p>
      </article>
    </section>
  );
}
const screens = [
  null,
  Start,
  Story,
  Dialogue,
  Research,
  Guess,
  Ideas,
  Evaluation,
  Prepare,
  ...labs,
  Plan,
];
const pageFromHash = () => {
  const v = Number(location.hash.slice(1));
  return Number.isInteger(v) && v >= 1 && v <= 13 ? v : 1;
};
function App() {
  const [n, page] = useState(pageFromHash),
    [a, update] = useState(initial),
    [error, alert] = useState(''),
    [done, finish] = useState(false);
  const set = values => {
    update(prev => ({ ...prev, ...values }));
    alert('');
  };
  const go = React.useCallback(i => {
    alert('');
    finish(false);
    page(i);
    history.replaceState(null, '', '#' + i);
    window.scrollTo(0, 0);
  }, []);
  const advance = React.useCallback(() => go(2), [go]);
  useEffect(() => {
    const onHash = () => go(pageFromHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, [go]);
  const active = n >= 9 && n <= 12,
    Screen = screens[n],
    items = pages[n - 1].instances;
  const labContext = {
    answers: a.lab,
    getPagePrefix: () => `P${n}_`,
    collectAnswer: ({ targetElement, value }) => {
      update(prev => ({
        ...prev,
        lab: { ...prev.lab, [targetElement]: value },
        ran: prev.ran || targetElement === keys.bun_fermentation,
      }));
      alert('');
    },
  };
  function next() {
    const err = valid(n, a);
    if (err) {
      alert(err);
      return;
    }
    if (n === 13) finish('已完成本次任务');
    else go(n + 1);
  }
  const config = PAGE_CONFIGS[n - 1];
  const timed = config.navigationMode !== 'hidden';
  if (done)
    return (
      <>
        <UserInfoBar />
        <main className="end">
          <h1>{done}</h1>
          <p>本次为离线预览，未提交答案。</p>
        </main>
      </>
    );
  return (
    <>
      <UserInfoBar />
      <AssessmentPageFrame
        className={frameStyles.frame}
        pageId={config.pageId}
        navigationMode={config.navigationMode}
        currentStep={config.stepIndex}
        totalSteps={getTotalSteps()}
        navTitle="进度"
        showNavigation={timed}
        showTimer={timed}
        timerVariant="task"
        timerLabel="剩余时间"
        timerScope="module.g7-experiment.task"
        nextLabel="下一步"
        onNext={next}
        timerOnTimeout={() => finish('作答时间已到')}
        autoRecordLifecycle={false}
        pageMeta={config}
        nextButtonProps={{ 'data-testid': 'frame-next-button' }}
        footerSlot={
          error ? (
            <div className="formError" role="alert">
              {error}
            </div>
          ) : null
        }
      >
        <main key={n} className={active ? 'lab' : 'page page' + n}>
          {n === 4 && <h1>蒸馒头 · 资料阅读</h1>}
          {n === 7 && <h1>评价三种测量方法</h1>}
          {n === 13 && <h1>选择发酵方案</h1>}
          {active ? (
            <PreviewContext.Provider value={labContext}>
              <Screen />
            </PreviewContext.Provider>
          ) : (
            <Screen items={items} a={a} set={set} Field={Field} advance={advance} />
          )}
        </main>
      </AssessmentPageFrame>
    </>
  );
}
createRoot(document.getElementById('root')).render(<App />);

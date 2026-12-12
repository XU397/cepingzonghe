import s from '../styles/FamilyChat.module.css';
import { useEffect, useRef, useState } from 'react';
import child from '@/assets/images/xiaomingT.png';
import mom from '@/assets/images/mamaT.png';
import dad from '@/assets/images/babaT.png';

const speakers = [
  ['小明', child],
  ['爸爸', dad],
  ['妈妈', mom],
];
const speakerAt = (i: number) => speakers[i % 2 === 0 ? 0 : i === 1 ? 1 : 2];

export default function FamilyChat({ content }: { content: { title?: string; body: string } }) {
  const parts = content.body.split('|');
  const [count, setCount] = useState(0);
  const [typing, setTyping] = useState(false);
  const log = useRef<HTMLDivElement>(null);
  const follow = useRef(true);
  const next = parts[count];
  const [name] = speakerAt(count);

  // 与正式对话相同的开场、阅读和间隔时间。手动上翻时保留阅读位置。
  useEffect(() => {
    if (!next) return;
    const pause = count === 0 ? 800 : 500;
    const delay = Math.min(2000, Math.max(1000, next.length * 80));
    const begin = setTimeout(() => setTyping(true), pause);
    const append = setTimeout(() => {
      setTyping(false);
      setCount(n => n + 1);
    }, pause + delay);
    return () => {
      clearTimeout(begin);
      clearTimeout(append);
    };
  }, [count, next]);
  useEffect(() => {
    if (follow.current && log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [count]);
  return (
    <section className={s.phone} aria-label="家庭群聊">
      <div className={s.phoneTop} aria-hidden="true">
        <span>9:41</span>
        <i />
        <svg width="56" height="16" viewBox="0 0 56 16" fill="currentColor">
          <path d="M0 13V9h3v4zm5 0V7h3v6zm5 0V5h3v8zm5 0V3h3v10z" />
          <path
            d="M22 6q6-6 12 0m-10 3q4-4 8 0m-6 3q2-2 4 0"
            stroke="currentColor"
            fill="none"
            strokeWidth="2"
          />
          <rect x="38" y="4" width="16" height="9" rx="2" fill="none" stroke="currentColor" />
          <path d="M40 6h12v5H40zm15 1h1v3h-1z" />
        </svg>
      </div>
      <div className={s.phoneTitle}>
        <svg aria-hidden="true" viewBox="0 0 24 24" width="22">
          <path
            d="M16 3l-9 9 9 9"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
        </svg>
        <h2>{content.title} (3)</h2>
        <span aria-hidden="true">•••</span>
      </div>
      <div
        className={s.chatLog}
        ref={log}
        role="log"
        aria-label="聊天记录"
        aria-live="polite"
        tabIndex={0}
        onScroll={e => {
          const el = e.currentTarget;
          follow.current = el.scrollHeight - el.clientHeight - el.scrollTop < 36;
        }}
      >
        {parts.slice(0, count).map((text, i) => {
          const [speaker, avatar] = speakerAt(i);
          return (
            <div className={i % 2 === 0 ? `${s.bubbleRow} ${s.self}` : s.bubbleRow} key={i}>
              <img src={avatar} alt="" />
              <div>
                <span>{speaker}</span>
                <p>{text}</p>
              </div>
            </div>
          );
        })}
      </div>
      <div className={s.phoneBottom}>
        <span>
          {next
            ? typing
              ? name + '正在输入…'
              : count
                ? '对话播放中…'
                : '正在打开聊天记录…'
            : '对话结束，可向上翻看'}
        </span>
        <button
          type="button"
          disabled={!!next}
          onClick={() => {
            follow.current = true;
            setCount(0);
          }}
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.3"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M3 11a9 9 0 1 1 2 7M3 4v7h7" />
          </svg>
          重播
        </button>
      </div>
    </section>
  );
}

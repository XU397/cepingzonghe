import { useEffect, useRef, useState } from 'react';

function useVisibilityVersion() {
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const handleVisibility = () => setVersion(current => current + 1);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, []);
  return version;
}

// 单句对白由玩家掌控：文字播完才推进；播放中点击可先显示完整句子。
export default function useNarrativeLinePlayback(line, enabled = true) {
  const visibilityVersion = useVisibilityVersion();
  const timerRef = useRef(null);
  const [playback, setPlayback] = useState({ id: line.id, count: 0, complete: false });
  const playbackRef = useRef(playback);
  playbackRef.current = playback;

  useEffect(() => {
    let cancelled = false;
    const reduced = typeof window.matchMedia === 'function'
      && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (timerRef.current) clearTimeout(timerRef.current);

    const previous = playbackRef.current;
    const count = previous.id === line.id ? previous.count : 0;
    const complete = previous.id === line.id && previous.complete;
    if (!enabled || document.hidden) {
      setPlayback({ id: line.id, count, complete });
      return undefined;
    }
    if (reduced) {
      setPlayback({ id: line.id, count: line.text.length, complete: true });
      return undefined;
    }

    // 切回标签页时保留已读进度；只有新句子才从第一个字开始。
    setPlayback({ id: line.id, count, complete });
    if (complete) return undefined;
    const typeNext = nextCount => {
      if (cancelled) return;
      const nextComplete = nextCount >= line.text.length;
      setPlayback({ id: line.id, count: nextCount, complete: nextComplete });
      if (!nextComplete) {
        timerRef.current = setTimeout(() => typeNext(nextCount + 1), 42);
      }
    };
    timerRef.current = setTimeout(() => typeNext(count + 1), 140);
    return () => {
      cancelled = true;
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [line, enabled, visibilityVersion]);

  const current = playback.id === line.id;
  return {
    visibleText: current ? line.text.slice(0, playback.count) : '',
    complete: current && playback.complete,
    finish: () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      setPlayback({ id: line.id, count: line.text.length, complete: true });
    },
  };
}

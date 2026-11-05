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

function reducedMotionRequested() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function useCoverStoryPlayback(text) {
  const visibilityVersion = useVisibilityVersion();
  const timerRef = useRef(null);
  const [playback, setPlayback] = useState({ count: 0, complete: false });
  const [lastText, setLastText] = useState(text);
  if (lastText !== text) {
    setLastText(text);
    setPlayback({ count: 0, complete: false });
  }

  useEffect(() => {
    if (document.hidden) return undefined;
    let cancelled = false;
    // 已完成的打字不因窗口可见性抖动重置；被打断才在回到页面时重打。
    setPlayback(prev => (prev.complete ? prev : { count: 0, complete: false }));

    if (reducedMotionRequested()) {
      setPlayback({ count: text.length, complete: true });
      return undefined;
    }

    const typeNext = count => {
      if (cancelled) return;
      setPlayback({ count, complete: false });
      if (count < text.length) {
        timerRef.current = setTimeout(() => typeNext(count + 1), 68);
      } else {
        timerRef.current = setTimeout(() => {
          if (!cancelled) setPlayback({ count, complete: true });
        }, 400);
      }
    };

    timerRef.current = setTimeout(() => typeNext(1), 260);
    return () => {
      cancelled = true;
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [text, visibilityVersion]);

  return {
    ...playback,
    finish: () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      setPlayback({ count: text.length, complete: true });
    },
  };
}

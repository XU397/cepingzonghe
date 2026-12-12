import { useEffect, useLayoutEffect, useRef, useState } from 'react';

/** Deadline owns completion. Visual updates may pause without changing that deadline. */
export function useExperimentClock() {
  const [progress, setProgress] = useState<number | null>(null);
  const cancel = useRef<(() => void) | null>(null);
  useLayoutEffect(() => () => cancel.current?.(), []);

  function stop() {
    cancel.current?.();
    setProgress(null);
  }

  function start(duration: number, finish?: () => void) {
    cancel.current?.();
    const startTime = performance.now();
    setProgress(0);
    let frame: number | undefined;
    const tick = () => {
      if (document.hidden) return;
      setProgress(Math.min(1, (performance.now() - startTime) / duration));
      frame = window.setTimeout(tick, 40);
    };
    const onVisibility = () => {
      window.clearTimeout(frame);
      tick();
    };
    const deadline = window.setTimeout(() => {
      stop();
      finish?.();
    }, duration);
    frame = window.setTimeout(tick, 40);
    document.addEventListener('visibilitychange', onVisibility);
    cancel.current = () => {
      window.clearTimeout(deadline);
      window.clearTimeout(frame);
      document.removeEventListener('visibilitychange', onVisibility);
      cancel.current = null;
    };
  }

  return { start, stop, progress };
}

export function useReducedMotion() {
  const [query] = useState(() => window.matchMedia?.('(prefers-reduced-motion: reduce)'));
  const [reduced, setReduced] = useState(Boolean(query?.matches));
  useEffect(() => {
    const update = () => setReduced(Boolean(query?.matches));
    query?.addEventListener?.('change', update);
    return () => query?.removeEventListener?.('change', update);
  }, [query]);
  return reduced;
}

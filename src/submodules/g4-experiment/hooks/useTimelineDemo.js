import { useState, useCallback, useRef, useEffect } from 'react';

/** System-only animation. Student interactions and trace collection stay in the shared board. */
export function useTimelineDemo(canvasWidth, canvasHeight) {
  const [blocks, setBlocks] = useState([]);
  const [isPlaying, setIsPlaying] = useState(false);
  const initialCursor = {
    x: canvasWidth / 2,
    y: canvasHeight / 2,
    visible: false,
    grabbing: false,
  };
  const [cursor, setCursor] = useState(initialCursor);
  const cursorRef = useRef(initialCursor);
  const blocksRef = useRef([]);
  const alive = useRef(true);
  const busy = useRef(false);
  const pending = useRef(new Set());

  useEffect(() => {
    alive.current = true;
    const animations = pending.current;
    return () => {
      alive.current = false;
      busy.current = false;
      for (const cancel of animations) cancel();
      animations.clear();
    };
  }, []);

  const moveCursor = useCallback(patch => {
    cursorRef.current = { ...cursorRef.current, ...patch };
    setCursor(cursorRef.current);
  }, []);
  const updateBlocksRef = useCallback(value => {
    blocksRef.current = value;
  }, []);
  const wait = useCallback(
    ms =>
      new Promise(resolve => {
        if (!alive.current) {
          resolve(false);
          return;
        }
        const cancel = () => {
          window.clearTimeout(id);
          resolve(false);
        };
        const id = window.setTimeout(() => {
          pending.current.delete(cancel);
          resolve(alive.current);
        }, ms);
        pending.current.add(cancel);
      }),
    []
  );
  const animate = useCallback(
    (duration, update) =>
      new Promise(resolve => {
        if (!alive.current) {
          resolve(false);
          return;
        }
        const started = performance.now();
        let id;
        const cancel = () => {
          cancelAnimationFrame(id);
          resolve(false);
        };
        const frame = now => {
          if (!alive.current) {
            pending.current.delete(cancel);
            resolve(false);
            return;
          }
          const progress = Math.min((now - started) / duration, 1);
          update(progress);
          if (progress < 1) id = requestAnimationFrame(frame);
          else {
            pending.current.delete(cancel);
            resolve(true);
          }
        };
        pending.current.add(cancel);
        id = requestAnimationFrame(frame);
      }),
    []
  );

  const setTaskPosition = useCallback((taskId, x, y) => {
    const target = blocksRef.current.find(item => item.id === taskId);
    if (!target) return;
    const next = [...blocksRef.current.filter(item => item.id !== taskId), { ...target, x, y }];
    blocksRef.current = next;
    setBlocks(next);
  }, []);
  const animateCursor = useCallback(
    (x, y, duration = 500) => {
      const from = { ...cursorRef.current };
      return animate(duration, progress => {
        const ease = progress * (2 - progress);
        moveCursor({ x: from.x + (x - from.x) * ease, y: from.y + (y - from.y) * ease });
      });
    },
    [animate, moveCursor]
  );
  const animateTaskMove = useCallback(
    (taskId, x, y) => {
      const block = blocksRef.current.find(item => item.id === taskId);
      if (!block) return Promise.resolve(false);
      return animate(760, progress => {
        const ease = progress < 0.5 ? 2 * progress * progress : 1 - (-2 * progress + 2) ** 2 / 2;
        const currentX = block.x + (x - block.x) * ease;
        const currentY = block.y + (y - block.y) * ease;
        setTaskPosition(taskId, currentX, currentY);
        moveCursor({ x: currentX + block.width / 2, y: currentY + 26 });
      });
    },
    [animate, moveCursor, setTaskPosition]
  );

  const playDemo = useCallback(
    async (initialBlocks, demoSteps, onDemoStart, onDemoComplete, onTimeInput) => {
      if (busy.current || !alive.current) return;
      busy.current = true;
      setIsPlaying(true);
      setBlocks(initialBlocks);
      blocksRef.current = initialBlocks;
      moveCursor({ x: canvasWidth / 2, y: canvasHeight / 2, visible: true, grabbing: false });
      try {
        onDemoStart?.();
        if (!(await wait(120))) return;
        for (const step of demoSteps) {
          const current = blocksRef.current.find(item => item.id === step.id);
          if (!current) continue;
          if (!(await animateCursor(current.x + current.width / 2, current.y + 26))) return;
          moveCursor({ grabbing: true });
          if (!(await wait(160))) return;
          if (!(await animateTaskMove(step.id, step.x, step.y))) return;
          moveCursor({ grabbing: false });
          if (!(await wait(240))) return;
        }
        await onTimeInput?.();
        if (!(await wait(260))) return;
        moveCursor({ visible: false, grabbing: false });
        onDemoComplete?.();
      } finally {
        busy.current = false;
        if (alive.current) setIsPlaying(false);
      }
    },
    [canvasWidth, canvasHeight, wait, animateCursor, animateTaskMove, moveCursor]
  );

  return {
    blocks,
    isPlaying,
    cursor,
    blocksRef,
    updateBlocksRef,
    playDemo,
    setTaskPosition,
    animateCursor,
    animateTaskMove,
    wait,
  };
}
export default useTimelineDemo;

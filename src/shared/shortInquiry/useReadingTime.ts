import { useEffect, useState } from 'react';

export function useReadingTime(startedAt: number, seconds: number) {
  const end = startedAt + seconds * 1000;
  const [left, setLeft] = useState(() => Math.max(0, Math.ceil((end - Date.now()) / 1000)));
  useEffect(() => {
    if (end <= Date.now()) {
      setLeft(0);
      return;
    }
    const timer = window.setInterval(() => {
      const value = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      setLeft(value);
      if (!value) window.clearInterval(timer);
    }, 250);
    return () => window.clearInterval(timer);
  }, [end]);
  return left;
}

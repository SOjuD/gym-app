import { useEffect, useState } from 'react';
import { read, write } from '../lib/storage';

const MILLISECONDS_PER_SECOND = 1000;
const REFRESH_INTERVAL_MS = 500;

export function useRestTimer() {
  const [deadline, setDeadline] = useState<number>(() => read('deadline', 0));
  const [now, setNow] = useState(Date.now);

  useEffect(() => {
    write('deadline', deadline);
    const interval = setInterval(() => setNow(Date.now()), REFRESH_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [deadline]);

  const start = (seconds: number) => {
    setNow(Date.now());
    setDeadline(Date.now() + seconds * MILLISECONDS_PER_SECOND);
  };
  const close = () => setDeadline(0);
  const remaining = Math.max(0, Math.ceil((deadline - now) / MILLISECONDS_PER_SECOND));

  return { active: deadline > 0, remaining, start, close };
}

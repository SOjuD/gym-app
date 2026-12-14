import { useCallback, useEffect, useState } from 'react';
import type { Workout } from '../types';
import { read, write } from '../lib/storage';

export function useWorkoutHistory(onMessage: (message: string) => void) {
  const [history, setHistory] = useState<Workout[]>(() => read<Workout[]>('history', []));
  const [pending, setPending] = useState<Workout[]>(() => read<Workout[]>('pending', []));
  const [online, setOnline] = useState(navigator.onLine);

  const sync = useCallback(async () => {
    try {
      const queue = read<Workout[]>('pending', []);
      for (const workout of queue) {
        const response = await fetch('/api/v1/workouts/' + workout.id, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(workout),
        });
        if (!response.ok) {
          throw Error('Синхронизация не выполнена');
        }
        const remainingQueue = read<Workout[]>('pending', []).filter(
          (item) => item.id !== workout.id,
        );
        write('pending', remainingQueue);
        setPending(remainingQueue);
      }
      const response = await fetch('/api/v1/workouts');
      if (!response.ok) {
        throw Error();
      }
      const loadedHistory: Workout[] = await response.json();
      write('history', loadedHistory);
      setHistory(loadedHistory);
      onMessage('');
    } catch {
      onMessage('Сервер недоступен. Данные остаются на устройстве.');
    }
  }, [onMessage]);

  useEffect(() => {
    void sync();
    const onOnline = () => {
      setOnline(true);
      void sync();
    };
    const onOffline = () => setOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [sync]);

  const enqueue = (workout: Workout) => {
    const queue = [...read<Workout[]>('pending', []), workout];
    write('pending', queue);
    setPending(queue);
  };

  const pendingIds = new Set(pending.map((workout) => workout.id));
  const workouts = [...pending, ...history.filter((workout) => !pendingIds.has(workout.id))].sort(
    (first, second) => second.completedAt.localeCompare(first.completedAt),
  );

  return { workouts, pending, online, sync, enqueue };
}

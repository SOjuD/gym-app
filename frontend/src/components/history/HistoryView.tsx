import type { Workout } from '../../types';
import { WorkoutHistoryCard } from './WorkoutHistoryCard';

type Props = { workouts: Workout[]; pending: Workout[]; onSync: () => void };

function exportWorkouts(workouts: Workout[]) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(
    new Blob([JSON.stringify(workouts, null, 2)], { type: 'application/json' }),
  );
  link.download = 'workout-history.json';
  link.click();
  URL.revokeObjectURL(link.href);
}

export function HistoryView({ workouts, pending, onSync }: Props) {
  return (
    <>
      <section className="hero">
        <span className="eyebrow">МОЙ ПРОГРЕСС</span>
        <h1>История</h1>
        <p>
          {workouts.length} тренировок · {pending.length} ожидают синхронизации
        </p>
      </section>
      <button className="secondary" onClick={onSync}>
        ↻ Синхронизировать
      </button>
      {workouts.length === 0 && <p className="muted">Здесь появятся завершённые тренировки.</p>}
      {workouts.map((workout) => (
        <WorkoutHistoryCard
          key={workout.id}
          workout={workout}
          pending={pending.some((item) => item.id === workout.id)}
        />
      ))}
      <button className="secondary" onClick={() => exportWorkouts(workouts)}>
        Экспорт JSON
      </button>
    </>
  );
}

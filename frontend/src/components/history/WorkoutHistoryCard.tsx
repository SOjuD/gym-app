import type { Workout } from '../../types';
import { formatDate } from '../../lib/format';

type Props = { workout: Workout; pending: boolean };

export function WorkoutHistoryCard({ workout, pending }: Props) {
  return (
    <article className="exercise workout">
      <h3>
        {workout.daySnapshot.name} <small>{formatDate(workout.completedAt)}</small>
      </h3>
      <p>
        {workout.sets.length} подходов {pending && '· ожидает отправки'}
      </p>
      <details>
        <summary>Результаты</summary>
        {workout.sets.map((set) => (
          <p key={set.exerciseId + set.number}>
            {workout.daySnapshot.exercises.find((exercise) => exercise.id === set.exerciseId)
              ?.name ?? 'Упражнение'}{' '}
            · {set.number}: {set.weight ?? '—'} кг × {set.reps}
          </p>
        ))}
        <p>{workout.feedback}</p>
      </details>
    </article>
  );
}

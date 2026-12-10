import type { Plan, Workout } from '../../types';
import { formatDate } from '../../lib/format';

type Props = { workout: Workout; plan: Plan; pending: boolean };

export function WorkoutHistoryCard({ workout, plan, pending }: Props) {
  return (
    <article className="exercise workout">
      <h3>
        {workout.daySnapshot?.name ??
          plan.days.find((day) => day.id === workout.day)?.name ??
          'Тренировка'}{' '}
        <small>{formatDate(workout.completedAt)}</small>
      </h3>
      <p>
        {workout.sets.length} подходов {pending && '· ожидает отправки'}
      </p>
      <details>
        <summary>Результаты</summary>
        {workout.sets.map((set) => (
          <p key={set.exerciseId + set.number}>
            {workout.daySnapshot?.exercises.find((exercise) => exercise.id === set.exerciseId)
              ?.name ??
              plan.days
                .flatMap((day) => day.exercises)
                .find((exercise) => exercise.id === set.exerciseId)?.name ??
              'Упражнение из прежнего плана'}{' '}
            · {set.number}: {set.weight ?? '—'} кг × {set.reps}
          </p>
        ))}
        <p>{workout.feedback}</p>
      </details>
    </article>
  );
}

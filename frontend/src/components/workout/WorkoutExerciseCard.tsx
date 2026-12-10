import type { Exercise } from '../../types';
import type { WorkoutSession } from '../../hooks/useWorkoutSession';
import { formatRange } from '../../lib/format';
import { ExerciseDetails } from '../ExerciseDetails';
import { WorkoutSetRow } from './WorkoutSetRow';

type SetActions = Pick<WorkoutSession, 'getSet' | 'updateSet' | 'toggleSet'>;

export function WorkoutExerciseCard({
  exercise,
  actions,
}: {
  exercise: Exercise;
  actions: SetActions;
}) {
  return (
    <article className="exercise workout">
      <h3>{exercise.name}</h3>
      <p className="muted">
        {formatRange(exercise.reps)} повторений {exercise.reps.perSide ? 'на сторону' : ''} ·{' '}
        {formatRange(exercise.restSeconds)} с
      </p>
      <details>
        <summary>Фото и техника</summary>
        <ExerciseDetails exercise={exercise} />
      </details>
      <div className="setrow labels">
        <span>СЕТ</span>
        <span>КГ</span>
        <span>ПОВТ.</span>
        <span>ГОТОВО</span>
      </div>
      {Array.from({ length: exercise.sets }, (_, index) => {
        const number = index + 1;
        return (
          <WorkoutSetRow
            key={number}
            exercise={exercise}
            number={number}
            set={actions.getSet(exercise, number)}
            onChange={(patch) => actions.updateSet(exercise, number, patch)}
            onToggle={() => actions.toggleSet(exercise, number)}
          />
        );
      })}
    </article>
  );
}

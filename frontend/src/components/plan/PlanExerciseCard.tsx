import type { Exercise } from '../../types';
import { formatRange } from '../../lib/format';
import { ExerciseDetails } from '../ExerciseDetails';

type Props = { exercise: Exercise; index: number; expanded: boolean; onToggle: () => void };

export function PlanExerciseCard({ exercise, index, expanded, onToggle }: Props) {
  return (
    <article className="exercise">
      <button className="exercise-head" onClick={onToggle}>
        <span className="num">{String(index + 1).padStart(2, '0')}</span>
        <div>
          <b>{exercise.name}</b>
          <small>
            {exercise.sets} × {formatRange(exercise.reps)}{' '}
            {exercise.reps.perSide ? 'на сторону' : ''} · отдых {formatRange(exercise.restSeconds)}{' '}
            с
          </small>
        </div>
        <span>⌄</span>
      </button>
      {expanded && <ExerciseDetails exercise={exercise} />}
    </article>
  );
}

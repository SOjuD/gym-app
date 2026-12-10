import type { Exercise } from '../../types';
import { ExerciseTargetFields } from './ExerciseTargetFields';

type Props = {
  exercise: Exercise;
  index: number;
  count: number;
  onChange: (patch: Partial<Exercise>) => void;
  onMove: (delta: number) => void;
  onReplace: () => void;
  onRemove: () => void;
};

export function ExerciseEditor({
  exercise,
  index,
  count,
  onChange,
  onMove,
  onReplace,
  onRemove,
}: Props) {
  return (
    <div className="target">
      <div className="target-heading">
        <b>
          {index + 1}. {exercise.name}
        </b>
        <div className="actions">
          <button
            type="button"
            aria-label={'Поднять ' + exercise.name}
            disabled={index === 0}
            onClick={() => onMove(-1)}
          >
            ↑
          </button>
          <button
            type="button"
            aria-label={'Опустить ' + exercise.name}
            disabled={index === count - 1}
            onClick={() => onMove(1)}
          >
            ↓
          </button>
          <button type="button" onClick={onReplace}>
            Заменить
          </button>
          <button
            type="button"
            className="danger"
            aria-label={'Удалить ' + exercise.name}
            onClick={onRemove}
          >
            ×
          </button>
        </div>
      </div>
      <ExerciseTargetFields exercise={exercise} onChange={onChange} />
    </div>
  );
}

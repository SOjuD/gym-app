import type { DraftSet, Exercise } from '../../types';

type Props = {
  exercise: Exercise;
  number: number;
  set: DraftSet;
  onChange: (patch: Partial<DraftSet>) => void;
  onToggle: () => void;
};

export function WorkoutSetRow({ exercise, number, set, onChange, onToggle }: Props) {
  const valid =
    set.reps !== '' &&
    Number.isInteger(Number(set.reps)) &&
    Number(set.reps) > 0 &&
    Number(set.reps) <= 999 &&
    (set.weight === '' || (Number.isFinite(Number(set.weight)) && Number(set.weight) >= 0));
  return (
    <div className={'setrow ' + (set.done ? 'done' : '')}>
      <span>{number}</span>
      <input
        aria-label={exercise.name + ' вес ' + number}
        type="number"
        min="0"
        step="0.5"
        placeholder="—"
        value={set.weight}
        disabled={set.done}
        onChange={(event) => onChange({ weight: event.target.value })}
      />
      <input
        aria-label={exercise.name + ' повторения ' + number}
        type="number"
        min="1"
        max="999"
        value={set.reps}
        disabled={set.done}
        onChange={(event) => onChange({ reps: event.target.value })}
      />
      <button
        aria-label={'Отметить подход ' + number}
        disabled={!valid && !set.done}
        className={set.done ? 'checked' : ''}
        onClick={onToggle}
      >
        {set.done ? '✓' : '○'}
      </button>
    </div>
  );
}

import type { Exercise } from '../../types';

type Props = { exercise: Exercise; onChange: (patch: Partial<Exercise>) => void };

export function ExerciseTargetFields({ exercise, onChange }: Props) {
  return (
    <>
      <div className="target-fields">
        <label>
          Подходы
          <input
            type="number"
            required
            min={1}
            max={20}
            value={exercise.sets}
            onChange={(event) => onChange({ sets: Number(event.target.value) })}
          />
        </label>
        <label>
          Повторы от
          <input
            type="number"
            required
            min={1}
            max={999}
            value={exercise.reps.min}
            onChange={(event) =>
              onChange({
                reps: { ...exercise.reps, min: Number(event.target.value) },
              })
            }
          />
        </label>
        <label>
          Повторы до
          <input
            type="number"
            required
            min={exercise.reps.min}
            max={999}
            value={exercise.reps.max}
            onChange={(event) =>
              onChange({
                reps: { ...exercise.reps, max: Number(event.target.value) },
              })
            }
          />
        </label>
        <label>
          Отдых от, с
          <input
            type="number"
            required
            min={0}
            max={3600}
            value={exercise.restSeconds.min}
            onChange={(event) =>
              onChange({
                restSeconds: { ...exercise.restSeconds, min: Number(event.target.value) },
              })
            }
          />
        </label>
        <label>
          Отдых до, с
          <input
            type="number"
            required
            min={exercise.restSeconds.min}
            max={3600}
            value={exercise.restSeconds.max}
            onChange={(event) =>
              onChange({
                restSeconds: { ...exercise.restSeconds, max: Number(event.target.value) },
              })
            }
          />
        </label>
        <label>
          Вес, кг
          <input
            type="number"
            min={0}
            max={2000}
            step="any"
            placeholder="По самочувствию"
            value={exercise.weightKg ?? ''}
            onChange={(event) =>
              onChange({
                weightKg: event.target.value === '' ? null : Number(event.target.value),
              })
            }
          />
        </label>
      </div>
      <label className="check-label">
        <input
          type="checkbox"
          checked={!!exercise.reps.perSide}
          onChange={(event) =>
            onChange({
              reps: { ...exercise.reps, perSide: event.target.checked },
            })
          }
        />
        Повторы на каждую сторону
      </label>
    </>
  );
}

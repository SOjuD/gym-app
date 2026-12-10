import type { Day } from '../../types';
import { move, weekdays } from '../../lib/planEditor';
import { PlanDayHeader } from './PlanDayHeader';
import { ExerciseEditor } from './ExerciseEditor';

type Props = {
  day: Day;
  index: number;
  dayCount: number;
  collapsed: boolean;
  onToggle: () => void;
  onReveal: () => void;
  onChange: (update: (day: Day) => Day) => void;
  onMove: (delta: number) => void;
  onDelete: () => void;
  onPick: (exerciseId?: string) => void;
};

export function PlanDayEditor({
  day,
  index,
  dayCount,
  collapsed,
  onToggle,
  onReveal,
  onChange,
  onMove,
  onDelete,
  onPick,
}: Props) {
  return (
    <article className="exercise workout">
      <PlanDayHeader
        day={day}
        index={index}
        dayCount={dayCount}
        collapsed={collapsed}
        onToggle={onToggle}
        onMove={onMove}
        onDelete={onDelete}
      />
      <div
        id={'plan-day-' + day.id}
        hidden={collapsed}
        onInvalidCapture={() => {
          if (collapsed) {
            onReveal();
          }
        }}
      >
        <label>
          Название дня {index + 1}
          <input
            required
            maxLength={200}
            value={day.name}
            onChange={(event) => onChange((current) => ({ ...current, name: event.target.value }))}
          />
        </label>
        <label>
          День недели
          <select
            value={day.weekday}
            onChange={(event) =>
              onChange((current) => ({ ...current, weekday: event.target.value }))
            }
          >
            {weekdays.map(([value, name]) => (
              <option key={value} value={value}>
                {name}
              </option>
            ))}
          </select>
        </label>
        {day.exercises.map((exercise, exerciseIndex) => (
          <ExerciseEditor
            key={exercise.id}
            exercise={exercise}
            index={exerciseIndex}
            count={day.exercises.length}
            onChange={(patch) =>
              onChange((current) => ({
                ...current,
                exercises: current.exercises.map((item) =>
                  item.id === exercise.id ? { ...item, ...patch } : item,
                ),
              }))
            }
            onMove={(delta) =>
              onChange((current) => ({
                ...current,
                exercises: move(current.exercises, exerciseIndex, delta),
              }))
            }
            onReplace={() => onPick(exercise.id)}
            onRemove={() =>
              onChange((current) => ({
                ...current,
                exercises: current.exercises.filter((item) => item.id !== exercise.id),
              }))
            }
          />
        ))}
        {!day.exercises.length && <p>День пуст. Добавьте упражнение перед сохранением.</p>}
        <button
          type="button"
          className="secondary"
          disabled={day.exercises.length >= 40}
          onClick={() => onPick()}
        >
          + Добавить упражнение
        </button>
      </div>
    </article>
  );
}

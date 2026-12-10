import type { Day, Plan } from '../../types';
import { PlanExerciseCard } from './PlanExerciseCard';

type Props = {
  plan: Plan;
  selected: Day | undefined;
  expanded: string[];
  hasDraft: boolean;
  onSelectDay: (id: string) => void;
  onToggleExercise: (id: string) => void;
  onEdit: () => void;
  onStart: () => void;
};

export function PlanView({
  plan,
  selected,
  expanded,
  hasDraft,
  onSelectDay,
  onToggleExercise,
  onEdit,
  onStart,
}: Props) {
  return (
    <>
      <section className="hero">
        <span className="eyebrow">МОЯ ПРОГРАММА</span>
        <h1>{plan.name}</h1>
        <p>
          {plan.goal} · Дней: {plan.days.length}
        </p>
        <button className="secondary" onClick={onEdit}>
          Редактировать план
        </button>
      </section>
      <div className="tabs">
        {plan.days.map((day) => (
          <button
            key={day.id}
            className={selected?.id === day.id ? 'selected' : ''}
            onClick={() => onSelectDay(day.id)}
          >
            {day.name}
          </button>
        ))}
      </div>
      {selected && (
        <>
          <div className="section-title">
            <h2>
              {[...new Set(selected.exercises.flatMap((exercise) => exercise.primaryMuscles))].join(
                ' · ',
              ) || selected.name}
            </h2>
            <span>{selected.exercises.length} упр.</span>
          </div>
          {selected.exercises.map((exercise, index) => (
            <PlanExerciseCard
              key={exercise.id}
              exercise={exercise}
              index={index}
              expanded={expanded.includes(exercise.id)}
              onToggle={() => onToggleExercise(exercise.id)}
            />
          ))}
          <button className="primary" onClick={onStart}>
            {hasDraft ? 'Продолжить тренировку' : 'Начать тренировку'} →
          </button>
          <details className="note">
            <summary>Рекомендации программы</summary>
            <p>{plan.progression}</p>
            <p>{plan.safety}</p>
          </details>
        </>
      )}
    </>
  );
}

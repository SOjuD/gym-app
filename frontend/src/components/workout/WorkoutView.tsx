import type { WorkoutSession } from '../../hooks/useWorkoutSession';
import { WorkoutExerciseCard } from './WorkoutExerciseCard';
import { RestTimer } from './RestTimer';

type Props = {
  session: WorkoutSession;
  onChooseDay: () => void;
  onFinish: () => void;
  onCancel: () => void;
};

export function WorkoutView({ session, onChooseDay, onFinish, onCancel }: Props) {
  const { draft, done, timer } = session;
  const active = draft?.daySnapshot;
  if (!draft || !active) {
    return (
      <section className="hero">
        <h1>{draft ? 'Восстановление тренировки' : 'Нет активной тренировки'}</h1>
        <button className="primary" onClick={onChooseDay}>
          Выбрать день
        </button>
      </section>
    );
  }
  return (
    <>
      <section className="hero">
        <span className="eyebrow">ТРЕНИРОВКА В ПРОЦЕССЕ</span>
        <h1>{active.name}</h1>
        <p>
          {done} / {active.workingSets} подходов
        </p>
        <progress value={done} max={active.workingSets} />
      </section>
      {timer.active && <RestTimer remaining={timer.remaining} onClose={timer.close} />}
      {active.exercises.map((exercise) => (
        <WorkoutExerciseCard key={exercise.id} exercise={exercise} actions={session} />
      ))}
      <label className="feedback">
        Самочувствие
        <textarea
          value={draft.feedback}
          onChange={(event) => session.setFeedback(event.target.value)}
          placeholder="Заметки, дискомфорт, восстановление"
        />
      </label>
      <button className="primary" disabled={!done} onClick={onFinish}>
        Завершить тренировку
      </button>
      <button className="secondary" onClick={onCancel}>
        Отменить тренировку
      </button>
    </>
  );
}

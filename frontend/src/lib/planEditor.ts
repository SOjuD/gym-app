import type { Exercise, ExerciseInfo, Plan } from '../types';

export const weekdays = [
  ['', 'Без привязки'],
  ['monday', 'Понедельник'],
  ['tuesday', 'Вторник'],
  ['wednesday', 'Среда'],
  ['thursday', 'Четверг'],
  ['friday', 'Пятница'],
  ['saturday', 'Суббота'],
  ['sunday', 'Воскресенье'],
];

export function move<T>(items: T[], index: number, delta: number): T[] {
  const copy = [...items];
  [copy[index], copy[index + delta]] = [copy[index + delta], copy[index]];
  return copy;
}

export function withTargets(info: ExerciseInfo, previous?: Exercise): Exercise {
  return {
    ...info,
    sets: previous?.sets ?? 3,
    reps: previous?.reps ?? { min: 8, max: 12 },
    restSeconds: previous?.restSeconds ?? { min: 90, max: 120 },
    weightKg: null,
  };
}

export function validatePlan(plan: Plan): string {
  if (plan.days.some((day) => !day.exercises.length)) {
    return 'Добавьте хотя бы одно упражнение в каждый день.';
  }
  if (
    plan.days.some((day) =>
      day.exercises.some(
        (exercise) =>
          exercise.reps.min > exercise.reps.max ||
          exercise.restSeconds.min > exercise.restSeconds.max,
      ),
    )
  ) {
    return 'Минимум диапазона не должен превышать максимум.';
  }
  if (
    plan.days.some(
      (day) => day.exercises.reduce((total, exercise) => total + exercise.sets, 0) > 100,
    )
  ) {
    return 'В одном дне может быть не более 100 подходов.';
  }
  return '';
}

import type { Day, Plan, StoredDay, StoredPlan } from '../types';

const legacyDayNames: Record<string, string> = {
  PUSH: 'Грудь и плечи',
  PULL: 'Спина',
  LEGS: 'Ноги',
};

function normalizeDay(day: StoredDay, isLegacyPlan: boolean): Day {
  let exercises = day.exercises;
  if (isLegacyPlan) {
    exercises = exercises.map((exercise) => ({
      ...exercise,
      name: exercise.name.replace(' Glute Drive', ''),
    }));
  }
  return {
    ...day,
    id: day.id ?? day.type,
    name: day.name ?? legacyDayNames[day.type] ?? day.type,
    exercises,
  };
}

export function normalizePlan(plan: StoredPlan | null): Plan | null {
  if (!plan) {
    return null;
  }
  const isLegacyPlan = !plan.version;
  return {
    ...plan,
    version: plan.version ?? 1,
    name: isLegacyPlan ? 'Грудь и плечи / Спина / Ноги' : plan.name,
    days: plan.days.map((day) => normalizeDay(day, isLegacyPlan)),
  };
}

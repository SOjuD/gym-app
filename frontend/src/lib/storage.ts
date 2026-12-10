import { normalizePlan } from './plan';
import type { Draft, StoredPlan, Workout } from '../types';

const STORAGE_PREFIX = 'trainings:';

export function read<T>(key: string, fallback: T): T {
  try {
    const storedValue = localStorage.getItem(STORAGE_PREFIX + key);
    return JSON.parse(storedValue || 'null') ?? fallback;
  } catch {
    return fallback;
  }
}

export function write(key: string, value: unknown) {
  localStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(value));
}

export function readWorkouts(key: string): Workout[] {
  const cachedPlan = normalizePlan(read<StoredPlan | null>('plan', null));
  const savedWorkouts = read<Workout[]>(key, []);
  return savedWorkouts.map((workout) => {
    let daySnapshot = workout.daySnapshot ?? undefined;
    const matchesCachedVersion = cachedPlan?.version === (workout.planVersion ?? 1);
    if (!daySnapshot && matchesCachedVersion) {
      daySnapshot = cachedPlan.days.find((day) => day.id === workout.day);
    }
    return { ...workout, daySnapshot };
  });
}

export function readDraft(): Draft | null {
  const savedDraft = read<Draft | null>('draft', null);
  const cachedPlan = normalizePlan(read<StoredPlan | null>('plan', null));
  if (!savedDraft || savedDraft.daySnapshot || !cachedPlan) {
    return savedDraft;
  }
  if (cachedPlan.version !== (savedDraft.planVersion ?? 1)) {
    return savedDraft;
  }
  const daySnapshot = cachedPlan.days.find((day) => day.id === savedDraft.day);
  if (!daySnapshot) {
    return savedDraft;
  }
  return { ...savedDraft, planVersion: cachedPlan.version, daySnapshot };
}

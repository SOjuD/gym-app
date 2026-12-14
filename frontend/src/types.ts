export type Range = { min: number; max: number; perSide?: boolean };
export type ExerciseInfo = {
  id: string;
  name: string;
  nameEn: string;
  primaryMuscles: string[];
  secondaryMuscles?: string[];
  equipment: string;
  technique: string;
  imageUrl: string;
  imageSourceUrl?: string;
  imageNote?: string;
  source?: string;
  previousExerciseIds?: string[];
  additionalImageUrls?: string[];
};
export type Exercise = ExerciseInfo & {
  sets: number;
  reps: Range;
  restSeconds: Range;
  weightKg: number | null;
};
export type Day = {
  id: string;
  name: string;
  type: string;
  weekday: string;
  muscleGroups: string[];
  exercises: Exercise[];
  workingSets: number;
};
export type Plan = {
  version: number;
  name: string;
  goal: string;
  days: Day[];
  safety: string;
  progression: string;
};
export type WorkoutSetResult = {
  exerciseId: string;
  number: number;
  weight: number | null;
  reps: number;
};
export type AppTab = 'plan' | 'workout' | 'history';
export type DraftSet = { weight: string; reps: string; done: boolean };
export type Workout = {
  id: string;
  day: string;
  planVersion?: number;
  daySnapshot?: Day;
  startedAt: string;
  completedAt: string;
  sets: WorkoutSetResult[];
  feedback: string;
};
export type Draft = {
  id: string;
  day: string;
  planVersion?: number;
  daySnapshot?: Day;
  startedAt: string;
  sets: Record<string, DraftSet>;
  feedback: string;
};

export type StoredDay = Omit<Day, 'id' | 'name'> & { id?: string; name?: string };
export type StoredPlan = Omit<Plan, 'version' | 'days'> & {
  version?: number;
  days: StoredDay[];
};

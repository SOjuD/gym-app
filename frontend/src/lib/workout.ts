import type { Day, DraftSet, Exercise, Workout, WorkoutSetResult } from '../types';

export function getSetKey(exerciseId: string, setNumber: number): string {
  return exerciseId + ':' + setNumber;
}

export function getDefaultSet(exercise: Exercise, setNumber: number, history: Workout[]): DraftSet {
  const historicalExerciseIds = new Set([exercise.id]);
  if (Array.isArray(exercise.previousExerciseIds)) {
    for (const previousId of exercise.previousExerciseIds) {
      if (typeof previousId === 'string') {
        historicalExerciseIds.add(previousId);
      }
    }
  }
  const previousSet = history
    .flatMap((workout) => workout.sets)
    .find((result) => historicalExerciseIds.has(result.exerciseId) && result.number === setNumber);

  return {
    weight: String(previousSet?.weight ?? exercise.weightKg ?? ''),
    reps: String(exercise.reps.min),
    done: false,
  };
}

export function collectCompletedSets(
  day: Day,
  getSet: (exercise: Exercise, setNumber: number) => DraftSet,
): WorkoutSetResult[] {
  const completedSets: WorkoutSetResult[] = [];
  for (const exercise of day.exercises) {
    for (let setNumber = 1; setNumber <= exercise.sets; setNumber += 1) {
      const draftSet = getSet(exercise, setNumber);
      if (!draftSet.done) {
        continue;
      }
      completedSets.push({
        exerciseId: exercise.id,
        number: setNumber,
        weight: draftSet.weight === '' ? null : Number(draftSet.weight),
        reps: Number(draftSet.reps),
      });
    }
  }
  return completedSets;
}

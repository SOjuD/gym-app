import { useEffect, useState } from 'react';
import { createId } from '../lib/identifiers';
import type { Day, Draft, DraftSet, Exercise, Plan, Workout } from '../types';
import { read, write } from '../lib/storage';
import { collectCompletedSets, getDefaultSet, getSetKey } from '../lib/workout';
import { useRestTimer } from './useRestTimer';

export function useWorkoutSession(history: Workout[], onComplete: (workout: Workout) => void) {
  const [draft, setDraft] = useState<Draft | null>(() => read('draft', null));
  const timer = useRestTimer();

  useEffect(() => {
    write('draft', draft);
  }, [draft]);

  const start = (plan: Plan, day: Day | undefined) => {
    if (draft) {
      return true;
    }
    if (!day) {
      return false;
    }
    setDraft({
      id: createId(),
      day: day.id,
      planVersion: plan.version,
      daySnapshot: structuredClone(day),
      startedAt: new Date().toISOString(),
      sets: {},
      feedback: '',
    });
    return true;
  };

  const getSet = (exercise: Exercise, setNumber: number): DraftSet => {
    const savedSet = draft?.sets[getSetKey(exercise.id, setNumber)];
    return savedSet ?? getDefaultSet(exercise, setNumber, history);
  };

  const updateSet = (exercise: Exercise, setNumber: number, patch: Partial<DraftSet>) => {
    const previousSet = getSet(exercise, setNumber);
    setDraft((current) =>
      current
        ? {
            ...current,
            sets: {
              ...current.sets,
              [getSetKey(exercise.id, setNumber)]: { ...previousSet, ...patch },
            },
          }
        : current,
    );
  };

  const toggleSet = (exercise: Exercise, setNumber: number) => {
    const draftSet = getSet(exercise, setNumber);
    updateSet(exercise, setNumber, { done: !draftSet.done });
    if (!draftSet.done) {
      timer.start(exercise.restSeconds.min);
    }
  };

  const setFeedback = (feedback: string) => {
    if (draft) {
      setDraft({ ...draft, feedback });
    }
  };

  const finish = () => {
    const activeDay = draft?.daySnapshot;
    if (!draft || !activeDay) {
      return false;
    }
    const sets = collectCompletedSets(activeDay, getSet);
    if (!sets.length) {
      return false;
    }
    const isPartialWorkout = sets.length < activeDay.workingSets;
    if (isPartialWorkout && !confirm('Завершить неполную тренировку?')) {
      return false;
    }
    onComplete({
      id: draft.id,
      day: draft.day,
      planVersion: draft.planVersion,
      daySnapshot: activeDay,
      startedAt: draft.startedAt,
      completedAt: new Date().toISOString(),
      sets,
      feedback: draft.feedback,
    });
    setDraft(null);
    timer.close();
    return true;
  };

  const cancel = () => {
    if (!confirm('Удалить незавершённую тренировку?')) {
      return false;
    }
    setDraft(null);
    timer.close();
    return true;
  };

  const done = Object.values(draft?.sets ?? {}).filter((set) => set.done).length;
  return { draft, timer, done, start, getSet, updateSet, toggleSet, setFeedback, finish, cancel };
}

export type WorkoutSession = ReturnType<typeof useWorkoutSession>;

import { useEffect, useState } from 'react';
import { createId } from '../lib/identifiers';
import { normalizePlan } from '../lib/plan';
import type { Day, Draft, DraftSet, Exercise, Plan, StoredPlan, Workout } from '../types';
import { readDraft, write } from '../lib/storage';
import { collectCompletedSets, getDefaultSet, getSetKey } from '../lib/workout';
import { useRestTimer } from './useRestTimer';

export function useWorkoutSession(
  history: Workout[],
  onComplete: (workout: Workout) => void,
  onMessage: (message: string) => void,
) {
  const [draft, setDraft] = useState<Draft | null>(readDraft);
  const timer = useRestTimer();

  useEffect(() => {
    write('draft', draft);
  }, [draft]);

  useEffect(() => {
    if (!draft || draft.daySnapshot) {
      return;
    }
    let cancelled = false;
    fetch('/api/v1/plans/' + (draft.planVersion ?? 1))
      .then((response) => {
        if (!response.ok) {
          throw Error();
        }
        return response.json();
      })
      .then((plan: StoredPlan) => {
        const snapshot = normalizePlan(plan)?.days.find((day) => day.id === draft.day);
        if (!cancelled && snapshot) {
          setDraft((current) =>
            current ? { ...current, planVersion: plan.version, daySnapshot: snapshot } : current,
          );
        }
      })
      .catch(() => {
        if (!cancelled) {
          onMessage(
            'Не удалось восстановить план активной тренировки. Подключитесь к серверу и перезагрузите страницу. Черновик сохранён.',
          );
        }
      });
    return () => {
      cancelled = true;
    };
  }, [draft, onMessage]);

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
      planVersion: draft.planVersion ?? 1,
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

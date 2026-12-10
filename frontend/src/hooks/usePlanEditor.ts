import { useState } from 'react';
import type { SubmitEvent } from 'react';
import { flushSync } from 'react-dom';
import { api } from '../lib/api';
import { createId } from '../lib/identifiers';
import type { Day, ExerciseInfo, Plan } from '../types';
import { move, validatePlan, withTargets } from '../lib/planEditor';
import { useUnsavedChanges } from './useUnsavedChanges';

export function usePlanEditor(plan: Plan, onSaved: (plan: Plan) => void, onCancel: () => void) {
  const [edited, setEdited] = useState<Plan>(() => structuredClone(plan));
  const [collapsedDays, setCollapsedDays] = useState<Set<string>>(() => new Set());
  const [picker, setPicker] = useState<{ dayId: string; exerciseId?: string } | null>(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const hasUnsavedChanges = JSON.stringify(edited) !== JSON.stringify(plan);
  useUnsavedChanges(hasUnsavedChanges);

  const updateMetadata = (patch: Partial<Pick<Plan, 'name' | 'goal'>>) =>
    setEdited((current) => ({ ...current, ...patch }));
  const updateDay = (id: string, update: (day: Day) => Day) =>
    setEdited((current) => ({
      ...current,
      days: current.days.map((day) => (day.id === id ? update(day) : day)),
    }));
  const moveDay = (index: number, delta: number) =>
    setEdited((current) => ({ ...current, days: move(current.days, index, delta) }));
  const deleteDay = (day: Day) => {
    if (confirm('Удалить день «' + day.name + '» из плана? История сохранится.')) {
      setEdited((current) => ({
        ...current,
        days: current.days.filter((item) => item.id !== day.id),
      }));
    }
  };
  const addDay = () =>
    setEdited((current) => ({
      ...current,
      days: [
        ...current.days,
        {
          id: 'day_' + createId(),
          name: 'День ' + (current.days.length + 1),
          type: '',
          weekday: '',
          muscleGroups: [],
          exercises: [],
          workingSets: 0,
        },
      ],
    }));

  const toggleDay = (id: string) =>
    setCollapsedDays((current) => {
      const next = new Set(current);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  const revealDay = (id: string) =>
    flushSync(() =>
      setCollapsedDays((current) => {
        const next = new Set(current);
        next.delete(id);
        return next;
      }),
    );

  const openPicker = (dayId: string, exerciseId?: string) => setPicker({ dayId, exerciseId });
  const closePicker = () => setPicker(null);
  const choose = (info: ExerciseInfo) => {
    if (!picker) {
      return;
    }
    updateDay(picker.dayId, (day) => {
      if (!picker.exerciseId) {
        return { ...day, exercises: [...day.exercises, withTargets(info)] };
      }
      const exercises = day.exercises.map((exercise) => {
        if (exercise.id === picker.exerciseId) {
          return withTargets(info, exercise);
        }
        return exercise;
      });
      return { ...day, exercises };
    });
    closePicker();
  };
  const save = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const validationError = validatePlan(edited);
    setError(validationError);
    if (validationError) {
      return;
    }
    setSaving(true);
    try {
      const savedPlan = await api<Plan>('/api/v1/plan', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(edited),
      });
      onSaved(savedPlan);
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setSaving(false);
    }
  };
  const cancel = () => {
    if (!hasUnsavedChanges || confirm('Отменить несохранённые изменения плана?')) {
      onCancel();
    }
  };

  return {
    edited,
    saving,
    error,
    collapsedDays,
    picker,
    updateMetadata,
    updateDay,
    moveDay,
    deleteDay,
    addDay,
    toggleDay,
    revealDay,
    openPicker,
    closePicker,
    choose,
    save,
    cancel,
  };
}

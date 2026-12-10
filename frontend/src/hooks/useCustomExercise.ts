import { useState } from 'react';
import type { SubmitEvent } from 'react';
import { api } from '../lib/api';
import type { ExerciseInfo } from '../types';

export function useCustomExercise(onSaved: (exercise: ExerciseInfo) => void) {
  const [name, setName] = useState('');
  const [muscles, setMuscles] = useState('');
  const [equipment, setEquipment] = useState('machine');
  const [technique, setTechnique] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const submit = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      const primaryMuscles = muscles
        .split(',')
        .map((muscle) => muscle.trim())
        .filter(Boolean);
      const exercise = await api<ExerciseInfo>('/api/v1/exercises', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, primaryMuscles, equipment, technique, imageUrl }),
      });
      onSaved(exercise);
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setSaving(false);
    }
  };
  return {
    name,
    setName,
    muscles,
    setMuscles,
    equipment,
    setEquipment,
    technique,
    setTechnique,
    imageUrl,
    setImageUrl,
    error,
    saving,
    submit,
  };
}

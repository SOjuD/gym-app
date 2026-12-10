import type { ExerciseInfo } from '../../types';
import { useCustomExercise } from '../../hooks/useCustomExercise';

type Props = { onSaved: (exercise: ExerciseInfo) => void; onCancel: () => void };

export function CustomExerciseForm({ onSaved, onCancel }: Props) {
  const {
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
  } = useCustomExercise(onSaved);
  return (
    <form onSubmit={submit}>
      <p>
        Упражнение сохранится в общем каталоге и будет добавлено в этот день. План сохраните
        отдельно.
      </p>
      <fieldset disabled={saving} className="editor-fields">
        <label>
          Название упражнения
          <input
            required
            autoFocus
            maxLength={200}
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </label>
        <label>
          Мышцы через запятую
          <input
            placeholder="Грудь, Трицепс"
            value={muscles}
            onChange={(event) => setMuscles(event.target.value)}
          />
        </label>
        <label>
          Оборудование
          <select value={equipment} onChange={(event) => setEquipment(event.target.value)}>
            {[
              ['machine', 'Тренажёр'],
              ['cable', 'Блок'],
              ['dumbbell', 'Гантели'],
              ['barbell', 'Штанга'],
              ['body only', 'Собственный вес'],
              ['other', 'Другое'],
            ].map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Техника
          <textarea
            maxLength={12000}
            value={technique}
            onChange={(event) => setTechnique(event.target.value)}
          />
        </label>
        <label>
          Ссылка на фото (необязательно)
          <input
            type="url"
            maxLength={2000}
            placeholder="https://…"
            value={imageUrl}
            onChange={(event) => setImageUrl(event.target.value)}
          />
        </label>
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <button className="primary" type="submit">
          {saving ? 'Сохранение…' : 'Создать и добавить'}
        </button>
        <button className="secondary" type="button" onClick={onCancel}>
          К каталогу
        </button>
      </fieldset>
    </form>
  );
}

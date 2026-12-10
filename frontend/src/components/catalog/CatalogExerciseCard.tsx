import type { ExerciseInfo } from '../../types';

type Props = {
  exercise: ExerciseInfo;
  selected: boolean;
  onChoose: (exercise: ExerciseInfo) => void;
};

export function CatalogExerciseCard({ exercise, selected, onChoose }: Props) {
  return (
    <article className="catalog-item">
      <div className="catalog-summary">
        {exercise.imageUrl && (
          <img
            src={exercise.imageUrl}
            alt=""
            loading="lazy"
            onError={(event) => {
              event.currentTarget.hidden = true;
            }}
          />
        )}
        <div>
          <b>{exercise.name}</b>
          <p className="muted">
            {exercise.primaryMuscles.join(' · ')}
            {exercise.source === 'custom' ? ' · своё' : ''}
          </p>
        </div>
        <button className="choose" disabled={selected} onClick={() => onChoose(exercise)}>
          {selected ? 'В плане' : 'Выбрать'}
        </button>
      </div>
      <details>
        <summary>Техника и фото</summary>
        <p className="technique">
          {exercise.technique || 'Описание техники на русском пока не добавлено.'}
        </p>
        {exercise.imageUrl && (
          <img
            className="catalog-preview"
            src={exercise.imageUrl}
            alt={exercise.name}
            loading="lazy"
          />
        )}
      </details>
    </article>
  );
}

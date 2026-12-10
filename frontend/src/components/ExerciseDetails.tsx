import type { Exercise } from '../types';

export function ExerciseDetails({ exercise }: { exercise: Exercise }) {
  return (
    <div className="detail">
      {exercise.imageUrl ? (
        <img
          key={exercise.imageUrl}
          src={exercise.imageUrl}
          alt={exercise.name}
          loading="lazy"
          onError={(event) => {
            event.currentTarget.hidden = true;
            event.currentTarget.nextElementSibling?.removeAttribute('hidden');
          }}
        />
      ) : (
        <p>Фото не добавлено.</p>
      )}
      <p hidden>Фото недоступно. Открой источник при подключении к интернету.</p>
      <p className="technique">
        {exercise.technique || 'Описание техники на русском пока не добавлено.'}
      </p>
      {exercise.imageNote && <p className="muted">{exercise.imageNote}</p>}
      {exercise.imageSourceUrl && (
        <a href={exercise.imageSourceUrl} target="_blank" rel="noreferrer">
          Источник изображения ↗
        </a>
      )}
    </div>
  );
}

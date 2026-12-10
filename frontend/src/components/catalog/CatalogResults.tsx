import type { ExerciseInfo } from '../../types';
import { CATALOG_PAGE_SIZE } from '../../hooks/useExerciseCatalog';
import type { ExerciseCatalog } from '../../hooks/useExerciseCatalog';
import { CatalogExerciseCard } from './CatalogExerciseCard';

type Props = {
  catalog: ExerciseCatalog;
  selected: string[];
  onChoose: (exercise: ExerciseInfo) => void;
};

export function CatalogResults({ catalog, selected, onChoose }: Props) {
  const { loading, error, results, offset, setOffset, retry } = catalog;
  return (
    <>
      {loading ? (
        <p role="status">Загрузка каталога…</p>
      ) : error ? (
        <div role="alert">
          <p className="error">{error}</p>
          <button className="secondary" onClick={retry}>
            Повторить загрузку
          </button>
        </div>
      ) : (
        <>
          <p role="status" className="muted">
            Найдено: {results.total}
          </p>
          {!results.total && <p>Нет совпадений. Измените поиск или создайте своё упражнение.</p>}
          {results.items.map((exercise) => (
            <CatalogExerciseCard
              key={exercise.id}
              exercise={exercise}
              selected={selected.includes(exercise.id)}
              onChoose={onChoose}
            />
          ))}
          <div className="pagination">
            <button
              disabled={offset === 0}
              onClick={() =>
                setOffset((currentOffset) => Math.max(0, currentOffset - CATALOG_PAGE_SIZE))
              }
            >
              ← Назад
            </button>
            <span>
              {results.total ? offset + 1 : 0}–{Math.min(offset + CATALOG_PAGE_SIZE, results.total)}{' '}
              / {results.total}
            </span>
            <button
              disabled={offset + CATALOG_PAGE_SIZE >= results.total}
              onClick={() => setOffset((currentOffset) => currentOffset + CATALOG_PAGE_SIZE)}
            >
              Далее →
            </button>
          </div>
        </>
      )}
    </>
  );
}

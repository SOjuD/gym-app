import { useEffect, useRef, useState } from 'react';
import type { ExerciseInfo } from '../../types';
import { useExerciseCatalog } from '../../hooks/useExerciseCatalog';
import { CatalogFilters } from './CatalogFilters';
import { CatalogResults } from './CatalogResults';
import { CustomExerciseForm } from './CustomExerciseForm';

type Props = {
  selected: string[];
  onChoose: (exercise: ExerciseInfo) => void;
  onClose: () => void;
};

export function ExercisePicker({ selected, onChoose, onClose }: Props) {
  const [custom, setCustom] = useState(false);
  const catalog = useExerciseCatalog(custom);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialogElement = dialog.current!;
    dialogElement.showModal();
    return () => dialogElement.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      className="catalog-dialog"
      aria-labelledby="catalog-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <div className="catalog-header">
        <h2 id="catalog-title">{custom ? 'Своё упражнение' : 'Выбрать упражнение'}</h2>
        <button aria-label="Закрыть каталог" onClick={onClose}>
          ×
        </button>
      </div>
      {custom ? (
        <CustomExerciseForm onSaved={onChoose} onCancel={() => setCustom(false)} />
      ) : (
        <>
          <p className="muted">{catalog.filters.total} упражнений в локальном каталоге</p>
          <CatalogFilters catalog={catalog} />
          <button className="secondary" onClick={() => setCustom(true)}>
            + Создать своё упражнение
          </button>
          <CatalogResults catalog={catalog} selected={selected} onChoose={onChoose} />
          <p className="muted">
            <a href="https://github.com/yuhonas/free-exercise-db" target="_blank" rel="noreferrer">
              Free Exercise DB
            </a>{' '}
            · Unlicense. Каталог хранится на сервере; фотографии загружаются из внешних источников.
          </p>
        </>
      )}
    </dialog>
  );
}

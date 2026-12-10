import type { ExerciseCatalog } from '../../hooks/useExerciseCatalog';

export function CatalogFilters({ catalog }: { catalog: ExerciseCatalog }) {
  const { query, setQuery, muscle, setMuscle, equipment, setEquipment, filters, setOffset } =
    catalog;
  return (
    <>
      <label>
        Поиск по названию, мышце или оборудованию
        <input
          autoFocus
          type="search"
          value={query}
          maxLength={200}
          placeholder="Например: жим гантелей или грудь"
          onChange={(event) => {
            setQuery(event.target.value);
            setOffset(0);
          }}
        />
      </label>
      <div className="filter-fields">
        <label>
          Мышцы
          <select
            value={muscle}
            onChange={(event) => {
              setMuscle(event.target.value);
              setOffset(0);
            }}
          >
            <option value="">Все мышцы</option>
            {filters.muscles.map((muscleName) => (
              <option key={muscleName}>{muscleName}</option>
            ))}
          </select>
        </label>
        <label>
          Оборудование
          <select
            value={equipment}
            onChange={(event) => {
              setEquipment(event.target.value);
              setOffset(0);
            }}
          >
            <option value="">Всё оборудование</option>
            {filters.equipment
              .filter((equipmentOption) => equipmentOption.id)
              .map((equipmentOption) => (
                <option key={equipmentOption.id} value={equipmentOption.id}>
                  {equipmentOption.name}
                </option>
              ))}
          </select>
        </label>
      </div>
    </>
  );
}

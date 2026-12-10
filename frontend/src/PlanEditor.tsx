import type { Plan } from './types';
import { usePlanEditor } from './hooks/usePlanEditor';
import { PlanDayEditor } from './components/editor/PlanDayEditor';
import { ExercisePicker } from './components/catalog/ExercisePicker';

type Props = { plan: Plan; onSaved: (plan: Plan) => void; onCancel: () => void };

export function PlanEditor({ plan, onSaved, onCancel }: Props) {
  const editor = usePlanEditor(plan, onSaved, onCancel);
  const { edited, saving, error, picker } = editor;

  return (
    <section className="editor">
      <div className="hero">
        <span className="eyebrow">МОЯ ПРОГРАММА</span>
        <h1>Редактор плана</h1>
        <p>Дни идут по порядку. Назовите их как удобно и выберите упражнения.</p>
      </div>
      <form onSubmit={editor.save}>
        <fieldset disabled={saving} className="editor-fields">
          <label>
            Название программы
            <input
              required
              maxLength={200}
              value={edited.name}
              onChange={(event) => editor.updateMetadata({ name: event.target.value })}
            />
          </label>
          <label>
            Цель
            <input
              maxLength={1000}
              value={edited.goal}
              onChange={(event) => editor.updateMetadata({ goal: event.target.value })}
            />
          </label>
          {edited.days.map((day, index) => (
            <PlanDayEditor
              key={day.id}
              day={day}
              index={index}
              dayCount={edited.days.length}
              collapsed={editor.collapsedDays.has(day.id)}
              onToggle={() => editor.toggleDay(day.id)}
              onReveal={() => editor.revealDay(day.id)}
              onChange={(update) => editor.updateDay(day.id, update)}
              onMove={(delta) => editor.moveDay(index, delta)}
              onDelete={() => editor.deleteDay(day)}
              onPick={(exerciseId) => editor.openPicker(day.id, exerciseId)}
            />
          ))}
          <button
            type="button"
            className="secondary"
            disabled={edited.days.length >= 14}
            onClick={editor.addDay}
          >
            + Добавить день
          </button>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <div className="editor-save">
            <button className="primary" type="submit">
              {saving ? 'Сохранение…' : 'Сохранить план'}
            </button>
            <button type="button" className="secondary" onClick={editor.cancel}>
              Отмена
            </button>
          </div>
        </fieldset>
      </form>
      {picker && (
        <ExercisePicker
          onClose={editor.closePicker}
          onChoose={editor.choose}
          selected={edited.days
            .find((day) => day.id === picker.dayId)!
            .exercises.map((exercise) => exercise.id)}
        />
      )}
    </section>
  );
}

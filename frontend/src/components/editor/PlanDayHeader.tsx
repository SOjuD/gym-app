import type { Day } from '../../types';

type Props = {
  day: Day;
  index: number;
  dayCount: number;
  collapsed: boolean;
  onToggle: () => void;
  onMove: (delta: number) => void;
  onDelete: () => void;
};

export function PlanDayHeader({
  day,
  index,
  dayCount,
  collapsed,
  onToggle,
  onMove,
  onDelete,
}: Props) {
  return (
    <div className="day-header">
      <h2>
        <span className="day-number">День {index + 1}</span>
        <span className="day-name">{day.name}</span>
        <span className="day-count">Упражнений: {day.exercises.length}</span>
      </h2>
      <div className="actions day-actions">
        <button
          type="button"
          aria-label={'Поднять день ' + (index + 1)}
          disabled={index === 0}
          onClick={() => onMove(-1)}
        >
          ↑
        </button>
        <button
          type="button"
          aria-label={'Опустить день ' + (index + 1)}
          disabled={index === dayCount - 1}
          onClick={() => onMove(1)}
        >
          ↓
        </button>
        <button type="button" className="danger" disabled={dayCount === 1} onClick={onDelete}>
          Удалить день
        </button>
        <button
          type="button"
          className="day-toggle"
          aria-expanded={!collapsed}
          aria-controls={'plan-day-' + day.id}
          aria-label={
            (collapsed ? 'Развернуть' : 'Свернуть') + ' день ' + (index + 1) + ': ' + day.name
          }
          title={collapsed ? 'Развернуть день' : 'Свернуть день'}
          onClick={onToggle}
        >
          <svg
            className="day-chevron"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="m6 9 6 6 6-6" />
          </svg>
        </button>
      </div>
    </div>
  );
}

import type { AppTab } from '../types';

const tabs: [AppTab, string, string][] = [
  ['plan', '▤', 'План'],
  ['workout', '✳', 'Тренировка'],
  ['history', '◷', 'История'],
];

type Props = { tab: AppTab; hasDraft: boolean; onSelect: (tab: AppTab) => void };

export function AppNavigation({ tab, hasDraft, onSelect }: Props) {
  return (
    <nav>
      {tabs.map(([key, icon, label]) => (
        <button key={key} className={tab === key ? 'current' : ''} onClick={() => onSelect(key)}>
          <span>{icon}</span>
          {label}
          {key === 'workout' && hasDraft ? ' •' : ''}
        </button>
      ))}
    </nav>
  );
}

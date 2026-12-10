type Props = { remaining: number; onClose: () => void };

export function RestTimer({ remaining, onClose }: Props) {
  return (
    <div className="timer">
      <span>Отдых</span>
      <strong>
        {Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2, '0')}
      </strong>
      <button onClick={onClose}>Закрыть</button>
    </div>
  );
}

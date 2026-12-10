export function AppHeader({ online }: { online: boolean }) {
  return (
    <header>
      <div className="brand">
        <span className="logo">✳</span>
        <div>
          <b>ТРЕНИРОВКИ</b>
          <small>ЛИЧНАЯ ПРОГРАММА</small>
        </div>
      </div>
      <span className="status">
        <i className={online ? 'green' : ''} />
        {online ? 'В сети' : 'Нет сети'}
      </span>
    </header>
  );
}

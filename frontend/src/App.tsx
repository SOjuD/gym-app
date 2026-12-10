import { useState } from 'react';
import type { ReactNode } from 'react';
import type { AppTab, Plan } from './types';
import { usePlan } from './hooks/usePlan';
import { useWorkoutHistory } from './hooks/useWorkoutHistory';
import { useWorkoutSession } from './hooks/useWorkoutSession';
import { AppHeader } from './components/AppHeader';
import { AppNavigation } from './components/AppNavigation';
import { PlanView } from './components/plan/PlanView';
import { WorkoutView } from './components/workout/WorkoutView';
import { HistoryView } from './components/history/HistoryView';
import { PlanEditor } from './PlanEditor';

export function App() {
  const [message, setMessage] = useState('');
  const { plan, acceptPlan, refreshPlan } = usePlan(setMessage);
  const history = useWorkoutHistory(setMessage);
  const session = useWorkoutSession(history.workouts, history.enqueue, setMessage);
  const [selectedDayId, setSelectedDayId] = useState(() => session.draft?.day ?? 'PUSH');
  const [tab, setTab] = useState<AppTab>(() => (session.draft ? 'workout' : 'plan'));
  const [expandedExerciseIds, setExpandedExerciseIds] = useState<string[]>([]);
  const [isEditing, setIsEditing] = useState(false);
  const selectedDay = plan?.days.find((day) => day.id === selectedDayId) ?? plan?.days[0];

  const openEditor = async () => {
    try {
      await refreshPlan();
      setMessage('');
      setIsEditing(true);
    } catch (error) {
      setMessage((error as Error).message);
    }
  };
  const onPlanSaved = (updatedPlan: Plan) => {
    acceptPlan(updatedPlan);
    setIsEditing(false);
    setMessage('План сохранён.');
    setExpandedExerciseIds([]);
  };
  const startWorkout = () => {
    if (plan && session.start(plan, selectedDay)) {
      setTab('workout');
    }
  };
  const finishWorkout = () => {
    if (session.finish()) {
      setTab('history');
      void history.sync();
    }
  };
  const cancelWorkout = () => {
    if (session.cancel()) {
      setTab('plan');
    }
  };
  const toggleExercise = (exerciseId: string) => {
    setExpandedExerciseIds((current) => {
      if (current.includes(exerciseId)) {
        return current.filter((id) => id !== exerciseId);
      }
      return [...current, exerciseId];
    });
  };

  let content: ReactNode = null;
  if (!plan) {
    content = (
      <section className="hero">
        <h1>Загрузка плана</h1>
        <p>Для первого запуска нужно подключение к серверу.</p>
      </section>
    );
  } else if (isEditing) {
    content = <PlanEditor plan={plan} onCancel={() => setIsEditing(false)} onSaved={onPlanSaved} />;
  } else if (tab === 'plan') {
    content = (
      <PlanView
        plan={plan}
        selected={selectedDay}
        expanded={expandedExerciseIds}
        hasDraft={!!session.draft}
        onSelectDay={setSelectedDayId}
        onToggleExercise={toggleExercise}
        onEdit={() => void openEditor()}
        onStart={startWorkout}
      />
    );
  } else if (tab === 'workout') {
    content = (
      <WorkoutView
        session={session}
        onChooseDay={() => setTab('plan')}
        onFinish={finishWorkout}
        onCancel={cancelWorkout}
      />
    );
  } else if (tab === 'history') {
    content = (
      <HistoryView
        plan={plan}
        workouts={history.workouts}
        pending={history.pending}
        onSync={() => void history.sync()}
      />
    );
  }

  return (
    <main>
      <AppHeader online={history.online} />
      {content}
      {message && <p className="note">{message}</p>}
      {!isEditing && <AppNavigation tab={tab} hasDraft={!!session.draft} onSelect={setTab} />}
    </main>
  );
}

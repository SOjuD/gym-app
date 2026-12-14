import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import type { Plan } from '../types';
import { read, write } from '../lib/storage';

export function usePlan(onMessage: (message: string) => void) {
  const [plan, setPlan] = useState<Plan | null>(() => read<Plan | null>('plan', null));

  useEffect(() => {
    api<Plan>('/api/v1/plan')
      .then((loaded) => {
        write('plan', loaded);
        setPlan(loaded);
      })
      .catch(() => onMessage('Сервер недоступен. Показан сохранённый план.'));
  }, [onMessage]);

  const acceptPlan = (updated: Plan) => {
    write('plan', updated);
    setPlan(updated);
  };

  const refreshPlan = async () => {
    const updated = await api<Plan>('/api/v1/plan');
    acceptPlan(updated);
  };

  return { plan, acceptPlan, refreshPlan };
}

import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { normalizePlan } from '../lib/plan';
import type { Plan } from '../types';
import { read, write } from '../lib/storage';

export function usePlan(onMessage: (message: string) => void) {
  const [plan, setPlan] = useState<Plan | null>(() => normalizePlan(read('plan', null)));

  useEffect(() => {
    fetch('/api/v1/plan')
      .then((response) => {
        if (!response.ok) {
          throw Error();
        }
        return response.json();
      })
      .then((loaded) => {
        write('plan', loaded);
        setPlan(normalizePlan(loaded));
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

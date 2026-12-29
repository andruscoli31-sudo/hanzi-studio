// Hook: la chiave del giorno corrente, che si aggiorna da sola a mezzanotte e quando si torna sull'app.
import { useEffect, useState } from 'react';
import { dayKey, msToMidnight } from '../core/day';

export function useToday(): string {
  const [today, setToday] = useState(() => dayKey(new Date()));
  useEffect(() => {
    const check = () => setToday(dayKey(new Date()));
    const timer = window.setTimeout(check, msToMidnight(new Date()) + 500);
    document.addEventListener('visibilitychange', check);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', check);
    };
  }, [today]);
  return today;
}

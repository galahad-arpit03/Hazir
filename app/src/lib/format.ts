import { useEffect, useMemo, useState } from 'react';

import { useStore } from '@/data/store';
import { useT } from '@/i18n';
import { addDays, at, dayOf, type Day } from './dates';

/** Dates and times in the reader's language. */
export function useFormat() {
  const { language } = useStore();
  const t = useT();
  return useMemo(() => {
    const locale = language === 'hi' ? 'hi-IN' : 'en-IN';
    const day = (d: Day) => {
      const today = dayOf(new Date());
      if (d === today) return t('common.today');
      if (d === addDays(today, -1)) return t('common.yesterday');
      return at(d, '12:00').toLocaleDateString(locale, { weekday: 'short', day: 'numeric', month: 'short' });
    };
    const time = (d: Date) => d.toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit' });
    return {
      day,
      time,
      clock: (hhmm: string) => time(at(dayOf(new Date()), hhmm)),
      when: (iso: string) => `${day(dayOf(new Date(iso)))}, ${time(new Date(iso))}`,
      month: (d: Date) => d.toLocaleDateString(locale, { month: 'long', year: 'numeric' }),
      weekday: (d: Day) => at(d, '12:00').toLocaleDateString(locale, { weekday: 'short' }),
      date: (d: Day) => at(d, '12:00').toLocaleDateString(locale, { day: 'numeric', month: 'short' }),
    };
  }, [language, t]);
}

/** The current time, refreshed every 30 seconds so cut-offs and closing times stay right on screen. */
export function useNow() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

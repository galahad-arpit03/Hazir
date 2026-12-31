import { Redirect, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';

import { DEMO } from '@/data/seed';
import { useStore } from '@/data/store';

/** `/?as=student`, `warden`, `admin` or `platform` opens a sample account directly. */
export default function Index() {
  const { session, openSample } = useStore();
  const { as } = useLocalSearchParams<{ as?: string }>();
  const wanted = as && as in DEMO ? DEMO[as as keyof typeof DEMO] : undefined;
  const opening = !!wanted && session?.userId !== wanted;

  useEffect(() => {
    if (wanted && opening) openSample(wanted);
  }, [wanted, opening, openSample]);

  if (opening) return null;
  return <Redirect href={session ? '/home' : '/login'} />;
}

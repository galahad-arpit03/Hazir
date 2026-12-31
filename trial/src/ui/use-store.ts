import { useSyncExternalStore } from 'react';

import { getVersion, subscribe } from '@/device/store';

/** Redraws the screen whenever the recorder writes something. */
export const useStore = () => useSyncExternalStore(subscribe, getVersion);

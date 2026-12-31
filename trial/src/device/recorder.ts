/**
 * Runs with the app closed: circles wake it, it takes one reading, the rules decide, the log remembers.
 * No coordinates are ever written, only how many metres the phone is outside each boundary.
 */
import * as Application from 'expo-application';
import * as BackgroundTask from 'expo-background-task';
import * as Battery from 'expo-battery';
import * as Device from 'expo-device';
import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { AppState, Platform } from 'react-native';

import SecondLook from '../../modules/second-look';
import { circlesFor } from '../rules/circles';
import { distances } from '../rules/place';
import { fresh, GAP, MARGINS, nextLook, sameCrossing, step, usable } from '../rules/zones';
import { get, keep, write } from './store';

const CIRCLES = 'trial-circles';
const CHECK = 'trial-check';
const SECOND = 'trial-second-look';

/** Android ends a background task after 15 seconds. */
const LOOK_LIMIT = 10_000;
const FAR = 2_000;
const REARM_AFTER = 6 * 60 * 60_000;

export type Source = 'start' | 'circle' | 'second' | 'check';

const message = (e: unknown) => (e instanceof Error ? e.message : String(e)).slice(0, 200);

/* One thing at a time: several circles can wake the app in the same second. */
let queue: Promise<unknown> = Promise.resolve();
function inTurn<T>(job: () => Promise<T>): Promise<T> {
  const next = queue.then(job, job);
  queue = next.catch(() => {});
  return next;
}

async function readPosition() {
  const started = Date.now();
  // Without this, Android answers a closed app only a few times an hour. If refused, try anyway.
  const refused = SecondLook && AppState.currentState !== 'active' ? await SecondLook.hold().catch(message) : null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const late = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error('No position in time')), LOOK_LIMIT);
    });
    const now = Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High, timeInterval: 1_000, mayShowUserSettingsDialog: false });
    now.catch(() => {}); // It may still fail after the time limit.
    return { position: await Promise.race([now, late]), at: Date.now(), took: Date.now() - started, old: false, refused };
  } catch (e) {
    const last = await Location.getLastKnownPositionAsync({ maxAge: 60_000 }).catch(() => null);
    if (!last) throw refused ? new Error(`${message(e)} (${refused})`) : e;
    return { position: last, at: Math.min(Date.now(), last.timestamp), took: Date.now() - started, old: true, refused };
  } finally {
    clearTimeout(timer);
    // After "TooSlow" the service may still be starting; it ends by itself.
    if (SecondLook && refused === null && AppState.currentState !== 'active') await SecondLook.release().catch(() => {});
  }
}

async function setAlarm(at: number | null) {
  keep({ due: at });
  if (SecondLook) return at ? SecondLook.schedule(SECOND, at) : SecondLook.cancel(SECOND);
  if (Platform.OS !== 'ios') return;
  // iPhone has no such alarm. Following the location keeps the app awake until the second reading.
  const following = await Location.hasStartedLocationUpdatesAsync(SECOND);
  if (at && !following) {
    await Location.startLocationUpdatesAsync(SECOND, { accuracy: Location.Accuracy.High, pausesUpdatesAutomatically: false, activityType: Location.ActivityType.Other });
  } else if (!at && following) await Location.stopLocationUpdatesAsync(SECOND);
}

async function look(source: Source, left = false) {
  const setup = get('setup');
  if (!get('running') || !setup) return;
  const now = Date.now();
  const tries = source === 'second' ? (get('tries') ?? 0) + 1 : source === 'circle' ? 0 : (get('tries') ?? 0);
  let tracks = get('tracks') ?? MARGINS.map(fresh);
  let unsure = false;

  const skip = source === 'circle' && sameCrossing(get('lastCircleLook') ?? 0, now);
  if (!skip) {
    try {
      const { position, at, took, old, refused } = await readPosition();
      const { latitude: lat, longitude: lng, accuracy } = position.coords;
      const away = distances(setup, { lat, lng });
      const reading = { at, hostel: away.hostel, campus: away.campus, accuracy: accuracy ?? 9_999 };
      const cut = (d: number | null) => (d === null ? null : Math.min(FAR, Math.round(d)));
      write('look', {
        source,
        hostel: cut(away.hostel),
        campus: cut(away.campus),
        accuracy: Math.round(reading.accuracy),
        took,
        ...(old && { old }),
        ...(refused && { refused }),
        ...(position.mocked && { mocked: true }),
        battery: Math.round((await Battery.getBatteryLevelAsync()) * 100),
      });
      tracks = tracks.map((track, i) => {
        const out = step(track, reading, MARGINS[i]);
        if (out.change) write('change', { margin: MARGINS[i], from: out.change.from, to: out.change.to, firstSeen: out.change.firstSeen, source });
        return out.track;
      });
      unsure = !usable(reading);
      keep({ tracks, lastLook: Date.now(), ...(source === 'circle' && { lastCircleLook: Date.now() }) });
    } catch (e) {
      unsure = true;
      write('nolook', { source, why: message(e) });
    }
  }
  keep({ tries });
  await setAlarm(nextLook(tracks, Date.now(), tries, unsure, left ? (skip ? 'skipped' : 'read') : null));
}

/** What could stop the phone from noticing. Written to the log only when it changes. */
export async function readState() {
  const [front, back, services, optimised, saver] = await Promise.all([
    Location.getForegroundPermissionsAsync(),
    Location.getBackgroundPermissionsAsync(),
    Location.getProviderStatusAsync(),
    Platform.OS === 'android' ? Battery.isBatteryOptimizationEnabledAsync() : false,
    Battery.isLowPowerModeEnabledAsync(),
  ]);
  return {
    location: front.granted,
    always: back.granted,
    precise: front.android ? front.android.accuracy === 'fine' : true,
    switchedOn: services.locationServicesEnabled,
    network: Platform.OS === 'android' ? !!services.networkAvailable : null,
    batteryLimited: optimised,
    batterySaver: saver,
  };
}
export type State = Awaited<ReturnType<typeof readState>>;

async function arm() {
  const setup = get('setup');
  if (!setup) return;
  await Location.startGeofencingAsync(
    CIRCLES,
    circlesFor(setup).map((c) => ({ identifier: c.id, latitude: c.lat, longitude: c.lng, radius: c.radius, notifyOnEnter: true, notifyOnExit: true })),
  );
  keep({ armedAt: Date.now() });
}

async function noteState() {
  const before = get('state');
  const state = await readState();
  const boot = SecondLook?.bootCount() ?? 0;
  const restarted = get('boot') !== null && get('boot') !== boot;
  if (restarted) write('restart');
  if (JSON.stringify(before) !== JSON.stringify(state)) write('state', state);
  keep({ state, boot });
  // Android forgets the circles when location or its accuracy service is switched off.
  const works = (s: Partial<State>) => !!s.switchedOn && !!s.always && s.network !== false;
  const back = before && !works(before) && works(state);
  if (back || Date.now() - (get('armedAt') ?? 0) > REARM_AFTER) await arm();
}

const guarded = (name: string, job: () => Promise<void>) =>
  inTurn(async () => {
    if (!get('running')) return;
    try {
      await job();
    } catch (e) {
      write('error', { in: name, why: message(e) });
    }
  });

TaskManager.defineTask<{ eventType: Location.GeofencingEventType; region: Location.LocationRegion }>(CIRCLES, ({ data, error }) =>
  guarded('circle', async () => {
    if (error) return write('error', { in: 'circle', why: error.message });
    const id = data.region.identifier ?? '?';
    const side = data.eventType === Location.GeofencingEventType.Enter ? 'in' : 'out';
    const circles = get('circles') ?? {};
    // Android repeats every circle whenever the app starts. Only a new side is a crossing.
    if (circles[id] === side) return;
    keep({ circles: { ...circles, [id]: side } });
    write('circle', { id, side, first: !(id in circles) });
    await look('circle', side === 'out' && id in circles);
    await noteState();
  }),
);

TaskManager.defineTask(SECOND, () =>
  guarded('second', async () => {
    const due = get('due');
    if (due && Date.now() >= due - 5_000) await look('second');
  }),
);

TaskManager.defineTask(CHECK, async () => {
  await guarded('check', async () => {
    await noteState();
    await look('check');
  });
  return BackgroundTask.BackgroundTaskResult.Success;
});

export function startRecording() {
  return inTurn(async () => {
    const setup = get('setup');
    if (!setup || !get('phone')) return;
    keep({ running: true, tracks: MARGINS.map(fresh), circles: {}, tries: 0, due: null, lastLook: 0, lastCircleLook: 0, state: {}, boot: SecondLook?.bootCount() ?? 0 });
    write('start', { margins: MARGINS, gap: GAP, circles: circlesFor(setup).length });
    try {
      await noteState();
      await arm();
      await BackgroundTask.registerTaskAsync(CHECK, { minimumInterval: 15 });
    } catch (e) {
      keep({ running: false });
      write('error', { in: 'start', why: message(e) });
      throw e;
    }
    await look('start');
  });
}

export function stopRecording() {
  return inTurn(async () => {
    if (!get('running')) return;
    write('stop');
    keep({ running: false });
    const quiet = () => {};
    await setAlarm(null).catch(quiet);
    await Location.stopGeofencingAsync(CIRCLES).catch(quiet);
    await BackgroundTask.unregisterTaskAsync(CHECK).catch(quiet);
  });
}

/** The tester opened the app. Noted, because an opened app wakes the phone and can flatter the result. */
export const noteOpen = () => guarded('open', async () => {
  write('open');
  await noteState();
});

export const aboutPhone = () => ({
  brand: Device.brand ?? Device.manufacturer ?? '?',
  model: Device.modelName ?? '?',
  system: `${Platform.OS} ${Device.osVersion ?? '?'}`,
  app: `${Application.nativeApplicationVersion} (${Application.nativeBuildVersion})`,
});

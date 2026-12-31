import { applicationId } from 'expo-application';
import { ActivityAction, startActivityAsync } from 'expo-intent-launcher';
import * as Location from 'expo-location';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Alert, AppState, Linking, Platform, Pressable, View } from 'react-native';

import { aboutPhone, readState, startRecording, stopRecording, type State } from '@/device/recorder';
import { shareLog } from '@/device/share';
import { countLog, get, keep, latest } from '@/device/store';
import { readCode } from '@/rules/setup-code';
import { MARGINS } from '@/rules/zones';
import { brandHelp } from '@/ui/brand-help';
import { Button, Card, Check, Field, Icon, Note, Screen, Text, colors } from '@/ui/kit';
import { useStore } from '@/ui/use-store';
import { ago, zoneName } from '@/ui/words';

function useChecks() {
  const [state, setState] = useState<State | null>(null);
  const load = useCallback(() => void readState().then(setState, () => setState(null)), []);
  useFocusEffect(load);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => s === 'active' && load());
    return () => sub.remove();
  }, [load]);
  return { state, load };
}

const ready = (s: State | null) => !!s && s.location && s.always && s.precise && s.switchedOn && s.network !== false;

function Checks({ state, load }: ReturnType<typeof useChecks>) {
  if (!state) return <Text>Checking this phone…</Text>;
  const ask = (job: () => Promise<{ granted: boolean; canAskAgain: boolean }>) => async () => {
    const r = await job();
    if (!r.granted && !r.canAskAgain) await Linking.openSettings();
    load();
  };
  const help = brandHelp(aboutPhone().brand);
  return (
    <>
      <Check tone={state.location ? 'good' : 'bad'} label="Location allowed" action={state.location ? undefined : 'Allow'} onPress={ask(Location.requestForegroundPermissionsAsync)} />
      {state.location && !state.precise && <Check tone="bad" label="Precise location is off" help="Open Permissions > Location and turn on precise location." action="Open" onPress={() => void Linking.openSettings()} />}
      <Check tone={state.always ? 'good' : 'bad'} label="Allowed all the time" help={state.always ? undefined : 'On the next page choose "Allow all the time".'} action={state.always || !state.location ? undefined : 'Allow'} onPress={ask(Location.requestBackgroundPermissionsAsync)} />
      <Check tone={state.switchedOn ? 'good' : 'bad'} label="Phone location switched on" action={state.switchedOn ? undefined : 'Turn on'} onPress={() => void (Platform.OS === 'android' ? Location.enableNetworkProviderAsync().catch(() => {}).then(load) : Linking.openSettings())} />
      {/* Without this, Android refuses every circle and says nothing. */}
      {state.switchedOn && state.network === false && (
        <Check tone="bad" label="Google Location Accuracy is off" help="Without it the phone cannot notice anything while the app is closed." action="Turn on" onPress={() => void Location.enableNetworkProviderAsync().catch(() => {}).then(load)} />
      )}
      {state.batteryLimited && (
        <Check
          tone="warn"
          label="Battery limit is on"
          help="With it, the phone often cannot check your place while the app is closed."
          action="Allow"
          onPress={() => void startActivityAsync(ActivityAction.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, { data: `package:${applicationId}` }).catch(() => Linking.openSettings()).then(load)}
        />
      )}
      {state.batterySaver && <Check tone="warn" label="Battery saver is on" help="Turn it off during the trial if you can." />}
      {Platform.OS === 'android' && <Text as="small">Keep Wi-Fi scanning on: Settings &gt; Location &gt; Location services. You do not need to join a Wi-Fi network.</Text>}
      {help && <Note tone="warn" title={`Extra step on this ${aboutPhone().brand} phone`}>{help}</Note>}
    </>
  );
}

function Prepare() {
  const checks = useChecks();
  const setup = get('setup');
  const [phone, setPhone] = useState(get('phone') ?? '');
  const [code, setCode] = useState('');
  const [codeError, setCodeError] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  const goodPhone = /^[A-Z]{0,3}\d{1,3}$/.test(phone);

  const useCode = (text: string) => {
    setCode(text);
    setCodeError('');
    if (!text.trim()) return;
    const found = readCode(text);
    if (!found) return setCodeError('This code is not complete. Copy the whole message and paste it again.');
    keep({ setup: found });
    setCode('');
  };
  const start = async () => {
    setBusy(true);
    try {
      keep({ phone });
      await startRecording();
    } catch (e) {
      Alert.alert('Could not start', e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const missing = [!goodPhone && 'trial number', !setup && 'boundary', !ready(checks.state) && 'permissions', !agreed && 'agreement'].filter(Boolean);
  return (
    <Screen title="Hazir Trial">
      <Text>This app tests one thing: does your phone notice when you leave or enter the hostel and the campus, while it stays in your pocket?</Text>
      {countLog() > 0 && <Card title="Last log"><Text>The log from the last recording is still on this phone.</Text><ShareButton /></Card>}
      <Card title="1. This phone">
        <Field label="Your trial number" hint="From the organiser, for example P07. Not your name or mobile number." placeholder="P07" autoCapitalize="characters" autoCorrect={false} maxLength={6} value={phone} onChangeText={(t) => setPhone(t.toUpperCase().replace(/[^A-Z0-9]/g, ''))} />
      </Card>
      <Card title="2. Boundary">
        {setup ? (
          <Check tone="good" label={setup.name || 'Boundary ready'} help={`Hostel ${setup.hostel.length} corners${setup.campus.length ? `, campus ${setup.campus.length} corners` : ', no campus'}`} />
        ) : (
          <Field label="Paste the setup code" hint="The organiser sends this message to everyone." multiline autoCapitalize="none" autoCorrect={false} value={code} onChangeText={useCode} error={codeError || undefined} />
        )}
        <Button look="plain" icon="map-outline" label={setup ? 'See or change the boundary' : 'I am the organiser: mark the boundary'} onPress={() => router.push('/boundary')} />
        {setup && <Button look="plain" icon="clipboard-outline" label="Use another code" onPress={() => keep({ setup: null })} />}
      </Card>
      <Card title="3. Permissions"><Checks {...checks} /></Card>
      <Card title="4. What is recorded">
        <Text>The time, how many metres you are outside each boundary (never more than “2 km or more”), how exact the location was, the battery level and these settings.</Text>
        <Text>Your position on the map, your name and your phone number are not recorded. Nothing is sent anywhere. The log stays on this phone until you share it, and you can stop at any time.</Text>
        <Pressable role="checkbox" aria-checked={agreed} aria-label="I am 18 or older and I agree to take part" onPress={() => setAgreed(!agreed)} style={{ flexDirection: 'row', gap: 10, alignItems: 'center', minHeight: 48 }}>
          <Icon name={agreed ? 'checkbox' : 'square-outline'} size={24} color={colors.brand} />
          <Text as="strong" style={{ flex: 1 }}>I am 18 or older and I agree to take part</Text>
        </Pressable>
      </Card>
      {missing.length > 0 && <Text as="small">Still needed: {missing.join(', ')}</Text>}
      <Button icon="play" label="Start recording" busy={busy} disabled={missing.length > 0} onPress={() => void start()} />
    </Screen>
  );
}

function ShareButton() {
  const [busy, setBusy] = useState(false);
  const share = () => {
    setBusy(true);
    shareLog().catch((e) => Alert.alert('Could not share', String(e))).finally(() => setBusy(false));
  };
  return <Button icon="share-outline" label="Share the log" busy={busy} onPress={share} />;
}

function Running() {
  const checks = useChecks();
  const tracks = get('tracks') ?? [];
  const last = latest(1)[0];
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);
  const stop = () =>
    Alert.alert('Stop recording?', 'The log stays on this phone, so you can still share it.', [
      { text: 'Keep recording', style: 'cancel' },
      { text: 'Stop', style: 'destructive', onPress: () => void stopRecording() },
    ]);
  return (
    <Screen title={`Phone ${get('phone')}`}>
      {checks.state && !ready(checks.state) ? (
        <Note tone="bad" title="Recording, but this phone cannot notice you">Fix the red points below.</Note>
      ) : (
        <Note tone="good" title="Recording">Put the phone away and use it as always. Do not swipe this app out of the recent apps, and please do not open it to check.</Note>
      )}
      <Card title="Where the phone thinks you are">
        {MARGINS.map((m, i) => (
          <View key={m} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
            <Text color={colors.muted}>With a {m} m margin</Text>
            <Text as="strong">{zoneName(tracks[i]?.zone ?? null)}</Text>
          </View>
        ))}
        <Text as="small">{last ? `Last note ${ago(last.at, now)}. ${countLog()} notes so far.` : 'No notes yet.'}</Text>
      </Card>
      <Card title="This phone"><Checks {...checks} /></Card>
      <ShareButton />
      <Button look="plain" icon="list-outline" label="See the log" onPress={() => router.push('/log')} />
      <Button look="bad" icon="stop" label="Stop recording" onPress={stop} />
    </Screen>
  );
}

export default function Home() {
  useStore();
  return get('running') ? <Running /> : <Prepare />;
}

import * as Location from 'expo-location';
import { useState } from 'react';
import { Alert, Pressable, Share, View } from 'react-native';
import Svg, { Circle, Polygon } from 'react-native-svg';

import { get, keep } from '@/device/store';
import { checkSetup, readLatLng, toMetres, type LatLng, type Setup } from '@/rules/place';
import { cleanName, writeCode } from '@/rules/setup-code';
import { Button, Card, Field, Icon, Note, Screen, Text, colors } from '@/ui/kit';

type Shape = 'hostel' | 'campus';
const names: Record<Shape, string> = { hostel: 'Hostel', campus: 'Campus' };

/** A corner this unsure would spoil the whole trial. */
const WORST_CORNER = 20;
const LISTEN = 10_000;

const problems = {
  corners: 'needs 3 to 20 corners.',
  crossing: 'crosses itself. Mark the corners in order, walking once around.',
  small: 'is too small to be real.',
  margin: 'is not right.',
  size: 'is several kilometres wide. Check the numbers.',
  far: 'does not contain the hostel. Check the numbers.',
} as const;

/** Listens for ten seconds and keeps the best position. */
async function bestPosition() {
  let best: Location.LocationObject | null = null;
  const sub = await Location.watchPositionAsync({ accuracy: Location.Accuracy.BestForNavigation, timeInterval: 1_000, distanceInterval: 0 }, (p) => {
    if (!best || (p.coords.accuracy ?? 999) < (best.coords.accuracy ?? 999)) best = p;
  });
  await new Promise((done) => setTimeout(done, LISTEN));
  sub.remove();
  return best as Location.LocationObject | null;
}

function Plan({ hostel, campus }: { hostel: LatLng[]; campus: LatLng[] }) {
  const every = [...campus, ...hostel];
  if (every.length < 2) return null;
  const m = toMetres(every[0]);
  const at = every.map(m.to);
  const [x0, x1] = [Math.min(...at.map((p) => p.x)), Math.max(...at.map((p) => p.x))];
  const [y0, y1] = [Math.min(...at.map((p) => p.y)), Math.max(...at.map((p) => p.y))];
  const size = Math.max(x1 - x0, y1 - y0, 20);
  const spot = (p: LatLng) => {
    const q = m.to(p);
    return { x: 150 + ((q.x - (x0 + x1) / 2) / size) * 260, y: 150 - ((q.y - (y0 + y1) / 2) / size) * 260 };
  };
  const line = (ps: LatLng[]) => ps.map(spot).map((p) => `${p.x},${p.y}`).join(' ');
  return (
    <View accessible accessibilityRole="image" accessibilityLabel="Drawing of the boundary, north at the top">
      <Svg width="100%" height={240} viewBox="0 0 300 300">
        {campus.length > 1 && <Polygon points={line(campus)} fill={colors.brandSoft} stroke={colors.brand} strokeWidth={2} strokeDasharray="6 4" />}
        {hostel.length > 1 && <Polygon points={line(hostel)} fill={colors.brand} fillOpacity={0.35} stroke={colors.brand} strokeWidth={2} />}
        {every.map((p, i) => <Circle key={i} cx={spot(p).x} cy={spot(p).y} r={3.5} fill={colors.brandDark} />)}
      </Svg>
      <Text as="small">Solid: hostel. Dashed: campus. North is at the top.</Text>
    </View>
  );
}

export default function Boundary() {
  const saved = get('setup');
  const [name, setName] = useState(saved?.name ?? '');
  const [points, setPoints] = useState<Record<Shape, LatLng[]>>({ hostel: saved?.hostel ?? [], campus: saved?.campus ?? [] });
  const [shape, setShape] = useState<Shape>('hostel');
  const [typed, setTyped] = useState('');
  const [typedError, setTypedError] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');

  const setup: Setup = { name: cleanName(name), ...points };
  const problem = checkSetup(setup);
  const dirty = !saved || writeCode(saved) !== writeCode(setup);
  const add = (p: LatLng) => setPoints((old) => ({ ...old, [shape]: [...old[shape], p] }));
  const remove = (i: number) => setPoints((old) => ({ ...old, [shape]: old[shape].filter((_, k) => k !== i) }));

  const mark = async () => {
    setBusy(true);
    setNote('');
    try {
      const allowed = await Location.requestForegroundPermissionsAsync();
      if (!allowed.granted) return setNote('Allow location first.');
      const best = await bestPosition();
      const error = Math.round(best?.coords.accuracy ?? 999);
      if (!best) setNote('No position. Stand under the open sky and try again.');
      else if (error > WORST_CORNER) setNote(`Only exact to ${error} m, so it was not added. Move away from walls and trees and try again.`);
      else {
        add({ lat: best.coords.latitude, lng: best.coords.longitude });
        setNote(`Corner added, exact to ${error} m.`);
      }
    } catch (e) {
      setNote(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };
  const addTyped = () => {
    const p = readLatLng(typed);
    if (!p) return setTypedError('Paste it as Google Maps copies it: 19.076012, 72.877655');
    add(p);
    setTyped('');
  };
  const save = () => {
    keep({ setup });
    setNote('');
    Share.share({ message: `${writeCode(setup)}` }).catch((e) => Alert.alert('Could not share', String(e)));
  };

  return (
    <Screen title="Boundary" back>
      <Text>Walk around the building and stop at every corner, in order. Or press and hold each corner in Google Maps and copy its numbers. That is often more exact beside tall buildings.</Text>
      <Card>
        <Field label="Hostel name" value={name} onChangeText={setName} maxLength={40} />
        <View role="radiogroup" style={{ flexDirection: 'row', gap: 8 }}>
          {(['hostel', 'campus'] as const).map((s) => (
            <Pressable key={s} role="radio" aria-checked={shape === s} aria-label={names[s]} onPress={() => setShape(s)} style={{ flex: 1, minHeight: 46, borderRadius: 12, borderWidth: 2, alignItems: 'center', justifyContent: 'center', borderColor: shape === s ? colors.brand : colors.border, backgroundColor: shape === s ? colors.brandSoft : colors.surface }}>
              <Text as="strong">{names[s]} ({points[s].length})</Text>
            </Pressable>
          ))}
        </View>
        {shape === 'campus' && <Text as="small">Leave the campus empty if the hostel stands alone.</Text>}
        <Button icon="location" label={busy ? 'Stand still for 10 seconds…' : `Mark this ${shape} corner`} busy={busy} disabled={points[shape].length >= 20} onPress={() => void mark()} />
        {note !== '' && <Text accessibilityLiveRegion="polite">{note}</Text>}
        <Field label="Or paste a corner from Google Maps" placeholder="19.076012, 72.877655" value={typed} onChangeText={(t) => { setTyped(t); setTypedError(''); }} error={typedError || undefined} autoCorrect={false} />
        <Button look="plain" icon="add" label="Add this corner" disabled={!typed.trim() || points[shape].length >= 20} onPress={addTyped} />
      </Card>
      <Card title={`${names[shape]} corners`}>
        {points[shape].length === 0 && <Text>None yet.</Text>}
        {points[shape].map((p, i) => (
          <View key={`${i}-${p.lat}`} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text>{i + 1}. {p.lat.toFixed(6)}, {p.lng.toFixed(6)}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel={`Remove corner ${i + 1}`} onPress={() => remove(i)} hitSlop={8} style={{ padding: 8 }}>
              <Icon name="trash-outline" color={colors.bad} />
            </Pressable>
          </View>
        ))}
        <Plan hostel={points.hostel} campus={points.campus} />
      </Card>
      {problem && points.hostel.length + points.campus.length > 0 && <Note tone="warn" title={`The ${problem.shape} ${problems[problem.problem]}`} />}
      {!problem && dirty && <Note tone="warn" title="Not saved yet">Every phone in the trial must use the same boundary.</Note>}
      <Button icon="share-outline" label="Save and share the setup code" disabled={!!problem || !setup.name} onPress={save} />
      {!setup.name && <Text as="small">Type the hostel name first.</Text>}
    </Screen>
  );
}

/** Everything stays on this phone, in one small database, until the tester shares the log. */
import { openDatabaseSync } from 'expo-sqlite';

import type { Setup } from '@/rules/place';
import type { Track } from '@/rules/zones';

const db = openDatabaseSync('trial.db');
db.execSync(`
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS log (id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, kind TEXT NOT NULL, data TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS kept (key TEXT PRIMARY KEY, value TEXT NOT NULL);
`);

export type Kind = 'start' | 'stop' | 'open' | 'circle' | 'look' | 'nolook' | 'change' | 'state' | 'restart' | 'error';
export type Entry = { id: number; at: number; kind: Kind; data: Record<string, unknown> };

export type Kept = {
  phone: string;
  setup: Setup | null;
  running: boolean;
  tracks: Track[];
  /** Last known side of each circle, to tell a real crossing from Android repeating itself. */
  circles: Record<string, 'in' | 'out'>;
  tries: number;
  due: number | null;
  lastLook: number;
  lastCircleLook: number;
  state: Record<string, unknown>;
  boot: number;
  armedAt: number;
};

const listeners = new Set<() => void>();
let version = 0;
const changed = () => {
  version++;
  listeners.forEach((f) => f());
};
export const subscribe = (f: () => void) => {
  listeners.add(f);
  return () => void listeners.delete(f);
};
export const getVersion = () => version;

export function get<K extends keyof Kept>(key: K): Kept[K] | null {
  const row = db.getFirstSync<{ value: string }>('SELECT value FROM kept WHERE key = ?', key);
  return row ? (JSON.parse(row.value) as Kept[K]) : null;
}

export function keep(values: Partial<Kept>) {
  db.withTransactionSync(() => {
    for (const [key, value] of Object.entries(values)) db.runSync('INSERT OR REPLACE INTO kept (key, value) VALUES (?, ?)', key, JSON.stringify(value));
  });
  changed();
}

export function write(kind: Kind, data: Record<string, unknown> = {}, at = Date.now()) {
  db.runSync('INSERT INTO log (at, kind, data) VALUES (?, ?, ?)', at, kind, JSON.stringify(data));
  changed();
}

type Row = { id: number; at: number; kind: Kind; data: string };
const toEntry = (r: Row): Entry => ({ ...r, data: JSON.parse(r.data) });

export const latest = (count: number) => db.getAllSync<Row>('SELECT * FROM log ORDER BY id DESC LIMIT ?', count).map(toEntry);
export const all = () => db.getAllSync<Row>('SELECT * FROM log ORDER BY id').map(toEntry);
export const countLog = () => db.getFirstSync<{ n: number }>('SELECT COUNT(*) AS n FROM log')!.n;

export function eraseLog() {
  db.runSync('DELETE FROM log');
  changed();
}

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { makeReport } from './report.ts';
import { compare, health, merge, readRegister, summary, type Crossing, type Log, type LogEntry } from './rules.ts';

const T = Date.UTC(2027, 0, 5, 12, 30); // 18:00 in India
const at = (min: number) => T + min * 60_000;
const change = (min: number, from: string | null, to: string, margin = 50): LogEntry => ({ at: at(min), kind: 'change', margin, from, to });
const log = (entries: LogEntry[], more: Partial<Log> = {}): Log => ({ phone: 'P01', brand: 'Xiaomi', model: 'A', system: 'android 15', boundary: 'x', savedAt: at(600), log: [{ at: at(-60), kind: 'start' }, ...entries], ...more });
const cross = (min: number, place: 'hostel' | 'campus', direction: 'in' | 'out', phone = 'P01'): Crossing => ({ phone, place, direction, at: at(min) });
const at50 = (logs: Log[], reg: Crossing[]) => compare(logs, reg).results.filter((r) => r.margin === 50);

test('the example register can be read, in every usual way of writing time', () => {
  const { crossings, problems } = readRegister(readFileSync(new URL('./register-example.csv', import.meta.url), 'utf8'));
  assert.deepEqual(problems, []);
  assert.equal(crossings.length, 4);
  assert.equal(crossings[0].at, Date.UTC(2027, 0, 5, 13, 12));
  const same = readRegister('\ufeffPhone;Place;Direction;Date;Time\r\np-01;Hostel;OUT;05/01/2027;6:42 PM\r\n');
  assert.deepEqual(same.crossings, [crossings[0]]);
});

test('unclear register rows are named, never guessed', () => {
  const { problems } = readRegister('phone,place,direction,date,time\nP01,hostel,out,2027-02-30,18:42\nP01,gate,out,2027-01-05,18:42\nP01,hostel,out,2027-01-05,25:10\n\nP01,hostel,out,2027-01-05,18:42');
  assert.deepEqual(problems.map((p) => p.slice(0, 5)), ['Row 2', 'Row 3', 'Row 4']);
});

test('one evening out: four crossings, all caught', () => {
  const l = log([change(-59, null, 'hostel'), change(8, 'hostel', 'campus'), change(13, 'campus', 'out'), change(91, 'out', 'campus'), change(94, 'campus', 'hostel')]);
  const r = at50([l], [cross(0, 'hostel', 'out'), cross(5, 'campus', 'out'), cross(92, 'campus', 'in'), cross(95, 'hostel', 'in')]);
  const s = summary(r);
  assert.deepEqual([s.count, s.caught, s.quick, s.passed], [4, 4, 4, true]);
  assert.equal(compare([l], []).extra.length, 0);
});

test('leaving straight from the hostel counts at both places', () => {
  assert.equal(summary(at50([log([change(12, 'hostel', 'out')])], [cross(0, 'hostel', 'out'), cross(3, 'campus', 'out')])).caught, 2);
});

test('noticed after the person is back, or an hour late, is a miss', () => {
  assert.equal(summary(at50([log([change(40, 'hostel', 'campus')])], [cross(0, 'hostel', 'out'), cross(30, 'hostel', 'in')])).caught, 0);
  assert.equal(summary(at50([log([change(75, 'hostel', 'campus')])], [cross(0, 'hostel', 'out')])).caught, 0);
});

test('one change cannot answer two register rows, and unexplained changes are counted', () => {
  const { results, extra } = compare([log([change(4, 'hostel', 'campus'), change(200, 'campus', 'hostel'), change(210, 'hostel', 'campus')])], [cross(0, 'hostel', 'out'), cross(2, 'hostel', 'out')]);
  assert.equal(results.filter((r) => r.margin === 50 && r.caughtAt).length, 1);
  assert.equal(extra.filter((e) => e.margin === 50).length, 2);
});

test('short trips count in the headline and are also shown apart', () => {
  const s = summary(at50([log([change(66, 'hostel', 'campus')])], [cross(0, 'hostel', 'out'), cross(6, 'hostel', 'in'), cross(60, 'hostel', 'out')]));
  assert.deepEqual([s.count, s.caught, s.longCount, s.longCaught], [3, 1, 1, 1]);
});

test('crossings outside the recording are left out, and a silent phone is not hidden', () => {
  const { results, outside, noLog } = compare([log([{ at: at(100), kind: 'stop' }])], [cross(-90, 'hostel', 'out'), cross(10, 'hostel', 'in'), cross(120, 'hostel', 'out'), cross(0, 'hostel', 'out', 'P09')]);
  assert.equal(results.length, 3);
  assert.equal(outside.length, 2);
  assert.deepEqual(noLog, ['P09']);
});

test('the same log shared twice is one phone', () => {
  const first = log([change(5, 'hostel', 'campus')], { savedAt: at(50) });
  const [one, ...rest] = merge([log([change(5, 'hostel', 'campus'), change(70, 'campus', 'hostel')]), first]);
  assert.equal(rest.length, 0);
  assert.equal(one.log.length, 3);
});

test('health finds the longest silence and its reasons', () => {
  const h = health(log([{ at: at(0), kind: 'look' }, { at: at(240), kind: 'state', switchedOn: false, always: true }]));
  assert.equal(h.silence, 6);
  assert.deepEqual(h.notes, ['location was switched off']);
});

test('the report says plainly whether the target is met', () => {
  const good = makeReport([log([change(5, 'hostel', 'campus')])], [cross(0, 'hostel', 'out')]);
  assert.match(good.text, /Hostel door: target met\*\* with a margin of 50 m/);
  assert.match(good.text, /Campus gate:\*\* no crossings/);
  assert.match(good.text, /Only 1 phone/);
  const bad = makeReport([log([])], [cross(0, 'hostel', 'out')]);
  assert.match(bad.text, /Hostel door: target not met/);
  assert.equal(good.csv.trim().split('\n').length, 4);
});

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { addDays, at, dayOf } from '../lib/dates.ts';
import { acceptInvitation } from './logic.ts';
import { createSeed } from './seed.ts';
import * as s from './student.ts';
import type { DB, LeaveInput } from './types.ts';

// Midday local time, so results do not depend on the time zone running the tests.
const now = new Date(2026, 11, 31, 12, 0);
const today = dayOf(now);
const later = (hours: number) => new Date(now.getTime() + hours * 3_600_000);
let n = 0;
const as = (userId: string, when = now): s.Ctx => ({ userId, now: when, newId: (p) => `${p}-x${n++}` });
const seed = () => createSeed(now);
const texts = (db: DB, userId: string) => db.notifications.filter((x) => x.userId === userId).map((x) => x.text);
const leave = (over: Partial<LeaveInput> = {}): LeaveInput => ({ type: 'nightOut', from: addDays(today, 2), to: addDays(today, 3), destination: 'Pune', reason: 'Family', contact: '9000000001', ...over });

test('sample data is consistent', () => {
  const db = seed();
  const ids = db.users.map((u) => u.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(new Set(db.users.map((u) => u.phone.replace(/\D/g, ''))).size, ids.length);
  assert.ok(db.users.every((u) => u.phone.replace(/\D/g, '').length === 10));
  const beds = db.users.filter((u) => u.student).map((u) => `${u.assignments[0].hostelIds[0]}/${u.room}/${u.student!.bed}`);
  assert.equal(new Set(beds).size, beds.length, 'one student in each bed');
  for (const p of db.polls) assert.equal(p.voters.length, p.ballots.length, p.id);
});

test('status is Unconfirmed until the phone has reported', () => {
  const db = seed();
  assert.equal(s.presenceOf(db, 'u-rohan', now).status, 'unconfirmed');
  assert.equal(s.presenceOf(db, 'u-asha', now).status, 'hostel');
  assert.equal(s.pretendCrossing(db, as('u-rohan'), 'hostel'), 'setup');
});

test('an under-18 student cannot be tracked before a guardian agrees', () => {
  const db = seed();
  s.giveConsent(db, as('u-rohan'));
  assert.equal(s.finishSetupCheck(db, as('u-rohan'), 'permission'), 'consent');
  assert.equal(s.canTrack(s.locationSetup(db, 'u-rohan')), false);
  db.location['u-rohan'].guardian = 'given';
  assert.equal(s.finishSetupCheck(db, as('u-rohan'), 'permission'), null);
  assert.ok(s.canTrack(s.locationSetup(db, 'u-rohan')));
});

test('withdrawing consent stops tracking and makes the status Unconfirmed', () => {
  const db = seed();
  s.withdrawConsent(db, as('u-asha'));
  assert.equal(s.presenceOf(db, 'u-asha', now).status, 'unconfirmed');
  assert.equal(s.pretendCrossing(db, as('u-asha', later(1)), 'out'), 'setup');
});

test('gate scan records out then in, only where it is on, and refuses old codes', () => {
  const db = seed();
  assert.equal(s.scanGate(db, as('u-asha'), false), 'oldCode');
  s.scanGate(db, as('u-asha'), true);
  assert.equal(s.presenceOf(db, 'u-asha', now).status, 'out');
  s.scanGate(db, as('u-asha', later(1)), true);
  assert.equal(s.presenceOf(db, 'u-asha', later(1)).status, 'campus');
  assert.equal(s.scanGate(db, as('u-rohan'), true), 'off');
});

test('leave requests are checked', () => {
  const db = seed();
  const check = (over: Partial<LeaveInput>) => s.checkLeave(db, 'u-asha', leave(over), now);
  assert.equal(check({}), null);
  assert.equal(check({ to: addDays(today, 1) }), 'dates');
  assert.equal(check({ from: addDays(today, -1) }), 'past');
  assert.equal(check({ destination: ' ' }), 'destination');
  assert.equal(check({ reason: '' }), 'reason');
  assert.equal(check({ contact: '123' }), 'contact');
  assert.equal(check({ from: addDays(today, 11), to: addDays(today, 12) }), 'overlap');
  assert.equal(check({ type: 'lateReturn', to: addDays(today, 2) }), 'time');
  assert.equal(check({ type: 'lateReturn', to: addDays(today, 2), returnTime: '23:00' }), null);
  assert.equal(check({ type: 'lateReturn', from: today, to: today, returnTime: '11:00' }), 'past');
});

test('a leave request reaches the warden and can be cancelled before it starts', () => {
  const db = seed();
  const before = texts(db, 'u-suresh').length;
  assert.equal(s.requestLeave(db, as('u-asha'), leave()), null);
  assert.equal(texts(db, 'u-suresh').length, before + 1);
  const mine = db.leaves.at(-1)!;
  assert.equal(s.cancelLeave(db, as('u-priya'), mine.id), 'notAllowed');
  assert.equal(s.cancelLeave(db, as('u-asha'), mine.id), null);
  assert.equal(s.checkLeave(db, 'u-asha', leave(), now), null, 'a cancelled leave does not block the dates');
});

test('leave moves through approved, out, overdue and returned', () => {
  const db = seed();
  const l = db.leaves.find((x) => x.id === 'l-1')!;
  assert.equal(s.leaveState(db, l, now), 'approved');
  const during = at(l.from, '10:00');
  s.pretendCrossing(db, as('u-asha', during), 'out');
  assert.equal(s.leaveState(db, l, during), 'out');
  assert.equal(s.presenceOf(db, 'u-asha', during).status, 'leave');
  const after = at(l.to, '21:31');
  assert.equal(s.leaveState(db, l, after), 'overdue');
  assert.equal(s.presenceOf(db, 'u-asha', after).status, 'out', 'leave no longer covers a late student');
  s.pretendCrossing(db, as('u-asha', after), 'campus');
  assert.equal(s.leaveState(db, l, after), 'returned');
});

test('complaints: only the student who raised it can close it, or it closes after 3 days', () => {
  const db = seed();
  const c = db.complaints[0];
  assert.equal(s.answerFix(db, as('u-priya'), c.id, true), 'notAllowed');
  assert.equal(s.complaintStatus(c, later(65)), 'fixed');
  assert.equal(s.complaintStatus(c, later(66)), 'closed');
  assert.equal(s.answerFix(db, as('u-asha', later(70)), c.id, false), 'notAllowed');
  assert.equal(s.answerFix(db, as('u-asha'), c.id, false), null);
  assert.equal(c.status, 'reopened');
});

test('complaints about a room stay private; shared places allow one "me too" each', () => {
  const db = seed();
  assert.deepEqual(s.visibleComplaints(db, 'u-priya').map((c) => c.id), ['c-2']);
  assert.deepEqual(s.visibleComplaints(db, 'u-rohan').map((c) => c.id), ['c-5'], 'nothing from another hostel');
  assert.equal(s.toggleMeToo(db, as('u-priya'), 'c-1'), 'notAllowed');
  assert.equal(s.toggleMeToo(db, as('u-rohan'), 'c-2'), 'notAllowed');
  s.toggleMeToo(db, as('u-priya'), 'c-2');
  assert.equal(db.complaints[1].meToo.filter((u) => u === 'u-priya').length, 1);
  s.toggleMeToo(db, as('u-priya'), 'c-2');
  assert.ok(!db.complaints[1].meToo.includes('u-priya'));
});

test('a private report skips the warden, and a hidden name is stored nowhere', () => {
  const db = seed();
  const wardenBefore = texts(db, 'u-suresh').length;
  const old = JSON.stringify(db.privateReports) + JSON.stringify(db.notifications);
  assert.equal(s.sendPrivateReport(db, as('u-asha'), { kind: 'warden', text: 'Something happened', hideName: true, code: 'ABCD-EFGH' }), null);
  assert.equal(texts(db, 'u-suresh').length, wardenBefore);
  assert.ok(texts(db, 'u-meera').includes('privateReport'));
  const report = s.findReport(db, 'abcd efgh')!;
  assert.equal(report.userId, null);
  assert.ok(!JSON.stringify([report, db.notifications.at(-1)]).match(/asha|204/i));
  assert.ok(old);
  assert.equal(s.findReport(db, ''), undefined);
});

test('meals can be skipped only before the cut-off, and leave skips them', () => {
  const db = seed();
  assert.equal(s.toggleMealSkip(db, as('u-asha'), today, 'lunch'), 'late');
  assert.equal(s.toggleMealSkip(db, as('u-asha'), today, 'dinner'), null);
  assert.equal(s.mealSkip(db, 'u-asha', today, 'dinner'), 'skipped');
  assert.equal(s.toggleMealSkip(db, as('u-asha', later(6)), today, 'dinner'), 'late');
  assert.equal(s.toggleMealSkip(db, as('u-asha'), today, 'dinner'), null);
  assert.equal(s.mealSkip(db, 'u-asha', today, 'dinner'), null);
  assert.equal(s.toggleMealSkip(db, as('u-asha'), addDays(today, 9), 'dinner'), 'leave');
});

test('only served meals that were not skipped can be rated, once each', () => {
  const db = seed();
  assert.equal(s.rateMeal(db, as('u-asha'), today, 'dinner', 3), 'notAllowed');
  s.rateMeal(db, as('u-asha'), today, 'breakfast', 3);
  s.rateMeal(db, as('u-asha'), today, 'breakfast', 1);
  assert.deepEqual(db.mealRatings.filter((r) => r.userId === 'u-asha').map((r) => r.score), [1]);
  assert.equal(s.rateMeal(db, as('u-asha'), addDays(today, -2), 'breakfast', 3), 'notAllowed');
});

test('an open vote can be changed but counts once', () => {
  const db = seed();
  const p = db.polls[0];
  s.castVote(db, as('u-asha'), p.id, ['a']);
  s.castVote(db, as('u-asha'), p.id, ['b']);
  assert.equal(p.voters.length, 12);
  assert.equal(p.ballots.length, 12);
  assert.equal(s.castVote(db, as('u-asha'), p.id, ['a', 'b']), 'choice');
  assert.equal(s.castVote(db, as('u-asha'), p.id, ['zzz']), 'choice');
  assert.equal(s.castVote(db, as('u-asha', later(72)), p.id, ['a']), 'closed');
});

test('a secret vote cannot be changed or linked to a person', () => {
  const db = seed();
  const p = db.polls[1];
  assert.equal(s.castVote(db, as('u-asha'), p.id, ['a'], () => 0), null);
  assert.equal(s.castVote(db, as('u-asha'), p.id, ['b']), 'alreadyVoted');
  assert.ok(p.ballots.every((b) => b.userId === undefined));
  assert.deepEqual(p.voters, [...p.voters].sort());
  assert.equal(s.pollResults(p, now).hidden, 'untilClose');
  p.voters = p.voters.slice(0, 4);
  assert.equal(s.pollResults(p, later(100)).hidden, 'tooFew');
  assert.deepEqual(s.pollResults(p, later(100)).counts, {});
});

test('someone who joined after voting opened, or lives elsewhere, cannot vote', () => {
  const db = seed();
  acceptInvitation(db, 'JOIN-STUDENT', '9000000011', 'u-new', now);
  assert.equal(s.castVote(db, as('u-new'), 'v-1', ['a']), 'notOnList');
  assert.equal(s.castVote(db, as('u-rohan'), 'v-1', ['a']), 'notOnList');
});

test('the warden is told once, when a topic reaches enough supporters', () => {
  const db = seed();
  s.toggleSupport(db, as('u-asha'), 't-1');
  s.toggleSupport(db, as('u-asha'), 't-1');
  s.toggleSupport(db, as('u-asha'), 't-1');
  s.toggleSupport(db, as('u-priya'), 't-1');
  assert.equal(texts(db, 'u-suresh').filter((t) => t === 'topicSupported').length, 1);
});

test('meetings: a refusal needs a reason, and attendance needs a current code during the meeting', () => {
  const db = seed();
  assert.equal(s.answerMeeting(db, as('u-asha'), 'm-2', 'notComing'), 'reason');
  assert.equal(s.answerMeeting(db, as('u-asha'), 'm-2', 'coming'), null);
  assert.equal(s.answerMeeting(db, as('u-asha'), 'm-3', 'coming'), 'notAllowed');
  assert.equal(s.attendMeeting(db, as('u-asha'), 'm-2', true), 'notAllowed');
  assert.equal(s.attendMeeting(db, as('u-asha'), 'm-1', false), 'oldCode');
  assert.equal(s.attendMeeting(db, as('u-asha'), 'm-1', true), null);
});

test('notices show only this hostel and all-hostel ones, pinned first', () => {
  const db = seed();
  assert.deepEqual(s.visibleNotices(db, 'u-asha').map((x) => x.id), ['o-1', 'o-2']);
  assert.deepEqual(s.visibleNotices(db, 'u-rohan').map((x) => x.id), ['o-2']);
  s.markNoticeRead(db, as('u-rohan'), 'o-1');
  assert.deepEqual(db.notices[0].readBy, []);
});

test('a room swap reaches the warden only after the other student accepts', () => {
  const db = seed();
  assert.equal(s.requestRoom(db, as('u-asha'), { reason: 'Closer to friends', swapWith: 'ME2411' }), 'rollNo');
  assert.equal(s.requestRoom(db, as('u-asha'), { reason: 'Closer to friends', swapWith: 'cs2402' }), null);
  assert.equal(s.requestRoom(db, as('u-asha'), { reason: 'Again' }), 'open');
  assert.ok(!texts(db, 'u-suresh').includes('roomChangeAsked'));
  const { id } = s.swapsForMe(db, 'u-priya')[0];
  assert.equal(s.answerSwap(db, as('u-asha'), id, true), 'notAllowed');
  assert.equal(s.answerSwap(db, as('u-priya'), id, true), null);
  assert.ok(texts(db, 'u-suresh').includes('roomChangeAsked'));
});

test('staff cannot use student actions', () => {
  assert.throws(() => s.requestLeave(seed(), as('u-suresh'), leave()));
});

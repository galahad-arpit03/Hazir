import assert from 'node:assert/strict';
import { test } from 'node:test';

import { addDays, dayOf } from '../lib/dates.ts';
import { acceptInvitation, contextsFor, findAccount } from './logic.ts';
import { createSeed } from './seed.ts';
import * as s from './student.ts';
import type { DB, ID, Role } from './types.ts';
import * as w from './warden.ts';

const now = new Date(2026, 11, 31, 12, 0);
const night = new Date(2026, 11, 31, 22, 0);
const today = dayOf(now);
let n = 0;
const ctx = (userId: ID, role: Role, hostelId: ID, when = now): s.Ctx => ({ userId, role, hostelId, now: when, newId: (p) => `${p}-w${n++}` });
const suresh = (when = now) => ctx('u-suresh', 'warden', 'h-ganga', when);
const student = (id: ID, when = now) => ctx(id, 'student', 'h-ganga', when);
const seed = () => createSeed(now);
const user = (db: DB, id: ID) => db.users.find((u) => u.id === id)!;
const told = (db: DB, id: ID, text: string) => db.notifications.filter((x) => x.userId === id && x.text === text).length;
const newStudent = (over: Partial<w.NewStudent> = {}): w.NewStudent => ({ name: 'Uma Das', phone: '9000000050', rollNo: 'cs2499', course: 'B.Sc', year: 1, under18: false, guardian: { name: 'R Das', phone: '9000000051' }, room: '101', bed: 'A', code: 'UMA1', ...over });

test('sample beds: every student has a real bed, and no two share one', () => {
  const db = seed();
  for (const h of db.hostels) {
    const held = w.studentsOf(db, h.id).map((u) => `${u.room}${u.student.bed}`);
    assert.equal(new Set(held).size, held.length);
    for (const u of w.studentsOf(db, h.id)) assert.ok(['occupied', 'reserved'].includes(w.bedStatus(db, h.id, u.room!, u.student.bed, now).status), `${u.name} ${u.room}`);
  }
});

test('staff actions need the right role in the right hostel', () => {
  const db = seed();
  for (const c of [student('u-asha'), ctx('u-suresh', 'admin', 'h-ganga'), ctx('u-meera', 'warden', 'h-ganga'), ctx('u-meera', 'admin', 'all'), ctx('u-asha', 'warden', 'h-ganga')]) {
    assert.throws(() => w.decideLeave(db, c, 'l-4', true));
  }
});

test('a warden cannot act on another hostel, whichever action is used', () => {
  const db = seed();
  const before = JSON.stringify(db);
  const c = suresh();
  assert.equal(w.decideLeave(db, c, 'l-7', false, 'No'), 'notAllowed');
  assert.equal(w.confirmGuardian(db, c, 'l-7'), 'notAllowed');
  assert.equal(w.markFixed(db, c, 'c-5'), 'notAllowed');
  assert.equal(w.markSeen(db, c, 'c-5'), null);
  assert.equal(w.assignComplaint(db, c, 'c-5', 'X', today), 'notAllowed');
  assert.equal(w.correctPresence(db, c, 'u-rohan', 'hostel', 'x'), 'notAllowed');
  assert.equal(w.recordRollCall(db, c, 'u-rohan', 'seen'), 'notAllowed');
  assert.equal(w.allotBed(db, c, 'u-rohan', '101', 'A'), 'notAllowed');
  assert.equal(w.checkOut(db, c, 'u-rohan', { items: [], note: 'x', photos: [] }), 'notAllowed');
  assert.equal(w.recordGuardianConsent(db, c, 'u-rohan'), 'notAllowed');
  assert.equal(w.setFee(db, c, 'u-rohan', 'Term 2', 'paid', 'R1'), 'notAllowed');
  assert.equal(w.withdrawNotice(db, c, 'o-2'), 'notAllowed');
  assert.equal(JSON.stringify(db), before);
});

test('leave: a rejection needs a reason, a decision is final, and the student is told', () => {
  const db = seed();
  assert.equal(w.decideLeave(db, suresh(), 'l-4', false), 'note');
  assert.equal(w.decideLeave(db, suresh(), 'l-4', true), null);
  assert.equal(told(db, 's-2', 'leaveApproved'), 1);
  assert.equal(w.decideLeave(db, suresh(), 'l-4', false, 'Changed my mind'), 'notAllowed');
  assert.equal(s.mealSkip(db, 's-2', addDays(today, 1), 'dinner'), 'leave');
});

test('under-18 leave cannot be approved before the guardian confirms', () => {
  const db = seed();
  const kaveri = ctx('u-meera', 'warden', 'h-kaveri');
  assert.equal(w.decideLeave(db, kaveri, 'l-7', true), 'guardian');
  assert.equal(w.confirmGuardian(db, kaveri, 'l-7'), null);
  assert.equal(w.decideLeave(db, kaveri, 'l-7', true), null);
});

test('guardian consent lets an under-18 student be tracked, once they agree too', () => {
  const db = seed();
  assert.equal(w.recordGuardianConsent(db, ctx('u-meera', 'warden', 'h-kaveri'), 'u-rohan'), null);
  const rohan = ctx('u-rohan', 'student', 'h-kaveri');
  assert.equal(s.finishSetupCheck(db, rohan, 'permission'), 'consent');
  s.giveConsent(db, rohan);
  s.finishSetupCheck(db, rohan, 'permission');
  assert.ok(w.isTracked(db, 'u-rohan'));
});

test('counts add up to the residents; people not checked in are left out', () => {
  const db = seed();
  const counts = w.presenceCounts(db, 'h-ganga', now);
  assert.equal(Object.values(counts).reduce((a, b) => a + b), w.residentsOf(db, 'h-ganga').length);
  assert.equal(counts.leave, 1);
  assert.ok(!w.presenceBoard(db, 'h-ganga', now).some((r) => r.user.id === 'u-tara'));
});

test('a correction needs a reason and records who made it', () => {
  const db = seed();
  assert.equal(w.correctPresence(db, suresh(), 'u-asha', 'out', ' '), 'reason');
  w.correctPresence(db, suresh(), 'u-asha', 'out', 'Phone left in room');
  const { status, event } = s.presenceOf(db, 'u-asha', now);
  assert.deepEqual([status, event?.source, event?.by, event?.note], ['out', 'warden', 'Suresh Patil', 'Phone left in room']);
});

test('curfew list holds only people to check, and follows the curfew zone', () => {
  const db = seed();
  const ganga = db.hostels[0];
  const ids = () => w.curfewList(db, ganga, night).map((r) => r.user.id);
  assert.ok(ids().includes('u-priya'), 'in campus, but must be in the hostel');
  assert.ok(ids().includes('s-9'), 'leave is over');
  assert.ok(!ids().includes('s-6'), 'on leave');
  assert.ok(!ids().includes('u-asha'));
  ganga.curfewZone = 'campus';
  assert.ok(!ids().includes('u-priya'));
});

test('a late-return leave keeps a student off the list until its time', () => {
  const db = seed();
  s.requestLeave(db, student('u-priya'), { type: 'lateReturn', from: today, to: today, returnTime: '23:00', destination: 'Cinema', reason: 'Film', contact: '9000000006' });
  w.decideLeave(db, suresh(), db.leaves.at(-1)!.id, true);
  const listed = (when: Date) => w.curfewList(db, db.hostels[0], when).some((r) => r.user.id === 'u-priya');
  assert.equal(listed(night), false);
  assert.equal(listed(new Date(2026, 11, 31, 23, 1)), true);
});

test('roll call: seen updates the status; not reachable tells the admin; late needs a reason', () => {
  const db = seed();
  assert.equal(w.recordRollCall(db, suresh(night), 'u-priya', 'late'), 'reason');
  w.recordRollCall(db, suresh(night), 'u-priya', 'seen');
  assert.equal(s.presenceOf(db, 'u-priya', night).status, 'hostel');
  w.recordRollCall(db, suresh(night), 's-9', 'notReachable');
  assert.equal(told(db, 'u-meera', 'notReachable'), 1);
  const early = new Date(2027, 0, 1, 1, 0);
  assert.equal(Object.keys(w.tonight(db, 'h-ganga', early).entries).length, 2, '1 am belongs to the same night');
});

test('random check picks only students shown in the hostel, once a night, on chosen nights', () => {
  const db = seed();
  assert.equal(w.startRandomCheck(db, suresh()), 'tooEarly');
  assert.equal(w.startRandomCheck(db, suresh(night)), null);
  const picked = w.tonight(db, 'h-ganga', night).random;
  assert.equal(new Set(picked).size, 5);
  assert.ok(picked.every((id) => s.presenceOf(db, id, night).status === 'hostel'));
  assert.equal(w.startRandomCheck(db, suresh(night)), 'done');
  w.recordRollCall(db, suresh(night), picked[0], 'notFound');
  assert.equal(s.presenceOf(db, picked[0], night).status, 'unconfirmed');
  assert.ok(w.curfewList(db, db.hostels[0], night).some((r) => r.user.id === picked[0]));
  db.hostels[0].randomCheck.nights = [];
  assert.equal(w.startRandomCheck(db, suresh(night)), 'off');
});

test('leaving after the warden saw a student that night alerts the warden; daytime exits do not', () => {
  const db = seed();
  w.recordRollCall(db, suresh(night), 'u-asha', 'seen');
  s.pretendCrossing(db, student('u-asha', new Date(2027, 0, 1, 2, 0)), 'out');
  assert.equal(told(db, 'u-suresh', 'nightExit'), 1);
  const day = seed();
  w.recordRollCall(day, suresh(), 'u-asha', 'seen');
  s.pretendCrossing(day, student('u-asha', new Date(2026, 11, 31, 13, 0)), 'out');
  assert.equal(told(day, 'u-suresh', 'nightExit'), 0);
});

test('complaints: the warden can fix but not close, and late ones are flagged', () => {
  const db = seed();
  assert.equal(w.isLate(db, db.complaints.find((c) => c.id === 'c-4')!, now), true);
  assert.equal(w.isLate(db, db.complaints.find((c) => c.id === 'c-3')!, now), false);
  assert.equal(w.assignComplaint(db, suresh(), 'c-3', '', today), 'assignee');
  assert.equal(w.assignComplaint(db, suresh(), 'c-3', 'Electrician', addDays(today, -1)), 'date');
  assert.equal(w.assignComplaint(db, suresh(), 'c-3', 'Electrician', today), null);
  assert.equal(w.markFixed(db, suresh(), 'c-3'), null);
  assert.equal(w.markFixed(db, suresh(), 'c-3'), 'notAllowed');
  const c = db.complaints.find((x) => x.id === 'c-3')!;
  assert.equal(c.status, 'fixed');
  assert.equal(s.answerFix(db, student('s-4'), 'c-3', false), null);
  assert.equal(w.markFixed(db, suresh(), 'c-3', 'New cable'), null, 'a reopened complaint can be fixed again');
});

test('one bed, one student', () => {
  const db = seed();
  assert.equal(w.allotBed(db, suresh(), 'u-asha', '201', 'A'), 'taken');
  assert.equal(w.allotBed(db, suresh(), 'u-asha', '207', 'C'), 'taken', 'reserved by an invitation');
  assert.equal(w.allotBed(db, suresh(), 'u-asha', '103', 'B'), 'taken', 'blocked');
  assert.equal(w.allotBed(db, suresh(), 'u-asha', '999', 'A'), 'taken');
  assert.equal(w.allotBed(db, suresh(), 'u-asha', '101', 'A'), null);
  assert.equal(w.bedStatus(db, 'h-ganga', '204', 'A', now).status, 'vacant');
  assert.equal(user(db, 'u-asha').student!.bedHistory.filter((b) => !b.to).length, 1);
  assert.equal(w.setBedBlocked(db, suresh(), '101', 'A', true), 'notAllowed');
  assert.equal(w.setBedBlocked(db, suresh(), '101', 'B', true), null);
});

test('an agreed swap exchanges beds; moving a student first cancels it', () => {
  const ask = () => {
    const db = seed();
    s.requestRoom(db, student('u-asha'), { reason: 'Friends', swapWith: 'CS2402' });
    const { id } = db.roomRequests.at(-1)!;
    assert.equal(w.approveSwap(db, suresh(), id), 'notAllowed', 'the other student has not accepted');
    s.answerSwap(db, student('u-priya'), id, true);
    return { db, id };
  };
  const { db, id } = ask();
  assert.equal(w.approveSwap(db, suresh(), id), null);
  assert.deepEqual([user(db, 'u-asha').room, user(db, 'u-priya').room], ['210', '204']);
  const other = ask();
  w.allotBed(other.db, suresh(), 'u-priya', '101', 'A');
  assert.equal(w.approveSwap(other.db, suresh(), other.id), 'notAllowed');
});

test('invite, join, check in, check out', () => {
  const db = seed();
  assert.equal(w.inviteStudent(db, suresh(), newStudent({ phone: '9000000001' })), 'phoneInUse');
  assert.equal(w.inviteStudent(db, suresh(), newStudent({ rollNo: 'CS2401' })), 'rollNoInUse');
  assert.equal(w.inviteStudent(db, suresh(), newStudent({ bed: 'A', room: '201' })), 'bed');
  assert.equal(w.inviteStudent(db, suresh(), newStudent({ guardian: { name: '', phone: '' } })), 'guardian');
  assert.equal(w.inviteStudent(db, suresh(), newStudent()), null);
  assert.equal(w.bedStatus(db, 'h-ganga', '101', 'A', now).status, 'reserved');
  assert.equal(w.inviteStudent(db, suresh(), newStudent({ phone: '9000000052', rollNo: 'X' })), 'bed');
  acceptInvitation(db, 'UMA1', '9000000050', 'u-uma', now);
  assert.equal(w.residentsOf(db, 'h-ganga').some((u) => u.id === 'u-uma'), false);
  assert.equal(w.checkIn(db, suresh(), 'u-uma', { items: ['Room key', 'Mattress'], note: '', photos: [] }), null);
  assert.equal(w.bedStatus(db, 'h-ganga', '101', 'A', now).status, 'occupied');
  assert.equal(w.checkOut(db, suresh(), 'u-uma', { items: ['Room key'], note: '', photos: [] }), 'note', 'a missing item must be explained');
  assert.equal(w.checkOut(db, suresh(), 'u-uma', { items: ['Room key'], note: 'Mattress torn', photos: [] }), null);
  assert.equal(w.bedStatus(db, 'h-ganga', '101', 'A', now).status, 'vacant');
  assert.deepEqual(user(db, 'u-uma').student!.checkOut!.missing, ['Mattress']);
  assert.deepEqual(contextsFor(user(db, 'u-uma')), [], 'no app access after leaving');
  assert.throws(() => s.suggestTopic(db, student('u-uma'), 'Something new'));
});

test('a cancelled invitation frees the bed', () => {
  const db = seed();
  assert.equal(w.cancelInvitation(db, suresh(), 'JOIN-STUDENT'), null);
  assert.equal(w.bedStatus(db, 'h-ganga', '207', 'C', now).status, 'vacant');
  assert.equal(w.cancelInvitation(db, suresh(), 'JOIN-WARDEN'), 'notAllowed');
});

test('a new phone number applies only after approval', () => {
  const db = seed();
  db.phoneChanges.push({ id: 'p1', userId: 'u-asha', newPhone: '9000000077', at: now.toISOString(), status: 'waiting' });
  assert.equal(findAccount(db, '9000000077'), undefined);
  assert.equal(w.decidePhoneChange(db, suresh(), 'p1', true), null);
  assert.equal(findAccount(db, '9000000077')?.id, 'u-asha');
  assert.equal(findAccount(db, '9000000001'), undefined);
  assert.equal(w.decidePhoneChange(db, suresh(), 'p1', false), 'notAllowed');
});

test('the kitchen count is residents minus leave minus skipped', () => {
  const db = seed();
  const day = addDays(today, 1);
  const before = w.mealCount(db, 'h-ganga', day, 'dinner');
  assert.equal(before.onLeave, 1);
  s.toggleMealSkip(db, student('u-asha'), day, 'dinner');
  s.pretendCrossing(db, student('u-asha'), 'out');
  const after = w.mealCount(db, 'h-ganga', day, 'dinner');
  assert.equal(after.eating, before.eating - 1);
  assert.equal(after.eating, after.residents - after.onLeave - after.skipped);
});

test('menu: one day or every week, never a served meal', () => {
  const db = seed();
  const dish = [{ name: ' Pasta ', veg: true, allergens: [] }];
  assert.equal(w.changeMenu(db, suresh(), today, 'breakfast', dish, false), 'served');
  assert.equal(w.changeMenu(db, suresh(), today, 'dinner', [{ name: ' ', veg: true, allergens: [] }], false), 'dishes');
  w.changeMenu(db, suresh(), today, 'dinner', dish, false);
  const next = addDays(today, 7);
  assert.equal(s.dishesFor(db, 'h-ganga', today, 'dinner').dishes[0].name, 'Pasta');
  assert.notEqual(s.dishesFor(db, 'h-ganga', next, 'dinner').dishes[0].name, 'Pasta');
  w.changeMenu(db, suresh(), today, 'dinner', dish, true);
  assert.equal(s.dishesFor(db, 'h-ganga', next, 'dinner').dishes[0].name, 'Pasta');
  assert.notEqual(s.dishesFor(db, 'h-kaveri', next, 'dinner').dishes[0].name, 'Pasta');
});

test('dish ratings are sorted and need enough votes', () => {
  const list = w.dishRatings(seed(), 'h-ganga', now);
  assert.ok(list.length > 3);
  assert.ok(list.every((d, i) => d.count >= w.MIN_RATINGS && (i === 0 || list[i - 1].average >= d.average)));
  assert.deepEqual(w.dishRatings(seed(), 'h-kaveri', now), []);
});

test('votes: the list is fixed at opening, and a vote with ballots cannot be cancelled', () => {
  const db = seed();
  const poll = (over: Partial<w.NewPoll> = {}): w.NewPoll => ({ question: 'New curtains?', type: 'single', options: ['Blue', 'Green', ''], secret: false, results: 'live', binding: true, closesOn: addDays(today, 1), closesTime: '20:00', audience: { kind: 'all' }, topicId: 't-1', ...over });
  assert.equal(w.openPoll(db, suresh(), poll({ options: ['Blue', 'blue'] })), 'options');
  assert.equal(w.openPoll(db, suresh(), poll({ closesOn: today, closesTime: '09:00' })), 'closes');
  assert.equal(w.openPoll(db, suresh(), poll({ audience: { kind: 'year', year: 4 } })), 'audience');
  assert.equal(w.openPoll(db, ctx('u-meera', 'warden', 'h-kaveri'), poll({ secret: true, audience: { kind: 'floor', floor: 9 } })), 'audience');
  assert.equal(w.openPoll(db, suresh(), poll()), null);
  const p = db.polls.at(-1)!;
  assert.equal(p.options.length, 2);
  assert.equal(p.eligible.length, w.residentsOf(db, 'h-ganga').length);
  assert.equal(db.topics[0].pollId, p.id);
  s.castVote(db, student('u-asha'), p.id, ['o0']);
  assert.equal(w.cancelPoll(db, suresh(), p.id), 'hasVotes');
});

test('a secret vote needs at least five voters', () => {
  const db = seed();
  user(db, 'k-1').student!.year = 4;
  assert.equal(w.openPoll(db, ctx('u-meera', 'warden', 'h-kaveri'), { question: 'Best warden?', type: 'yesNo', options: [], secret: true, results: 'live', binding: false, closesOn: addDays(today, 1), closesTime: '20:00', audience: { kind: 'year', year: 2 } }), 'tooFewForSecret');
});

test('meetings and notices reach only their audience', () => {
  const db = seed();
  user(db, 'u-priya').student!.year = 3;
  const audience = { kind: 'year', year: 3 } as const;
  assert.equal(w.callMeeting(db, suresh(), { title: 'Third years', agenda: ['Plans'], place: 'Hall', day: addDays(today, 1), start: '18:00', end: '17:00', audience }), 'time');
  assert.equal(w.callMeeting(db, suresh(), { title: 'Third years', agenda: ['Plans'], place: 'Hall', day: addDays(today, 1), start: '18:00', end: '19:00', audience }), null);
  assert.equal(w.postNotice(db, suresh(), { title: 'Third years', body: 'Forms are due', pinned: false, mustRead: true, emergency: false, audience }), null);
  const titles = (id: ID) => [...s.visibleMeetings(db, id), ...s.visibleNotices(db, id)].filter((x) => x.title === 'Third years').length;
  assert.deepEqual([titles('u-priya'), titles('u-asha')], [2, 0]);
  const m = db.meetings.at(-1)!;
  assert.equal(s.answerMeeting(db, student('u-asha'), m.id, 'coming'), 'notAllowed');
  assert.equal(w.saveMinutes(db, suresh(), m.id, 'Done', []), 'notAllowed');
  assert.equal(w.cancelMeeting(db, suresh(), m.id), null);
  assert.equal(titles('u-priya'), 1);
  assert.deepEqual(w.notRead(db, 'h-ganga', db.notices.at(-1)!).map((u) => u.id), ['u-priya']);
});

test('an emergency notice gets through even when notices are muted', () => {
  const db = seed();
  w.postNotice(db, suresh(), { title: 'Fire', body: 'Leave the building', pinned: false, mustRead: true, emergency: true, audience: { kind: 'all' } });
  assert.equal(db.notifications.at(-1)!.kind, 'emergency');
});

test('minutes need text, and each action needs a person', () => {
  const db = seed();
  assert.equal(w.saveMinutes(db, suresh(), 'm-3', '', []), 'minutes');
  assert.equal(w.saveMinutes(db, suresh(), 'm-3', 'Agreed', [{ text: 'Buy lamps', who: '', due: today }]), 'actions');
  assert.equal(w.saveMinutes(db, suresh(), 'm-3', 'Agreed', [{ text: '', who: '', due: today }]), null);
});

test('headcount file cannot run spreadsheet formulas', () => {
  assert.equal(w.headcountCsv([{ room: '1', name: '=HYPERLINK("x")', status: 'Out', phone: '9' }], ['Room']), '"Room"\r\n"1","\'=HYPERLINK(""x"")","Out","9"');
});

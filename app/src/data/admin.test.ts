import assert from 'node:assert/strict';
import { test } from 'node:test';

import { addDays, dayOf } from '../lib/dates.ts';
import * as a from './admin.ts';
import { importStudents, parseCells, previewImport, readStudents } from './import.ts';
import { acceptInvitation, contextsFor, findAccount, mayWork } from './logic.ts';
import * as p from './platform.ts';
import { createSeed } from './seed.ts';
import * as s from './student.ts';
import type { DB, ID, Role } from './types.ts';
import * as w from './warden.ts';

const now = new Date(2026, 11, 31, 12, 0);
const today = dayOf(now);
let n = 0;
const ctx = (userId: ID, role: Role, hostelId: ID | 'all' | null, when = now): s.Ctx => ({ userId, role, hostelId, now: when, newId: (x) => `${x}-t${n++}` });
const meera = (hostelId: ID | 'all' = 'all') => ctx('u-meera', 'admin', hostelId);
const leena = () => ctx('u-leena', 'admin', 'h-lake');
const suresh = ctx('u-suresh', 'warden', 'h-ganga');
const team = ctx('u-hazir', 'platform', null);
const seed = () => createSeed(now);
const user = (db: DB, id: ID) => db.users.find((u) => u.id === id)!;
const hostel = (db: DB, id: ID) => db.hostels.find((h) => h.id === id)!;
const told = (db: DB, id: ID, text: string) => db.notifications.filter((x) => x.userId === id && x.text === text).length;
const curfew: a.CurfewInput = { curfew: '22:00', curfewOff: false, curfewZone: 'hostel', graceMinutes: 15, randomCheck: { count: 5, nights: [] } };

/* ---------- Keeping institutions apart ---------- */

test("an admin cannot touch another institution's data through any action", () => {
  const db = seed();
  const before = JSON.stringify(db);
  const c = meera();
  const input = { name: 'X Hostel', mealTimes: hostel(db, 'h-lake').mealTimes, mealCutoffHours: 3, staff: [], gateScan: false, wardensSetRooms: false };
  const shape = { points: [{ x: 0, y: 0 }, { x: 50, y: 0 }, { x: 50, y: 50 }], margin: 50 };
  for (const act of [
    () => a.saveHostel(db, c, 'h-lake', input),
    () => a.saveCurfew(db, c, 'h-lake', curfew),
    () => a.saveBoundary(db, c, 'h-lake', shape),
    () => a.addRooms(db, c, 'h-lake', { floor: 1, from: 1, to: 2, beds: 1 }),
    () => a.setBeds(db, c, 'h-lake', '1', 3),
    () => a.removeRoom(db, c, 'h-lake', '2'),
    () => a.promote(db, c, 'h-lake', ['u-omar']),
    () => a.vacate(db, c, 'h-lake', ['u-omar'], 'x'),
    () => importStudents(db, c, 'h-lake', [], () => 'X'),
    () => w.correctPresence(db, meera('h-lake'), 'u-omar', 'out', 'x'),
    () => a.recordExport(db, meera('h-lake'), 'x'),
  ]) assert.throws(act);
  assert.equal(a.setWardenHostels(db, c, 'u-leena', []), 'notAllowed');
  assert.equal(a.setWardenHostels(db, c, 'u-suresh', ['h-ganga', 'h-lake']), 'notAllowed');
  assert.equal(a.inviteWarden(db, c, { name: 'A B', phone: '9000000099', hostelIds: ['h-lake'], code: 'X' }), 'hostels');
  assert.equal(JSON.stringify(db), before);
  assert.equal(a.replyToReport(db, leena(), 'r-1', 'x'), 'notAllowed');
  assert.equal(a.closeReport(db, leena(), 'r-1', true), 'notAllowed');
  assert.equal(a.withdrawFromAll(db, leena(), 'o-2'), 'notAllowed');
  assert.equal(JSON.stringify(db), before);
});

test('only an admin can use admin actions', () => {
  const db = seed();
  for (const c of [suresh, ctx('u-suresh', 'admin', 'all'), ctx('u-asha', 'student', 'h-ganga'), ctx('u-meera', 'warden', 'h-kaveri'), team]) {
    assert.throws(() => a.createHostel(db, c, 'h-x', 'New'));
    assert.throws(() => a.replyToReport(db, c, 'r-1', 'x'));
    assert.throws(() => a.saveSettings(db, c, a.defaultSettings()));
  }
});

test('a notice to every hostel stays inside the institution', () => {
  const db = seed();
  assert.equal(a.postToAll(db, meera(), { title: 'Holiday', body: 'Tomorrow', pinned: false, mustRead: false, emergency: false }), null);
  const sees = (id: ID) => s.visibleNotices(db, id).some((x) => x.title === 'Holiday');
  assert.ok(sees('u-asha') && sees('u-rohan'));
  assert.ok(!sees('u-omar'));
  assert.equal(told(db, 'u-omar', 'noticePosted'), 0);
  assert.ok(!s.visibleNotices(db, 'u-omar').some((x) => x.id === 'o-2'));
});

test('the audit log shows only the own institution, and never what a private report says or who sent it', () => {
  const db = seed();
  db.privateReports.push({ id: 'r-9', code: 'C', hostelId: 'h-ganga', kind: 'safety', text: 'Secret words', userId: 'u-asha', at: now.toISOString(), replies: [] });
  assert.equal(a.replyToReport(db, meera(), 'r-9', 'We will look'), null);
  assert.equal(a.closeReport(db, meera(), 'r-9', true), null);
  w.correctPresence(db, ctx('u-leena', 'warden', 'h-lake'), 'u-omar', 'hostel', 'Seen');
  const log = a.auditOf(db, 'i-1');
  assert.ok(log.every((x) => x.institutionId === 'i-1' && x.about !== 'Omar Farooq'));
  const about = log.filter((x) => x.action.startsWith('report'));
  assert.equal(about.length, 2);
  assert.ok(!/Asha|Secret|We will/.test(JSON.stringify(about)));
  assert.equal(a.auditOf(db, 'i-2').length, 1);
});

/* ---------- Institutions ---------- */

const applied: p.SignUp = { name: 'New College', city: 'Goa', beds: 50, contact: { name: 'Nina Rao', phone: '9000000030', email: 'Nina@Example.com' } };

test('sign-up, approval and first login', () => {
  const db = seed();
  assert.equal(p.signUp(db, team, { ...applied, contact: { ...applied.contact, email: 'x' } }), 'email');
  assert.equal(p.signUp(db, team, { ...applied, contact: { ...applied.contact, phone: '90000 00001' } }), 'inUse');
  assert.equal(p.signUp(db, team, applied), null);
  assert.equal(p.signUp(db, team, applied), 'inUse');
  assert.equal(told(db, 'u-hazir', 'institutionWaiting'), 2);
  const id = db.institutions.at(-1)!.id;
  assert.equal(findAccount(db, 'nina@example.com'), undefined);
  assert.equal(p.decideInstitution(db, team, id, 'approve'), null);
  assert.equal(p.decideInstitution(db, team, id, 'approve'), 'notAllowed');
  const nina = findAccount(db, 'nina@example.com')!;
  assert.deepEqual(contextsFor(nina), [{ role: 'admin', hostelId: 'all' }]);
  const c = ctx(nina.id, 'admin', 'all');
  assert.equal(a.createHostel(db, c, 'h-new', 'Ganga Hostel'), null);
  assert.deepEqual(contextsFor(nina), [{ role: 'admin', hostelId: 'h-new' }]);
  assert.equal(s.dishesFor(db, 'h-new', today, 'lunch').dishes.length, 0);
  assert.deepEqual(user(db, 'u-meera').assignments[0].hostelIds, ['h-ganga', 'h-kaveri']);
});

test('rejecting and suspending need a reason; only the team decides', () => {
  const db = seed();
  assert.throws(() => p.decideInstitution(db, meera(), 'i-3', 'approve'));
  assert.equal(p.decideInstitution(db, team, 'i-3', 'reject'), 'reason');
  assert.equal(p.decideInstitution(db, team, 'i-3', 'reject', 'No answer'), null);
  assert.equal(p.decideInstitution(db, team, 'i-3', 'approve'), 'notAllowed');
  assert.equal(p.decideInstitution(db, team, 'i-1', 'suspend'), 'reason');
});

test('suspending stops all work, deletes nothing, still allows export, and can be undone', () => {
  const db = seed();
  const students = db.users.length;
  assert.equal(p.decideInstitution(db, team, 'i-1', 'suspend', 'Unpaid'), null);
  assert.equal(db.users.length, students);
  assert.ok(!mayWork(db, user(db, 'u-asha'), 'student') && !mayWork(db, user(db, 'u-suresh'), 'warden') && !mayWork(db, user(db, 'u-meera'), 'admin'));
  assert.ok(mayWork(db, user(db, 'u-leena'), 'admin'));
  assert.throws(() => a.createHostel(db, meera(), 'h-x', 'New'));
  assert.throws(() => w.decideLeave(db, suresh, 'l-4', true));
  assert.throws(() => s.raiseComplaint(db, ctx('u-asha', 'student', 'h-ganga'), { category: 'other', text: 'Hello there', shared: false, photos: [] }));
  assert.deepEqual(acceptInvitation(db, 'JOIN-STUDENT', '9000000011', 'u-x', now), { problem: 'cancelled' });
  assert.equal(a.recordExport(db, meera(), 'Students'), null);
  assert.equal(p.decideInstitution(db, team, 'i-1', 'reactivate'), null);
  assert.equal(w.decideLeave(db, suresh, 'l-4', true), null);
});

test('the team sees counts, and approves an admin number', () => {
  const db = seed();
  assert.deepEqual(p.institutionCounts(db, 'i-2'), { hostels: 1, beds: 4, students: 1, wardens: 1, admins: 1 });
  db.phoneChanges.push({ id: 'p-1', userId: 'u-meera', newPhone: '9000000060', at: now.toISOString(), status: 'waiting' }, { id: 'p-2', userId: 'u-asha', newPhone: '9000000061', at: now.toISOString(), status: 'waiting' });
  assert.equal(p.decideAdminPhone(db, team, 'p-2', true), 'notAllowed');
  assert.equal(p.decideAdminPhone(db, team, 'p-1', true), null);
  assert.equal(user(db, 'u-meera').phone, '9000000060');
});

/* ---------- Hostels, rooms, curfew ---------- */

test('rooms are added in bulk and never removed from under a student', () => {
  const db = seed();
  const add = (over = {}) => a.addRooms(db, meera(), 'h-ganga', { floor: 3, from: 301, to: 320, beds: 3, ...over });
  assert.equal(add({ from: 209, to: 215 }), 'exists');
  assert.equal(add({ to: 300 }), 'numbers');
  assert.equal(add({ to: 900 }), 'numbers');
  assert.equal(add({ beds: 0 }), 'beds');
  assert.equal(add({ floor: Number.NaN }), 'floor');
  assert.equal(add(), null);
  assert.equal(w.roomsOf(db, 'h-ganga').filter((r) => r.floor === 3).length, 20);
  assert.equal(a.setBeds(db, meera(), 'h-ganga', '207', 2), 'inUse', 'bed C is reserved by an invitation');
  assert.equal(a.setBeds(db, meera(), 'h-ganga', '103', 1), null);
  assert.deepEqual(db.rooms.find((r) => r.hostelId === 'h-ganga' && r.number === '103')!.blocked, []);
  assert.equal(a.removeRoom(db, meera(), 'h-ganga', '201'), 'inUse');
  assert.equal(a.removeRoom(db, meera(), 'h-ganga', '301'), null);
});

test('a warden sets up rooms only when the admin allows it, and only in their hostel', () => {
  const db = seed();
  const input = { floor: 3, from: 301, to: 301, beds: 1 };
  assert.throws(() => a.addRooms(db, suresh, 'h-ganga', input));
  hostel(db, 'h-ganga').wardensSetRooms = true;
  assert.throws(() => a.addRooms(db, suresh, 'h-kaveri', input));
  assert.equal(a.addRooms(db, suresh, 'h-ganga', input), null);
});

test('hostel details are checked', () => {
  const db = seed();
  const input = { name: 'Ganga', mealTimes: { breakfast: '08:00', lunch: '13:00', snacks: '17:00', dinner: '20:30' }, mealCutoffHours: 2, staff: [' Cook ', 'Cook', ''], gateScan: false, wardensSetRooms: true };
  assert.equal(a.saveHostel(db, meera(), 'h-ganga', { ...input, name: 'kaveri hostel' }), 'nameInUse');
  assert.equal(a.saveHostel(db, meera(), 'h-ganga', { ...input, mealTimes: { ...input.mealTimes, lunch: '07:00' } }), 'mealTimes');
  assert.equal(a.saveHostel(db, meera(), 'h-ganga', { ...input, mealCutoffHours: Number.NaN }), 'cutoff');
  assert.equal(a.saveHostel(db, meera(), 'h-ganga', input), null);
  assert.deepEqual(hostel(db, 'h-ganga').staff, ['Cook']);
});

test('curfew can differ by night or be switched off', () => {
  const db = seed();
  const h = () => hostel(db, 'h-ganga');
  const at2200 = new Date(2026, 11, 31, 22, 0); // a Thursday
  assert.ok(w.curfewList(db, h(), at2200).length > 0);
  assert.equal(a.saveCurfew(db, meera(), 'h-ganga', { ...curfew, curfew: '08:00' }), 'time');
  assert.equal(a.saveCurfew(db, meera(), 'h-ganga', { ...curfew, curfew: '21:00', curfewOther: { time: '23:00', nights: [4] } }), null);
  assert.ok(!s.isNight(h(), at2200));
  assert.ok(s.isNight(h(), new Date(2027, 0, 1, 22, 0)));
  assert.equal(s.curfewOf(db, { hostelId: 'h-ganga', to: today }), '23:00');
  assert.equal(a.saveCurfew(db, meera(), 'h-ganga', { ...curfew, curfewOff: true }), null);
  assert.deepEqual(w.curfewList(db, h(), at2200), []);
});

test('the campus zone is optional, but not while a curfew depends on it', () => {
  const db = seed();
  assert.equal(a.saveCampus(db, meera(), null), 'inUse');
  assert.equal(a.saveCurfew(db, meera(), 'h-kaveri', curfew), null);
  assert.equal(a.saveCampus(db, meera(), null), null);
  assert.equal(a.saveCurfew(db, meera(), 'h-kaveri', { ...curfew, curfewZone: 'campus' }), 'noCampus');
});

/* ---------- People ---------- */

test('wardens: invite, change hostels, remove, and approve a new number', () => {
  const db = seed();
  const invite = { name: 'Zoya Ali', phone: '9000000070', hostelIds: ['h-kaveri'], code: 'ZOYA' };
  assert.equal(a.inviteWarden(db, meera(), { ...invite, phone: '9000000012' }), 'phoneInUse');
  assert.equal(a.inviteWarden(db, meera(), invite), null);
  assert.ok('user' in acceptInvitation(db, 'ZOYA', '9000000070', 'u-zoya', now));
  assert.equal(a.setWardenHostels(db, meera(), 'u-suresh', ['h-kaveri']), null);
  assert.throws(() => w.decideLeave(db, suresh, 'l-4', true));
  db.phoneChanges.push({ id: 'p-1', userId: 'u-zoya', newPhone: '9000000071', at: now.toISOString(), status: 'waiting' });
  assert.equal(a.decideWardenPhone(db, meera(), 'p-1', true), null);
  assert.equal(user(db, 'u-zoya').phone, '9000000071');
  assert.equal(a.setWardenHostels(db, meera(), 'u-suresh', []), null);
  assert.deepEqual(contextsFor(user(db, 'u-suresh')), []);
  assert.equal(a.setWardenHostels(db, meera(), 'u-meera', []), null);
  assert.ok(contextsFor(user(db, 'u-meera')).every((c) => c.role === 'admin'));
});

test('long leave needs the warden and then the admin', () => {
  const db = seed();
  const leave = () => db.leaves.find((l) => l.id === 'l-4')!;
  leave().to = addDays(leave().from, 7);
  assert.equal(w.decideLeave(db, suresh, 'l-4', true), null);
  assert.equal(leave().status, 'requested');
  assert.equal(told(db, 'u-meera', 'longLeave'), 1);
  assert.equal(told(db, 's-2', 'leaveApproved'), 0);
  assert.equal(w.decideLeave(db, suresh, 'l-4', true), 'waitingAdmin');
  assert.equal(w.decideLeave(db, meera('h-ganga'), 'l-4', true), null);
  assert.equal(leave().status, 'approved');
  db.institutions[0].settings.longLeaveDays = null;
  db.leaves.find((l) => l.id === 'l-8')!.wardenAgreed = undefined;
  assert.equal(w.decideLeave(db, suresh, 'l-8', true), null);
  assert.equal(db.leaves.find((l) => l.id === 'l-8')!.status, 'approved');
});

test("only the admin's extra leave types can be asked for", () => {
  const db = seed();
  const input = { type: 'other' as const, typeName: 'Sports event', from: addDays(today, 20), to: addDays(today, 21), destination: 'Pune', reason: 'Match', contact: '9000000001' };
  assert.equal(s.checkLeave(db, 'u-asha', { ...input, typeName: 'Party' }, now), 'type');
  assert.equal(s.checkLeave(db, 'u-asha', input, now), null);
});

test('the admin changes when a complaint is late', () => {
  const db = seed();
  const c = db.complaints.find((x) => x.id === 'c-3')!;
  assert.ok(!w.isLate(db, c, now));
  const settings = a.defaultSettings();
  assert.equal(a.saveSettings(db, meera(), { ...settings, complaintHours: { ...settings.complaintHours, mess: 0 } }), 'hours');
  assert.equal(a.saveSettings(db, meera(), { ...settings, extraLeaveTypes: ['Trip', 'trip'] }), 'leaveTypes');
  assert.equal(a.saveSettings(db, meera(), { ...settings, complaintHours: { ...settings.complaintHours, internet: 2 } }), null);
  assert.ok(w.isLate(db, c, now));
});

test('year end: promote or check out a batch', () => {
  const db = seed();
  assert.equal(a.promote(db, meera(), 'h-ganga', ['s-1', 'u-rohan']), null);
  assert.equal(user(db, 's-1').student!.year, 3);
  assert.equal(user(db, 'u-rohan').student!.year, 2, 'another hostel is untouched');
  assert.equal(a.vacate(db, meera(), 'h-ganga', ['s-1'], ''), 'note');
  assert.equal(a.vacate(db, meera(), 'h-ganga', ['s-1', 's-2'], 'Year end'), null);
  assert.equal(user(db, 's-1').student!.checkOut!.missing.length, 4);
  assert.equal(w.bedStatus(db, 'h-ganga', '201', 'A', now).status, 'vacant');
});

test("an admin's meeting with wardens is not shown to students, and wardens reply", () => {
  const db = seed();
  const input = { title: 'Wardens', agenda: ['Fire drill'], place: 'Office', day: addDays(today, 1), start: '10:00', end: '11:00', audience: { kind: 'wardens' as const } };
  assert.equal(w.callMeeting(db, suresh, input), 'audience');
  assert.equal(w.callMeeting(db, meera('h-ganga'), input), null);
  const m = db.meetings.at(-1)!;
  assert.deepEqual(m.invited, ['u-suresh']);
  assert.ok(!s.visibleMeetings(db, 'u-asha').some((x) => x.id === m.id));
  assert.equal(w.answerStaffMeeting(db, suresh, m.id, 'notComing'), 'reason');
  assert.equal(w.answerStaffMeeting(db, suresh, m.id, 'coming'), null);
  assert.equal(w.cancelMeeting(db, suresh, m.id), 'notAllowed');
});

test('looking at a history is recorded once an hour', () => {
  const db = seed();
  const views = () => db.audit.filter((x) => x.action === 'historyViewed' && x.about === 'Asha Kulkarni').length;
  w.viewHistory(db, suresh, 'u-asha');
  w.viewHistory(db, suresh, 'u-asha');
  assert.equal(views(), 1);
  w.viewHistory(db, { ...suresh, now: new Date(now.getTime() + 2 * 3_600_000) }, 'u-asha');
  assert.equal(views(), 2);
});

/* ---------- Private reports, figures ---------- */

test('private reports: a reply reaches a named student, and closing needs a reply', () => {
  const db = seed();
  assert.equal(a.closeReport(db, meera(), 'r-2', true), 'noReply');
  const before = db.notifications.length;
  assert.equal(a.replyToReport(db, meera(), 'r-2', 'Thank you'), null);
  assert.equal(db.notifications.length, before, 'nobody to tell when the name is hidden');
  assert.equal(s.findReport(db, 'samp-le25')!.replies.length, 1);
  assert.equal(a.closeReport(db, meera(), 'r-2', true), null);
});

test('report figures add up', () => {
  const db = seed();
  const r = a.reportFigures(db, ['h-ganga', 'h-kaveri'], now, 30);
  assert.equal(r.beds.occupied, 25);
  assert.equal(r.beds.total, 16 * 3 + 4 * 3);
  assert.equal(r.complaints.raised, 5);
  assert.equal(r.fees.paid + r.fees.partPaid + r.fees.due, 50);
  assert.deepEqual([r.night.nights, r.night.notReachable, r.night.late], [6, 1, 5]);
  assert.equal(a.reportFigures(db, ['h-ganga'], now, 1).complaints.raised, 1);
});

/* ---------- Import ---------- */

const file = 'Student name,Mobile,Roll No.,Year,Under 18,Guardian,Guardian phone,Room,Bed\n';

test('import reads commas, tabs, quotes and Excel line ends', () => {
  assert.deepEqual(parseCells('\ufeffa,"b ""x"", c"\r\n\r\n1,"2\n3"'), [['a', 'b "x", c'], ['1', '2\n3']]);
  assert.deepEqual(parseCells('a\tb, c\n1\t2'), [['a', 'b, c'], ['1', '2']]);
  assert.deepEqual(readStudents(''), { problem: 'empty' });
  assert.deepEqual(readStudents('x,y\n1,2'), { problem: 'headings' });
  const read = readStudents(`${file}Uma,9000000081,A1,1,yes,Dad,9000000082,101,A`);
  assert.ok('rows' in read && read.rows[0].name === 'Uma' && read.rows[0].under18 === 'yes');
});

test('import saves good rows, explains bad ones, and never doubles a bed', () => {
  const db = seed();
  const read = readStudents(
    `${file}Auto,9000000080,A0,1,,Dad,9000000082,,
Uma,9000000081,A1,1,yes,Dad,9000000082,101,a
Same bed,9000000083,A2,1,,Dad,9000000082,101,A
Same phone,9000000081,A3,1,,Dad,9000000082,102,A
Bad year,9000000084,A4,first,,Dad,9000000082,102,A
No guardian,9000000085,A5,1,,,,102,A`,
  );
  assert.ok('rows' in read);
  const before = JSON.stringify(db);
  const preview = previewImport(db, meera(), 'h-ganga', read.rows);
  assert.equal(JSON.stringify(db), before, 'a preview saves nothing');
  assert.deepEqual(preview.map((r) => r.problem), [null, null, 'bed', 'phoneInUse', 'year', 'guardian']);
  assert.deepEqual([preview[0].room, preview[0].bed], ['101', 'B'], 'the named bed is kept for its student');
  let code = 0;
  importStudents(db, meera(), 'h-ganga', read.rows, () => `C${code++}`);
  assert.equal(w.pendingInvitations(db, 'h-ganga', now).length, 3);
  assert.ok(db.invitations.find((i) => i.name === 'Uma')!.student!.under18);
});

test('import says when the hostel is full', () => {
  const db = seed();
  const rows = Array.from({ length: 30 }, (_, i) => `S${i},90000001${String(i).padStart(2, '0')},R${i},1,,Dad,9000000082,,`).join('\n');
  const read = readStudents(file + rows);
  assert.ok('rows' in read);
  const vacant = w.vacantBeds(db, 'h-ganga', now).length;
  const result = previewImport(db, meera(), 'h-ganga', read.rows);
  assert.equal(result.filter((r) => !r.problem).length, vacant);
  assert.ok(result.filter((r) => r.problem).every((r) => r.problem === 'full'));
});

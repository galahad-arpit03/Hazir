/**
 * Rules for running a hostel. Same shape as student.ts: each action checks the person's role for the hostel they
 * are working in, returns a problem or null, and changes nothing when there is a problem.
 */
import { addDays, at, dayOf, isDay, weekday, type Day } from '../lib/dates.ts';
import { findAccount, isValidPhone, normalizePhone, phoneChangeApprovers } from './logic.ts';
import {
  audit,
  canTrack,
  complaintStatus,
  curfewAt,
  curfewOf,
  eventsOf,
  institutionOf,
  isLongLeave,
  isNight,
  leaveCovers,
  leaveEnds,
  locationSetup,
  mealSkip,
  mealState,
  meetingPhase,
  nightOf,
  notify,
  presenceOf,
  staffOf,
  MIN_SECRET_VOTES,
  type Ctx,
} from './student.ts';
import type { Complaint, ComplaintCategory, DB, Dish, Hostel, ID, Meal, Poll, PresenceStatus, Rsvp, RollCall, RollResult, StudentProfile, User, Zone } from './types.ts';

/** The hostel the person is working in. Throws unless they really hold a staff role there. */
export function desk(db: DB, ctx: Ctx): { user: User; hostel: Hostel } {
  const user = db.users.find((u) => u.id === ctx.userId);
  const allowed = (ctx.role === 'warden' || ctx.role === 'admin') && user?.assignments.some((a) => a.role === ctx.role && a.hostelIds.includes(ctx.hostelId as ID));
  const hostel = db.hostels.find((h) => h.id === ctx.hostelId);
  if (!user || !allowed || !hostel || institutionOf(db, hostel.id).status !== 'approved') throw new Error('This action needs a staff role in this hostel');
  return { user, hostel };
}

const nowIso = (ctx: Ctx) => ctx.now.toISOString();

/* ---------- Students ---------- */

type Student = User & { student: StudentProfile };
const isStudentOf = (hostelId: ID) => (u: User): u is Student => !!u.student && u.assignments.some((a) => a.role === 'student' && a.hostelIds.includes(hostelId));

/** Everyone with a record in this hostel, including people who have left. */
export const studentsOf = (db: DB, hostelId: ID): Student[] => db.users.filter(isStudentOf(hostelId)).sort((a, b) => (a.room ?? '~').localeCompare(b.room ?? '~') || a.name.localeCompare(b.name));
export const residentsOf = (db: DB, hostelId: ID) => studentsOf(db, hostelId).filter((u) => u.student.stage === 'living');

const studentHere = (db: DB, ctx: Ctx, id: ID) => studentsOf(db, desk(db, ctx).hostel.id).find((u) => u.id === id);
const residentHere = (db: DB, ctx: Ctx, id: ID) => residentsOf(db, desk(db, ctx).hostel.id).find((u) => u.id === id);

export type AddProblem = 'name' | 'phone' | 'phoneInUse' | 'rollNo' | 'rollNoInUse' | 'guardian' | 'bed';

export interface NewStudent {
  name: string;
  phone: string;
  rollNo: string;
  course: string;
  year: number;
  under18: boolean;
  guardian: { name: string; phone: string };
  room: string;
  bed: string;
  code: string;
}

/** Reserves the bed and makes a personal, single-use invitation. */
export function inviteStudent(db: DB, ctx: Ctx, input: NewStudent): AddProblem | null {
  const { user, hostel } = desk(db, ctx);
  const rollNo = input.rollNo.trim().toUpperCase();
  const pending = db.invitations.filter((i) => i.status === 'pending' && new Date(i.expiresAt) > ctx.now);
  if (!input.name.trim()) return 'name';
  if (!isValidPhone(input.phone)) return 'phone';
  if (findAccount(db, input.phone) || pending.some((i) => normalizePhone(i.phone) === normalizePhone(input.phone))) return 'phoneInUse';
  if (!rollNo) return 'rollNo';
  if (studentsOf(db, hostel.id).some((u) => u.student.rollNo === rollNo) || pending.some((i) => i.student?.rollNo === rollNo && i.hostelIds.includes(hostel.id))) return 'rollNoInUse';
  if (!input.guardian.name.trim() || !isValidPhone(input.guardian.phone)) return 'guardian';
  if (bedStatus(db, hostel.id, input.room, input.bed, ctx.now).status !== 'vacant') return 'bed';
  db.invitations.push({
    code: input.code,
    name: input.name.trim(),
    phone: normalizePhone(input.phone),
    role: 'student',
    hostelIds: [hostel.id],
    room: input.room,
    student: { rollNo, course: input.course.trim(), year: input.year, bed: input.bed, under18: input.under18, stage: 'expected', guardian: { name: input.guardian.name.trim(), phone: normalizePhone(input.guardian.phone) }, items: [], bedHistory: [], fees: [] },
    invitedBy: user.name,
    expiresAt: new Date(ctx.now.getTime() + 7 * 24 * 3_600_000).toISOString(),
    status: 'pending',
  });
  audit(db, ctx, { hostelId: hostel.id }, 'studentInvited', input.name.trim());
  return null;
}

export const pendingInvitations = (db: DB, hostelId: ID, now: Date) =>
  db.invitations.filter((i) => i.role === 'student' && i.status === 'pending' && i.hostelIds.includes(hostelId) && new Date(i.expiresAt) > now);

export function cancelInvitation(db: DB, ctx: Ctx, code: string): 'notAllowed' | null {
  const invitation = pendingInvitations(db, desk(db, ctx).hostel.id, ctx.now).find((i) => i.code === code);
  if (!invitation) return 'notAllowed';
  invitation.status = 'cancelled';
  audit(db, ctx, { hostelId: invitation.hostelIds[0] }, 'invitationCancelled', invitation.name);
  return null;
}

export function setFee(db: DB, ctx: Ctx, userId: ID, term: string, status: 'paid' | 'partPaid' | 'due', receipt: string): 'receipt' | 'notAllowed' | null {
  const student = studentHere(db, ctx, userId);
  const fee = student?.student.fees.find((f) => f.term === term);
  if (!student || !fee) return 'notAllowed';
  if (status !== 'due' && !receipt.trim()) return 'receipt';
  fee.status = status;
  fee.receipt = status === 'due' ? undefined : receipt.trim();
  audit(db, ctx, { hostelId: ctx.hostelId as ID }, 'feeChanged', `${student.name}, ${term}`);
  return null;
}

/** Records that the hostel has a guardian's agreement. Location stays off for an under-18 student until then. */
export function recordGuardianConsent(db: DB, ctx: Ctx, userId: ID): 'notAllowed' | null {
  const { user, hostel } = desk(db, ctx);
  const student = studentHere(db, ctx, userId);
  if (!student) return 'notAllowed';
  const setup = locationSetup(db, userId);
  if (setup.guardian !== 'waiting') return 'notAllowed';
  db.location[userId] = { ...setup, guardian: 'given', guardianBy: user.name };
  notify(db, ctx, [userId], { kind: 'account', text: 'guardianAgreed', params: {} });
  audit(db, ctx, { hostelId: hostel.id }, 'guardianConsent', student.name);
  return null;
}

export const waitingPhoneChanges = (db: DB, hostelId: ID) => {
  const ids = new Set(studentsOf(db, hostelId).map((u) => u.id));
  return db.phoneChanges.filter((p) => p.status === 'waiting' && ids.has(p.userId));
};

export function decidePhoneChange(db: DB, ctx: Ctx, id: ID, approve: boolean): 'notAllowed' | 'phoneInUse' | null {
  const { user, hostel } = desk(db, ctx);
  const request = waitingPhoneChanges(db, hostel.id).find((p) => p.id === id);
  const student = db.users.find((u) => u.id === request?.userId);
  if (!request || !student || !(ctx.role === 'admin' || phoneChangeApprovers(db, student).some((u) => u.id === user.id))) return 'notAllowed';
  if (approve && findAccount(db, request.newPhone)) return 'phoneInUse';
  request.status = approve ? 'approved' : 'rejected';
  request.decidedBy = user.name;
  if (approve) student.phone = request.newPhone;
  notify(db, ctx, [student.id], { kind: 'account', text: approve ? 'phoneApproved' : 'phoneRejected', params: { phone: request.newPhone } });
  audit(db, ctx, { hostelId: hostel.id }, 'phoneDecided', student.name);
  return null;
}

/* ---------- Presence ---------- */

export const STATUSES: PresenceStatus[] = ['hostel', 'campus', 'out', 'leave', 'unconfirmed'];

export const presenceBoard = (db: DB, hostelId: ID, now: Date) => residentsOf(db, hostelId).map((user) => ({ user, ...presenceOf(db, user.id, now) }));

export function presenceCounts(db: DB, hostelId: ID, now: Date): Record<PresenceStatus, number> {
  const counts = { hostel: 0, campus: 0, out: 0, leave: 0, unconfirmed: 0 };
  for (const row of presenceBoard(db, hostelId, now)) counts[row.status]++;
  return counts;
}

const mark = (db: DB, ctx: Ctx, userId: ID, status: Zone | 'unconfirmed', by: string, note?: string) =>
  db.presence.push({ id: ctx.newId('e'), userId, status, at: nowIso(ctx), source: 'warden', by, note });

export function correctPresence(db: DB, ctx: Ctx, userId: ID, zone: Zone, reason: string): 'reason' | 'notAllowed' | null {
  const { user, hostel } = desk(db, ctx);
  const student = residentHere(db, ctx, userId);
  if (!student) return 'notAllowed';
  if (!reason.trim()) return 'reason';
  mark(db, ctx, userId, zone, user.name, reason.trim());
  audit(db, ctx, { hostelId: hostel.id }, 'presenceCorrected', student.name);
  return null;
}

/** Every look at a student's entry and exit history is on record (README 17). Repeats within an hour count once. */
export function viewHistory(db: DB, ctx: Ctx, userId: ID): null {
  const { user, hostel } = desk(db, ctx);
  const student = studentHere(db, ctx, userId);
  const since = new Date(ctx.now.getTime() - 3_600_000).toISOString();
  if (student && !db.audit.some((a) => a.action === 'historyViewed' && a.by === user.name && a.about === student.name && a.hostelId === hostel.id && a.at > since)) {
    audit(db, ctx, { hostelId: hostel.id }, 'historyViewed', student.name);
  }
  return null;
}

/** An aid only: in a fire, staff must still count people. */
export const headcountCsv = (rows: { name: string; room: string; phone: string; status: string }[], header: string[]) => toCsv([header, ...rows.map((r) => [r.room, r.name, r.status, r.phone])]);

export function toCsv(lines: string[][]) {
  // A leading = + - or @ would run as a formula in a spreadsheet.
  const cell = (text: string) => `"${(/^[=+\-@]/.test(text) ? `'${text}` : text).replace(/"/g, '""')}"`;
  return lines.map((line) => line.map(cell).join(',')).join('\r\n');
}

/* ---------- Curfew and roll call ---------- */

const rollCallFor = (db: DB, hostelId: ID, now: Date): RollCall => db.rollCalls.find((r) => r.hostelId === hostelId && r.night === nightOf(now)) ?? { hostelId, night: nightOf(now), random: [], entries: {} };
export const tonight = rollCallFor;

function editRollCall(db: DB, hostelId: ID, now: Date): RollCall {
  const roll = rollCallFor(db, hostelId, now);
  if (!db.rollCalls.includes(roll)) db.rollCalls.push(roll);
  return roll;
}

/** Residents outside the curfew zone, or not known, who have no leave running. */
export function curfewList(db: DB, hostel: Hostel, now: Date) {
  if (hostel.curfewOff) return [];
  return presenceBoard(db, hostel.id, now).filter(({ user, status }) => {
    if (status === 'hostel' || (status === 'campus' && hostel.curfewZone === 'campus')) return false;
    return !db.leaves.some((l) => l.userId === user.id && l.status === 'approved' && leaveCovers(l, now, curfewOf(db, l)));
  });
}

export const listOpensAt = (hostel: Hostel, now: Date) => new Date(at(nightOf(now), curfewAt(hostel, nightOf(now))).getTime() + hostel.graceMinutes * 60_000);

export function recordRollCall(db: DB, ctx: Ctx, userId: ID, result: RollResult, note = ''): 'reason' | 'notAllowed' | null {
  const { user, hostel } = desk(db, ctx);
  const student = residentHere(db, ctx, userId);
  if (!student) return 'notAllowed';
  if (result === 'late' && !note.trim()) return 'reason';
  editRollCall(db, hostel.id, ctx.now).entries[userId] = { result, at: nowIso(ctx), by: user.name, note: note.trim() || undefined };
  if (result === 'seen') mark(db, ctx, userId, 'hostel', user.name);
  if (result === 'notFound' || result === 'notReachable') {
    if (eventsOf(db, userId)[0]?.status !== 'unconfirmed') mark(db, ctx, userId, 'unconfirmed', user.name);
  }
  if (result === 'notReachable') {
    notify(db, ctx, staffOf(db, hostel.id, 'admin'), { kind: 'curfew', text: 'notReachable', params: { name: student.name, room: student.room ?? '', hostel: hostel.name } });
    audit(db, ctx, { hostelId: hostel.id }, 'notReachable', student.name);
  }
  return null;
}

/** Picks a few students shown as In hostel, because a phone can be left in a room. Once a night. */
export function startRandomCheck(db: DB, ctx: Ctx, random: () => number = Math.random): 'off' | 'done' | 'tooEarly' | 'nobody' | null {
  const { hostel } = desk(db, ctx);
  if (!hostel.randomCheck.nights.includes(weekday(nightOf(ctx.now)))) return 'off';
  if (!isNight(hostel, ctx.now)) return 'tooEarly';
  if (rollCallFor(db, hostel.id, ctx.now).random.length) return 'done';
  const pool = presenceBoard(db, hostel.id, ctx.now).filter((r) => r.status === 'hostel').map((r) => r.user.id);
  if (!pool.length) return 'nobody';
  const picked: ID[] = [];
  while (pool.length && picked.length < hostel.randomCheck.count) picked.push(...pool.splice(Math.floor(random() * pool.length), 1));
  editRollCall(db, hostel.id, ctx.now).random = picked;
  return null;
}

/* ---------- Leave ---------- */

export type DecideProblem = 'note' | 'guardian' | 'past' | 'notAllowed' | 'waitingAdmin';

const leaveHere = (db: DB, ctx: Ctx, id: ID) => db.leaves.find((l) => l.id === id && l.hostelId === desk(db, ctx).hostel.id && l.status === 'requested');

export function decideLeave(db: DB, ctx: Ctx, id: ID, approve: boolean, note = ''): DecideProblem | null {
  const { user, hostel } = desk(db, ctx);
  const leave = leaveHere(db, ctx, id);
  if (!leave) return 'notAllowed';
  if (!approve && !note.trim()) return 'note';
  if (approve && leaveEnds(leave, curfewOf(db, leave)) <= ctx.now) return 'past';
  if (approve && leave.guardian === 'waiting') return 'guardian';
  const student = db.users.find((u) => u.id === leave.userId)!;
  if (ctx.role === 'warden' && leave.wardenAgreed) return 'waitingAdmin';
  if (approve && ctx.role === 'warden' && isLongLeave(db, leave)) {
    leave.wardenAgreed = user.name;
    notify(db, ctx, staffOf(db, hostel.id, 'admin'), { kind: 'leave', text: 'longLeave', params: { name: student.name, hostel: hostel.name } });
    audit(db, ctx, { hostelId: hostel.id }, 'leaveAgreed', student.name);
    return null;
  }
  leave.status = approve ? 'approved' : 'rejected';
  leave.decidedBy = user.name;
  leave.note = note.trim() || undefined;
  notify(db, ctx, [leave.userId], { kind: 'leave', text: approve ? 'leaveApproved' : 'leaveRejected', params: { name: user.name } });
  audit(db, ctx, { hostelId: hostel.id }, approve ? 'leaveApproved' : 'leaveRejected', student.name);
  return null;
}

/** The warden has spoken to the guardian of an under-18 student about this leave. */
export function confirmGuardian(db: DB, ctx: Ctx, id: ID): 'notAllowed' | null {
  const { user } = desk(db, ctx);
  const leave = leaveHere(db, ctx, id);
  if (leave?.guardian !== 'waiting') return 'notAllowed';
  leave.guardian = 'confirmed';
  leave.guardianBy = user.name;
  audit(db, ctx, { hostelId: leave.hostelId }, 'guardianLeave', db.users.find((u) => u.id === leave.userId)?.name ?? '');
  return null;
}

/* ---------- Complaints ---------- */

/** Hours before a complaint is late, until the admin changes them. */
export const TIME_LIMITS: Record<ComplaintCategory, number> = { electrical: 48, plumbing: 48, cleaning: 24, mess: 24, internet: 48, furniture: 168, security: 12, roommate: 72, other: 72 };

export const isLate = (db: DB, c: Complaint, now: Date) => !['fixed', 'closed'].includes(complaintStatus(c, now)) && now.getTime() - Date.parse(c.createdAt) > institutionOf(db, c.hostelId).settings.complaintHours[c.category] * 3_600_000;

const complaintHere = (db: DB, ctx: Ctx, id: ID) => {
  const c = db.complaints.find((x) => x.id === id && x.hostelId === desk(db, ctx).hostel.id);
  return c && complaintStatus(c, ctx.now) !== 'closed' ? c : undefined;
};

export function markSeen(db: DB, ctx: Ctx, id: ID): null {
  const c = complaintHere(db, ctx, id);
  if (c?.status === 'new') {
    c.status = 'seen';
    c.updates.push({ at: nowIso(ctx), status: 'seen' });
  }
  return null;
}

export function assignComplaint(db: DB, ctx: Ctx, id: ID, assignee: string, expected: Day): 'assignee' | 'date' | 'notAllowed' | null {
  const c = complaintHere(db, ctx, id);
  if (!c || c.status === 'fixed') return 'notAllowed';
  if (!assignee.trim()) return 'assignee';
  if (!isDay(expected) || expected < dayOf(ctx.now)) return 'date';
  c.assignee = assignee.trim();
  c.expected = expected;
  c.status = 'inProgress';
  c.updates.push({ at: nowIso(ctx), status: 'inProgress', note: c.assignee });
  notify(db, ctx, [c.userId], { kind: 'complaint', text: 'complaintInProgress', params: { who: c.assignee } });
  return null;
}

/** The warden says it is fixed; only the student can close it. */
export function markFixed(db: DB, ctx: Ctx, id: ID, note = ''): 'notAllowed' | null {
  const c = complaintHere(db, ctx, id);
  if (!c || c.status === 'fixed') return 'notAllowed';
  c.status = 'fixed';
  c.fixedAt = nowIso(ctx);
  c.updates.push({ at: c.fixedAt, status: 'fixed', note: note.trim() || undefined });
  notify(db, ctx, [c.userId], { kind: 'complaint', text: 'complaintFixed', params: {} });
  return null;
}

/* ---------- Beds ---------- */

export type BedStatus = 'vacant' | 'reserved' | 'occupied' | 'blocked';

export function bedStatus(db: DB, hostelId: ID, room: string, bed: string, now: Date): { status: BedStatus | 'missing'; name?: string; userId?: ID } {
  const r = db.rooms.find((x) => x.hostelId === hostelId && x.number === room);
  if (!r?.beds.includes(bed)) return { status: 'missing' };
  const holder = studentsOf(db, hostelId).find((u) => u.room === room && u.student.bed === bed && u.student.stage !== 'left');
  if (holder) return { status: holder.student.stage === 'living' ? 'occupied' : 'reserved', name: holder.name, userId: holder.id };
  const invited = pendingInvitations(db, hostelId, now).find((i) => i.room === room && i.student?.bed === bed);
  if (invited) return { status: 'reserved', name: invited.name };
  return { status: r.blocked.includes(bed) ? 'blocked' : 'vacant' };
}

export const roomsOf = (db: DB, hostelId: ID) => db.rooms.filter((r) => r.hostelId === hostelId).sort((a, b) => a.number.localeCompare(b.number));
export const vacantBeds = (db: DB, hostelId: ID, now: Date) =>
  roomsOf(db, hostelId).flatMap((r) => r.beds.filter((b) => bedStatus(db, hostelId, r.number, b, now).status === 'vacant').map((bed) => ({ room: r.number, floor: r.floor, bed })));

export function setBedBlocked(db: DB, ctx: Ctx, room: string, bed: string, blocked: boolean): 'notAllowed' | null {
  const { hostel } = desk(db, ctx);
  if (bedStatus(db, hostel.id, room, bed, ctx.now).status !== (blocked ? 'vacant' : 'blocked')) return 'notAllowed';
  const r = db.rooms.find((x) => x.hostelId === hostel.id && x.number === room)!;
  r.blocked = blocked ? [...r.blocked, bed] : r.blocked.filter((b) => b !== bed);
  return null;
}

/** Moves the person and keeps their bed history. An expected student has no history yet. */
function place(user: Student, room: string, bed: string, today: Day) {
  if (user.student.stage === 'living') {
    const current = user.student.bedHistory.find((b) => !b.to);
    if (current) current.to = today;
    user.student.bedHistory.unshift({ room, bed, from: today });
  }
  user.room = room;
  user.student.bed = bed;
}

export function allotBed(db: DB, ctx: Ctx, userId: ID, room: string, bed: string): 'notAllowed' | 'taken' | null {
  const { user, hostel } = desk(db, ctx);
  const student = studentHere(db, ctx, userId);
  if (!student || student.student.stage === 'left') return 'notAllowed';
  if (bedStatus(db, hostel.id, room, bed, ctx.now).status !== 'vacant') return 'taken';
  place(student, room, bed, dayOf(ctx.now));
  audit(db, ctx, { hostelId: hostel.id }, 'bedChanged', `${student.name}, ${room} ${bed}`);
  for (const r of db.roomRequests) {
    if (r.status === 'waitingWarden' && r.kind === 'change' && r.userId === userId) Object.assign(r, { status: 'approved', decidedBy: user.name });
    // A swap was agreed for the old room, so it no longer holds.
    else if ((r.status === 'waitingWarden' || r.status === 'waitingOther') && r.kind === 'swap' && (r.userId === userId || r.otherId === userId)) r.status = 'cancelled';
  }
  notify(db, ctx, [userId], { kind: 'account', text: 'roomApproved', params: { room, bed } });
  return null;
}

export const waitingRoomRequests = (db: DB, hostelId: ID) => db.roomRequests.filter((r) => r.hostelId === hostelId && r.status === 'waitingWarden');

export function approveSwap(db: DB, ctx: Ctx, id: ID): 'notAllowed' | null {
  const { user, hostel } = desk(db, ctx);
  const request = waitingRoomRequests(db, hostel.id).find((r) => r.id === id && r.kind === 'swap');
  const a = request && residentHere(db, ctx, request.userId);
  const b = request?.otherId ? residentHere(db, ctx, request.otherId) : undefined;
  if (!request || !a?.room || !b?.room) return 'notAllowed';
  const [first, second] = [{ room: a.room, bed: a.student.bed }, { room: b.room, bed: b.student.bed }];
  const today = dayOf(ctx.now);
  place(a, second.room, second.bed, today);
  place(b, first.room, first.bed, today);
  request.status = 'approved';
  request.decidedBy = user.name;
  notify(db, ctx, [a.id], { kind: 'account', text: 'roomApproved', params: second });
  notify(db, ctx, [b.id], { kind: 'account', text: 'roomApproved', params: first });
  audit(db, ctx, { hostelId: hostel.id }, 'bedsSwapped', `${a.name}, ${b.name}`);
  return null;
}

export function rejectRoomRequest(db: DB, ctx: Ctx, id: ID): 'notAllowed' | null {
  const { user, hostel } = desk(db, ctx);
  const request = waitingRoomRequests(db, hostel.id).find((r) => r.id === id);
  if (!request) return 'notAllowed';
  request.status = 'rejected';
  request.decidedBy = user.name;
  notify(db, ctx, [request.userId, ...(request.otherId ? [request.otherId] : [])], { kind: 'account', text: 'roomRejected', params: {} });
  return null;
}

/* ---------- Check-in and check-out ---------- */

interface HandoverInput {
  items: string[];
  note: string;
  photos: string[];
}

export function checkIn(db: DB, ctx: Ctx, userId: ID, input: HandoverInput): 'notAllowed' | null {
  const { user, hostel } = desk(db, ctx);
  const student = studentHere(db, ctx, userId);
  if (student?.student.stage !== 'expected' || !student.room) return 'notAllowed';
  const profile = student.student;
  profile.stage = 'living';
  profile.items = [...input.items];
  profile.checkIn = { ...input, note: input.note.trim(), at: nowIso(ctx), by: user.name };
  profile.bedHistory = [{ room: student.room, bed: profile.bed, from: dayOf(ctx.now) }];
  audit(db, ctx, { hostelId: hostel.id }, 'checkedIn', student.name);
  return null;
}

/** Frees the bed, ends app access and stops location tracking. The record is kept. */
export function checkOut(db: DB, ctx: Ctx, userId: ID, input: HandoverInput): 'note' | 'notAllowed' | null {
  const { user, hostel } = desk(db, ctx);
  const student = residentHere(db, ctx, userId);
  if (!student) return 'notAllowed';
  const profile = student.student;
  const missing = profile.items.filter((i) => !input.items.includes(i));
  if (missing.length && !input.note.trim()) return 'note';
  profile.stage = 'left';
  profile.checkOut = { ...input, note: input.note.trim(), missing, at: nowIso(ctx), by: user.name };
  const current = profile.bedHistory.find((b) => !b.to);
  if (current) current.to = dayOf(ctx.now);
  student.room = undefined;
  delete db.location[userId];
  audit(db, ctx, { hostelId: hostel.id }, 'checkedOut', student.name);
  for (const l of db.leaves) if (l.userId === userId && l.status === 'requested') l.status = 'cancelled';
  for (const r of db.roomRequests) if ((r.userId === userId || r.otherId === userId) && (r.status === 'waitingOther' || r.status === 'waitingWarden')) r.status = 'cancelled';
  return null;
}

/* ---------- Mess ---------- */

/** What the kitchen cooks for: residents, minus leave, minus skipped. The geofence is never used here. */
export function mealCount(db: DB, hostelId: ID, day: Day, meal: Meal) {
  const residents = residentsOf(db, hostelId);
  const skips = residents.map((u) => mealSkip(db, u.id, day, meal));
  const onLeave = skips.filter((s) => s === 'leave').length;
  const skipped = skips.filter((s) => s === 'skipped').length;
  return { residents: residents.length, onLeave, skipped, eating: residents.length - onLeave - skipped };
}

const cleanDishes = (dishes: Dish[]) => dishes.map((d) => ({ ...d, name: d.name.trim() })).filter((d) => d.name);

/** Changes one day's meal and tells the students, or every week's meal when `everyWeek` is set. */
export function changeMenu(db: DB, ctx: Ctx, day: Day, meal: Meal, input: Dish[], everyWeek: boolean): 'dishes' | 'served' | null {
  const { hostel } = desk(db, ctx);
  const dishes = cleanDishes(input);
  if (!dishes.length) return 'dishes';
  if (mealState(hostel, day, meal, ctx.now) === 'served') return 'served';
  db.menuChanges = db.menuChanges.filter((m) => !(m.hostelId === hostel.id && m.day === day && m.meal === meal));
  if (everyWeek) db.menus[hostel.id][weekday(day)][meal] = dishes;
  else db.menuChanges.push({ hostelId: hostel.id, day, meal, dishes });
  notify(db, ctx, residentsOf(db, hostel.id).map((u) => u.id), { kind: 'menu', text: 'menuChanged', params: { hostel: hostel.name } });
  audit(db, ctx, { hostelId: hostel.id }, 'menuChanged', dishes.map((d) => d.name).join(', '));
  return null;
}

export const MIN_RATINGS = 5;

/** Average rating of each dish over the last 30 days, best first. A meal's rating counts for every dish in it. */
export function dishRatings(db: DB, hostelId: ID, now: Date) {
  const ids = new Set(studentsOf(db, hostelId).map((u) => u.id));
  const since = addDays(dayOf(now), -30);
  const totals = new Map<string, { sum: number; count: number }>();
  for (const r of db.mealRatings) {
    if (!ids.has(r.userId) || r.day < since) continue;
    const change = db.menuChanges.find((m) => m.hostelId === hostelId && m.day === r.day && m.meal === r.meal);
    for (const d of change?.dishes ?? db.menus[hostelId][weekday(r.day)][r.meal]) {
      const t = totals.get(d.name) ?? { sum: 0, count: 0 };
      totals.set(d.name, { sum: t.sum + r.score, count: t.count + 1 });
    }
  }
  return [...totals]
    .filter(([, t]) => t.count >= MIN_RATINGS)
    .map(([name, t]) => ({ name, average: t.sum / t.count, count: t.count }))
    .sort((a, b) => b.average - a.average || a.name.localeCompare(b.name));
}

/* ---------- Audience ---------- */

export type Audience = { kind: 'all' } | { kind: 'floor'; floor: number } | { kind: 'year'; year: number };

export function audienceIds(db: DB, hostelId: ID, audience: Audience): ID[] {
  const floorOf = (room?: string) => db.rooms.find((r) => r.hostelId === hostelId && r.number === room)?.floor;
  return residentsOf(db, hostelId)
    .filter((u) => audience.kind === 'all' || (audience.kind === 'floor' ? floorOf(u.room) === audience.floor : u.student.year === audience.year))
    .map((u) => u.id);
}

/* ---------- Votes ---------- */

export interface NewPoll {
  question: string;
  type: Poll['type'];
  options: string[];
  secret: boolean;
  results: Poll['results'];
  minTurnout?: number;
  binding: boolean;
  closesOn: Day;
  closesTime: string;
  audience: Audience;
  topicId?: ID;
}

export type PollProblem = 'question' | 'options' | 'closes' | 'turnout' | 'audience' | 'tooFewForSecret';

export const isTime = (s: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(s);

/** The voter list is fixed here, when voting opens. */
export function openPoll(db: DB, ctx: Ctx, input: NewPoll): PollProblem | null {
  const { hostel } = desk(db, ctx);
  const labels = input.type === 'yesNo' ? ['Yes', 'No'] : input.options.map((o) => o.trim()).filter(Boolean);
  if (input.question.trim().length < 5) return 'question';
  if (labels.length < 2 || new Set(labels.map((l) => l.toLowerCase())).size !== labels.length) return 'options';
  if (!isDay(input.closesOn) || !isTime(input.closesTime) || at(input.closesOn, input.closesTime) <= ctx.now) return 'closes';
  if (input.minTurnout !== undefined && !(input.minTurnout >= 1 && input.minTurnout <= 100)) return 'turnout';
  const eligible = audienceIds(db, hostel.id, input.audience);
  if (!eligible.length) return 'audience';
  if (input.secret && eligible.length < MIN_SECRET_VOTES) return 'tooFewForSecret';
  const id = ctx.newId('v');
  db.polls.push({
    id,
    hostelId: hostel.id,
    question: input.question.trim(),
    type: input.type,
    options: labels.map((label, i) => ({ id: input.type === 'yesNo' ? ['yes', 'no'][i] : `o${i}`, label })),
    secret: input.secret,
    results: input.results,
    minTurnout: input.minTurnout,
    binding: input.binding,
    closesAt: at(input.closesOn, input.closesTime).toISOString(),
    eligible,
    voters: [],
    ballots: [],
  });
  const topic = db.topics.find((t) => t.id === input.topicId && t.hostelId === hostel.id);
  if (topic) topic.pollId = id;
  notify(db, ctx, eligible, { kind: 'vote', text: 'voteOpened', params: { question: input.question.trim() } });
  audit(db, ctx, { hostelId: hostel.id }, 'voteOpened', input.question.trim());
  return null;
}

export function cancelPoll(db: DB, ctx: Ctx, id: ID): 'hasVotes' | 'notAllowed' | null {
  const p = db.polls.find((x) => x.id === id && x.hostelId === desk(db, ctx).hostel.id && !x.cancelled);
  if (!p) return 'notAllowed';
  if (p.voters.length) return 'hasVotes';
  p.cancelled = true;
  audit(db, ctx, { hostelId: p.hostelId }, 'voteCancelled', p.question);
  const topic = db.topics.find((t) => t.pollId === id);
  if (topic) topic.pollId = undefined;
  return null;
}

/* ---------- Meetings ---------- */

export interface NewMeeting {
  title: string;
  agenda: string[];
  place: string;
  day: Day;
  start: string;
  end: string;
  /** Only an admin can call the wardens. */
  audience: Audience | { kind: 'wardens' };
  pollId?: ID;
}

export type MeetingProblem = 'title' | 'agenda' | 'place' | 'time' | 'audience';

export function callMeeting(db: DB, ctx: Ctx, input: NewMeeting): MeetingProblem | null {
  const { hostel } = desk(db, ctx);
  const agenda = input.agenda.map((a) => a.trim()).filter(Boolean);
  if (!input.title.trim()) return 'title';
  if (!agenda.length) return 'agenda';
  if (!input.place.trim()) return 'place';
  if (!isDay(input.day) || !isTime(input.start) || !isTime(input.end) || input.end <= input.start || at(input.day, input.start) <= ctx.now) return 'time';
  const staff = input.audience.kind === 'wardens';
  if (staff && ctx.role !== 'admin') return 'audience';
  const invited = input.audience.kind === 'wardens' ? staffOf(db, hostel.id, 'warden').filter((id) => id !== ctx.userId) : audienceIds(db, hostel.id, input.audience);
  if (!invited.length) return 'audience';
  db.meetings.push({
    id: ctx.newId('m'),
    hostelId: hostel.id,
    title: input.title.trim(),
    agenda,
    place: input.place.trim(),
    startsAt: at(input.day, input.start).toISOString(),
    endsAt: at(input.day, input.end).toISOString(),
    rsvps: {},
    attendance: [],
    invited: input.audience.kind === 'all' ? undefined : invited,
    staff: staff || undefined,
    pollId: staff ? undefined : input.pollId,
  });
  notify(db, ctx, invited, { kind: 'meeting', text: 'meetingCalled', params: { title: input.title.trim() } });
  audit(db, ctx, { hostelId: hostel.id }, 'meetingCalled', input.title.trim());
  return null;
}

/** Only the admin runs a meeting with the wardens. */
const meetingHere = (db: DB, ctx: Ctx, id: ID) => db.meetings.find((m) => m.id === id && m.hostelId === desk(db, ctx).hostel.id && !m.cancelled && (!m.staff || ctx.role === 'admin'));

export function answerStaffMeeting(db: DB, ctx: Ctx, id: ID, reply: Rsvp, reason = ''): 'notAllowed' | 'reason' | null {
  const m = db.meetings.find((x) => x.id === id && x.hostelId === desk(db, ctx).hostel.id && x.staff && !x.cancelled && x.invited?.includes(ctx.userId));
  if (!m || meetingPhase(m, ctx.now) !== 'upcoming') return 'notAllowed';
  if (reply === 'notComing' && !reason.trim()) return 'reason';
  m.rsvps[ctx.userId] = reply === 'notComing' ? { reply, reason: reason.trim() } : { reply };
  return null;
}

export function cancelMeeting(db: DB, ctx: Ctx, id: ID): 'notAllowed' | null {
  const m = meetingHere(db, ctx, id);
  if (!m || meetingPhase(m, ctx.now) !== 'upcoming') return 'notAllowed';
  m.cancelled = true;
  audit(db, ctx, { hostelId: m.hostelId }, 'meetingCancelled', m.title);
  notify(db, ctx, m.invited ?? residentsOf(db, m.hostelId).map((u) => u.id), { kind: 'meeting', text: 'meetingCancelled', params: { title: m.title } });
  return null;
}

export function saveMinutes(db: DB, ctx: Ctx, id: ID, minutes: string, actions: { text: string; who: string; due: Day }[]): 'minutes' | 'actions' | 'notAllowed' | null {
  const m = meetingHere(db, ctx, id);
  if (!m || meetingPhase(m, ctx.now) === 'upcoming') return 'notAllowed';
  if (!minutes.trim()) return 'minutes';
  const kept = actions.map((a) => ({ ...a, text: a.text.trim(), who: a.who.trim() })).filter((a) => a.text || a.who);
  if (kept.some((a) => !a.text || !a.who || !isDay(a.due))) return 'actions';
  m.minutes = minutes.trim();
  m.actions = kept;
  return null;
}

/* ---------- Notices ---------- */

export interface NewNotice {
  title: string;
  body: string;
  pinned: boolean;
  mustRead: boolean;
  emergency: boolean;
  audience: Audience;
}

export function postNotice(db: DB, ctx: Ctx, input: NewNotice): 'title' | 'body' | 'audience' | null {
  const { user, hostel } = desk(db, ctx);
  if (!input.title.trim()) return 'title';
  if (!input.body.trim()) return 'body';
  const audience = audienceIds(db, hostel.id, input.audience);
  if (!audience.length) return 'audience';
  db.notices.push({
    id: ctx.newId('o'),
    hostelId: hostel.id,
    institutionId: hostel.institutionId,
    title: input.title.trim(),
    body: input.body.trim(),
    by: user.name,
    at: nowIso(ctx),
    pinned: input.pinned,
    mustRead: input.mustRead,
    emergency: input.emergency,
    readBy: [],
    audience: input.audience.kind === 'all' ? undefined : audience,
  });
  notify(db, ctx, audience, { kind: input.emergency ? 'emergency' : 'notice', text: input.emergency ? 'emergencyNotice' : 'noticePosted', params: { title: input.title.trim() } });
  audit(db, ctx, { hostelId: hostel.id }, 'noticePosted', input.title.trim());
  return null;
}

/** The warden can withdraw this hostel's notices, not the admin's notices to every hostel. */
export function withdrawNotice(db: DB, ctx: Ctx, id: ID): 'notAllowed' | null {
  const n = db.notices.find((x) => x.id === id && x.hostelId === desk(db, ctx).hostel.id && !x.withdrawn);
  if (!n) return 'notAllowed';
  n.withdrawn = true;
  audit(db, ctx, { hostelId: n.hostelId! }, 'noticeWithdrawn', n.title);
  return null;
}

export const notRead = (db: DB, hostelId: ID, n: { audience?: ID[]; readBy: ID[] }) =>
  residentsOf(db, hostelId).filter((u) => (!n.audience || n.audience.includes(u.id)) && !n.readBy.includes(u.id));

export const isTracked = (db: DB, userId: ID) => canTrack(locationSetup(db, userId));

/**
 * Rules for student life, as plain functions. Each action takes the data, who is acting and their input,
 * returns a problem or null, and changes nothing when there is a problem. In Phase 6 each becomes one
 * backend call with the same rules.
 */
import { addDays, at, dayOf, isDay, weekday, type Day } from '../lib/dates.ts';
import { isValidPhone } from './logic.ts';
import type {
  AppNotification,
  AuditAction,
  Complaint,
  ComplaintCategory,
  ComplaintStatus,
  DB,
  Dish,
  Hostel,
  ID,
  Institution,
  Leave,
  LeaveInput,
  LocationSetup,
  Meal,
  Meeting,
  Notice,
  Poll,
  PresenceEvent,
  PresenceStatus,
  PrivateReport,
  ReportKind,
  Role,
  Rsvp,
  Score,
  SetupCheck,
  User,
  Zone,
} from './types.ts';

export interface Ctx {
  userId: ID;
  now: Date;
  /** What the person is working as, checked again by every staff action. */
  role?: Role;
  hostelId?: ID | 'all' | null;
  newId: (prefix: string) => ID;
}

const HOUR = 3_600_000;

/** The acting student and their hostel. Never taken from input, so nobody can act for someone else. */
function actor(db: DB, userId: ID): { user: User; hostel: Hostel } {
  const user = db.users.find((u) => u.id === userId);
  const hostelId = user?.assignments.find((a) => a.role === 'student')?.hostelIds[0];
  const hostel = db.hostels.find((h) => h.id === hostelId);
  if (!user || !hostel || user.student?.stage === 'left' || institutionOf(db, hostel.id).status !== 'approved') throw new Error('This action is for students only');
  return { user, hostel };
}

export const hostelOf = (db: DB, userId: ID) => actor(db, userId).hostel;

export function notify(db: DB, ctx: Ctx, userIds: ID[], n: Pick<AppNotification, 'kind' | 'text' | 'params'>) {
  for (const userId of userIds) db.notifications.push({ ...n, id: ctx.newId('n'), userId, at: ctx.now.toISOString(), read: false });
}

export const institutionOf = (db: DB, hostelId: ID): Institution => {
  const hostel = db.hostels.find((h) => h.id === hostelId);
  return db.institutions.find((i) => i.id === hostel?.institutionId)!;
};

/** Records a staff action. `about` says whom or what, and must never carry a private report's content. */
export function audit(db: DB, ctx: Ctx, where: { hostelId: ID } | { institutionId: ID }, action: AuditAction, about: string) {
  const by = db.users.find((u) => u.id === ctx.userId)?.name ?? '';
  const place = 'hostelId' in where ? { hostelId: where.hostelId, institutionId: institutionOf(db, where.hostelId).id } : where;
  db.audit.push({ id: ctx.newId('a'), at: ctx.now.toISOString(), by, role: ctx.role!, ...place, action, about });
}

export const staffOf = (db: DB, hostelId: ID, role: 'warden' | 'admin') =>
  db.users.filter((u) => u.assignments.some((a) => a.role === role && a.hostelIds.includes(hostelId))).map((u) => u.id);

/* ---------- Presence ---------- */

const MORNING = 6;
/** The evening a moment belongs to: 1 am on Tuesday is still Monday night. */
export const nightOf = (now: Date): Day => (now.getHours() < MORNING ? addDays(dayOf(now), -1) : dayOf(now));
/** The curfew time on one evening. */
export const curfewAt = (hostel: Hostel, day: Day) => (hostel.curfewOther?.nights.includes(weekday(day)) ? hostel.curfewOther.time : hostel.curfew);
export const isNight = (hostel: Hostel, now: Date) => now >= at(nightOf(now), curfewAt(hostel, nightOf(now)));

export function locationSetup(db: DB, userId: ID): LocationSetup {
  const under18 = db.users.find((u) => u.id === userId)?.student?.under18;
  return db.location[userId] ?? { consentAt: null, guardian: under18 ? 'waiting' : 'notNeeded', done: [] };
}

export const canTrack = (s: LocationSetup) => !!s.consentAt && s.guardian !== 'waiting' && s.done.includes('permission');

export const eventsOf = (db: DB, userId: ID) => db.presence.filter((e) => e.userId === userId).sort((a, b) => b.at.localeCompare(a.at));

export function presenceOf(db: DB, userId: ID, now: Date): { status: PresenceStatus; event?: PresenceEvent } {
  const event = eventsOf(db, userId)[0];
  if (!event) return { status: 'unconfirmed' };
  if (event.status === 'out' && db.leaves.some((l) => l.userId === userId && l.status === 'approved' && leaveCovers(l, now, curfewOf(db, l)))) {
    return { status: 'leave', event };
  }
  return { status: event.status, event };
}

export const presenceHistory = eventsOf;

const addEvent = (db: DB, ctx: Ctx, status: PresenceEvent['status'], source: PresenceEvent['source']) =>
  db.presence.push({ id: ctx.newId('e'), userId: ctx.userId, status, at: ctx.now.toISOString(), source });

export function giveConsent(db: DB, ctx: Ctx): null {
  actor(db, ctx.userId);
  db.location[ctx.userId] = { ...locationSetup(db, ctx.userId), consentAt: ctx.now.toISOString() };
  return null;
}

/** Stops tracking at once. The student is then checked by roll call. */
export function withdrawConsent(db: DB, ctx: Ctx): null {
  actor(db, ctx.userId);
  db.location[ctx.userId] = { ...locationSetup(db, ctx.userId), consentAt: null, done: [] };
  if (presenceOf(db, ctx.userId, ctx.now).event?.status !== 'unconfirmed') addEvent(db, ctx, 'unconfirmed', 'system');
  return null;
}

export function finishSetupCheck(db: DB, ctx: Ctx, check: SetupCheck): 'consent' | null {
  const setup = locationSetup(db, ctx.userId);
  if (!setup.consentAt || setup.guardian === 'waiting') return 'consent';
  if (!setup.done.includes(check)) db.location[ctx.userId] = { ...setup, done: [...setup.done, check] };
  return null;
}

/** Sample only: stands in for the phone crossing a boundary, until the location trial in Phase 5. */
export function pretendCrossing(db: DB, ctx: Ctx, zone: Zone): 'setup' | null {
  if (!canTrack(locationSetup(db, ctx.userId))) return 'setup';
  const last = eventsOf(db, ctx.userId)[0];
  if (last?.status === zone) return null;
  addEvent(db, ctx, zone, 'geofence');
  // Leaving after the warden saw the student that night needs a person to check (README 6.5).
  const { user, hostel } = actor(db, ctx.userId);
  if (last?.source === 'warden' && last.status === 'hostel' && isNight(hostel, ctx.now) && nightOf(new Date(last.at)) === nightOf(ctx.now)) {
    notify(db, ctx, staffOf(db, hostel.id, 'warden'), { kind: 'curfew', text: 'nightExit', params: { name: user.name, room: user.room ?? '' } });
  }
  return null;
}

/** A gate scan records leaving or entering the campus, whichever fits the last known zone. */
export function scanGate(db: DB, ctx: Ctx, codeIsCurrent: boolean): 'off' | 'oldCode' | null {
  if (!actor(db, ctx.userId).hostel.gateScan) return 'off';
  if (!codeIsCurrent) return 'oldCode';
  addEvent(db, ctx, eventsOf(db, ctx.userId)[0]?.status === 'out' ? 'campus' : 'out', 'gate');
  return null;
}

/* ---------- Leave ---------- */

/** Curfew on the evening the student is due back. */
export function curfewOf(db: DB, leave: { hostelId: ID; to: Day }) {
  const hostel = db.hostels.find((h) => h.id === leave.hostelId);
  return hostel ? curfewAt(hostel, leave.to) : '21:30';
}

/** The moment the student should be back. */
export const leaveEnds = (l: LeaveInput, curfew: string) => at(l.to, l.type === 'lateReturn' ? l.returnTime : curfew);
export const leaveCovers = (l: Leave, now: Date, curfew: string) => now >= at(l.from) && now <= leaveEnds(l, curfew);

export type LeaveState = Leave['status'] | 'out' | 'overdue';

/** Requested -> Approved -> Out -> Returned, or Overdue when the time is up and the student is not back. */
export function leaveState(db: DB, l: Leave, now: Date): LeaveState {
  if (l.status !== 'approved') return l.status;
  const zone = eventsOf(db, l.userId)[0]?.status;
  if (now > leaveEnds(l, curfewOf(db, l))) return zone === 'hostel' || zone === 'campus' ? 'returned' : 'overdue';
  return now >= at(l.from) && zone === 'out' ? 'out' : 'approved';
}

export const leaveDays = (l: LeaveInput) => Math.round((at(l.to, '12:00').getTime() - at(l.from, '12:00').getTime()) / (24 * HOUR)) + 1;

/** Long leave needs the admin after the warden, when the institution asks for it. */
export function isLongLeave(db: DB, l: Leave) {
  const limit = institutionOf(db, l.hostelId).settings.longLeaveDays;
  return limit !== null && leaveDays(l) > limit;
}

export type LeaveProblem = 'type' | 'dates' | 'past' | 'time' | 'destination' | 'reason' | 'contact' | 'overlap';

export function checkLeave(db: DB, userId: ID, input: LeaveInput, now: Date): LeaveProblem | null {
  const hostel = hostelOf(db, userId);
  if (input.type === 'other' && !institutionOf(db, hostel.id).settings.extraLeaveTypes.includes(input.typeName ?? '')) return 'type';
  if (!isDay(input.from) || !isDay(input.to) || input.to < input.from) return 'dates';
  if (input.type === 'lateReturn' && (input.to !== input.from || !/^([01]\d|2[0-3]):[0-5]\d$/.test(input.returnTime ?? ''))) return 'time';
  if (input.from < dayOf(now) || leaveEnds(input, curfewAt(hostel, input.to)) <= now) return 'past';
  if (!input.destination.trim()) return 'destination';
  if (!input.reason.trim()) return 'reason';
  if (!isValidPhone(input.contact)) return 'contact';
  const clash = db.leaves.some((l) => l.userId === userId && (l.status === 'requested' || l.status === 'approved') && l.from <= input.to && l.to >= input.from);
  return clash ? 'overlap' : null;
}

export function requestLeave(db: DB, ctx: Ctx, input: LeaveInput): LeaveProblem | null {
  const problem = checkLeave(db, ctx.userId, input, ctx.now);
  if (problem) return problem;
  const { user, hostel } = actor(db, ctx.userId);
  db.leaves.push({
    ...input,
    typeName: input.type === 'other' ? input.typeName : undefined,
    returnTime: input.type === 'lateReturn' ? input.returnTime : undefined,
    destination: input.destination.trim(),
    reason: input.reason.trim(),
    id: ctx.newId('l'),
    userId: user.id,
    hostelId: hostel.id,
    status: 'requested',
    requestedAt: ctx.now.toISOString(),
    guardian: user.student?.under18 ? 'waiting' : 'notNeeded',
  });
  notify(db, ctx, staffOf(db, hostel.id, 'warden'), { kind: 'leave', text: 'leaveRequested', params: { name: user.name, room: user.room ?? '' } });
  return null;
}

export const canCancelLeave = (l: Leave, now: Date) => l.status === 'requested' || (l.status === 'approved' && now < at(l.from));

export function cancelLeave(db: DB, ctx: Ctx, id: ID): 'notAllowed' | null {
  const leave = db.leaves.find((l) => l.id === id && l.userId === ctx.userId);
  if (!leave || !canCancelLeave(leave, ctx.now)) return 'notAllowed';
  leave.status = 'cancelled';
  return null;
}

/* ---------- Complaints ---------- */

export const AUTO_CLOSE_DAYS = 3;

/** A fixed complaint closes by itself when the student does not answer. */
export const complaintStatus = (c: Complaint, now: Date): ComplaintStatus =>
  c.status === 'fixed' && c.fixedAt && now.getTime() - Date.parse(c.fixedAt) >= AUTO_CLOSE_DAYS * 24 * HOUR ? 'closed' : c.status;

/** Own complaints, plus shared-place problems in the same hostel. */
export function visibleComplaints(db: DB, userId: ID) {
  const { hostel } = actor(db, userId);
  return db.complaints.filter((c) => c.userId === userId || (c.shared && c.hostelId === hostel.id)).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function raiseComplaint(db: DB, ctx: Ctx, input: { category: ComplaintCategory; text: string; shared: boolean; photos: string[] }): 'text' | null {
  if (input.text.trim().length < 5) return 'text';
  const { user, hostel } = actor(db, ctx.userId);
  const now = ctx.now.toISOString();
  db.complaints.push({
    ...input,
    text: input.text.trim(),
    id: ctx.newId('c'),
    hostelId: hostel.id,
    userId: user.id,
    room: user.room ?? '',
    status: 'new',
    createdAt: now,
    meToo: [],
    updates: [{ at: now, status: 'new' }],
  });
  notify(db, ctx, staffOf(db, hostel.id, 'warden'), { kind: 'complaint', text: 'complaintRaised', params: { room: user.room ?? '' } });
  return null;
}

export function toggleMeToo(db: DB, ctx: Ctx, id: ID): 'notAllowed' | null {
  const c = visibleComplaints(db, ctx.userId).find((x) => x.id === id);
  if (!c || !c.shared || c.userId === ctx.userId || complaintStatus(c, ctx.now) === 'closed') return 'notAllowed';
  c.meToo = c.meToo.includes(ctx.userId) ? c.meToo.filter((u) => u !== ctx.userId) : [...c.meToo, ctx.userId];
  return null;
}

/** Only the student who raised it can say whether it is really fixed. */
export function answerFix(db: DB, ctx: Ctx, id: ID, fixed: boolean): 'notAllowed' | null {
  const c = db.complaints.find((x) => x.id === id && x.userId === ctx.userId);
  if (!c || complaintStatus(c, ctx.now) !== 'fixed') return 'notAllowed';
  c.status = fixed ? 'closed' : 'reopened';
  c.fixedAt = undefined;
  c.updates.push({ at: ctx.now.toISOString(), status: c.status });
  return null;
}

/* ---------- Private reports ---------- */

export const normalizeReportCode = (code: string) => code.trim().toUpperCase().replace(/[\s-]+/g, '');

/** Returns the code for reading replies. It is shown once and cannot be recovered. */
export function sendPrivateReport(db: DB, ctx: Ctx, input: { kind: ReportKind; text: string; hideName: boolean; code: string }): 'text' | null {
  if (input.text.trim().length < 5) return 'text';
  const { user, hostel } = actor(db, ctx.userId);
  db.privateReports.push({
    id: ctx.newId('r'),
    code: input.code,
    hostelId: hostel.id,
    kind: input.kind,
    text: input.text.trim(),
    userId: input.hideName ? null : user.id,
    at: ctx.now.toISOString(),
    replies: [],
  });
  // The admin only, even when an admin is also a warden. The message never carries a name.
  notify(db, ctx, staffOf(db, hostel.id, 'admin'), { kind: 'account', text: 'privateReport', params: { hostel: hostel.name } });
  return null;
}

export const findReport = (db: DB, code: string): PrivateReport | undefined =>
  normalizeReportCode(code) ? db.privateReports.find((r) => normalizeReportCode(r.code) === normalizeReportCode(code)) : undefined;

/* ---------- Mess ---------- */

export function dishesFor(db: DB, hostelId: ID, day: Day, meal: Meal): { dishes: Dish[]; changed: boolean } {
  const change = db.menuChanges.find((m) => m.hostelId === hostelId && m.day === day && m.meal === meal);
  return change ? { dishes: change.dishes, changed: true } : { dishes: db.menus[hostelId]?.[weekday(day)]?.[meal] ?? [], changed: false };
}

export type MealState = 'open' | 'locked' | 'served';

export function mealState(hostel: Hostel, day: Day, meal: Meal, now: Date): MealState {
  const starts = at(day, hostel.mealTimes[meal]).getTime();
  if (now.getTime() >= starts) return 'served';
  return now.getTime() < starts - hostel.mealCutoffHours * HOUR ? 'open' : 'locked';
}

/** Approved leave skips meals by itself. A late return does not. */
export function mealSkip(db: DB, userId: ID, day: Day, meal: Meal): 'leave' | 'skipped' | null {
  if (db.leaves.some((l) => l.userId === userId && l.type !== 'lateReturn' && (l.status === 'approved' || l.status === 'returned') && l.from <= day && l.to >= day)) return 'leave';
  return db.mealSkips.some((s) => s.userId === userId && s.day === day && s.meal === meal) ? 'skipped' : null;
}

export function toggleMealSkip(db: DB, ctx: Ctx, day: Day, meal: Meal): 'late' | 'leave' | null {
  const { hostel } = actor(db, ctx.userId);
  if (mealState(hostel, day, meal, ctx.now) !== 'open') return 'late';
  const skip = mealSkip(db, ctx.userId, day, meal);
  if (skip === 'leave') return 'leave';
  if (skip) db.mealSkips = db.mealSkips.filter((s) => !(s.userId === ctx.userId && s.day === day && s.meal === meal));
  else db.mealSkips.push({ userId: ctx.userId, day, meal });
  return null;
}

/** Meals eaten today or yesterday. */
export const canRate = (db: DB, userId: ID, day: Day, meal: Meal, now: Date) =>
  mealState(hostelOf(db, userId), day, meal, now) === 'served' && day >= addDays(dayOf(now), -1) && !mealSkip(db, userId, day, meal);

export function rateMeal(db: DB, ctx: Ctx, day: Day, meal: Meal, score: Score): 'notAllowed' | null {
  if (!canRate(db, ctx.userId, day, meal, ctx.now)) return 'notAllowed';
  db.mealRatings = db.mealRatings.filter((r) => !(r.userId === ctx.userId && r.day === day && r.meal === meal));
  db.mealRatings.push({ userId: ctx.userId, day, meal, score });
  return null;
}

/* ---------- Votes ---------- */

export const MIN_SECRET_VOTES = 5;
export const TOPIC_THRESHOLD = 10;
export const pollOpen = (p: Poll, now: Date) => now < new Date(p.closesAt);

export function pollResults(p: Poll, now: Date) {
  const turnout = p.eligible.length ? Math.round((p.voters.length / p.eligible.length) * 100) : 0;
  const hidden = p.results === 'afterClose' && pollOpen(p, now) ? 'untilClose' : p.secret && p.voters.length < MIN_SECRET_VOTES ? 'tooFew' : null;
  return {
    turnout,
    enough: p.minTurnout === undefined || turnout >= p.minTurnout,
    hidden: hidden as 'untilClose' | 'tooFew' | null,
    counts: hidden ? {} : Object.fromEntries(p.options.map((o) => [o.id, p.ballots.filter((b) => b.optionIds.includes(o.id)).length])),
  };
}

export type VoteProblem = 'closed' | 'notOnList' | 'alreadyVoted' | 'choice';

export function castVote(db: DB, ctx: Ctx, pollId: ID, optionIds: ID[], random: () => number = Math.random): VoteProblem | null {
  const { hostel } = actor(db, ctx.userId);
  const p = db.polls.find((x) => x.id === pollId && x.hostelId === hostel.id && !x.cancelled);
  if (!p || !p.eligible.includes(ctx.userId)) return 'notOnList';
  if (!pollOpen(p, ctx.now)) return 'closed';
  const chosen = [...new Set(optionIds)];
  if (!chosen.length || (p.type !== 'multiple' && chosen.length > 1) || chosen.some((id) => !p.options.some((o) => o.id === id))) return 'choice';
  const voted = p.voters.includes(ctx.userId);
  if (p.secret) {
    if (voted) return 'alreadyVoted';
    p.voters.push(ctx.userId);
    // Both lists are kept out of voting order, so position cannot link a person to a ballot.
    p.voters.sort();
    p.ballots.splice(Math.floor(random() * (p.ballots.length + 1)), 0, { optionIds: chosen });
    return null;
  }
  if (!voted) p.voters.push(ctx.userId);
  p.ballots = [...p.ballots.filter((b) => b.userId !== ctx.userId), { userId: ctx.userId, optionIds: chosen }];
  return null;
}

export function suggestTopic(db: DB, ctx: Ctx, text: string): 'text' | null {
  if (text.trim().length < 5) return 'text';
  db.topics.push({ id: ctx.newId('t'), hostelId: actor(db, ctx.userId).hostel.id, userId: ctx.userId, text: text.trim(), supporters: [ctx.userId] });
  return null;
}

export function toggleSupport(db: DB, ctx: Ctx, id: ID): 'notAllowed' | null {
  const { hostel } = actor(db, ctx.userId);
  const topic = db.topics.find((x) => x.id === id && x.hostelId === hostel.id);
  if (!topic || topic.userId === ctx.userId) return 'notAllowed';
  if (topic.supporters.includes(ctx.userId)) topic.supporters = topic.supporters.filter((u) => u !== ctx.userId);
  else {
    topic.supporters.push(ctx.userId);
    if (topic.supporters.length >= TOPIC_THRESHOLD && !topic.wardenAsked) {
      topic.wardenAsked = true;
      notify(db, ctx, staffOf(db, hostel.id, 'warden'), { kind: 'vote', text: 'topicSupported', params: { topic: topic.text, count: String(TOPIC_THRESHOLD) } });
    }
  }
  return null;
}

/* ---------- Meetings ---------- */

export type MeetingPhase = 'upcoming' | 'now' | 'past';
export const meetingPhase = (m: Meeting, now: Date): MeetingPhase => (now > new Date(m.endsAt) ? 'past' : now >= new Date(m.startsAt) ? 'now' : 'upcoming');

export const visibleMeetings = (db: DB, userId: ID) => {
  const { hostel } = actor(db, userId);
  return db.meetings.filter((m) => m.hostelId === hostel.id && !m.cancelled && !m.staff && (!m.invited || m.invited.includes(userId)));
};
const myMeeting = (db: DB, ctx: Ctx, id: ID) => visibleMeetings(db, ctx.userId).find((m) => m.id === id);

export function answerMeeting(db: DB, ctx: Ctx, id: ID, reply: Rsvp, reason = ''): 'notAllowed' | 'reason' | null {
  const m = myMeeting(db, ctx, id);
  if (!m || meetingPhase(m, ctx.now) === 'past') return 'notAllowed';
  if (reply === 'notComing' && !reason.trim()) return 'reason';
  m.rsvps[ctx.userId] = reply === 'notComing' ? { reply, reason: reason.trim() } : { reply };
  return null;
}

export function attendMeeting(db: DB, ctx: Ctx, id: ID, codeIsCurrent: boolean): 'notAllowed' | 'oldCode' | null {
  const m = myMeeting(db, ctx, id);
  if (!m || meetingPhase(m, ctx.now) !== 'now') return 'notAllowed';
  if (!codeIsCurrent) return 'oldCode';
  if (!m.attendance.includes(ctx.userId)) m.attendance.push(ctx.userId);
  return null;
}

/* ---------- Notices ---------- */

/** Emergencies first, then pinned, then newest. */
export function visibleNotices(db: DB, userId: ID): Notice[] {
  const { hostel } = actor(db, userId);
  const rank = (n: Notice) => (n.emergency ? 2 : n.pinned ? 1 : 0);
  return db.notices.filter((n) => !n.withdrawn && (n.hostelId === null ? n.institutionId === hostel.institutionId : n.hostelId === hostel.id) && (!n.audience || n.audience.includes(userId))).sort((a, b) => rank(b) - rank(a) || b.at.localeCompare(a.at));
}

export function markNoticeRead(db: DB, ctx: Ctx, id: ID): null {
  const n = visibleNotices(db, ctx.userId).find((x) => x.id === id);
  if (n && !n.readBy.includes(ctx.userId)) n.readBy.push(ctx.userId);
  return null;
}

/* ---------- Room ---------- */

export const openRoomRequest = (db: DB, userId: ID) =>
  db.roomRequests.find((r) => r.userId === userId && (r.status === 'waitingOther' || r.status === 'waitingWarden'));
export const swapsForMe = (db: DB, userId: ID) => db.roomRequests.filter((r) => r.otherId === userId && r.status === 'waitingOther');

const askWarden = (db: DB, ctx: Ctx, hostelId: ID, asker: User) =>
  notify(db, ctx, staffOf(db, hostelId, 'warden'), { kind: 'account', text: 'roomChangeAsked', params: { name: asker.name, room: asker.room ?? '' } });

export type RoomProblem = 'open' | 'reason' | 'rollNo' | 'sameRoom';

/** With a roll number this is a swap: the other student must accept before the warden decides. */
export function requestRoom(db: DB, ctx: Ctx, input: { reason: string; swapWith?: string }): RoomProblem | null {
  const { user, hostel } = actor(db, ctx.userId);
  if (openRoomRequest(db, user.id)) return 'open';
  if (!input.reason.trim()) return 'reason';
  let other: User | undefined;
  if (input.swapWith !== undefined) {
    const rollNo = input.swapWith.trim().toUpperCase();
    other = db.users.find((u) => u.id !== user.id && u.student?.rollNo === rollNo && u.assignments.some((a) => a.role === 'student' && a.hostelIds.includes(hostel.id)));
    if (!other) return 'rollNo';
    if (other.room === user.room) return 'sameRoom';
  }
  db.roomRequests.push({
    id: ctx.newId('q'),
    userId: user.id,
    hostelId: hostel.id,
    kind: other ? 'swap' : 'change',
    reason: input.reason.trim(),
    otherId: other?.id,
    status: other ? 'waitingOther' : 'waitingWarden',
    at: ctx.now.toISOString(),
  });
  if (other) notify(db, ctx, [other.id], { kind: 'account', text: 'swapAsked', params: { name: user.name, room: user.room ?? '' } });
  else askWarden(db, ctx, hostel.id, user);
  return null;
}

export function answerSwap(db: DB, ctx: Ctx, id: ID, accept: boolean): 'notAllowed' | null {
  const request = swapsForMe(db, ctx.userId).find((r) => r.id === id);
  if (!request) return 'notAllowed';
  request.status = accept ? 'waitingWarden' : 'declined';
  const asker = db.users.find((u) => u.id === request.userId);
  if (accept && asker) askWarden(db, ctx, request.hostelId, asker);
  return null;
}

export function cancelRoomRequest(db: DB, ctx: Ctx, id: ID): 'notAllowed' | null {
  const request = openRoomRequest(db, ctx.userId);
  if (request?.id !== id) return 'notAllowed';
  request.status = 'cancelled';
  return null;
}

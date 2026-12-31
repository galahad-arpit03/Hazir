/**
 * Rules for running an institution. Same shape as warden.ts. The hostel is passed in, because an admin works across
 * several, and every action checks that it belongs to the admin's own institution.
 */
import { addDays, dayOf } from '../lib/dates.ts';
import { checkShape, type ShapeProblem } from '../lib/shape.ts';
import { findAccount, isValidPhone, mayWork, normalizePhone } from './logic.ts';
import { audit, complaintStatus, curfewOf, institutionOf, leaveCovers, notify, type Ctx } from './student.ts';
import {
  COMPLAINT_CATEGORIES,
  MEALS,
  type Boundary,
  type DB,
  type Dish,
  type Hostel,
  type ID,
  type Institution,
  type InstitutionSettings,
  type Meal,
  type RollResult,
  type StudentProfile,
  type User,
} from './types.ts';
import { TIME_LIMITS, bedStatus, checkOut, desk, isLate, isTime, residentsOf, roomsOf, studentsOf } from './warden.ts';

/** The signed-in admin and their institution. Throws for anyone else, and while the institution is not active. */
export function office(db: DB, ctx: Ctx): { user: User; institution: Institution; hostelIds: ID[] } {
  const user = db.users.find((u) => u.id === ctx.userId);
  const assignment = user?.assignments.find((a) => a.role === 'admin');
  const institution = db.institutions.find((i) => i.id === assignment?.institutionId);
  if (ctx.role !== 'admin' || !user || !assignment || !institution || !mayWork(db, user, 'admin')) throw new Error('This action needs an admin');
  return { user, institution, hostelIds: assignment.hostelIds };
}

function ownHostel(db: DB, ctx: Ctx, hostelId: ID): Hostel {
  const { hostelIds } = office(db, ctx);
  const hostel = db.hostels.find((h) => h.id === hostelId && hostelIds.includes(h.id));
  if (!hostel) throw new Error('This hostel belongs to someone else');
  return hostel;
}

export const defaultSettings = (): InstitutionSettings => ({ complaintHours: { ...TIME_LIMITS }, longLeaveDays: 7, extraLeaveTypes: [], silentHours: 12, keepHistoryDays: 90 });

/* ---------- Hostels ---------- */

const NO_MEALS = (): Record<Meal, Dish[]> => ({ breakfast: [], lunch: [], snacks: [], dinner: [] });
const nameTaken = (db: DB, institutionId: ID, name: string, except?: ID) => db.hostels.some((h) => h.institutionId === institutionId && h.id !== except && h.name.toLowerCase() === name.trim().toLowerCase());

export function createHostel(db: DB, ctx: Ctx, id: ID, name: string): 'name' | 'nameInUse' | null {
  const { institution } = office(db, ctx);
  if (name.trim().length < 2) return 'name';
  if (nameTaken(db, institution.id, name)) return 'nameInUse';
  db.hostels.push({
    id,
    institutionId: institution.id,
    name: name.trim(),
    curfew: '21:30',
    curfewZone: 'hostel',
    graceMinutes: 15,
    randomCheck: { count: 5, nights: [] },
    staff: [],
    gateScan: false,
    mealTimes: { breakfast: '07:30', lunch: '12:30', snacks: '17:00', dinner: '20:00' },
    mealCutoffHours: 3,
  });
  db.menus[id] = Array.from({ length: 7 }, NO_MEALS);
  for (const u of db.users) for (const a of u.assignments) if (a.role === 'admin' && a.institutionId === institution.id) a.hostelIds.push(id);
  audit(db, ctx, { hostelId: id }, 'hostelCreated', name.trim());
  return null;
}

export type HostelInput = Pick<Hostel, 'name' | 'mealTimes' | 'mealCutoffHours' | 'staff' | 'gateScan'> & { wardensSetRooms: boolean };

export function saveHostel(db: DB, ctx: Ctx, hostelId: ID, input: HostelInput): 'name' | 'nameInUse' | 'mealTimes' | 'cutoff' | null {
  const hostel = ownHostel(db, ctx, hostelId);
  if (input.name.trim().length < 2) return 'name';
  if (nameTaken(db, hostel.institutionId, input.name, hostel.id)) return 'nameInUse';
  const times = MEALS.map((m) => input.mealTimes[m]);
  if (!times.every(isTime) || times.some((time, i) => i > 0 && time <= times[i - 1])) return 'mealTimes';
  if (!(input.mealCutoffHours >= 0 && input.mealCutoffHours <= 24)) return 'cutoff';
  Object.assign(hostel, { ...input, name: input.name.trim(), staff: [...new Set(input.staff.map((s) => s.trim()).filter(Boolean))] });
  audit(db, ctx, { hostelId }, 'hostelChanged', hostel.name);
  return null;
}

export type CurfewInput = Pick<Hostel, 'curfew' | 'curfewZone' | 'graceMinutes' | 'randomCheck' | 'curfewOther'> & { curfewOff: boolean };
export type CurfewProblem = 'time' | 'grace' | 'noCampus' | 'count';

/** Curfew is an evening time: the night runs from curfew to 6 am. */
const isEvening = (time: string) => isTime(time) && time >= '18:00';

export function saveCurfew(db: DB, ctx: Ctx, hostelId: ID, input: CurfewInput): CurfewProblem | null {
  const hostel = ownHostel(db, ctx, hostelId);
  const other = input.curfewOther?.nights.length ? input.curfewOther : undefined;
  if (!isEvening(input.curfew) || (other && !isEvening(other.time))) return 'time';
  if (!(input.graceMinutes >= 0 && input.graceMinutes <= 120)) return 'grace';
  if (input.curfewZone === 'campus' && !institutionOf(db, hostelId).campus) return 'noCampus';
  if (!Number.isInteger(input.randomCheck.count) || input.randomCheck.count < 1 || input.randomCheck.count > 50) return 'count';
  Object.assign(hostel, { ...input, curfewOther: other });
  audit(db, ctx, { hostelId }, 'curfewChanged', input.curfewOff ? '–' : input.curfew);
  return null;
}

export function saveBoundary(db: DB, ctx: Ctx, hostelId: ID, boundary: Boundary): ShapeProblem | null {
  const hostel = ownHostel(db, ctx, hostelId);
  const problem = checkShape(boundary);
  if (problem) return problem;
  hostel.boundary = boundary;
  audit(db, ctx, { hostelId }, 'boundaryChanged', hostel.name);
  return null;
}

/** null removes the campus zone, so students are only In hostel or Out. */
export function saveCampus(db: DB, ctx: Ctx, campus: Boundary | null): ShapeProblem | 'inUse' | null {
  const { institution } = office(db, ctx);
  if (!campus && db.hostels.some((h) => h.institutionId === institution.id && h.curfewZone === 'campus')) return 'inUse';
  const problem = campus && checkShape(campus);
  if (problem) return problem;
  institution.campus = campus ?? undefined;
  audit(db, ctx, { institutionId: institution.id }, 'campusChanged', institution.name);
  return null;
}

/* ---------- Rooms and beds ---------- */

const MAX_ROOMS = 100;
export const MAX_BEDS = 10;
const bedNames = (count: number) => Array.from({ length: count }, (_, i) => String.fromCharCode(65 + i));

/** The admin, or a warden of this hostel when the admin allows it. */
function roomSetter(db: DB, ctx: Ctx, hostelId: ID) {
  if (ctx.role === 'admin') return ownHostel(db, ctx, hostelId);
  const { hostel } = desk(db, ctx);
  if (hostel.id !== hostelId || !hostel.wardensSetRooms) throw new Error('This warden cannot set up rooms');
  return hostel;
}

export interface NewRooms {
  floor: number;
  from: number;
  to: number;
  beds: number;
}

/** "Floor 1, rooms 101 to 120, 3 beds each". */
export function addRooms(db: DB, ctx: Ctx, hostelId: ID, input: NewRooms): 'floor' | 'numbers' | 'beds' | 'exists' | null {
  const hostel = roomSetter(db, ctx, hostelId);
  if (!Number.isInteger(input.floor) || input.floor < 0 || input.floor > 60) return 'floor';
  if (!Number.isInteger(input.from) || !Number.isInteger(input.to) || input.from < 1 || input.to < input.from || input.to - input.from >= MAX_ROOMS) return 'numbers';
  if (!Number.isInteger(input.beds) || input.beds < 1 || input.beds > MAX_BEDS) return 'beds';
  const numbers = Array.from({ length: input.to - input.from + 1 }, (_, i) => String(input.from + i));
  if (db.rooms.some((r) => r.hostelId === hostelId && numbers.includes(r.number))) return 'exists';
  for (const number of numbers) db.rooms.push({ hostelId, number, floor: input.floor, beds: bedNames(input.beds), blocked: [] });
  audit(db, ctx, { hostelId: hostel.id }, 'roomsAdded', input.from === input.to ? String(input.from) : `${input.from}–${input.to}`);
  return null;
}

const inUse = (db: DB, hostelId: ID, room: string, bed: string, now: Date) => ['occupied', 'reserved'].includes(bedStatus(db, hostelId, room, bed, now).status);

/** Beds are added or removed at the end of the list, never from under a student. */
export function setBeds(db: DB, ctx: Ctx, hostelId: ID, number: string, count: number): 'beds' | 'inUse' | 'notAllowed' | null {
  roomSetter(db, ctx, hostelId);
  const room = db.rooms.find((r) => r.hostelId === hostelId && r.number === number);
  if (!room) return 'notAllowed';
  if (!Number.isInteger(count) || count < 1 || count > MAX_BEDS) return 'beds';
  if (room.beds.slice(count).some((b) => inUse(db, hostelId, number, b, ctx.now))) return 'inUse';
  room.beds = bedNames(count);
  room.blocked = room.blocked.filter((b) => room.beds.includes(b));
  audit(db, ctx, { hostelId }, 'roomChanged', number);
  return null;
}

export function removeRoom(db: DB, ctx: Ctx, hostelId: ID, number: string): 'inUse' | 'notAllowed' | null {
  roomSetter(db, ctx, hostelId);
  const room = db.rooms.find((r) => r.hostelId === hostelId && r.number === number);
  if (!room) return 'notAllowed';
  if (room.beds.some((b) => inUse(db, hostelId, number, b, ctx.now))) return 'inUse';
  db.rooms = db.rooms.filter((r) => r !== room);
  audit(db, ctx, { hostelId }, 'roomRemoved', number);
  return null;
}

/* ---------- Year end ---------- */

/** Moves a batch up one year. */
export function promote(db: DB, ctx: Ctx, hostelId: ID, ids: ID[]): 'nobody' | null {
  ownHostel(db, ctx, hostelId);
  const batch = residentsOf(db, hostelId).filter((u) => ids.includes(u.id));
  if (!batch.length) return 'nobody';
  for (const u of batch) u.student.year++;
  audit(db, ctx, { hostelId }, 'promoted', batch.map((u) => u.name).join(', '));
  return null;
}

/** Checks out a whole batch. Items are recorded as not returned, because nobody looked at them one by one. */
export function vacate(db: DB, ctx: Ctx, hostelId: ID, ids: ID[], note: string): 'nobody' | 'note' | null {
  ownHostel(db, ctx, hostelId);
  const batch = residentsOf(db, hostelId).filter((u) => ids.includes(u.id));
  if (!batch.length) return 'nobody';
  if (!note.trim()) return 'note';
  for (const u of batch) checkOut(db, { ...ctx, hostelId }, u.id, { items: [], note, photos: [] });
  return null;
}

/* ---------- Wardens ---------- */

export type Warden = User & { hostelIds: ID[] };

/** Wardens of these hostels, with only the hostels asked about. */
export const wardensOf = (db: DB, hostelIds: ID[]): Warden[] =>
  db.users
    .map((u) => ({ ...u, hostelIds: (u.assignments.find((a) => a.role === 'warden')?.hostelIds ?? []).filter((h) => hostelIds.includes(h)) }))
    .filter((u) => u.hostelIds.length)
    .sort((a, b) => a.name.localeCompare(b.name));

export const wardenInvitations = (db: DB, hostelIds: ID[], now: Date) =>
  db.invitations.filter((i) => i.role === 'warden' && i.status === 'pending' && new Date(i.expiresAt) > now && i.hostelIds.some((h) => hostelIds.includes(h)));

export type WardenProblem = 'name' | 'phone' | 'phoneInUse' | 'hostels';

export function inviteWarden(db: DB, ctx: Ctx, input: { name: string; phone: string; hostelIds: ID[]; code: string }): WardenProblem | null {
  const { user, institution, hostelIds } = office(db, ctx);
  if (!input.name.trim()) return 'name';
  if (!isValidPhone(input.phone)) return 'phone';
  const phone = normalizePhone(input.phone);
  if (findAccount(db, phone) || db.invitations.some((i) => i.status === 'pending' && new Date(i.expiresAt) > ctx.now && normalizePhone(i.phone) === phone)) return 'phoneInUse';
  if (!input.hostelIds.length || input.hostelIds.some((h) => !hostelIds.includes(h))) return 'hostels';
  db.invitations.push({
    code: input.code,
    name: input.name.trim(),
    phone,
    role: 'warden',
    hostelIds: [...input.hostelIds],
    invitedBy: user.name,
    expiresAt: new Date(ctx.now.getTime() + 7 * 24 * 3_600_000).toISOString(),
    status: 'pending',
  });
  audit(db, ctx, { institutionId: institution.id }, 'wardenInvited', input.name.trim());
  return null;
}

export function cancelWardenInvitation(db: DB, ctx: Ctx, code: string): 'notAllowed' | null {
  const { institution, hostelIds } = office(db, ctx);
  const invitation = wardenInvitations(db, hostelIds, ctx.now).find((i) => i.code === code);
  if (!invitation) return 'notAllowed';
  invitation.status = 'cancelled';
  audit(db, ctx, { institutionId: institution.id }, 'invitationCancelled', invitation.name);
  return null;
}

/** An empty list removes the person as warden. Their account and past records stay. */
export function setWardenHostels(db: DB, ctx: Ctx, userId: ID, chosen: ID[]): 'notAllowed' | null {
  const { institution, hostelIds } = office(db, ctx);
  const warden = wardensOf(db, hostelIds).find((w) => w.id === userId);
  if (!warden || chosen.some((h) => !hostelIds.includes(h))) return 'notAllowed';
  const user = db.users.find((u) => u.id === userId)!;
  const assignment = user.assignments.find((a) => a.role === 'warden')!;
  assignment.hostelIds = [...assignment.hostelIds.filter((h) => !hostelIds.includes(h)), ...hostelIds.filter((h) => chosen.includes(h))];
  if (!assignment.hostelIds.length) user.assignments = user.assignments.filter((a) => a !== assignment);
  notify(db, ctx, [userId], { kind: 'account', text: 'hostelsChanged', params: {} });
  audit(db, ctx, { institutionId: institution.id }, chosen.length ? 'wardenChanged' : 'wardenRemoved', user.name);
  return null;
}

export const wardenPhoneChanges = (db: DB, hostelIds: ID[]) => {
  const ids = new Set(wardensOf(db, hostelIds).filter((w) => !w.assignments.some((a) => a.role === 'admin')).map((w) => w.id));
  return db.phoneChanges.filter((p) => p.status === 'waiting' && ids.has(p.userId));
};

export function decideWardenPhone(db: DB, ctx: Ctx, id: ID, approve: boolean): 'notAllowed' | 'phoneInUse' | null {
  const { user, institution, hostelIds } = office(db, ctx);
  const request = wardenPhoneChanges(db, hostelIds).find((p) => p.id === id);
  if (!request) return 'notAllowed';
  if (approve && findAccount(db, request.newPhone)) return 'phoneInUse';
  const warden = db.users.find((u) => u.id === request.userId)!;
  Object.assign(request, { status: approve ? 'approved' : 'rejected', decidedBy: user.name });
  if (approve) warden.phone = request.newPhone;
  notify(db, ctx, [warden.id], { kind: 'account', text: approve ? 'phoneApproved' : 'phoneRejected', params: { phone: request.newPhone } });
  audit(db, ctx, { institutionId: institution.id }, 'phoneDecided', warden.name);
  return null;
}

/* ---------- Private reports ---------- */

export const reportsOf = (db: DB, hostelIds: ID[]) => db.privateReports.filter((r) => hostelIds.includes(r.hostelId)).sort((a, b) => b.at.localeCompare(a.at));
export const isUnanswered = (r: { closed?: boolean; replies: unknown[] }) => !r.closed && r.replies.length === 0;

export function replyToReport(db: DB, ctx: Ctx, id: ID, text: string): 'text' | 'notAllowed' | null {
  const report = reportsOf(db, office(db, ctx).hostelIds).find((r) => r.id === id);
  if (!report) return 'notAllowed';
  if (!text.trim()) return 'text';
  report.replies.push({ at: ctx.now.toISOString(), text: text.trim() });
  // Without a name there is nobody to tell; that student reads the reply with their code.
  if (report.userId) notify(db, ctx, [report.userId], { kind: 'account', text: 'reportReplied', params: {} });
  audit(db, ctx, { hostelId: report.hostelId }, 'reportAnswered', '–');
  return null;
}

export function closeReport(db: DB, ctx: Ctx, id: ID, closed: boolean): 'noReply' | 'notAllowed' | null {
  const report = reportsOf(db, office(db, ctx).hostelIds).find((r) => r.id === id);
  if (!report) return 'notAllowed';
  if (closed && !report.replies.length) return 'noReply';
  report.closed = closed;
  if (closed) audit(db, ctx, { hostelId: report.hostelId }, 'reportClosed', '–');
  return null;
}

/* ---------- Notices to every hostel ---------- */

export function postToAll(db: DB, ctx: Ctx, input: { title: string; body: string; pinned: boolean; mustRead: boolean; emergency: boolean }): 'title' | 'body' | 'audience' | null {
  const { user, institution, hostelIds } = office(db, ctx);
  if (!input.title.trim()) return 'title';
  if (!input.body.trim()) return 'body';
  const students = hostelIds.flatMap((h) => residentsOf(db, h).map((u) => u.id));
  if (!students.length) return 'audience';
  const title = input.title.trim();
  db.notices.push({ ...input, title, body: input.body.trim(), id: ctx.newId('o'), hostelId: null, institutionId: institution.id, by: user.name, at: ctx.now.toISOString(), readBy: [] });
  notify(db, ctx, students, { kind: input.emergency ? 'emergency' : 'notice', text: input.emergency ? 'emergencyNotice' : 'noticePosted', params: { title } });
  audit(db, ctx, { institutionId: institution.id }, 'noticePosted', title);
  return null;
}

export function withdrawFromAll(db: DB, ctx: Ctx, id: ID): 'notAllowed' | null {
  const { institution } = office(db, ctx);
  const n = db.notices.find((x) => x.id === id && x.hostelId === null && x.institutionId === institution.id && !x.withdrawn);
  if (!n) return 'notAllowed';
  n.withdrawn = true;
  audit(db, ctx, { institutionId: institution.id }, 'noticeWithdrawn', n.title);
  return null;
}

/* ---------- Settings ---------- */

export type SettingsProblem = 'hours' | 'longLeave' | 'leaveTypes' | 'silent' | 'history';
const whole = (n: number, min: number, max: number) => Number.isInteger(n) && n >= min && n <= max;

export function saveSettings(db: DB, ctx: Ctx, input: InstitutionSettings): SettingsProblem | null {
  const { institution } = office(db, ctx);
  const types = input.extraLeaveTypes.map((x) => x.trim()).filter(Boolean);
  if (COMPLAINT_CATEGORIES.some((c) => !whole(input.complaintHours[c], 1, 720))) return 'hours';
  if (input.longLeaveDays !== null && !whole(input.longLeaveDays, 1, 60)) return 'longLeave';
  if (types.length > 10 || new Set(types.map((x) => x.toLowerCase())).size !== types.length) return 'leaveTypes';
  if (!whole(input.silentHours, 1, 72)) return 'silent';
  if (!whole(input.keepHistoryDays, 30, 365)) return 'history';
  institution.settings = { ...input, extraLeaveTypes: types };
  audit(db, ctx, { institutionId: institution.id }, 'settingsChanged', institution.name);
  return null;
}

/* ---------- Audit log and reports ---------- */

export const auditOf = (db: DB, institutionId: ID, hostelIds?: ID[]) =>
  db.audit.filter((a) => a.institutionId === institutionId && (!hostelIds || (!!a.hostelId && hostelIds.includes(a.hostelId)))).sort((a, b) => b.at.localeCompare(a.at));

/** Works even while the institution is suspended, because its data stays its own. */
export function recordExport(db: DB, ctx: Ctx, about: string): null {
  const user = db.users.find((u) => u.id === ctx.userId);
  const assignment = user?.assignments.find((a) => a.role === ctx.role);
  if (!assignment || (ctx.role !== 'admin' && ctx.role !== 'warden')) throw new Error('This action needs a staff role');
  const hostelId = ctx.hostelId && ctx.hostelId !== 'all' ? ctx.hostelId : undefined;
  if (hostelId && !assignment.hostelIds.includes(hostelId)) throw new Error('This hostel belongs to someone else');
  audit(db, ctx, hostelId ? { hostelId } : { institutionId: assignment.institutionId! }, 'listExported', about);
  return null;
}

export type FeeStatus = StudentProfile['fees'][number]['status'];

/** Figures for these hostels. `days` covers leave, complaints and night checks; beds and fees are as of now. */
export function reportFigures(db: DB, hostelIds: ID[], now: Date, days: number) {
  const since = addDays(dayOf(now), -days + 1);
  const beds = { occupied: 0, reserved: 0, vacant: 0, blocked: 0 };
  const byHostel = hostelIds.map((id) => {
    const own = { occupied: 0, reserved: 0, vacant: 0, blocked: 0 };
    for (const r of roomsOf(db, id)) for (const b of r.beds) own[bedStatus(db, id, r.number, b, now).status as keyof typeof own]++;
    for (const key of Object.keys(own) as (keyof typeof own)[]) beds[key] += own[key];
    return { id, ...own, beds: own.occupied + own.reserved + own.vacant + own.blocked };
  });

  const complaints = db.complaints.filter((c) => hostelIds.includes(c.hostelId) && dayOf(new Date(c.createdAt)) >= since);
  const fixHours = complaints.flatMap((c) => {
    const fixed = c.updates.find((u) => u.status === 'fixed');
    return fixed ? [(Date.parse(fixed.at) - Date.parse(c.createdAt)) / 3_600_000] : [];
  });
  const categories = COMPLAINT_CATEGORIES.map((category) => ({ category, count: complaints.filter((c) => c.category === category).length })).filter((c) => c.count).sort((a, b) => b.count - a.count);

  const fees: Record<FeeStatus, number> = { paid: 0, partPaid: 0, due: 0 };
  for (const id of hostelIds) for (const u of residentsOf(db, id)) for (const f of u.student.fees) fees[f.status]++;

  const night: Record<RollResult, number> = { seen: 0, late: 0, notReachable: 0, notFound: 0 };
  const rolls = db.rollCalls.filter((r) => hostelIds.includes(r.hostelId) && r.night >= since);
  for (const r of rolls) for (const e of Object.values(r.entries)) night[e.result]++;

  const leaves = db.leaves.filter((l) => hostelIds.includes(l.hostelId) && (l.status === 'approved' || l.status === 'returned') && l.from <= dayOf(now) && l.to >= since);
  return {
    beds: { ...beds, total: beds.occupied + beds.reserved + beds.vacant + beds.blocked },
    byHostel,
    complaints: {
      raised: complaints.length,
      open: complaints.filter((c) => !['fixed', 'closed'].includes(complaintStatus(c, now))).length,
      late: complaints.filter((c) => isLate(db, c, now)).length,
      averageFixHours: fixHours.length ? fixHours.reduce((a, b) => a + b, 0) / fixHours.length : null,
      categories,
    },
    fees,
    night: { ...night, nights: rolls.length },
    leave: { count: leaves.length, away: leaves.filter((l) => leaveCovers(l, now, curfewOf(db, l))).length },
  };
}

export const allStudents = (db: DB, hostelIds: ID[]) => hostelIds.flatMap((id) => studentsOf(db, id).map((user) => ({ user, hostel: db.hostels.find((h) => h.id === id)! })));


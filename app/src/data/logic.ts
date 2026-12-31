/** Rules as plain functions, so the backend can use them unchanged later. */
import type { DB, ID, Institution, Invitation, NotificationKind, Role, Session, User } from './types.ts';

/** Keeps the last 10 digits, so "+91 98200 11111" and "9820011111" match. */
export function normalizePhone(input: string): string {
  const digits = input.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) return digits.slice(1);
  return digits;
}

export const isValidPhone = (input: string) => /^[6-9]\d{9}$/.test(normalizePhone(input));
export const isValidEmail = (input: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.trim());

/** Finds a person by mobile number or email. */
export function findAccount(db: DB, contact: string): User | undefined {
  const value = contact.trim().toLowerCase();
  if (value.includes('@')) return db.users.find((u) => u.email.toLowerCase() === value);
  if (!isValidPhone(value)) return undefined;
  return db.users.find((u) => normalizePhone(u.phone) === normalizePhone(value));
}

export interface Context {
  role: Role;
  hostelId: Session['hostelId'];
}

/** Every role and hostel a person can switch to. Admins also get a combined view, unless they run exactly one hostel. */
export function contextsFor(user: User): Context[] {
  return user.assignments.flatMap((a): Context[] => {
    if (a.role === 'student' && user.student?.stage === 'left') return [];
    if (a.role === 'platform') return [{ role: a.role, hostelId: null }];
    const each = a.hostelIds.map((hostelId) => ({ role: a.role, hostelId }));
    return a.role === 'admin' && each.length !== 1 ? [{ role: a.role, hostelId: 'all' }, ...each] : each;
  });
}

/** The institution a person works or lives in with this role. The platform role belongs to none. */
export function institutionFor(db: DB, user: User, role: Role): Institution | undefined {
  const a = user.assignments.find((x) => x.role === role);
  const id = a?.institutionId ?? db.hostels.find((h) => h.id === a?.hostelIds[0])?.institutionId;
  return db.institutions.find((i) => i.id === id);
}

/** Suspending an institution stops all work in it. Nothing is deleted, and its admin can still export. */
export const mayWork = (db: DB, user: User, role: Role) => role === 'platform' || institutionFor(db, user, role)?.status === 'approved';

export const sameContext = (a: Context, b: Context) => a.role === b.role && a.hostelId === b.hostelId;

export const canUse = (user: User, context: Context) => contextsFor(user).some((c) => sameContext(c, context));

export type InvitationProblem = 'notFound' | 'used' | 'cancelled' | 'expired' | 'wrongPhone' | 'phoneInUse';

export const normalizeCode = (code: string) => code.trim().toUpperCase().replace(/\s+/g, '');

export function checkInvitation(db: DB, code: string, now: Date): { invitation: Invitation } | { problem: InvitationProblem } {
  const invitation = db.invitations.find((i) => i.code === normalizeCode(code));
  if (!invitation) return { problem: 'notFound' };
  if (invitation.status === 'accepted') return { problem: 'used' };
  if (invitation.status === 'cancelled') return { problem: 'cancelled' };
  if (new Date(invitation.expiresAt) <= now) return { problem: 'expired' };
  const hostel = db.hostels.find((h) => invitation.hostelIds.includes(h.id));
  if (db.institutions.find((i) => i.id === hostel?.institutionId)?.status !== 'approved') return { problem: 'cancelled' };
  return { invitation };
}

/** A link can be forwarded, so the person must also enter the invited number. Changes `db` on success. */
export function acceptInvitation(db: DB, code: string, phone: string, userId: ID, now: Date): { user: User } | { problem: InvitationProblem } {
  const result = checkInvitation(db, code, now);
  if ('problem' in result) return result;
  const { invitation } = result;
  if (normalizePhone(phone) !== normalizePhone(invitation.phone)) return { problem: 'wrongPhone' };
  if (findAccount(db, phone)) return { problem: 'phoneInUse' };
  const user: User = {
    id: userId,
    name: invitation.name,
    phone: invitation.phone,
    email: '',
    assignments: [{ role: invitation.role, hostelIds: [...invitation.hostelIds] }],
    room: invitation.room,
    student: invitation.student,
  };
  db.users.push(user);
  invitation.status = 'accepted';
  return { user };
}

/** Who approves a new phone number: a student's wardens, a warden's admins, otherwise the platform. */
export function phoneChangeApprovers(db: DB, user: User): User[] {
  const holds = (role: Role) => user.assignments.some((a) => a.role === role);
  const approver: Role = holds('admin') || holds('platform') ? 'platform' : holds('warden') ? 'admin' : 'warden';
  const hostelIds = new Set(user.assignments.flatMap((a) => a.hostelIds));
  return db.users.filter(
    (u) =>
      u.id !== user.id &&
      u.assignments.some((a) => a.role === approver && (approver === 'platform' || a.hostelIds.some((h) => hostelIds.has(h)))),
  );
}

/** Emergency and account messages always get through. */
export const ALWAYS_ON: NotificationKind[] = ['emergency', 'account'];
export const canMute = (kind: NotificationKind) => !ALWAYS_ON.includes(kind);

export function visibleNotifications(db: DB, userId: ID) {
  const muted = db.muted[userId] ?? [];
  return db.notifications
    .filter((n) => n.userId === userId && !(canMute(n.kind) && muted.includes(n.kind)))
    .sort((a, b) => b.at.localeCompare(a.at));
}

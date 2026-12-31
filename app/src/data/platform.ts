/** Rules for the company that runs Hazir. It sees counts, never student details (README section 5). */
import { defaultSettings } from './admin.ts';
import { findAccount, isValidEmail, isValidPhone, normalizePhone } from './logic.ts';
import { audit, notify, type Ctx } from './student.ts';
import type { DB, ID, Institution, User } from './types.ts';
import { residentsOf, roomsOf } from './warden.ts';

export interface SignUp {
  name: string;
  city: string;
  beds: number;
  contact: Institution['contact'];
}

export type SignUpProblem = 'name' | 'city' | 'beds' | 'contact' | 'phone' | 'email' | 'inUse';

const inUse = (db: DB, contact: Institution['contact'], except?: ID) =>
  !!findAccount(db, contact.phone) ||
  !!findAccount(db, contact.email) ||
  db.institutions.some((i) => i.id !== except && i.status === 'pending' && (normalizePhone(i.contact.phone) === normalizePhone(contact.phone) || i.contact.email.toLowerCase() === contact.email.trim().toLowerCase()));

export function checkSignUp(db: DB, input: SignUp): SignUpProblem | null {
  if (input.name.trim().length < 3) return 'name';
  if (!input.city.trim()) return 'city';
  if (!Number.isInteger(input.beds) || input.beds < 1 || input.beds > 100_000) return 'beds';
  if (!input.contact.name.trim()) return 'contact';
  if (!isValidPhone(input.contact.phone)) return 'phone';
  if (!isValidEmail(input.contact.email)) return 'email';
  return inUse(db, input.contact) ? 'inUse' : null;
}

/** Runs before anyone is signed in, after the email is verified. The institution can do nothing until approved. */
export function signUp(db: DB, ctx: Pick<Ctx, 'now' | 'newId'>, input: SignUp): SignUpProblem | null {
  const problem = checkSignUp(db, input);
  if (problem) return problem;
  const name = input.name.trim();
  db.institutions.push({
    id: ctx.newId('i'),
    name,
    city: input.city.trim(),
    beds: input.beds,
    status: 'pending',
    contact: { name: input.contact.name.trim(), phone: normalizePhone(input.contact.phone), email: input.contact.email.trim().toLowerCase() },
    appliedAt: ctx.now.toISOString(),
    settings: defaultSettings(),
  });
  const team = db.users.filter((u) => u.assignments.some((a) => a.role === 'platform')).map((u) => u.id);
  notify(db, { ...ctx, userId: '' }, team, { kind: 'account', text: 'institutionWaiting', params: { name } });
  return null;
}

function team(db: DB, ctx: Ctx): User {
  const user = db.users.find((u) => u.id === ctx.userId && u.assignments.some((a) => a.role === 'platform'));
  if (ctx.role !== 'platform' || !user) throw new Error('This action is for the Hazir team');
  return user;
}

export const adminsOf = (db: DB, institutionId: ID) => db.users.filter((u) => u.assignments.some((a) => a.role === 'admin' && a.institutionId === institutionId));

export type Decision = 'approve' | 'reject' | 'suspend' | 'reactivate';
const FROM = { approve: 'pending', reject: 'pending', suspend: 'approved', reactivate: 'suspended' } as const;
const TO = { approve: 'approved', reject: 'rejected', suspend: 'suspended', reactivate: 'approved' } as const;
const ACTION = { approve: 'institutionApproved', reject: 'institutionRejected', suspend: 'institutionSuspended', reactivate: 'institutionReactivated' } as const;

/** Rejecting and suspending need a reason. Suspending deletes nothing. Approving makes the contact the first admin. */
export function decideInstitution(db: DB, ctx: Ctx, id: ID, decision: Decision, reason = ''): 'reason' | 'inUse' | 'notAllowed' | null {
  const user = team(db, ctx);
  const institution = db.institutions.find((i) => i.id === id);
  if (institution?.status !== FROM[decision]) return 'notAllowed';
  if ((decision === 'reject' || decision === 'suspend') && !reason.trim()) return 'reason';
  if (decision === 'approve') {
    if (inUse(db, institution.contact, id)) return 'inUse';
    const admin: User = { id: ctx.newId('u'), ...institution.contact, assignments: [{ role: 'admin', institutionId: id, hostelIds: [] }] };
    db.users.push(admin);
  }
  institution.status = TO[decision];
  institution.decision = { by: user.name, at: ctx.now.toISOString(), reason: reason.trim() || undefined };
  if (decision === 'approve' || decision === 'reactivate') {
    notify(db, ctx, adminsOf(db, id).map((u) => u.id), { kind: 'account', text: decision === 'approve' ? 'institutionApproved' : 'institutionReactivated', params: { name: institution.name } });
  }
  audit(db, ctx, { institutionId: id }, ACTION[decision], institution.name);
  return null;
}

/** Numbers only. */
export function institutionCounts(db: DB, id: ID) {
  const hostels = db.hostels.filter((h) => h.institutionId === id);
  const ids = hostels.map((h) => h.id);
  return {
    hostels: hostels.length,
    beds: ids.reduce((sum, h) => sum + roomsOf(db, h).reduce((n, r) => n + r.beds.length, 0), 0),
    students: ids.reduce((sum, h) => sum + residentsOf(db, h).length, 0),
    wardens: db.users.filter((u) => u.assignments.some((a) => a.role === 'warden' && a.hostelIds.some((h) => ids.includes(h)))).length,
    admins: adminsOf(db, id).length,
  };
}

export const adminPhoneChanges = (db: DB, institutionId: ID) => {
  const ids = new Set(adminsOf(db, institutionId).map((u) => u.id));
  return db.phoneChanges.filter((p) => p.status === 'waiting' && ids.has(p.userId));
};

export function decideAdminPhone(db: DB, ctx: Ctx, id: ID, approve: boolean): 'notAllowed' | 'phoneInUse' | null {
  const user = team(db, ctx);
  const request = db.phoneChanges.find((p) => p.id === id && p.status === 'waiting');
  const admin = db.users.find((u) => u.id === request?.userId);
  const institutionId = admin?.assignments.find((a) => a.role === 'admin')?.institutionId;
  if (!request || !admin || !institutionId) return 'notAllowed';
  if (approve && findAccount(db, request.newPhone)) return 'phoneInUse';
  Object.assign(request, { status: approve ? 'approved' : 'rejected', decidedBy: user.name });
  if (approve) admin.phone = request.newPhone;
  notify(db, ctx, [admin.id], { kind: 'account', text: approve ? 'phoneApproved' : 'phoneRejected', params: { phone: request.newPhone } });
  audit(db, ctx, { institutionId }, 'phoneDecided', admin.name);
  return null;
}

export type ID = string;
export type Role = 'platform' | 'admin' | 'warden' | 'student';
export type Language = 'en' | 'hi';

export interface Institution {
  id: ID;
  name: string;
  city: string;
}

export interface Hostel {
  id: ID;
  institutionId: ID;
  name: string;
  curfew: string;
  /** Optional QR scan at the gate (README 6.3). Off unless the admin turns it on. */
  gateScan: boolean;
  mealTimes: Record<Meal, string>;
  /** A meal can be skipped until this many hours before it. */
  mealCutoffHours: number;
}

/** A role belongs to an assignment, not to the person, so one login can hold several. */
export interface Assignment {
  role: Role;
  /** Empty only for the platform role, which belongs to no hostel. */
  hostelIds: ID[];
}

export interface User {
  id: ID;
  name: string;
  phone: string;
  email: string;
  assignments: Assignment[];
  /** Students only. */
  room?: string;
  student?: StudentProfile;
}

export interface Invitation {
  code: string;
  name: string;
  phone: string;
  role: Exclude<Role, 'platform'>;
  hostelIds: ID[];
  room?: string;
  student?: StudentProfile;
  invitedBy: string;
  expiresAt: string;
  status: 'pending' | 'accepted' | 'cancelled';
}

export type NotificationKind = 'leave' | 'curfew' | 'complaint' | 'menu' | 'notice' | 'emergency' | 'account' | 'vote' | 'meeting';

export interface AppNotification {
  id: ID;
  userId: ID;
  kind: NotificationKind;
  /** Text is stored as a key plus values, so it follows the reader's language. */
  text: 'leaveApproved' | 'menuChanged' | 'curfewReady' | 'leaveRequested' | 'complaintLate' | 'institutionWaiting' | 'phoneChange' | 'welcome' | 'complaintRaised' | 'privateReport' | 'topicSupported' | 'swapAsked' | 'roomChangeAsked';
  params: Record<string, string>;
  at: string;
  read: boolean;
}

export interface PhoneChangeRequest {
  id: ID;
  userId: ID;
  newPhone: string;
  at: string;
  status: 'waiting';
}

export interface DB {
  institutions: Institution[];
  hostels: Hostel[];
  users: User[];
  invitations: Invitation[];
  notifications: AppNotification[];
  phoneChanges: PhoneChangeRequest[];
  presence: PresenceEvent[];
  location: Record<ID, LocationSetup>;
  leaves: Leave[];
  complaints: Complaint[];
  privateReports: PrivateReport[];
  /** Hostel -> weekday (0 is Sunday) -> meal. */
  menus: Record<ID, Record<Meal, Dish[]>[]>;
  menuChanges: { hostelId: ID; day: string; meal: Meal; dishes: Dish[] }[];
  mealSkips: { userId: ID; day: string; meal: Meal }[];
  mealRatings: { userId: ID; day: string; meal: Meal; score: Score }[];
  polls: Poll[];
  topics: Topic[];
  meetings: Meeting[];
  notices: Notice[];
  roomRequests: RoomRequest[];
  /** Kinds each person has muted. */
  muted: Record<ID, NotificationKind[]>;
}

/** What the signed-in person is looking at. `all` is the admin's combined view. */
export interface Session {
  userId: ID;
  role: Role;
  hostelId: ID | 'all' | null;
}

/* ---------- Student life ---------- */

export interface StudentProfile {
  rollNo: string;
  course: string;
  year: number;
  bed: string;
  /** Location stays off until a guardian agrees. */
  under18: boolean;
  items: string[];
  bedHistory: { room: string; bed: string; from: string; to?: string }[];
  fees: { term: string; status: 'paid' | 'partPaid' | 'due'; receipt?: string }[];
}

export type Zone = 'hostel' | 'campus' | 'out';
export type PresenceStatus = Zone | 'leave' | 'unconfirmed';

export interface PresenceEvent {
  id: ID;
  userId: ID;
  status: Zone | 'unconfirmed';
  at: string;
  /** How the app knows. Always shown next to the status. */
  source: 'geofence' | 'gate' | 'warden' | 'system';
}

export const SETUP_CHECKS = ['permission', 'battery', 'wifi'] as const;
export type SetupCheck = (typeof SETUP_CHECKS)[number];

export interface LocationSetup {
  consentAt: string | null;
  guardian: 'notNeeded' | 'waiting' | 'given';
  done: SetupCheck[];
}

export const LEAVE_TYPES = ['lateReturn', 'nightOut', 'homeVisit', 'medical', 'vacation'] as const;
export type LeaveType = (typeof LEAVE_TYPES)[number];

export interface LeaveInput {
  type: LeaveType;
  from: string;
  to: string;
  /** Late return only. */
  returnTime?: string;
  destination: string;
  reason: string;
  contact: string;
}

export interface Leave extends LeaveInput {
  id: ID;
  userId: ID;
  hostelId: ID;
  status: 'requested' | 'approved' | 'rejected' | 'cancelled' | 'returned';
  requestedAt: string;
  guardian: 'notNeeded' | 'waiting' | 'confirmed';
  decidedBy?: string;
  note?: string;
}

export const COMPLAINT_CATEGORIES = ['electrical', 'plumbing', 'cleaning', 'mess', 'internet', 'furniture', 'security', 'roommate', 'other'] as const;
export type ComplaintCategory = (typeof COMPLAINT_CATEGORIES)[number];
export type ComplaintStatus = 'new' | 'seen' | 'inProgress' | 'fixed' | 'closed' | 'reopened';

export interface Complaint {
  id: ID;
  hostelId: ID;
  userId: ID;
  room: string;
  /** Problems in shared places are visible to the whole hostel, so others can add "me too". */
  shared: boolean;
  category: ComplaintCategory;
  text: string;
  photos: string[];
  status: ComplaintStatus;
  createdAt: string;
  fixedAt?: string;
  assignee?: string;
  expected?: string;
  meToo: ID[];
  updates: { at: string; status: ComplaintStatus; note?: string }[];
}

export const REPORT_KINDS = ['ragging', 'harassment', 'safety', 'warden'] as const;
export type ReportKind = (typeof REPORT_KINDS)[number];

/** Goes to the admin only. When the name is hidden, nothing here points to the student. */
export interface PrivateReport {
  id: ID;
  code: string;
  hostelId: ID;
  kind: ReportKind;
  text: string;
  userId: ID | null;
  at: string;
  replies: { at: string; text: string }[];
}

export const MEALS = ['breakfast', 'lunch', 'snacks', 'dinner'] as const;
export type Meal = (typeof MEALS)[number];
export type Allergen = 'milk' | 'gluten' | 'nuts' | 'egg' | 'soy';
/** 1 bad, 2 okay, 3 good. */
export type Score = 1 | 2 | 3;

export interface Dish {
  name: string;
  veg: boolean;
  allergens: Allergen[];
}

export interface Poll {
  id: ID;
  hostelId: ID;
  question: string;
  type: 'single' | 'multiple' | 'yesNo';
  options: { id: ID; label: string }[];
  secret: boolean;
  results: 'live' | 'afterClose';
  /** Percent of the voter list. */
  minTurnout?: number;
  binding: boolean;
  closesAt: string;
  /** Fixed when voting opens. */
  eligible: ID[];
  /** Who voted. In a secret vote this is never linked to a ballot. */
  voters: ID[];
  ballots: { userId?: ID; optionIds: ID[] }[];
}

export interface Topic {
  id: ID;
  hostelId: ID;
  userId: ID;
  text: string;
  supporters: ID[];
  /** Set once the warden has been told, so support going up and down does not repeat the message. */
  wardenAsked?: boolean;
}

export type Rsvp = 'coming' | 'maybe' | 'notComing';

export interface Meeting {
  id: ID;
  hostelId: ID;
  title: string;
  agenda: string[];
  place: string;
  startsAt: string;
  endsAt: string;
  rsvps: Record<ID, { reply: Rsvp; reason?: string }>;
  attendance: ID[];
  pollId?: ID;
  minutes?: string;
  actions?: { text: string; who: string; due: string }[];
}

export interface Notice {
  id: ID;
  /** null means every hostel. */
  hostelId: ID | null;
  title: string;
  body: string;
  by: string;
  at: string;
  pinned: boolean;
  mustRead: boolean;
  emergency: boolean;
  readBy: ID[];
}

export interface RoomRequest {
  id: ID;
  userId: ID;
  hostelId: ID;
  kind: 'change' | 'swap';
  reason: string;
  /** Swap only: the other student, who must accept before the warden sees it. */
  otherId?: ID;
  status: 'waitingOther' | 'waitingWarden' | 'declined' | 'cancelled';
  at: string;
}

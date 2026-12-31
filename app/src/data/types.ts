export type ID = string;
export type Role = 'platform' | 'admin' | 'warden' | 'student';
export type Language = 'en' | 'hi';

export type InstitutionStatus = 'pending' | 'approved' | 'rejected' | 'suspended';

export interface Institution {
  id: ID;
  name: string;
  city: string;
  status: InstitutionStatus;
  /** The person who signed up. They become the first admin when the institution is approved. */
  contact: { name: string; phone: string; email: string };
  /** Beds they expect to manage, as told at sign-up. */
  beds: number;
  appliedAt: string;
  decision?: { by: string; at: string; reason?: string };
  /** The shared campus. Absent means hostels use only In hostel and Out. */
  campus?: Boundary;
  settings: InstitutionSettings;
}

export interface InstitutionSettings {
  /** Hours before a complaint of each kind is late. */
  complaintHours: Record<ComplaintCategory, number>;
  /** Leave longer than this many days also needs the admin. null switches it off. */
  longLeaveDays: number | null;
  /** Leave types the admin added to the standard ones. */
  extraLeaveTypes: string[];
  /** A phone silent for this long becomes Unconfirmed. */
  silentHours: number;
  /** Entry and exit history is deleted after this many days. */
  keepHistoryDays: number;
}

/** Metres from the top-left corner of the plan. Real map coordinates arrive with the location trial. */
export interface Point {
  x: number;
  y: number;
}

/** A shape and the margin allowed outside it, never inside (README 6.1). */
export interface Boundary {
  points: Point[];
  margin: number;
}

export interface Hostel {
  id: ID;
  institutionId: ID;
  name: string;
  curfew: string;
  /** Off for hostels that do not check at night. */
  curfewOff?: boolean;
  /** A different time on some nights (0 is Sunday). */
  curfewOther?: { time: string; nights: number[] };
  boundary?: Boundary;
  /** The admin lets this hostel's wardens add and change rooms. */
  wardensSetRooms?: boolean;
  /** Where students must be at curfew (README section 7). */
  curfewZone: 'hostel' | 'campus';
  graceMinutes: number;
  /** Nights (0 is Sunday) on which a few students shown as In hostel are checked in person. */
  randomCheck: { count: number; nights: number[] };
  /** People who fix things. They have no login. */
  staff: string[];
  /** Optional QR scan at the gate (README 6.3). Off unless the admin turns it on. */
  gateScan: boolean;
  mealTimes: Record<Meal, string>;
  /** A meal can be skipped until this many hours before it. */
  mealCutoffHours: number;
}

/** A role belongs to an assignment, not to the person, so one login can hold several. */
export interface Assignment {
  role: Role;
  /** Empty for the platform role, and for an admin who has not made a hostel yet. */
  hostelIds: ID[];
  /** Admins only: they run the whole institution. */
  institutionId?: ID;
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
  text: 'leaveApproved' | 'menuChanged' | 'curfewReady' | 'leaveRequested' | 'complaintLate' | 'institutionWaiting' | 'phoneChange' | 'welcome' | 'complaintRaised' | 'privateReport' | 'topicSupported' | 'swapAsked' | 'roomChangeAsked'
    | 'leaveRejected' | 'complaintInProgress' | 'complaintFixed' | 'notReachable' | 'nightExit' | 'voteOpened' | 'meetingCalled' | 'meetingCancelled'
    | 'noticePosted' | 'emergencyNotice' | 'roomApproved' | 'roomRejected' | 'phoneApproved' | 'phoneRejected' | 'guardianAgreed'
    | 'longLeave' | 'reportReplied' | 'institutionApproved' | 'institutionReactivated' | 'hostelsChanged';
  params: Record<string, string>;
  at: string;
  read: boolean;
}

export interface PhoneChangeRequest {
  id: ID;
  userId: ID;
  newPhone: string;
  at: string;
  status: 'waiting' | 'approved' | 'rejected';
  decidedBy?: string;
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
  rooms: Room[];
  rollCalls: RollCall[];
  audit: AuditEntry[];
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
  /** Expected: a bed is reserved. Living: checked in. Left: checked out, kept for the records. */
  stage: 'expected' | 'living' | 'left';
  guardian: { name: string; phone: string };
  blood?: string;
  allergies?: string;
  checkIn?: Handover;
  checkOut?: Handover & { missing: string[] };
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
  /** A person's correction always says who and why. */
  by?: string;
  note?: string;
}

export const SETUP_CHECKS = ['permission', 'battery', 'wifi'] as const;
export type SetupCheck = (typeof SETUP_CHECKS)[number];

export interface LocationSetup {
  consentAt: string | null;
  guardian: 'notNeeded' | 'waiting' | 'given';
  guardianBy?: string;
  done: SetupCheck[];
}

export const LEAVE_TYPES = ['lateReturn', 'nightOut', 'homeVisit', 'medical', 'vacation'] as const;
/** `other` is a type the admin added; its name is kept in `typeName`. */
export type LeaveType = (typeof LEAVE_TYPES)[number] | 'other';

export interface LeaveInput {
  type: LeaveType;
  typeName?: string;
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
  guardianBy?: string;
  /** Long leave: the warden has agreed and the admin decides. */
  wardenAgreed?: string;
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
  /** The admin has finished with it. The student can still read the replies. */
  closed?: boolean;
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
  /** Only possible before the first vote. */
  cancelled?: boolean;
}

export interface Topic {
  id: ID;
  hostelId: ID;
  userId: ID;
  text: string;
  supporters: ID[];
  /** Set once the warden has been told, so support going up and down does not repeat the message. */
  wardenAsked?: boolean;
  /** Set when a vote was opened from this topic. */
  pollId?: ID;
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
  /** Absent means the whole hostel. */
  invited?: ID[];
  /** An admin's meeting with the wardens. Students never see it. */
  staff?: boolean;
  cancelled?: boolean;
  pollId?: ID;
  minutes?: string;
  actions?: { text: string; who: string; due: string }[];
}

export interface Notice {
  id: ID;
  /** null means every hostel of the institution. */
  hostelId: ID | null;
  institutionId: ID;
  title: string;
  body: string;
  by: string;
  at: string;
  pinned: boolean;
  mustRead: boolean;
  emergency: boolean;
  readBy: ID[];
  /** Absent means everyone in the hostel. */
  audience?: ID[];
  withdrawn?: boolean;
}

export interface RoomRequest {
  id: ID;
  userId: ID;
  hostelId: ID;
  kind: 'change' | 'swap';
  reason: string;
  /** Swap only: the other student, who must accept before the warden sees it. */
  otherId?: ID;
  status: 'waitingOther' | 'waitingWarden' | 'declined' | 'cancelled' | 'approved' | 'rejected';
  at: string;
  decidedBy?: string;
}

/* ---------- Running a hostel ---------- */

export interface Room {
  hostelId: ID;
  number: string;
  floor: number;
  beds: string[];
  blocked: string[];
}

export interface Handover {
  at: string;
  by: string;
  items: string[];
  note: string;
  photos: string[];
}

export type RollResult = 'seen' | 'late' | 'notReachable' | 'notFound';

/** One per hostel and night. */
export interface RollCall {
  hostelId: ID;
  /** The evening's date; the hours before 6 am belong to the night before. */
  night: string;
  /** Students picked for the random check. */
  random: ID[];
  entries: Record<ID, { result: RollResult; at: string; by: string; note?: string }>;
}

/* ---------- Audit ---------- */

export const AUDIT_ACTIONS = [
  'presenceCorrected', 'historyViewed', 'notReachable', 'leaveApproved', 'leaveRejected', 'leaveAgreed', 'guardianLeave', 'guardianConsent',
  'studentInvited', 'invitationCancelled', 'studentsImported', 'checkedIn', 'checkedOut', 'promoted', 'bedChanged', 'bedsSwapped', 'feeChanged',
  'phoneDecided', 'menuChanged', 'voteOpened', 'voteCancelled', 'meetingCalled', 'meetingCancelled', 'noticePosted', 'noticeWithdrawn',
  'hostelCreated', 'hostelChanged', 'roomsAdded', 'roomChanged', 'roomRemoved', 'boundaryChanged', 'campusChanged', 'curfewChanged', 'settingsChanged',
  'wardenInvited', 'wardenChanged', 'wardenRemoved', 'reportAnswered', 'reportClosed', 'listExported',
  'institutionApproved', 'institutionRejected', 'institutionSuspended', 'institutionReactivated',
] as const;
export type AuditAction = (typeof AUDIT_ACTIONS)[number];

/** Only added to, never changed. Private reports appear without their text or the student's name. */
export interface AuditEntry {
  id: ID;
  at: string;
  /** Kept as text, so the record still reads correctly after a person leaves. */
  by: string;
  role: Role;
  institutionId: ID;
  hostelId?: ID;
  action: AuditAction;
  /** Whom or what it was about. */
  about: string;
}

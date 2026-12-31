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
}

export interface Invitation {
  code: string;
  name: string;
  phone: string;
  role: Exclude<Role, 'platform'>;
  hostelIds: ID[];
  room?: string;
  invitedBy: string;
  expiresAt: string;
  status: 'pending' | 'accepted' | 'cancelled';
}

export type NotificationKind = 'leave' | 'curfew' | 'complaint' | 'menu' | 'notice' | 'emergency' | 'account';

export interface AppNotification {
  id: ID;
  userId: ID;
  kind: NotificationKind;
  /** Text is stored as a key plus values, so it follows the reader's language. */
  text: 'leaveApproved' | 'menuChanged' | 'curfewReady' | 'leaveRequested' | 'complaintLate' | 'institutionWaiting' | 'phoneChange' | 'welcome';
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
  /** Kinds each person has muted. */
  muted: Record<ID, NotificationKind[]>;
}

/** What the signed-in person is looking at. `all` is the admin's combined view. */
export interface Session {
  userId: ID;
  role: Role;
  hostelId: ID | 'all' | null;
}

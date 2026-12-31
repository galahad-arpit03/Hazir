import type { DB } from './types.ts';

/** The code that works for every sample sign-in. Real codes arrive with the backend. */
export const DEMO_CODE = '123456';

/** Sample accounts, also opened by `/?as=student` and so on. */
export const DEMO = { student: 'u-asha', warden: 'u-suresh', admin: 'u-meera', platform: 'u-hazir' } as const;

/** Everyone and everything here is invented. Dates are relative to `now` so the sample always looks current. */
export function createSeed(now: Date): DB {
  const at = (hours: number) => new Date(now.getTime() + hours * 3_600_000).toISOString();
  return {
    institutions: [{ id: 'i-1', name: 'Sample Institute of Technology', city: 'Pune' }],
    hostels: [
      { id: 'h-ganga', institutionId: 'i-1', name: 'Ganga Hostel' },
      { id: 'h-kaveri', institutionId: 'i-1', name: 'Kaveri Hostel' },
    ],
    users: [
      { id: 'u-asha', name: 'Asha Kulkarni', phone: '90000 00001', email: 'asha@example.com', assignments: [{ role: 'student', hostelIds: ['h-ganga'] }], room: '204' },
      { id: 'u-rohan', name: 'Rohan Das', phone: '90000 00002', email: 'rohan@example.com', assignments: [{ role: 'student', hostelIds: ['h-kaveri'] }], room: '112' },
      { id: 'u-suresh', name: 'Suresh Patil', phone: '90000 00003', email: 'suresh@example.com', assignments: [{ role: 'warden', hostelIds: ['h-ganga', 'h-kaveri'] }] },
      {
        id: 'u-meera',
        name: 'Meera Nair',
        phone: '90000 00004',
        email: 'meera@example.com',
        assignments: [
          { role: 'admin', hostelIds: ['h-ganga', 'h-kaveri'] },
          { role: 'warden', hostelIds: ['h-kaveri'] },
        ],
      },
      { id: 'u-hazir', name: 'Hazir Team', phone: '90000 00005', email: 'team@example.com', assignments: [{ role: 'platform', hostelIds: [] }] },
    ],
    invitations: [
      { code: 'JOIN-STUDENT', name: 'Kabir Singh', phone: '90000 00011', role: 'student', hostelIds: ['h-ganga'], room: '207', invitedBy: 'Suresh Patil', expiresAt: at(24 * 6), status: 'pending' },
      { code: 'JOIN-WARDEN', name: 'Farah Khan', phone: '90000 00012', role: 'warden', hostelIds: ['h-kaveri'], invitedBy: 'Meera Nair', expiresAt: at(24 * 2), status: 'pending' },
      { code: 'JOIN-EXPIRED', name: 'Dev Rao', phone: '90000 00013', role: 'student', hostelIds: ['h-ganga'], room: '208', invitedBy: 'Suresh Patil', expiresAt: at(-24), status: 'pending' },
    ],
    notifications: [
      { id: 'n-1', userId: 'u-asha', kind: 'leave', text: 'leaveApproved', params: { name: 'Suresh Patil' }, at: at(-2), read: false },
      { id: 'n-2', userId: 'u-asha', kind: 'menu', text: 'menuChanged', params: { hostel: 'Ganga Hostel' }, at: at(-26), read: false },
      { id: 'n-3', userId: 'u-suresh', kind: 'leave', text: 'leaveRequested', params: { name: 'Asha Kulkarni', room: '204' }, at: at(-3), read: false },
      { id: 'n-4', userId: 'u-suresh', kind: 'curfew', text: 'curfewReady', params: { count: '11', hostel: 'Ganga Hostel' }, at: at(-20), read: true },
      { id: 'n-5', userId: 'u-meera', kind: 'complaint', text: 'complaintLate', params: { room: '112', hostel: 'Kaveri Hostel' }, at: at(-5), read: false },
      { id: 'n-6', userId: 'u-hazir', kind: 'account', text: 'institutionWaiting', params: { name: 'Example Coaching Academy' }, at: at(-1), read: false },
    ],
    phoneChanges: [],
    muted: {},
  };
}

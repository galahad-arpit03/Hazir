import { addDays, at as clock, dayOf } from '../lib/dates.ts';
import type { Allergen, AuditAction, Boundary, DB, Dish, InstitutionSettings, Leave, Meal, StudentProfile, User } from './types.ts';

/** The code that works for every sample sign-in. Real codes arrive with the backend. */
export const DEMO_CODE = '123456';

/** Sample accounts, also opened by `/?as=student` and so on. */
export const DEMO = { student: 'u-asha', warden: 'u-suresh', admin: 'u-meera', platform: 'u-hazir' } as const;

/** "Rajma:soy | Rice | *Egg curry:egg": a star marks non-veg, and allergens follow a colon. */
const dishes = (text: string): Dish[] =>
  text.split('|').map((part) => {
    const [name, allergens] = part.trim().split(':');
    return { name: name.replace('*', ''), veg: !name.startsWith('*'), allergens: (allergens?.split(',') ?? []) as Allergen[] };
  });

const WEEK = [
  ['Chole bhature:gluten | Tea:milk', 'Veg biryani | Raita:milk', 'Samosa:gluten | Tea:milk', '*Chicken curry | Paneer butter masala:milk,nuts | Roti:gluten'],
  ['Poha:nuts | Tea:milk', 'Rajma | Rice | Salad', 'Biscuits:gluten | Tea:milk', 'Aloo gobi | Dal | Roti:gluten'],
  ['Idli | Sambar | Coffee:milk', 'Kadhi:milk | Rice', 'Bhel:nuts | Tea:milk', 'Mixed veg | Dal | Roti:gluten'],
  ['Aloo paratha:gluten | Curd:milk', 'Chole | Rice | Salad', 'Vada pav:gluten | Tea:milk', '*Egg curry:egg | Dal makhani:milk | Rice'],
  ['Upma:nuts | Tea:milk', 'Dal tadka | Rice | Bhindi', 'Fruit | Tea:milk', 'Palak paneer:milk | Roti:gluten'],
  ['Bread:gluten | *Omelette:egg | Tea:milk', 'Sambar | Rice | Papad', 'Pakora | Tea:milk', '*Fish curry | Matar paneer:milk | Rice'],
  ['Dosa | Chutney:nuts | Coffee:milk', 'Pav bhaji:gluten,milk', 'Biscuits:gluten | Tea:milk', 'Khichdi | Kadhi:milk | Papad'],
];
const week = (): Record<Meal, Dish[]>[] => WEEK.map(([breakfast, lunch, snacks, dinner]) => ({ breakfast: dishes(breakfast), lunch: dishes(lunch), snacks: dishes(snacks), dinner: dishes(dinner) }));
const MEAL_TIMES = { breakfast: '07:30', lunch: '12:30', snacks: '17:00', dinner: '20:00' };

const NAMES = ['Aditi Rao', 'Bhavna Joshi', 'Charu Mehta', 'Divya Pillai', 'Esha Gill', 'Fatima Sheikh', 'Gauri Desai', 'Hema Iyer', 'Isha Verma', 'Jaya Menon', 'Komal Yadav', 'Lata Bose', 'Mitali Sen', 'Neha Jain', 'Ojaswi Patel', 'Pooja Nath', 'Ritu Saini', 'Sana Mirza'];

const settings = (): InstitutionSettings => ({ complaintHours: { electrical: 48, plumbing: 48, cleaning: 24, mess: 24, internet: 48, furniture: 168, security: 12, roommate: 72, other: 72 }, longLeaveDays: 7, extraLeaveTypes: ['Sports event'], silentHours: 12, keepHistoryDays: 90 });
const shape = (margin: number, ...points: [number, number][]): Boundary => ({ margin, points: points.map(([x, y]) => ({ x, y })) });

/** Everyone and everything here is invented. Dates are relative to `now` so the sample always looks current. */
export function createSeed(now: Date): DB {
  const at = (hours: number) => new Date(now.getTime() + hours * 3_600_000).toISOString();
  const today = dayOf(now);
  const day = (n: number) => addDays(today, n);
  const on = (n: number, time: string) => clock(day(n), time).toISOString();
  const profile = (rollNo: string, bed: string, room: string, under18 = false): StudentProfile => ({
    rollNo,
    course: 'B.Tech Computer Science',
    year: 2,
    bed,
    under18,
    stage: 'living',
    guardian: { name: 'Parent (sample)', phone: '90002 00001' },
    blood: 'B+',
    items: ['Room key', 'Mattress', 'Study table and chair', 'Cupboard key'],
    bedHistory: [{ room, bed, from: day(-150) }],
    fees: [
      { term: 'Term 1', status: 'paid', receipt: 'R-1042' },
      { term: 'Term 2', status: 'due' },
    ],
  });
  const residents: User[] = NAMES.map((name, i) => {
    const room = String(201 + Math.floor(i / 2));
    // Room 204 is Asha's; Divya is moved to 210 so that room has one free bed.
    const own = room === '204' ? (i % 2 ? '210' : '204') : room;
    return {
      id: `s-${i + 1}`,
      name,
      phone: `90001 000${String(i + 10)}`,
      email: '',
      assignments: [{ role: 'student', hostelIds: ['h-ganga'] }],
      room: own,
      student: profile(`CS24${String(i + 30)}`, own === '204' ? 'B' : i % 2 ? 'B' : 'A', own),
    };
  });
  const s = (from: number, to: number) => residents.slice(from, to).map((u) => u.id);
  const ganga = ['u-asha', 'u-priya', ...residents.map((u) => u.id)];

  return {
    institutions: [
      { id: 'i-1', name: 'Sample Institute of Technology', city: 'Pune', status: 'approved', beds: 60, contact: { name: 'Meera Nair', phone: '90000 00004', email: 'meera@example.com' }, appliedAt: on(-200, '11:00'), decision: { by: 'Hazir Team', at: on(-199, '15:00') }, campus: shape(50, [70, 80], [520, 60], [545, 350], [90, 370]), settings: settings() },
      { id: 'i-2', name: 'Lakeside School', city: 'Nashik', status: 'approved', beds: 12, contact: { name: 'Leena Thomas', phone: '90000 00020', email: 'leena@example.com' }, appliedAt: on(-60, '10:00'), decision: { by: 'Hazir Team', at: on(-59, '12:00') }, settings: { ...settings(), extraLeaveTypes: [] } },
      { id: 'i-3', name: 'Example Coaching Academy', city: 'Kota', status: 'pending', beds: 240, contact: { name: 'Vikram Rathi', phone: '90000 00021', email: 'vikram@example.com' }, appliedAt: at(-1), settings: { ...settings(), extraLeaveTypes: [] } },
      { id: 'i-4', name: 'Test Hostel', city: 'Delhi', status: 'rejected', beds: 1, contact: { name: 'Unknown', phone: '90000 00022', email: 'unknown@example.com' }, appliedAt: on(-20, '10:00'), decision: { by: 'Hazir Team', at: on(-19, '12:00'), reason: 'We could not confirm that this hostel exists.' }, settings: { ...settings(), extraLeaveTypes: [] } },
    ],
    hostels: [
      { id: 'h-ganga', institutionId: 'i-1', name: 'Ganga Hostel', curfew: '21:30', curfewZone: 'hostel', graceMinutes: 15, randomCheck: { count: 5, nights: [0, 1, 2, 3, 4, 5, 6] }, staff: ['Electrician', 'Plumber', 'Carpenter', 'Cleaning team'], boundary: shape(50, [130, 130], [215, 125], [220, 195], [135, 200]), gateScan: true, mealTimes: MEAL_TIMES, mealCutoffHours: 3 },
      { id: 'h-kaveri', institutionId: 'i-1', name: 'Kaveri Hostel', curfew: '22:00', curfewZone: 'campus', graceMinutes: 15, randomCheck: { count: 5, nights: [5, 6] }, staff: ['Maintenance'], gateScan: false, mealTimes: MEAL_TIMES, mealCutoffHours: 3 },
      { id: 'h-lake', institutionId: 'i-2', name: 'Lake House', curfew: '20:30', curfewZone: 'hostel', graceMinutes: 10, randomCheck: { count: 3, nights: [] }, staff: ['Caretaker'], gateScan: false, mealTimes: MEAL_TIMES, mealCutoffHours: 3 },
    ],
    users: [
      { id: 'u-asha', name: 'Asha Kulkarni', phone: '90000 00001', email: 'asha@example.com', assignments: [{ role: 'student', hostelIds: ['h-ganga'] }], room: '204', student: { ...profile('CS2401', 'A', '204'), bedHistory: [{ room: '204', bed: 'A', from: day(-60) }, { room: '104', bed: 'C', from: day(-150), to: day(-60) }] } },
      { id: 'u-priya', name: 'Priya Shah', phone: '90000 00006', email: 'priya@example.com', assignments: [{ role: 'student', hostelIds: ['h-ganga'] }], room: '210', student: profile('CS2402', 'A', '210') },
      { id: 'u-rohan', name: 'Rohan Das', phone: '90000 00002', email: 'rohan@example.com', assignments: [{ role: 'student', hostelIds: ['h-kaveri'] }], room: '112', student: profile('ME2411', 'A', '112', true) },
      { id: 'u-suresh', name: 'Suresh Patil', phone: '90000 00003', email: 'suresh@example.com', assignments: [{ role: 'warden', hostelIds: ['h-ganga', 'h-kaveri'] }] },
      {
        id: 'u-meera',
        name: 'Meera Nair',
        phone: '90000 00004',
        email: 'meera@example.com',
        assignments: [
          { role: 'admin', institutionId: 'i-1', hostelIds: ['h-ganga', 'h-kaveri'] },
          { role: 'warden', hostelIds: ['h-kaveri'] },
        ],
      },
      { id: 'u-hazir', name: 'Hazir Team', phone: '90000 00005', email: 'team@example.com', assignments: [{ role: 'platform', hostelIds: [] }] },
      { id: 'u-leena', name: 'Leena Thomas', phone: '90000 00020', email: 'leena@example.com', assignments: [{ role: 'admin', institutionId: 'i-2', hostelIds: ['h-lake'] }, { role: 'warden', hostelIds: ['h-lake'] }] },
      { id: 'u-omar', name: 'Omar Farooq', phone: '90000 00008', email: 'omar@example.com', assignments: [{ role: 'student', hostelIds: ['h-lake'] }], room: '1', student: profile('L-01', 'A', '1', true) },
      ...residents,
      { id: 'u-tara', name: 'Tara Bhatt', phone: '90000 00007', email: 'tara@example.com', assignments: [{ role: 'student', hostelIds: ['h-ganga'] }], room: '105', student: { ...profile('CS2404', 'A', '105'), stage: 'expected', items: [], bedHistory: [], fees: [{ term: 'Term 1', status: 'due' }] } },
      ...['Arun Kale', 'Bilal Ansari', 'Chetan More', 'Deepak Soni'].map((name, i): User => ({
        id: `k-${i + 1}`,
        name,
        phone: `90003 0001${i}`,
        email: '',
        assignments: [{ role: 'student', hostelIds: ['h-kaveri'] }],
        room: String(111 + Math.floor(i / 2)),
        student: profile(`ME243${i}`, i < 2 ? 'AB'[i] : 'BC'[i - 2], String(111 + Math.floor(i / 2))),
      })),
    ],
    rooms: [
      ...[101, 102, 103, 104, 105, 106, 201, 202, 203, 204, 205, 206, 207, 208, 209, 210].map((n) => ({ hostelId: 'h-ganga', number: String(n), floor: Math.floor(n / 100), beds: ['A', 'B', 'C'], blocked: n === 103 ? ['B', 'C'] : [] })),
      ...[110, 111, 112, 113].map((n) => ({ hostelId: 'h-kaveri', number: String(n), floor: 1, beds: ['A', 'B', 'C'], blocked: [] })),
      ...[1, 2].map((n) => ({ hostelId: 'h-lake', number: String(n), floor: 0, beds: ['A', 'B'], blocked: [] })),
    ],
    rollCalls: [1, 2, 3, 4, 5, 6].map((back) => ({
      hostelId: 'h-ganga',
      night: day(-back),
      random: s(back, back + 3),
      entries: Object.fromEntries([
        ...s(back, back + 3).map((id) => [id, { result: 'seen' as const, at: on(-back, '21:55'), by: 'Suresh Patil' }]),
        [s(back + 8, back + 9)[0], back === 2 ? { result: 'notReachable' as const, at: on(-back, '22:10'), by: 'Suresh Patil' } : { result: 'late' as const, at: on(-back, '22:05'), by: 'Suresh Patil', note: 'Library' }],
      ]),
    })),
    audit: (
      [
        [-199, 'institutionApproved', 'Sample Institute of Technology', 'Hazir Team', undefined],
        [-150, 'hostelCreated', 'Ganga Hostel', 'Meera Nair', 'h-ganga'],
        [-10, 'curfewChanged', '21:30', 'Meera Nair', 'h-ganga'],
        [-3, 'leaveApproved', 'Fatima Sheikh', 'Suresh Patil', 'h-ganga'],
        [-2, 'notReachable', 'Komal Yadav', 'Suresh Patil', 'h-ganga'],
        [-1, 'historyViewed', 'Isha Verma', 'Suresh Patil', 'h-ganga'],
      ] as [number, AuditAction, string, string, string | undefined][]
    ).map(([back, action, about, by, hostelId], i) => ({ id: `a-${i}`, at: on(back, '17:30'), by, role: by === 'Meera Nair' ? ('admin' as const) : by === 'Suresh Patil' ? ('warden' as const) : ('platform' as const), institutionId: 'i-1', hostelId, action, about })),
    invitations: [
      { code: 'JOIN-STUDENT', name: 'Kabir Singh', phone: '90000 00011', role: 'student', hostelIds: ['h-ganga'], room: '207', student: { ...profile('CS2403', 'C', '207'), stage: 'expected', items: [], bedHistory: [], fees: [] }, invitedBy: 'Suresh Patil', expiresAt: at(24 * 6), status: 'pending' },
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
    presence: [
      { id: 'e-1', userId: 'u-asha', status: 'out', at: at(-52), source: 'geofence' },
      { id: 'e-2', userId: 'u-asha', status: 'campus', at: at(-50), source: 'gate' },
      { id: 'e-3', userId: 'u-asha', status: 'hostel', at: at(-49), source: 'geofence' },
      { id: 'e-4', userId: 'u-asha', status: 'hostel', at: on(-1, '21:50'), source: 'warden' },
      { id: 'e-5', userId: 'u-asha', status: 'campus', at: at(-0.6), source: 'geofence' },
      { id: 'e-6', userId: 'u-asha', status: 'hostel', at: at(-0.1), source: 'geofence' },
      { id: 'e-7', userId: 'u-priya', status: 'campus', at: at(-1), source: 'geofence' },
      ...residents.map((u, i) => ({ id: `es-${i}`, userId: u.id, status: ({ 2: 'campus', 5: 'out', 8: 'out', 11: 'unconfirmed', 14: 'out' } as const)[i] ?? ('hostel' as const), at: at(-1 - i * 0.2), source: i === 11 ? ('system' as const) : ('geofence' as const) })),
      ...['k-1', 'k-2', 'k-3'].map((userId, i) => ({ id: `ek-${i}`, userId, status: (['hostel', 'campus', 'out'] as const)[i], at: at(-2), source: 'geofence' as const })),
    ],
    location: {
      'u-asha': { consentAt: on(-60, '18:00'), guardian: 'notNeeded', done: ['permission', 'battery'] },
      'u-priya': { consentAt: on(-60, '18:00'), guardian: 'notNeeded', done: ['permission', 'battery', 'wifi'] },
    },
    leaves: [
      { id: 'l-1', userId: 'u-asha', hostelId: 'h-ganga', type: 'homeVisit', from: day(9), to: day(11), destination: 'Nashik', reason: 'Family function', contact: '90000 00001', status: 'approved', requestedAt: on(-1, '18:00'), guardian: 'notNeeded', decidedBy: 'Suresh Patil' },
      { id: 'l-2', userId: 'u-asha', hostelId: 'h-ganga', type: 'nightOut', from: day(-20), to: day(-19), destination: 'Mumbai', reason: 'Concert with friends', contact: '90000 00001', status: 'rejected', requestedAt: on(-22, '17:00'), guardian: 'notNeeded', decidedBy: 'Suresh Patil', note: 'Exams are on that week.' },
      { id: 'l-3', userId: 'u-asha', hostelId: 'h-ganga', type: 'homeVisit', from: day(-40), to: day(-37), destination: 'Nashik', reason: 'Festival', contact: '90000 00001', status: 'returned', requestedAt: on(-45, '17:00'), guardian: 'notNeeded', decidedBy: 'Suresh Patil' },
      { id: 'l-4', userId: 's-2', hostelId: 'h-ganga', type: 'nightOut', from: day(1), to: day(2), destination: 'Pune', reason: "Cousin's birthday", contact: '90001 00011', status: 'requested', requestedAt: at(-5), guardian: 'notNeeded' },
      { id: 'l-5', userId: 's-6', hostelId: 'h-ganga', type: 'homeVisit', from: day(-1), to: day(2), destination: 'Satara', reason: 'Medical check-up at home', contact: '90001 00015', status: 'approved', requestedAt: on(-3, '18:00'), guardian: 'notNeeded', decidedBy: 'Suresh Patil' },
      { id: 'l-6', userId: 's-9', hostelId: 'h-ganga', type: 'homeVisit', from: day(-4), to: day(-1), destination: 'Nagpur', reason: 'Family visit', contact: '90001 00018', status: 'approved', requestedAt: on(-6, '18:00'), guardian: 'notNeeded', decidedBy: 'Suresh Patil' },
      { id: 'l-7', userId: 'u-rohan', hostelId: 'h-kaveri', type: 'homeVisit', from: day(2), to: day(4), destination: 'Nashik', reason: 'Festival at home', contact: '90000 00002', status: 'requested', requestedAt: at(-7), guardian: 'waiting' },
      { id: 'l-8', userId: 's-15', hostelId: 'h-ganga', type: 'vacation', from: day(5), to: day(16), destination: 'Surat', reason: 'Winter break at home', contact: '90001 00024', status: 'requested', requestedAt: at(-20), guardian: 'notNeeded', wardenAgreed: 'Suresh Patil' } satisfies Leave,
    ],
    complaints: [
      { id: 'c-1', hostelId: 'h-ganga', userId: 'u-asha', room: '204', shared: false, category: 'electrical', text: 'The ceiling fan makes a loud noise and stops.', photos: [], status: 'fixed', createdAt: on(-3, '11:00'), fixedAt: at(-6), assignee: 'Electrician', expected: day(-1), meToo: [], updates: [{ at: on(-3, '11:00'), status: 'new' }, { at: on(-3, '12:10'), status: 'seen' }, { at: on(-2, '10:00'), status: 'inProgress' }, { at: at(-6), status: 'fixed', note: 'Capacitor replaced.' }] },
      { id: 'c-2', hostelId: 'h-ganga', userId: 's-1', room: '201', shared: true, category: 'plumbing', text: 'The water cooler on the second floor is leaking.', photos: [], status: 'inProgress', createdAt: on(-2, '09:00'), assignee: 'Plumber', expected: day(1), meToo: s(1, 7), updates: [{ at: on(-2, '09:00'), status: 'new' }, { at: on(-1, '10:00'), status: 'inProgress' }] },
      { id: 'c-3', hostelId: 'h-ganga', userId: 's-4', room: '202', shared: false, category: 'internet', text: 'No Wi-Fi signal in the room since yesterday.', photos: [], status: 'new', createdAt: at(-4), meToo: [], updates: [{ at: at(-4), status: 'new' }] },
      { id: 'c-4', hostelId: 'h-ganga', userId: 's-10', room: '205', shared: false, category: 'furniture', text: 'One leg of the study table is broken.', photos: [], status: 'seen', createdAt: on(-9, '10:00'), meToo: [], updates: [{ at: on(-9, '10:00'), status: 'new' }, { at: on(-8, '10:00'), status: 'seen' }] },
      { id: 'c-5', hostelId: 'h-kaveri', userId: 'u-rohan', room: '112', shared: false, category: 'electrical', text: 'The tube light flickers.', photos: [], status: 'new', createdAt: on(-6, '10:00'), meToo: [], updates: [{ at: on(-6, '10:00'), status: 'new' }] },
    ],
    privateReports: [
      { id: 'r-1', code: 'SAMP-LE24', hostelId: 'h-ganga', kind: 'safety', text: 'The back staircase has no light at night.', userId: null, at: on(-4, '22:00'), replies: [{ at: on(-3, '10:30'), text: 'Thank you for telling us. New lights will be fitted this week.' }] },
      { id: 'r-2', code: 'SAMP-LE25', hostelId: 'h-kaveri', kind: 'ragging', text: 'Some seniors make first-year students clean their rooms.', userId: null, at: at(-9), replies: [] },
    ],
    menus: { 'h-ganga': week(), 'h-kaveri': week(), 'h-lake': week() },
    menuChanges: [{ hostelId: 'h-ganga', day: day(1), meal: 'dinner', dishes: dishes('Veg pulao | Raita:milk | Gulab jamun:milk,gluten') }],
    mealSkips: [],
    mealRatings: [1, 2, 3, 4, 5, 6, 7].flatMap((back) => residents.slice(0, 6).flatMap((u, i) => (['lunch', 'dinner'] as const).map((meal, m) => ({ userId: u.id, day: day(-back), meal, score: ([3, 2, 3, 1, 2, 3, 1] as const)[(back * 3 + m * 2 + (i % 3 === 0 ? 1 : 0)) % 7] })))),
    polls: [
      { id: 'v-1', hostelId: 'h-ganga', question: 'Sunday special: which dish?', type: 'single', options: [{ id: 'a', label: 'Biryani' }, { id: 'b', label: 'Chole bhature' }, { id: 'c', label: 'Pav bhaji' }], secret: false, results: 'live', binding: true, closesAt: on(2, '20:00'), eligible: ganga, voters: s(0, 11), ballots: s(0, 11).map((userId, i) => ({ userId, optionIds: [['a', 'b', 'a', 'c'][i % 4]] })) },
      { id: 'v-2', hostelId: 'h-ganga', question: 'Who should be the second-floor representative?', type: 'single', options: [{ id: 'a', label: 'Aditi Rao' }, { id: 'b', label: 'Neha Jain' }], secret: true, results: 'afterClose', minTurnout: 50, binding: true, closesAt: on(3, '18:00'), eligible: ganga, voters: s(3, 11), ballots: ['a', 'b', 'b', 'a', 'a', 'b', 'a', 'a'].map((o) => ({ optionIds: [o] })) },
      { id: 'v-3', hostelId: 'h-ganga', question: 'Keep the TV room open until 11 pm on weekends?', type: 'yesNo', options: [{ id: 'yes', label: 'Yes' }, { id: 'no', label: 'No' }], secret: true, results: 'afterClose', minTurnout: 50, binding: false, closesAt: on(-5, '20:00'), eligible: ganga, voters: s(0, 14), ballots: [...Array(11).fill('yes'), 'no', 'no', 'no'].map((o: string) => ({ optionIds: [o] })) },
    ],
    topics: [{ id: 't-1', hostelId: 'h-ganga', userId: 's-5', text: 'Start a small library in the common room', supporters: s(4, 13) }],
    meetings: [
      { id: 'm-1', hostelId: 'h-ganga', title: 'Second-floor meeting', agenda: ['Water cooler repair', 'Cleaning times'], place: 'Common room', startsAt: at(-0.3), endsAt: at(2), rsvps: {}, attendance: s(0, 5) },
      { id: 'm-2', hostelId: 'h-ganga', title: 'Mess committee', agenda: ['Sunday special', 'Meal timings during exams'], place: 'Dining hall', startsAt: on(2, '18:00'), endsAt: on(2, '19:00'), rsvps: {}, attendance: [], pollId: 'v-1' },
      { id: 'm-3', hostelId: 'h-ganga', title: 'Fire safety talk', agenda: ['Exits and assembly point', 'Using an extinguisher'], place: 'Courtyard', startsAt: on(-6, '17:00'), endsAt: on(-6, '18:00'), rsvps: { 'u-asha': { reply: 'coming' } }, attendance: ['u-asha', ...s(0, 15)], minutes: 'Both exits were shown. The assembly point is the front lawn.', actions: [{ text: 'Put exit maps on every floor', who: 'Suresh Patil', due: day(4) }] },
    ],
    notices: [
      { id: 'o-1', hostelId: 'h-ganga', institutionId: 'i-1', title: 'Water supply off tomorrow morning', body: 'The tank will be cleaned from 10 am to 1 pm. Please store water tonight.', by: 'Suresh Patil', at: at(-4), pinned: true, mustRead: true, emergency: false, readBy: [] },
      { id: 'o-2', hostelId: null, institutionId: 'i-1', title: 'Exam timetable is out', body: 'The timetable is on the college notice board. Quiet hours start at 10 pm during exams.', by: 'Meera Nair', at: on(-2, '16:00'), pinned: false, mustRead: false, emergency: false, readBy: [] },
    ],
    roomRequests: [{ id: 'q-1', userId: 's-12', hostelId: 'h-ganga', kind: 'change', reason: 'The room is too noisy to study.', status: 'waitingWarden', at: on(-1, '19:00') }],
    muted: {},
  };
}

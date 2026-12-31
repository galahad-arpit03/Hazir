import assert from 'node:assert/strict';
import { test } from 'node:test';

import { acceptInvitation, canMute, canUse, checkInvitation, contextsFor, findAccount, isValidPhone, phoneChangeApprovers, visibleNotifications } from './logic.ts';
import { createSeed } from './seed.ts';

const now = new Date('2026-12-31T10:00:00Z');
const seed = () => createSeed(now);
const user = (db: ReturnType<typeof seed>, id: string) => db.users.find((u) => u.id === id)!;

test('accounts are found by phone in any format, or by email', () => {
  const db = seed();
  for (const contact of ['9000000001', '+91 90000 00001', '090000 00001', ' ASHA@example.com ']) {
    assert.equal(findAccount(db, contact)?.id, 'u-asha', contact);
  }
  for (const contact of ['', '00001', '9999999999', 'nobody@example.com']) assert.equal(findAccount(db, contact), undefined, contact);
});

test('a person who joined without an email is not found by an empty one', () => {
  const db = seed();
  acceptInvitation(db, 'JOIN-STUDENT', '9000000011', 'u-new', now);
  assert.equal(findAccount(db, ''), undefined);
});

test('phone numbers must be Indian mobile numbers', () => {
  assert.ok(isValidPhone('+91 98200 11111'));
  assert.ok(!isValidPhone('12345'));
  assert.ok(!isValidPhone('1234567890'));
});

test('an invitation works once, for the invited number only', () => {
  const db = seed();
  assert.deepEqual(acceptInvitation(db, 'JOIN-STUDENT', '9000000099', 'u-new', now), { problem: 'wrongPhone' });
  const joined = acceptInvitation(db, ' join-student ', '+919000000011', 'u-new', now);
  assert.ok('user' in joined);
  assert.deepEqual(joined.user.assignments, [{ role: 'student', hostelIds: ['h-ganga'] }]);
  assert.deepEqual(acceptInvitation(db, 'JOIN-STUDENT', '9000000011', 'u-again', now), { problem: 'used' });
  assert.equal(db.users.filter((u) => u.name === 'Kabir Singh').length, 1);
});

test('expired, cancelled and unknown invitations are refused', () => {
  const db = seed();
  assert.deepEqual(checkInvitation(db, 'JOIN-EXPIRED', now), { problem: 'expired' });
  assert.deepEqual(checkInvitation(db, 'NOPE', now), { problem: 'notFound' });
  db.invitations[0].status = 'cancelled';
  assert.deepEqual(checkInvitation(db, db.invitations[0].code, now), { problem: 'cancelled' });
});

test('people can switch only to roles and hostels they hold', () => {
  const db = seed();
  assert.deepEqual(contextsFor(user(db, 'u-meera')), [
    { role: 'admin', hostelId: 'all' },
    { role: 'admin', hostelId: 'h-ganga' },
    { role: 'admin', hostelId: 'h-kaveri' },
    { role: 'warden', hostelId: 'h-kaveri' },
  ]);
  assert.ok(!canUse(user(db, 'u-meera'), { role: 'warden', hostelId: 'h-ganga' }));
  assert.ok(!canUse(user(db, 'u-suresh'), { role: 'warden', hostelId: 'all' }));
  assert.ok(!canUse(user(db, 'u-asha'), { role: 'admin', hostelId: 'h-ganga' }));
});

test('a new phone number goes to the level above, in the same hostel', () => {
  const db = seed();
  const approvers = (id: string) => phoneChangeApprovers(db, user(db, id)).map((u) => u.id);
  assert.deepEqual(approvers('u-asha'), ['u-suresh']);
  assert.deepEqual(approvers('u-rohan'), ['u-suresh', 'u-meera']);
  assert.deepEqual(approvers('u-suresh'), ['u-meera']);
  assert.deepEqual(approvers('u-meera'), ['u-hazir']);
});

test('muting hides ordinary messages but never emergency or account ones', () => {
  const db = seed();
  db.notifications.push({ id: 'e', userId: 'u-asha', kind: 'emergency', text: 'welcome', params: {}, at: now.toISOString(), read: false });
  db.muted['u-asha'] = ['leave', 'emergency'];
  assert.deepEqual(visibleNotifications(db, 'u-asha').map((n) => n.kind), ['emergency', 'menu']);
  assert.ok(!canMute('account'));
});

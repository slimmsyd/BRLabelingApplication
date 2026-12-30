import test from 'node:test';
import assert from 'node:assert/strict';
import {
  HARDCODED_ADMIN_EMAILS,
  isAdminOrQCUser,
  isAdminUser,
  isHardcodedAdmin,
} from './permissions';

test('hardcoded admin emails are matched case-insensitively and trimmed', () => {
  for (const email of HARDCODED_ADMIN_EMAILS) {
    assert.equal(isHardcodedAdmin(email), true);
    assert.equal(isHardcodedAdmin(`  ${email.toUpperCase()}  `), true);
  }
  assert.equal(isHardcodedAdmin('someone@example.com'), false);
  assert.equal(isHardcodedAdmin(null), false);
});

test('isAdminUser allows accountType ADMIN and hardcoded email admins', () => {
  assert.equal(isAdminUser({ accountType: 'ADMIN', email: 'admin@boxraw.com' }), true);
  assert.equal(isAdminUser({ accountType: 'LABELER', email: 'ben@boxrawlabs.com' }), true);
  assert.equal(isAdminUser({ accountType: 'LABELER', email: 'ali@boxraw.com' }), false);
  assert.equal(isAdminUser({ accountType: 'QUALITY_CONTROL', email: 'qc@boxraw.com' }), false);
  assert.equal(isAdminUser(null), false);
});

test('isAdminOrQCUser allows QC in addition to admins', () => {
  assert.equal(isAdminOrQCUser({ accountType: 'QUALITY_CONTROL', email: 'qc@boxraw.com' }), true);
  assert.equal(isAdminOrQCUser({ accountType: 'ADMIN', email: 'admin@boxraw.com' }), true);
  assert.equal(isAdminOrQCUser({ accountType: 'LABELER', email: 'ben@boxrawlabs.com' }), true);
  assert.equal(isAdminOrQCUser({ accountType: 'LABELER', email: 'ali@boxraw.com' }), false);
});

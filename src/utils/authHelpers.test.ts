import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  deriveUsernameFromEmail,
  mapFirebaseAuthErrorFa,
  resolveAuthEmail,
  STAFF_LOGIN_DOMAIN,
  validateUsername,
} from './authHelpers.ts';

describe('Firebase Auth Helpers', () => {
  it('resolves bare usernames to canonical staff domain emails', () => {
    assert.equal(resolveAuthEmail('Akbari'), `akbari@${STAFF_LOGIN_DOMAIN}`);
    assert.equal(resolveAuthEmail('  rezai.op1  '), `rezai.op1@${STAFF_LOGIN_DOMAIN}`);
    assert.equal(resolveAuthEmail(''), '');
  });

  it('preserves full email addresses as lowercase', () => {
    assert.equal(resolveAuthEmail('MMDGPTT@Gmail.com'), 'mmdgptt@gmail.com');
    assert.equal(resolveAuthEmail('karimi@kartonmohammad.ir'), 'karimi@kartonmohammad.ir');
  });

  it('validates usernames strictly against Firestore blueprint pattern', () => {
    assert.equal(validateUsername('admin'), true);
    assert.equal(validateUsername('op_line-1.a'), true);
    assert.equal(validateUsername('ab'), false); // too short
    assert.equal(validateUsername('a'.repeat(41)), false); // too long
    assert.equal(validateUsername('user name'), false); // space disallowed
    assert.equal(validateUsername('کاربر'), false); // non-ASCII disallowed
  });

  it('derives blueprint-compliant usernames from emails', () => {
    assert.equal(deriveUsernameFromEmail('mmdgptt@gmail.com'), 'mmdgptt');
    assert.equal(deriveUsernameFromEmail('ab@example.com'), 'usr_ab1');
    assert.equal(deriveUsernameFromEmail(''), 'user');
    assert.equal(validateUsername(deriveUsernameFromEmail('a+b@x.com')), true);
  });

  it('maps Firebase Auth errors to clear Persian guidance including operation-not-allowed', () => {
    const opNotAllowed = mapFirebaseAuthErrorFa({ code: 'auth/operation-not-allowed' });
    assert.equal(opNotAllowed.needsEmailPasswordConsoleEnable, true);
    assert.ok(opNotAllowed.message.includes('Email/Password'));

    const badCred = mapFirebaseAuthErrorFa({ code: 'auth/invalid-credential' });
    assert.equal(badCred.needsEmailPasswordConsoleEnable, false);
    assert.ok(badCred.message.includes('نادرست'));

    const dupEmail = mapFirebaseAuthErrorFa({ code: 'auth/email-already-in-use' });
    assert.equal(dupEmail.needsEmailPasswordConsoleEnable, false);
    assert.ok(dupEmail.message.includes('قبلاً'));

    const unknown = mapFirebaseAuthErrorFa(new Error('unexpected'));
    assert.equal(unknown.needsEmailPasswordConsoleEnable, false);
    assert.ok(unknown.message.length > 0);
  });
});

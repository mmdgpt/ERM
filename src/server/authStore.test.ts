import test from 'node:test';
import assert from 'node:assert/strict';
import { AuthStore, hashPassword, verifyPassword } from './authStore';

test('scrypt password hashing verifies correct password and rejects wrong password', () => {
  const { salt, hash } = hashPassword('Karton#2026!');
  assert.equal(verifyPassword('Karton#2026!', salt, hash), true);
  assert.equal(verifyPassword('WrongPass123', salt, hash), false);
});

test('first-run admin bootstrap claims password once, issues valid token, and locks thereafter', () => {
  const store = new AuthStore();
  assert.equal(store.needsAdminSetup(), true);

  const shortPwd = store.bootstrapAdmin({ password: '123' });
  assert.equal(shortPwd.ok, false);
  if (!shortPwd.ok) assert.equal(shortPwd.status, 400);

  const claim = store.bootstrapAdmin({
    password: 'AdminStrongPassword!99',
    fullName: 'محمدرضا نقدی‌پور',
    username: 'admin',
  });
  assert.equal(claim.ok, true);
  assert.equal(store.needsAdminSetup(), false);

  if (claim.ok) {
    assert.equal(claim.user.role, 'system_admin');
    const verified = store.verifyToken(claim.token);
    assert.ok(verified);
    assert.equal(verified.user.username, 'admin');

    // Second bootstrap attempt is permanently locked
    const second = store.bootstrapAdmin({ password: 'AnotherPassword!88' });
    assert.equal(second.ok, false);
    if (!second.ok) assert.equal(second.status, 409);

    // Revoking token invalidates session immediately
    store.revokeToken(claim.token);
    assert.equal(store.verifyToken(claim.token), null);
  }
});

test('ADMIN_INITIAL_PASSWORD env overrides bootstrap and authenticates admin directly', () => {
  const store = new AuthStore({ adminInitialPassword: 'EnvSecretAdmin#2026' });
  assert.equal(store.needsAdminSetup(), false);

  const okLogin = store.login('admin', 'EnvSecretAdmin#2026');
  assert.equal(okLogin.ok, true);

  const badLogin = store.login('admin', 'WrongSecret');
  assert.equal(badLogin.ok, false);
  if (!badLogin.ok) assert.equal(badLogin.status, 401);
});

test('staff creation, role assignment, deactivation, and tampered token rejection work securely', () => {
  const store = new AuthStore();
  const claim = store.bootstrapAdmin({ password: 'MasterPassword#2026' });
  assert.equal(claim.ok, true);
  if (!claim.ok) return;

  // Create warehouse keeper account
  const created = store.createUser({
    username: 'anbar1',
    fullName: 'رضا انباری',
    email: 'anbar1@kartonmohammad.ir',
    phone: '0916-111-2233',
    role: 'warehouse_keeper',
    department: 'انبار کاغذ',
    shift: 'morning',
    password: 'Warehouse#2026',
  });
  assert.equal(created.ok, true);
  if (!created.ok) return;
  assert.equal(created.user.role, 'warehouse_keeper');
  assert.equal(created.user.hasPassword, true);

  // Staff member can log in with username or email
  const staffLogin = store.login('anbar1', 'Warehouse#2026');
  assert.equal(staffLogin.ok, true);
  if (!staffLogin.ok) return;
  assert.equal(staffLogin.user.role, 'warehouse_keeper');

  // Tampering with Bearer token fails signature check
  const tampered = `${staffLogin.token}x`;
  assert.equal(store.verifyToken(tampered), null);

  // Deactivating employee blocks both existing tokens and future logins
  const deactivated = store.updateUser(created.user.id, { active: false }, claim.user.id);
  assert.equal(deactivated.ok, true);
  assert.equal(store.verifyToken(staffLogin.token), null);

  const blockedLogin = store.login('anbar1', 'Warehouse#2026');
  assert.equal(blockedLogin.ok, false);
  if (!blockedLogin.ok) assert.equal(blockedLogin.status, 403);

  // Admin cannot deactivate or demote themselves
  const selfDeactivate = store.updateUser(claim.user.id, { active: false }, claim.user.id);
  assert.equal(selfDeactivate.ok, false);
  const selfDemote = store.updateUser(claim.user.id, { role: 'warehouse_keeper' }, claim.user.id);
  assert.equal(selfDemote.ok, false);
});

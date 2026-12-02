import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { LocalAuthDatabaseService, MemoryLocalDbAdapter } from './localDb.ts';
import { createInitialSeedData } from '../data/seedData.ts';

describe('Offline Local Database Auth & RBAC Service', () => {
  it('seeds staff without hardcoded passwords and locks first-run admin bootstrap once claimed', async () => {
    const adapter = new MemoryLocalDbAdapter();
    const service = new LocalAuthDatabaseService(adapter);
    const seed = createInitialSeedData();

    await service.seedDirectoryIfEmpty(seed.employees);
    assert.equal(await service.needsInitialAdminSetup(), true);

    // Claim initial admin
    const claim = await service.bootstrapInitialAdmin({
      username: 'admin',
      fullName: 'محمدرضا نقدی‌پور',
      password: 'AdminPassword1405',
    });
    assert.equal(claim.ok, true);
    assert.equal(claim.user?.role, 'system_admin');
    assert.equal(await service.needsInitialAdminSetup(), false);

    // Second claim attempt must be rejected
    const secondClaim = await service.bootstrapInitialAdmin({
      username: 'hacker',
      fullName: 'Attacker',
      password: 'Password1234',
    });
    assert.equal(secondClaim.ok, false);

    // Authenticates with saved password and rejects wrong password
    const goodLogin = await service.authenticate('admin', 'AdminPassword1405');
    assert.equal(goodLogin.ok, true);
    assert.equal(goodLogin.user?.username, 'admin');

    const badLogin = await service.authenticate('admin', 'WrongPass123');
    assert.equal(badLogin.ok, false);
  });

  it('allows self-registration only as production_operator and enforces admin-only RBAC mutations', async () => {
    const adapter = new MemoryLocalDbAdapter();
    const service = new LocalAuthDatabaseService(adapter);

    const adminClaim = await service.bootstrapInitialAdmin({
      username: 'admin',
      fullName: 'مدیر کل',
      password: 'AdminPassword1405',
    });
    assert.equal(adminClaim.ok, true);
    const adminId = adminClaim.user!.id;

    // Self-registration always creates production_operator
    const reg = await service.registerSelfAccount({
      username: 'op_saeed',
      fullName: 'سعید رضایی',
      department: 'واحد برش',
      shift: 'evening',
      password: 'OperatorPass1',
    });
    assert.equal(reg.ok, true);
    assert.equal(reg.user?.role, 'production_operator');
    const opId = reg.user!.id;

    // Duplicate username blocked
    const dup = await service.registerSelfAccount({
      username: 'op_saeed',
      fullName: 'تکراری',
      department: 'تولید',
      shift: 'morning',
      password: 'OperatorPass2',
    });
    assert.equal(dup.ok, false);

    // Non-admin cannot create staff or escalate role
    const unauthorizedCreate = await service.createStaffByAdmin(opId, {
      username: 'fake_admin',
      fullName: 'Unauthorized',
      phone: '09160000000',
      role: 'system_admin',
      department: 'IT',
      shift: 'morning',
      password: 'Password123',
    });
    assert.equal(unauthorizedCreate.ok, false);

    const unauthorizedEscalate = await service.updateStaffByAdmin(opId, opId, {
      role: 'system_admin',
    });
    assert.equal(unauthorizedEscalate.ok, false);

    // Admin creates a warehouse keeper and verifies login
    const whCreate = await service.createStaffByAdmin(adminId, {
      username: 'anbar1',
      fullName: 'کاظم نوری',
      phone: '09161112233',
      role: 'warehouse_keeper',
      department: 'انبار کاغذ',
      shift: 'morning',
      password: 'WarehousePass1',
    });
    assert.equal(whCreate.ok, true);
    assert.equal(whCreate.user?.role, 'warehouse_keeper');

    const whLogin = await service.authenticate('anbar1', 'WarehousePass1');
    assert.equal(whLogin.ok, true);
    assert.equal(whLogin.user?.role, 'warehouse_keeper');

    // Admin deactivates warehouse keeper -> login must fail
    const deactivate = await service.updateStaffByAdmin(adminId, whCreate.user!.id, {
      active: false,
    });
    assert.equal(deactivate.ok, true);

    const blockedLogin = await service.authenticate('anbar1', 'WarehousePass1');
    assert.equal(blockedLogin.ok, false);

    // Admin cannot demote or deactivate themselves
    const selfDemote = await service.updateStaffByAdmin(adminId, adminId, {
      role: 'factory_manager',
    });
    assert.equal(selfDemote.ok, false);

    // Admin resets operator password -> new password works, old fails
    const pwdReset = await service.updateStaffByAdmin(adminId, opId, {
      password: 'NewOpPassword99',
    });
    assert.equal(pwdReset.ok, true);
    assert.equal((await service.authenticate('op_saeed', 'OperatorPass1')).ok, false);
    assert.equal((await service.authenticate('op_saeed', 'NewOpPassword99')).ok, true);
  });
});

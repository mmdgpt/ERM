import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  constantTimeEqualHex,
  hashPasswordLocal,
  verifyPasswordLocal,
} from './localCrypto.ts';

describe('Local Web Crypto PBKDF2 Password Hashing', () => {
  it('generates distinct random salts and hashes for identical passwords', async () => {
    const first = await hashPasswordLocal('Karton#1405');
    const second = await hashPasswordLocal('Karton#1405');
    assert.notEqual(first.salt, second.salt);
    assert.notEqual(first.hash, second.hash);
    assert.equal(first.salt.length, 32); // 16 bytes hex
    assert.equal(first.hash.length, 64); // 32 bytes hex
  });

  it('verifies correct password and rejects wrong password', async () => {
    const { salt, hash } = await hashPasswordLocal('FactorySafe!2026');
    assert.equal(await verifyPasswordLocal('FactorySafe!2026', salt, hash), true);
    assert.equal(await verifyPasswordLocal('FactorySafe!2025', salt, hash), false);
    assert.equal(await verifyPasswordLocal('', salt, hash), false);
  });

  it('performs constant-time hex comparison accurately', () => {
    assert.equal(constantTimeEqualHex('abcd1234', 'abcd1234'), true);
    assert.equal(constantTimeEqualHex('abcd1234', 'abcd1235'), false);
    assert.equal(constantTimeEqualHex('abcd', 'abcd1234'), false);
  });
});

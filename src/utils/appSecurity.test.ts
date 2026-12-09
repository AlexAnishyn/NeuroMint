import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  LOCKOUT_DURATION_MS,
  MAX_PIN_ATTEMPTS,
  clearFailedAttempts,
  constantTimeEqual,
  createDefaultSecurityConfig,
  generateSalt,
  getRemainingLockoutSeconds,
  hashPin,
  isValidPinFormat,
  recordFailedAttempt,
  sanitizeSecurityConfig,
  shouldLockOnStartup,
  verifyPin,
} from './appSecurity';

describe('appSecurity', () => {
  it('validates 4-digit PIN format strictly', () => {
    assert.equal(isValidPinFormat('0000'), true);
    assert.equal(isValidPinFormat('4829'), true);
    assert.equal(isValidPinFormat('123'), false);
    assert.equal(isValidPinFormat('12345'), false);
    assert.equal(isValidPinFormat('12a4'), false);
    assert.equal(isValidPinFormat(''), false);
  });

  it('hashes PINs with PBKDF2-SHA256 + random salt and verifies without storing plaintext', async () => {
    const salt1 = generateSalt();
    const salt2 = generateSalt();
    assert.notEqual(salt1, salt2, 'Each generated salt must be unique');
    assert.equal(salt1.length, 32, '16-byte salt encoded as 32 hex chars');

    const hash1 = await hashPin('1234', salt1);
    const hash2 = await hashPin('1234', salt2);
    assert.ok(hash1.startsWith('pbkdf2:'), 'Hash should use PBKDF2-SHA256 derivation prefix');
    assert.notEqual(hash1, hash2, 'Same PIN with different salts must yield different hashes');
    assert.ok(!hash1.includes('1234'), 'Hash must not contain plaintext PIN');

    const cfg1 = { ...createDefaultSecurityConfig(), enabled: true, pinSalt: salt1, pinHash: hash1 };
    const cfg2 = { ...createDefaultSecurityConfig(), enabled: true, pinSalt: salt2, pinHash: hash1 };
    const cfgEmpty = { ...createDefaultSecurityConfig(), enabled: true, pinSalt: '', pinHash: hash1 };

    assert.equal(await verifyPin('1234', cfg1), true);
    assert.equal(await verifyPin('1235', cfg1), false);
    assert.equal(await verifyPin('1234', cfg2), false);
    assert.equal(await verifyPin('abcd', cfg1), false);
    assert.equal(await verifyPin('1234', cfgEmpty), false);
  });

  it('performs constant-time equality comparison safely', () => {
    assert.equal(constantTimeEqual('abcdef', 'abcdef'), true);
    assert.equal(constantTimeEqual('abcdef', 'abcdeg'), false);
    assert.equal(constantTimeEqual('abc', 'abcd'), false);
    assert.equal(constantTimeEqual('', ''), false);
  });

  it('enforces brute-force lockout after MAX_PIN_ATTEMPTS and clears on success', () => {
    const now = 1_700_000_000_000;
    let cfg = {
      ...createDefaultSecurityConfig(),
      enabled: true,
      pinSalt: 'a'.repeat(32),
      pinHash: 'pbkdf2:' + 'b'.repeat(64),
    };

    for (let i = 1; i < MAX_PIN_ATTEMPTS; i++) {
      cfg = recordFailedAttempt(cfg, now);
      assert.equal(cfg.failedAttempts, i);
      assert.equal(getRemainingLockoutSeconds(cfg, now), 0);
    }

    // 5th failed attempt triggers cooldown
    cfg = recordFailedAttempt(cfg, now);
    assert.equal(cfg.failedAttempts, 0, 'Counter resets once lockout window starts');
    assert.equal(getRemainingLockoutSeconds(cfg, now), Math.ceil(LOCKOUT_DURATION_MS / 1000));
    assert.equal(getRemainingLockoutSeconds(cfg, now + LOCKOUT_DURATION_MS - 1000), 1);
    assert.equal(getRemainingLockoutSeconds(cfg, now + LOCKOUT_DURATION_MS + 1), 0);

    // Clearing after success removes lockout
    const unlocked = clearFailedAttempts(cfg);
    assert.equal(unlocked.failedAttempts, 0);
    assert.equal(unlocked.lockoutUntil, 0);
  });

  it('sanitizes persisted config and only locks on startup when enabled with valid hash+salt', () => {
    assert.equal(shouldLockOnStartup(createDefaultSecurityConfig()), false);

    // Enabled without hash/salt must fail closed to disabled during sanitization
    const broken = sanitizeSecurityConfig({ enabled: true, pinHash: '', pinSalt: '' });
    assert.equal(broken.enabled, false);
    assert.equal(shouldLockOnStartup(broken), false);

    // Enabled with valid hash+salt locks on startup
    const valid = sanitizeSecurityConfig({
      enabled: true,
      pinSalt: 's'.repeat(32),
      pinHash: 'pbkdf2:' + 'h'.repeat(64),
      biometricEnabled: true,
      biometricCredentialId: 'cred-123',
      autoLockOnHide: true,
    });
    assert.equal(valid.enabled, true);
    assert.equal(valid.biometricEnabled, true);
    assert.equal(shouldLockOnStartup(valid), true);

    // Biometric without credentialId is sanitized to false
    const noCred = sanitizeSecurityConfig({
      enabled: true,
      pinSalt: 's'.repeat(32),
      pinHash: 'pbkdf2:' + 'h'.repeat(64),
      biometricEnabled: true,
      biometricCredentialId: '',
    });
    assert.equal(noCred.biometricEnabled, false);
    assert.equal(noCred.biometricCredentialId, null);
  });
});

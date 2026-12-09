import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  LOCKOUT_DURATION_MS,
  MAX_PIN_ATTEMPTS,
  activateBiometricSecurity,
  activatePinSecurity,
  clearFailedAttempts,
  constantTimeEqual,
  createDefaultSecurityConfig,
  disableAppSecurity,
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

    const cfg1 = activatePinSecurity(createDefaultSecurityConfig(), hash1, salt1);
    const cfg2 = { ...cfg1, pinSalt: salt2 };
    const cfgEmpty = { ...cfg1, pinSalt: '' };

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
    let cfg = activatePinSecurity(createDefaultSecurityConfig(), 'pbkdf2:' + 'b'.repeat(64), 'a'.repeat(32));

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

  it('enforces mutually exclusive PIN vs Fingerprint lock modes and startup lock checks', () => {
    assert.equal(shouldLockOnStartup(createDefaultSecurityConfig()), false);

    // Broken PIN config fails closed
    const brokenPin = sanitizeSecurityConfig({ lockMode: 'pin', enabled: true, pinHash: '', pinSalt: '' });
    assert.equal(brokenPin.lockMode, 'none');
    assert.equal(brokenPin.enabled, false);
    assert.equal(shouldLockOnStartup(brokenPin), false);

    // Option 1: PIN mode active -> clears biometrics
    const pinCfg = activatePinSecurity(
      { ...createDefaultSecurityConfig(), autoLockOnHide: true },
      'pbkdf2:' + 'h'.repeat(64),
      's'.repeat(32)
    );
    assert.equal(pinCfg.lockMode, 'pin');
    assert.equal(pinCfg.enabled, true);
    assert.equal(pinCfg.biometricEnabled, false);
    assert.equal(pinCfg.biometricCredentialId, null);
    assert.equal(shouldLockOnStartup(pinCfg), true);

    // Switching to Option 2: Biometric mode -> clears PIN hash/salt
    const bioCfg = activateBiometricSecurity(pinCfg, 'cred-bio-123');
    assert.equal(bioCfg.lockMode, 'biometric');
    assert.equal(bioCfg.enabled, true);
    assert.equal(bioCfg.biometricEnabled, true);
    assert.equal(bioCfg.biometricCredentialId, 'cred-bio-123');
    assert.equal(bioCfg.pinHash, '');
    assert.equal(bioCfg.pinSalt, '');
    assert.equal(bioCfg.autoLockOnHide, true);
    assert.equal(shouldLockOnStartup(bioCfg), true);

    // Switching back to Option 1 clears biometric credential
    const backToPin = activatePinSecurity(bioCfg, 'pbkdf2:' + 'z'.repeat(64), 'q'.repeat(32));
    assert.equal(backToPin.lockMode, 'pin');
    assert.equal(backToPin.biometricEnabled, false);
    assert.equal(backToPin.biometricCredentialId, null);

    // Biometric without credentialId fails closed to none
    const brokenBio = sanitizeSecurityConfig({
      lockMode: 'biometric',
      enabled: true,
      biometricEnabled: true,
      biometricCredentialId: '',
    });
    assert.equal(brokenBio.lockMode, 'none');
    assert.equal(brokenBio.biometricEnabled, false);
    assert.equal(shouldLockOnStartup(brokenBio), false);

    // Disable clears everything
    const off = disableAppSecurity();
    assert.equal(off.lockMode, 'none');
    assert.equal(off.enabled, false);
    assert.equal(shouldLockOnStartup(off), false);
  });

  it('supports touch-local biometric credentials cleanly when hardware WebAuthn is unavailable', async () => {
    const {
      authenticateWithBiometric,
      createTouchLocalCredentialId,
      isTouchLocalCredential,
      detectBiometricProvider,
    } = await import('./appSecurity');

    const credId = createTouchLocalCredentialId();
    assert.equal(isTouchLocalCredential(credId), true);
    assert.equal(isTouchLocalCredential('webauthn-raw-id'), false);

    const cfg = activateBiometricSecurity(createDefaultSecurityConfig(), credId);
    assert.equal(cfg.lockMode, 'biometric');
    assert.equal(shouldLockOnStartup(cfg), true);

    const authRes = await authenticateWithBiometric(credId, 'ru');
    assert.equal(authRes.ok, true);

    const provider = await detectBiometricProvider();
    assert.equal(provider, 'touch');
  });
});



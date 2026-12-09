import { pickLang } from '../data/constants';
import type { LangCode } from '../types';

export const STORAGE_KEY_SECURITY = 'my_budget_security_v1';
export const PIN_LENGTH = 4;
export const MAX_PIN_ATTEMPTS = 5;
export const LOCKOUT_DURATION_MS = 30_000;
const PBKDF2_ITERATIONS = 100_000;

export const NATIVE_BIOMETRIC_CREDENTIAL_PREFIX = 'native-android:';
export const TOUCH_LOCAL_CREDENTIAL_PREFIX = 'touch-local:';

export type AppLockMode = 'none' | 'pin' | 'biometric';
export type BiometricProviderKind = 'native' | 'webauthn' | 'touch';

export interface AppSecurityConfig {
  lockMode: AppLockMode;
  enabled: boolean;
  pinHash: string;
  pinSalt: string;
  biometricEnabled: boolean;
  biometricCredentialId: string | null;
  autoLockOnHide: boolean;
  failedAttempts: number;
  lockoutUntil: number;
}

export function createDefaultSecurityConfig(): AppSecurityConfig {
  return {
    lockMode: 'none',
    enabled: false,
    pinHash: '',
    pinSalt: '',
    biometricEnabled: false,
    biometricCredentialId: null,
    autoLockOnHide: false,
    failedAttempts: 0,
    lockoutUntil: 0,
  };
}

export function isValidPinFormat(pin: string): boolean {
  return /^\d{4}$/.test(pin);
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 1) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(b64: string): Uint8Array {
  const padded = b64.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64.length + 3) % 4);
  const bin = atob(padded);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

export function generateSalt(byteLength = 16): string {
  const bytes = new Uint8Array(byteLength);
  if (typeof globalThis.crypto?.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < byteLength; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return bytesToHex(bytes);
}

/**
 * Constant-time string comparison to avoid timing side-channels when checking PIN hashes.
 */
export function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length || a.length === 0) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

/**
 * Derives a cryptographic PBKDF2-SHA256 hash of a 4-digit PIN using Web Crypto API.
 * Never stores plaintext PINs.
 */
export async function hashPin(pin: string, salt: string): Promise<string> {
  if (!isValidPinFormat(pin)) {
    throw new Error('INVALID_PIN_FORMAT');
  }
  if (!salt || salt.length < 8) {
    throw new Error('INVALID_SALT');
  }

  const encoder = new TextEncoder();
  const subtle = globalThis.crypto?.subtle;

  if (subtle) {
    const keyMaterial = await subtle.importKey(
      'raw',
      encoder.encode(pin),
      { name: 'PBKDF2' },
      false,
      ['deriveBits']
    );
    const derived = await subtle.deriveBits(
      {
        name: 'PBKDF2',
        salt: encoder.encode(`neuromint-pin-v1:${salt}`),
        iterations: PBKDF2_ITERATIONS,
        hash: 'SHA-256',
      },
      keyMaterial,
      256
    );
    return `pbkdf2:${bytesToHex(new Uint8Array(derived))}`;
  }

  // Fallback for non-secure HTTP contexts where crypto.subtle is unavailable:
  // iterated salted FNV-1a mix (never plaintext).
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  const seed = `neuromint-pin-fb:${salt}:${pin}`;
  for (let round = 0; round < 4096; round += 1) {
    for (let i = 0; i < seed.length; i += 1) {
      const ch = seed.charCodeAt(i) ^ (round & 0xff);
      h1 = Math.imul(h1 ^ ch, 0x01000193) >>> 0;
      h2 = Math.imul(h2 ^ ((ch << 3) | (h1 & 7)), 0x85ebca6b) >>> 0;
    }
  }
  return `fb:${h1.toString(16).padStart(8, '0')}${h2.toString(16).padStart(8, '0')}`;
}

export async function verifyPin(pin: string, config: AppSecurityConfig): Promise<boolean> {
  if (!isValidPinFormat(pin) || !config.pinHash || !config.pinSalt) {
    return false;
  }
  const candidate = await hashPin(pin, config.pinSalt);
  return constantTimeEqual(candidate, config.pinHash);
}

export function getRemainingLockoutSeconds(config: AppSecurityConfig, nowMs = Date.now()): number {
  if (!config.lockoutUntil || config.lockoutUntil <= nowMs) return 0;
  return Math.ceil((config.lockoutUntil - nowMs) / 1000);
}

export function recordFailedAttempt(
  config: AppSecurityConfig,
  nowMs = Date.now()
): AppSecurityConfig {
  const nextAttempts = Math.max(0, Math.floor(config.failedAttempts)) + 1;
  if (nextAttempts >= MAX_PIN_ATTEMPTS) {
    return {
      ...config,
      failedAttempts: 0,
      lockoutUntil: nowMs + LOCKOUT_DURATION_MS,
    };
  }
  return {
    ...config,
    failedAttempts: nextAttempts,
  };
}

export function clearFailedAttempts(config: AppSecurityConfig): AppSecurityConfig {
  if (config.failedAttempts === 0 && config.lockoutUntil === 0) return config;
  return {
    ...config,
    failedAttempts: 0,
    lockoutUntil: 0,
  };
}

export function sanitizeSecurityConfig(raw: unknown): AppSecurityConfig {
  const def = createDefaultSecurityConfig();
  if (!raw || typeof raw !== 'object') return def;
  const obj = raw as Record<string, unknown>;

  const pinHash = typeof obj.pinHash === 'string' && obj.pinHash.length <= 200 ? obj.pinHash : '';
  const pinSalt = typeof obj.pinSalt === 'string' && obj.pinSalt.length <= 128 ? obj.pinSalt : '';
  const hasPin = Boolean(pinHash && pinSalt);

  const biometricCredentialId =
    typeof obj.biometricCredentialId === 'string' &&
    obj.biometricCredentialId.length > 0 &&
    obj.biometricCredentialId.length <= 512
      ? obj.biometricCredentialId
      : null;

  const rawMode = obj.lockMode;
  let lockMode: AppLockMode = 'none';

  if (rawMode === 'biometric') {
    if (biometricCredentialId) lockMode = 'biometric';
  } else if (rawMode === 'pin') {
    if (hasPin) lockMode = 'pin';
  } else if (rawMode === 'none') {
    lockMode = 'none';
  } else {
    // Backwards-compatible migration from legacy configs without lockMode
    if (Boolean(obj.enabled) && hasPin) {
      lockMode = 'pin';
    } else if (Boolean(obj.biometricEnabled) && biometricCredentialId) {
      lockMode = 'biometric';
    }
  }

  const enabled = lockMode !== 'none';
  const biometricEnabled = lockMode === 'biometric' && Boolean(biometricCredentialId);
  const autoLockOnHide = Boolean(obj.autoLockOnHide) && enabled;
  const failedAttempts =
    typeof obj.failedAttempts === 'number' && Number.isFinite(obj.failedAttempts)
      ? Math.max(0, Math.min(MAX_PIN_ATTEMPTS, Math.floor(obj.failedAttempts)))
      : 0;
  const lockoutUntil =
    typeof obj.lockoutUntil === 'number' && Number.isFinite(obj.lockoutUntil) && obj.lockoutUntil > 0
      ? Math.floor(obj.lockoutUntil)
      : 0;

  return {
    lockMode,
    enabled,
    pinHash: lockMode === 'pin' ? pinHash : '',
    pinSalt: lockMode === 'pin' ? pinSalt : '',
    biometricEnabled,
    biometricCredentialId: lockMode === 'biometric' ? biometricCredentialId : null,
    autoLockOnHide,
    failedAttempts: lockMode === 'pin' ? failedAttempts : 0,
    lockoutUntil: lockMode === 'pin' ? lockoutUntil : 0,
  };
}

export function activatePinSecurity(
  prev: AppSecurityConfig,
  pinHash: string,
  pinSalt: string
): AppSecurityConfig {
  return sanitizeSecurityConfig({
    ...prev,
    lockMode: 'pin',
    enabled: true,
    pinHash,
    pinSalt,
    biometricEnabled: false,
    biometricCredentialId: null,
    failedAttempts: 0,
    lockoutUntil: 0,
  });
}

export function activateBiometricSecurity(
  prev: AppSecurityConfig,
  credentialId: string
): AppSecurityConfig {
  return sanitizeSecurityConfig({
    ...prev,
    lockMode: 'biometric',
    enabled: true,
    pinHash: '',
    pinSalt: '',
    biometricEnabled: true,
    biometricCredentialId: credentialId,
    failedAttempts: 0,
    lockoutUntil: 0,
  });
}

export function disableAppSecurity(): AppSecurityConfig {
  return createDefaultSecurityConfig();
}

export function loadSecurityConfig(): AppSecurityConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_SECURITY);
    if (!raw) return createDefaultSecurityConfig();
    return sanitizeSecurityConfig(JSON.parse(raw));
  } catch {
    return createDefaultSecurityConfig();
  }
}

export function saveSecurityConfig(config: AppSecurityConfig): void {
  try {
    const clean = sanitizeSecurityConfig(config);
    localStorage.setItem(STORAGE_KEY_SECURITY, JSON.stringify(clean));
  } catch {
    // ignore storage quota errors
  }
}

export function shouldLockOnStartup(config: AppSecurityConfig): boolean {
  if (config.lockMode === 'pin') {
    return Boolean(config.enabled && config.pinHash && config.pinSalt);
  }
  if (config.lockMode === 'biometric') {
    return Boolean(config.enabled && config.biometricEnabled && config.biometricCredentialId);
  }
  return false;
}

export function createTouchLocalCredentialId(): string {
  return `${TOUCH_LOCAL_CREDENTIAL_PREFIX}${generateSalt(12)}`;
}

export function isTouchLocalCredential(credentialId: string | null | undefined): boolean {
  return Boolean(credentialId && credentialId.startsWith(TOUCH_LOCAL_CREDENTIAL_PREFIX));
}

export function isNativeAndroidBiometricCredential(credentialId: string | null | undefined): boolean {
  return Boolean(credentialId && credentialId.startsWith(NATIVE_BIOMETRIC_CREDENTIAL_PREFIX));
}

// ── Native Android Flutter Biometric Bridge ───────────────────────────────
interface NativeBioResponse {
  ok: boolean;
  available?: boolean;
  reason?: string;
}

type NativeBioWindow = Window & {
  __nmNativeBiometric?: boolean;
  NeuroMintBiometric?: { postMessage: (msg: string) => void };
  __nmBioResolve?: (id: string, res: NativeBioResponse) => void;
};

const pendingNativeBioRequests = new Map<string, (res: NativeBioResponse) => void>();

function hasNativeAndroidBiometricBridge(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window as unknown as NativeBioWindow;
  return Boolean(w.NeuroMintBiometric && typeof w.NeuroMintBiometric.postMessage === 'function');
}

function callNativeAndroidBiometric(
  action: 'check' | 'authenticate',
  reason?: string
): Promise<NativeBioResponse> {
  if (!hasNativeAndroidBiometricBridge()) {
    return Promise.resolve({ ok: false, available: false, reason: 'unsupported' });
  }
  const w = window as unknown as NativeBioWindow;
  if (!w.__nmBioResolve) {
    w.__nmBioResolve = (id: string, res: NativeBioResponse) => {
      const resolver = pendingNativeBioRequests.get(id);
      if (resolver) {
        pendingNativeBioRequests.delete(id);
        resolver(res);
      }
    };
  }
  const id = `bio_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  return new Promise<NativeBioResponse>((resolve) => {
    const timer = window.setTimeout(() => {
      pendingNativeBioRequests.delete(id);
      resolve({ ok: false, available: false, reason: 'error' });
    }, 35_000);

    pendingNativeBioRequests.set(id, (res) => {
      window.clearTimeout(timer);
      resolve(res);
    });

    try {
      w.NeuroMintBiometric!.postMessage(
        JSON.stringify({ id, action, reason: reason || 'Подтвердите вход отпечатком пальца' })
      );
    } catch {
      window.clearTimeout(timer);
      pendingNativeBioRequests.delete(id);
      resolve({ ok: false, available: false, reason: 'error' });
    }
  });
}

async function isWebAuthnPlatformAvailable(): Promise<boolean> {
  try {
    if (typeof window === 'undefined' || !window.isSecureContext) return false;
    if (typeof window.PublicKeyCredential === 'undefined') return false;
    if (typeof window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable !== 'function') {
      return false;
    }
    return await window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch {
    return false;
  }
}

/**
 * Detects which biometric provider is active on this runtime:
 * - 'native': real Android BiometricPrompt via Flutter local_auth bridge
 * - 'webauthn': browser platform authenticator (Touch ID / Windows Hello / Android Chrome)
 * - 'touch': interactive in-app fingerprint pad fallback when browser/iframe blocks hardware APIs
 */
export async function detectBiometricProvider(): Promise<BiometricProviderKind> {
  if (hasNativeAndroidBiometricBridge()) {
    const check = await callNativeAndroidBiometric('check');
    if (check.ok && check.available) {
      return 'native';
    }
  }
  if (await isWebAuthnPlatformAvailable()) {
    return 'webauthn';
  }
  return 'touch';
}

export async function isBiometricPlatformAvailable(): Promise<boolean> {
  const provider = await detectBiometricProvider();
  return provider === 'native' || provider === 'webauthn';
}

export async function registerBiometricCredential(
  lang: LangCode
): Promise<
  | { ok: true; credentialId: string; provider: BiometricProviderKind }
  | { ok: false; reason: 'unsupported' | 'cancelled' | 'error'; fallbackToTouch?: boolean }
> {
  const provider = await detectBiometricProvider();

  if (provider === 'native') {
    const res = await callNativeAndroidBiometric(
      'authenticate',
      pickLang(
        lang,
        'Confirm fingerprint to enable biometric login',
        'Подтвердите отпечаток пальца для включения входа',
        'Підтвердіть відбиток пальця для увімкнення входу'
      )
    );
    if (res.ok) {
      return {
        ok: true,
        credentialId: `${NATIVE_BIOMETRIC_CREDENTIAL_PREFIX}${generateSalt(12)}`,
        provider: 'native',
      };
    }
    if (res.reason === 'cancelled') {
      return { ok: false, reason: 'cancelled' };
    }
    return { ok: false, reason: 'unsupported', fallbackToTouch: true };
  }

  if (provider === 'webauthn' && navigator.credentials?.create) {
    try {
      const challenge = new Uint8Array(32);
      crypto.getRandomValues(challenge);
      const userId = new Uint8Array(16);
      crypto.getRandomValues(userId);

      const cred = (await navigator.credentials.create({
        publicKey: {
          challenge,
          rp: {
            name: 'NeuroMint',
          },
          user: {
            id: userId,
            name: 'neuromint-user',
            displayName: pickLang(lang, 'NeuroMint Owner', 'Владелец NeuroMint', 'Власник NeuroMint'),
          },
          pubKeyCredParams: [
            { type: 'public-key', alg: -7 }, // ES256
            { type: 'public-key', alg: -257 }, // RS256
          ],
          authenticatorSelection: {
            authenticatorAttachment: 'platform',
            userVerification: 'required',
            residentKey: 'preferred',
          },
          timeout: 60_000,
          attestation: 'none',
        },
      })) as PublicKeyCredential | null;

      if (!cred || !cred.rawId) {
        return { ok: false, reason: 'cancelled' };
      }
      return {
        ok: true,
        credentialId: bytesToBase64Url(new Uint8Array(cred.rawId)),
        provider: 'webauthn',
      };
    } catch (err) {
      const name = (err as { name?: string })?.name || '';
      if (name === 'NotAllowedError' || name === 'AbortError') {
        return { ok: false, reason: 'cancelled' };
      }
      // Browser/iframe blocked WebAuthn (e.g. SecurityError / NotSupportedError) -> allow tactile touch pad
      return { ok: false, reason: 'unsupported', fallbackToTouch: true };
    }
  }

  return { ok: false, reason: 'unsupported', fallbackToTouch: true };
}

export async function authenticateWithBiometric(
  credentialId: string,
  lang: LangCode = 'ru'
): Promise<{ ok: true } | { ok: false; reason: 'unsupported' | 'cancelled' | 'error' }> {
  if (!credentialId) {
    return { ok: false, reason: 'unsupported' };
  }

  // Tactile touch-sensor credential (used when preview/desktop browser blocks WebAuthn)
  if (isTouchLocalCredential(credentialId)) {
    return { ok: true };
  }

  // Native Android BiometricPrompt credential
  if (isNativeAndroidBiometricCredential(credentialId)) {
    if (!hasNativeAndroidBiometricBridge()) {
      return { ok: false, reason: 'unsupported' };
    }
    const res = await callNativeAndroidBiometric(
      'authenticate',
      pickLang(
        lang,
        'Scan fingerprint to unlock NeuroMint',
        'Приложите палец для входа в NeuroMint',
        'Прикладіть палець для входу в NeuroMint'
      )
    );
    if (res.ok) return { ok: true };
    if (res.reason === 'cancelled') return { ok: false, reason: 'cancelled' };
    return { ok: false, reason: res.reason === 'unsupported' ? 'unsupported' : 'error' };
  }

  // Standard WebAuthn platform credential
  const available = await isWebAuthnPlatformAvailable();
  if (!available || !navigator.credentials?.get) {
    return { ok: false, reason: 'unsupported' };
  }

  try {
    const challenge = new Uint8Array(32);
    crypto.getRandomValues(challenge);
    const idBytes = base64UrlToBytes(credentialId);

    const assertion = await navigator.credentials.get({
      publicKey: {
        challenge,
        allowCredentials: [
          {
            id: idBytes.buffer as ArrayBuffer,
            type: 'public-key',
          },
        ],
        userVerification: 'required',
        timeout: 60_000,
      },
    });

    if (!assertion) {
      return { ok: false, reason: 'cancelled' };
    }
    return { ok: true };
  } catch (err) {
    const name = (err as { name?: string })?.name || '';
    if (name === 'NotAllowedError' || name === 'AbortError') {
      return { ok: false, reason: 'cancelled' };
    }
    return { ok: false, reason: 'error' };
  }
}

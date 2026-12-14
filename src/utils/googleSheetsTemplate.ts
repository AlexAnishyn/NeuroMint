import { getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  type Auth,
  type User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import { pickLang } from '../data/constants';
import type { CurrencyCode, LangCode } from '../types';
import { buildExcelTemplateBuffer, buildExcelTemplateRows } from './excelTemplate';
import {
  buildUtilitiesTemplateBuffer,
  buildUtilitiesTemplateRows,
} from './utilitiesSpreadsheet';

export const SHEETS_SCOPES = [
  'https://www.googleapis.com/auth/spreadsheets',
  'https://www.googleapis.com/auth/drive.file',
] as const;

export const GOOGLE_DRIVE_PENDING_REDIRECT_KEY = 'neuromint_google_drive_redirect_pending';
const PENDING_REDIRECT_TTL_MS = 5 * 60 * 1000;

export const GOOGLE_DRIVE_UPLOAD_URL =
  'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink';
export const GOOGLE_SHEET_MIME = 'application/vnd.google-apps.spreadsheet';
export const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

function setPendingRedirectFlag(): void {
  const stamp = String(Date.now());
  try {
    localStorage.setItem(GOOGLE_DRIVE_PENDING_REDIRECT_KEY, stamp);
  } catch {
    // ignore
  }
  try {
    sessionStorage.setItem(GOOGLE_DRIVE_PENDING_REDIRECT_KEY, stamp);
  } catch {
    // ignore
  }
}

function consumePendingRedirectFlag(): boolean {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(GOOGLE_DRIVE_PENDING_REDIRECT_KEY);
  } catch {
    // ignore
  }
  if (!raw) {
    try {
      raw = sessionStorage.getItem(GOOGLE_DRIVE_PENDING_REDIRECT_KEY);
    } catch {
      // ignore
    }
  }
  if (!raw) return false;
  if (raw === '1') return true;
  const ts = Number(raw);
  return Number.isFinite(ts) && Date.now() - ts <= PENDING_REDIRECT_TTL_MS;
}

function clearPendingRedirectFlag(): void {
  try {
    localStorage.removeItem(GOOGLE_DRIVE_PENDING_REDIRECT_KEY);
  } catch {
    // ignore
  }
  try {
    sessionStorage.removeItem(GOOGLE_DRIVE_PENDING_REDIRECT_KEY);
  } catch {
    // ignore
  }
}

let appInstance: FirebaseApp | null = null;
let authInstance: Auth | null = null;
let isSigningIn = false;
// In-memory OAuth access token cache only (never stored in localStorage/sessionStorage)
let cachedAccessToken: string | null = null;
let gisScriptPromise: Promise<boolean> | null = null;

function ensureFirebaseAuth(): Auth {
  if (!appInstance) {
    const existing = getApps();
    appInstance = existing.length > 0 ? existing[0] : initializeApp(firebaseConfig);
  }
  if (!authInstance) {
    authInstance = getAuth(appInstance);
  }
  return authInstance;
}

export function buildGoogleSheetsAuthProvider(): GoogleAuthProvider {
  const provider = new GoogleAuthProvider();
  SHEETS_SCOPES.forEach((scope) => provider.addScope(scope));
  // Always display the Google Account picker so the user confirms which Google Drive account to save to
  provider.setCustomParameters({ prompt: 'select_account' });
  return provider;
}

export function isEmbeddedAndroidWebView(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window as unknown as {
    NeuroMintReady?: { postMessage?: (msg: string) => void };
    NeuroMintExport?: { postMessage?: (msg: string) => void };
  };
  return Boolean(
    typeof w.NeuroMintReady?.postMessage === 'function' ||
      typeof w.NeuroMintExport?.postMessage === 'function'
  );
}

interface GisTokenClient {
  requestAccessToken: (overrideConfig?: { prompt?: string }) => void;
}

interface GisGlobal {
  google?: {
    accounts?: {
      oauth2?: {
        initTokenClient: (config: {
          client_id: string;
          scope: string;
          callback: (resp: { access_token?: string; error?: string }) => void;
          error_callback?: (err: { type?: string }) => void;
        }) => GisTokenClient;
      };
    };
  };
}

function loadGoogleIdentityServices(): Promise<boolean> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.resolve(false);
  }
  const win = window as unknown as GisGlobal;
  if (win.google?.accounts?.oauth2?.initTokenClient) {
    return Promise.resolve(true);
  }
  if (gisScriptPromise) return gisScriptPromise;

  gisScriptPromise = new Promise<boolean>((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://accounts.google.com/gsi/client"]'
    );
    if (existing) {
      existing.addEventListener('load', () => resolve(Boolean((window as unknown as GisGlobal).google?.accounts?.oauth2)), { once: true });
      existing.addEventListener('error', () => resolve(false), { once: true });
      window.setTimeout(() => resolve(Boolean((window as unknown as GisGlobal).google?.accounts?.oauth2)), 3500);
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve(Boolean((window as unknown as GisGlobal).google?.accounts?.oauth2));
    script.onerror = () => resolve(false);
    document.head.appendChild(script);
  });

  return gisScriptPromise;
}

async function requestTokenViaGis(): Promise<{ email: string | null; accessToken: string } | null> {
  const clientId = (firebaseConfig as { oAuthClientId?: string }).oAuthClientId;
  if (!clientId) return null;
  let oauth2 = (window as unknown as GisGlobal).google?.accounts?.oauth2;
  if (!oauth2?.initTokenClient) {
    const loaded = await loadGoogleIdentityServices();
    if (!loaded) return null;
    oauth2 = (window as unknown as GisGlobal).google?.accounts?.oauth2;
    if (!oauth2?.initTokenClient) return null;
  }

  return new Promise<{ email: string | null; accessToken: string } | null>((resolve, reject) => {
    let settled = false;
    const timeoutId = window.setTimeout(() => {
      if (!settled) {
        settled = true;
        resolve(null);
      }
    }, 60000);

    try {
      const client = oauth2.initTokenClient({
        client_id: clientId,
        scope: SHEETS_SCOPES.join(' '),
        callback: (resp) => {
          if (settled) return;
          settled = true;
          window.clearTimeout(timeoutId);
          if (resp?.access_token) {
            cachedAccessToken = resp.access_token;
            void fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
              headers: { Authorization: `Bearer ${resp.access_token}` },
            })
              .then((r) => (r.ok ? r.json() : null))
              .then((info: { email?: string } | null) => {
                resolve({ email: info?.email || null, accessToken: resp.access_token! });
              })
              .catch(() => {
                resolve({ email: null, accessToken: resp.access_token! });
              });
          } else if (resp?.error === 'access_denied') {
            reject(Object.assign(new Error('POPUP_CLOSED'), { code: 'auth/popup-closed-by-user' }));
          } else {
            resolve(null);
          }
        },
        error_callback: (err) => {
          if (settled) return;
          settled = true;
          window.clearTimeout(timeoutId);
          if (err?.type === 'popup_closed') {
            reject(Object.assign(new Error('POPUP_CLOSED'), { code: 'auth/popup-closed-by-user' }));
          } else {
            resolve(null);
          }
        },
      });
      client.requestAccessToken({ prompt: 'select_account' });
    } catch {
      if (!settled) {
        settled = true;
        window.clearTimeout(timeoutId);
        resolve(null);
      }
    }
  });
}

export function initGoogleSheetsAuth(
  onAuthChange: (state: { signedIn: boolean; email: string | null; hasToken: boolean }) => void
): () => void {
  // Preload Google Identity Services script eagerly so OAuth popup preserves user gesture if needed
  void loadGoogleIdentityServices();
  try {
    const auth = ensureFirebaseAuth();
    return onAuthStateChanged(auth, (user: User | null) => {
      if (user) {
        if (cachedAccessToken) {
          onAuthChange({ signedIn: true, email: user.email, hasToken: true });
        } else if (!isSigningIn) {
          cachedAccessToken = null;
          onAuthChange({ signedIn: true, email: user.email, hasToken: false });
        }
      } else {
        cachedAccessToken = null;
        onAuthChange({ signedIn: false, email: null, hasToken: false });
      }
    });
  } catch {
    onAuthChange({ signedIn: false, email: null, hasToken: false });
    return () => {};
  }
}

export function isLoopbackHostname(hostname: string): boolean {
  const h = hostname.toLowerCase();
  return h === 'localhost' || h === '127.0.0.1' || h === '[::1]';
}

/**
 * Builds the Chrome handoff URL for the Android APK's own embedded local server.
 * Rewrites `127.0.0.1` -> `localhost` (preserving the live port) so:
 * 1. Android Chrome loads the page directly from the phone's NeuroMint app (zero 404, zero external server dependency).
 * 2. `localhost` is a Secure Context in Chrome AND a permanently authorized domain in Firebase Auth for any port.
 */
export function buildGoogleDriveHandoffUrl(
  lang: LangCode,
  defaultCurrency: CurrencyCode,
  currentHref?: string
): string {
  const fallbackOrigin =
    typeof window !== 'undefined' && window.location?.href
      ? window.location.href
      : 'http://localhost:48921/';
  const parsed = new URL(currentHref || fallbackOrigin);
  if (parsed.hostname === '127.0.0.1' || parsed.hostname === '[::1]') {
    parsed.hostname = 'localhost';
  }
  parsed.pathname = '/';
  parsed.hash = '';
  parsed.search = '';
  parsed.searchParams.set('autostart', '1');
  parsed.searchParams.set('gdrive_template', '1');
  parsed.searchParams.set('lang', lang);
  parsed.searchParams.set('currency', defaultCurrency);
  return parsed.toString();
}

export interface GoogleSheetsSignInResult {
  email: string | null;
  accessToken: string;
  redirected?: boolean;
}

export async function signInForGoogleSheets(): Promise<GoogleSheetsSignInResult> {
  const onLoopback =
    typeof window !== 'undefined' && isLoopbackHostname(window.location.hostname || '');

  // On hosted HTTPS web origins (e.g. *.run.app / custom web domains), invoke GIS OAuth2 token client
  // first inside the user click gesture using the configured oAuthClientId.
  // On localhost (especially Android APK Chrome handoff http://localhost:48921), skip GIS first because
  // GCP oAuthClientId doesn't whitelist random localhost ports — Firebase Auth authorizes `localhost` on ANY port!
  const clientId = (firebaseConfig as { oAuthClientId?: string }).oAuthClientId;
  if (clientId && !onLoopback) {
    try {
      isSigningIn = true;
      const gisRes = await requestTokenViaGis();
      if (gisRes?.accessToken) {
        return gisRes;
      }
    } catch (gisErr) {
      const gisCode = (gisErr as { code?: string })?.code || '';
      if (gisCode === 'auth/popup-closed-by-user' || gisCode === 'auth/cancelled-popup-request') {
        throw gisErr;
      }
      // Non-cancel GIS failure -> fall through to Firebase Auth popup/redirect
    } finally {
      isSigningIn = false;
    }
  }

  // Primary on localhost (Android Chrome handoff & local dev) / secondary on hosted web:
  // Firebase GoogleAuthProvider popup -> redirect fallback
  const auth = ensureFirebaseAuth();
  const provider = buildGoogleSheetsAuthProvider();

  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('NO_ACCESS_TOKEN');
    }
    cachedAccessToken = credential.accessToken;
    return { email: result.user.email, accessToken: cachedAccessToken };
  } catch (err) {
    const code = (err as { code?: string })?.code || '';
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      throw err;
    }
    // Mobile browser popup blocked or internal popup failure -> redirect to Google Account Picker
    const isInIframe = typeof window !== 'undefined' && window.self !== window.top;
    if (
      !isInIframe &&
      (code === 'auth/popup-blocked' ||
        code === 'auth/internal-error' ||
        code === 'auth/operation-not-supported-in-this-environment')
    ) {
      setPendingRedirectFlag();
      await signInWithRedirect(auth, provider);
      return { email: null, accessToken: '', redirected: true };
    }
    throw err;
  } finally {
    isSigningIn = false;
  }
}

/**
 * Completes a pending Google OAuth redirect sign-in (used on mobile browsers where popups are blocked).
 * Returns the fresh OAuth access token if a redirect just finished.
 */
export async function completeGoogleSheetsRedirectSignIn(): Promise<{
  email: string | null;
  accessToken: string;
  shouldAutoCreateTemplate: boolean;
} | null> {
  const pendingFlag = consumePendingRedirectFlag();

  // Avoid initializing Firebase Auth eagerly unless a redirect was actually initiated
  if (!pendingFlag && !isEmbeddedAndroidWebView()) {
    return null;
  }

  try {
    const auth = ensureFirebaseAuth();
    const result = await getRedirectResult(auth);
    clearPendingRedirectFlag();
    if (!result) return null;
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) return null;
    cachedAccessToken = credential.accessToken;
    return {
      email: result.user.email,
      accessToken: cachedAccessToken,
      shouldAutoCreateTemplate: pendingFlag,
    };
  } catch {
    clearPendingRedirectFlag();
    return null;
  }
}

export async function signOutGoogleSheets(): Promise<void> {
  try {
    const auth = ensureFirebaseAuth();
    await auth.signOut();
  } finally {
    cachedAccessToken = null;
  }
}

export function getCachedSheetsToken(): string | null {
  return cachedAccessToken;
}

function toGridRow(cells: Array<string | number>, styleKind: 'header' | 'hint' | 'normal' = 'normal') {
  return {
    values: cells.map((val) => {
      const userEnteredValue =
        typeof val === 'number' ? { numberValue: val } : { stringValue: String(val) };
      if (styleKind === 'header') {
        return {
          userEnteredValue,
          userEnteredFormat: {
            backgroundColor: { red: 0.08, green: 0.14, blue: 0.25 },
            textFormat: {
              bold: true,
              foregroundColor: { red: 1, green: 1, blue: 1 },
              fontSize: 10,
            },
            horizontalAlignment: 'LEFT',
          },
        };
      }
      if (styleKind === 'hint') {
        return {
          userEnteredValue,
          userEnteredFormat: {
            backgroundColor: { red: 0.93, green: 0.96, blue: 0.99 },
            textFormat: {
              italic: true,
              foregroundColor: { red: 0.34, green: 0.42, blue: 0.54 },
              fontSize: 9,
            },
            horizontalAlignment: 'LEFT',
          },
        };
      }
      return { userEnteredValue };
    }),
  };
}

export interface CreatedGoogleSheetResult {
  spreadsheetId: string;
  spreadsheetUrl: string;
  title: string;
  savedToDrive: boolean;
  deliveryMode?: 'drive_direct';
  fileName?: string;
}

export function buildDriveMultipartSheetUploadBody(
  title: string,
  xlsxBytes: Uint8Array,
  boundary = 'neuromint_drive_sheet_boundary',
  targetMimeType: string = GOOGLE_SHEET_MIME
): { contentType: string; body: Uint8Array } {
  const encoder = new TextEncoder();
  const metadataJson = JSON.stringify({
    name: title,
    mimeType: targetMimeType,
  });

  const headPart = encoder.encode(
    `--${boundary}\r\n` +
      `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
      `${metadataJson}\r\n` +
      `--${boundary}\r\n` +
      `Content-Type: ${XLSX_MIME}\r\n\r\n`
  );
  const tailPart = encoder.encode(`\r\n--${boundary}--`);

  const body = new Uint8Array(headPart.length + xlsxBytes.length + tailPart.length);
  body.set(headPart, 0);
  body.set(xlsxBytes, headPart.length);
  body.set(tailPart, headPart.length + xlsxBytes.length);

  return {
    contentType: `multipart/related; boundary=${boundary}`,
    body,
  };
}

export function resolveGoogleSheetOpenUrl(
  spreadsheetId: string,
  webViewLink?: string,
  isRawExcel = false
): string {
  if (isRawExcel) {
    if (webViewLink && /^https:\/\/(drive|docs)\.google\.com\//i.test(webViewLink)) {
      return webViewLink;
    }
    return `https://drive.google.com/file/d/${encodeURIComponent(spreadsheetId)}/view`;
  }
  if (webViewLink && /^https:\/\/docs\.google\.com\/spreadsheets\//i.test(webViewLink)) {
    return webViewLink;
  }
  return `https://docs.google.com/spreadsheets/d/${encodeURIComponent(spreadsheetId)}/edit`;
}

export function tryOpenNativeExternalUrl(url: string): boolean {
  if (typeof window === 'undefined') return false;
  const w = window as unknown as {
    NeuroMintOpenUrl?: { postMessage?: (u: string) => void };
  };
  if (typeof w.NeuroMintOpenUrl?.postMessage === 'function') {
    w.NeuroMintOpenUrl.postMessage(url);
    return true;
  }
  return false;
}

export type NativeSheetsOpenOutcome = 'sheets' | 'drive' | 'viewer' | 'none';

const pendingNativeSheetsResolvers = new Map<string, (outcome: NativeSheetsOpenOutcome) => void>();

export function isNativeGoogleSheetsOpenAvailable(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window as unknown as {
    NeuroMintOpenInSheets?: { postMessage?: (msg: string) => void };
  };
  return typeof w.NeuroMintOpenInSheets?.postMessage === 'function';
}

export function tryOpenNativeGoogleSheets(
  buffer: ArrayBuffer,
  fileName: string,
  timeoutMs = 12000
): Promise<NativeSheetsOpenOutcome> {
  if (typeof window === 'undefined') return Promise.resolve('none');
  const w = window as unknown as {
    NeuroMintOpenInSheets?: { postMessage?: (msg: string) => void };
    __nmSheetsOpenDone?: (reqId: string, outcome: string) => void;
  };
  if (typeof w.NeuroMintOpenInSheets?.postMessage !== 'function') {
    return Promise.resolve('none');
  }

  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  const base64 = btoa(binary);
  const reqId = `nm_sheets_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

  w.__nmSheetsOpenDone = (doneId: string, rawOutcome: string) => {
    const normalized: NativeSheetsOpenOutcome =
      rawOutcome === 'sheets' || rawOutcome === 'drive' || rawOutcome === 'viewer'
        ? rawOutcome
        : 'none';
    const resolver = pendingNativeSheetsResolvers.get(doneId);
    if (resolver) {
      pendingNativeSheetsResolvers.delete(doneId);
      resolver(normalized);
    }
  };

  return new Promise<NativeSheetsOpenOutcome>((resolve) => {
    const timer = window.setTimeout(() => {
      if (pendingNativeSheetsResolvers.has(reqId)) {
        pendingNativeSheetsResolvers.delete(reqId);
        resolve('none');
      }
    }, timeoutMs);

    pendingNativeSheetsResolvers.set(reqId, (outcome) => {
      window.clearTimeout(timer);
      resolve(outcome);
    });

    try {
      w.NeuroMintOpenInSheets!.postMessage!(
        JSON.stringify({
          reqId,
          fileName,
          content: base64,
        })
      );
    } catch {
      window.clearTimeout(timer);
      pendingNativeSheetsResolvers.delete(reqId);
      resolve('none');
    }
  });
}

export function isNativeShareAvailable(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window as unknown as {
    NeuroMintShareFile?: { postMessage?: (msg: string) => void };
  };
  return typeof w.NeuroMintShareFile?.postMessage === 'function';
}

export function tryShareNativeExcelFile(
  buffer: ArrayBuffer,
  fileName: string,
  subject: string
): boolean {
  if (typeof window === 'undefined') return false;
  const w = window as unknown as {
    NeuroMintShareFile?: { postMessage?: (msg: string) => void };
  };
  if (typeof w.NeuroMintShareFile?.postMessage !== 'function') return false;

  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  const base64 = btoa(binary);
  w.NeuroMintShareFile.postMessage(
    JSON.stringify({
      fileName,
      mimeType: XLSX_MIME,
      subject,
      content: base64,
    })
  );
  return true;
}

export function openExternalUrlInNewTab(url: string): boolean {
  if (tryOpenNativeExternalUrl(url)) return true;
  if (typeof document === 'undefined') return false;
  try {
    const link = document.createElement('a');
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    link.remove();
    return true;
  } catch {
    return false;
  }
}

/**
 * Pure payload builder for Google Sheets API v4:
 * creates a styled NeuroMint template with frozen headers, Row 2 format hints,
 * 3 clear example rows (Rows 3-5), and a Guide tab.
 */
export function buildGoogleSheetsTemplatePayload(
  title: string,
  lang: LangCode,
  defaultCurrency: CurrencyCode,
  now = new Date()
) {
  const template = buildExcelTemplateRows(lang, defaultCurrency, now);
  return {
    properties: { title },
    sheets: [
      {
        properties: {
          sheetId: 0,
          title: template.mainSheetName,
          gridProperties: {
            rowCount: 250,
            columnCount: 8,
            frozenRowCount: 2,
          },
        },
        data: [
          {
            startRow: 0,
            startColumn: 0,
            rowData: [
              toGridRow(template.headers, 'header'),
              toGridRow(template.formatHintRow, 'hint'),
              ...template.sampleRows.map((row) => toGridRow(row, 'normal')),
            ],
          },
        ],
      },
      {
        properties: {
          sheetId: 1,
          title: template.guideSheetName,
          gridProperties: {
            rowCount: 30,
            columnCount: 2,
          },
        },
        data: [
          {
            startRow: 0,
            startColumn: 0,
            rowData: template.guideRows.map((row, idx) =>
              toGridRow(row, idx === 0 ? 'header' : 'normal')
            ),
          },
        ],
      },
    ],
  };
}

export function buildTemplateFormattingAndValidationRequests(
  mainSheetId: number,
  guideSheetId: number | undefined,
  lang: LangCode,
  defaultCurrency: CurrencyCode
): unknown[] {
  const template = buildExcelTemplateRows(lang, defaultCurrency);
  const { types, categories, currencies } = template.validationLists;

  const requests: unknown[] = [
    {
      updateSheetProperties: {
        properties: { sheetId: mainSheetId, gridProperties: { frozenRowCount: 2 } },
        fields: 'gridProperties.frozenRowCount',
      },
    },
    // Style header Row 1
    {
      repeatCell: {
        range: {
          sheetId: mainSheetId,
          startRowIndex: 0,
          endRowIndex: 1,
          startColumnIndex: 0,
          endColumnIndex: 6,
        },
        cell: {
          userEnteredFormat: {
            backgroundColor: { red: 0.08, green: 0.14, blue: 0.25 },
            textFormat: {
              bold: true,
              foregroundColor: { red: 1, green: 1, blue: 1 },
              fontSize: 10,
            },
          },
        },
        fields: 'userEnteredFormat(backgroundColor,textFormat)',
      },
    },
    // Style hint Row 2
    {
      repeatCell: {
        range: {
          sheetId: mainSheetId,
          startRowIndex: 1,
          endRowIndex: 2,
          startColumnIndex: 0,
          endColumnIndex: 6,
        },
        cell: {
          userEnteredFormat: {
            backgroundColor: { red: 0.93, green: 0.96, blue: 0.99 },
            textFormat: {
              italic: true,
              foregroundColor: { red: 0.34, green: 0.42, blue: 0.54 },
              fontSize: 9,
            },
          },
        },
        fields: 'userEnteredFormat(backgroundColor,textFormat)',
      },
    },
    // Date format on Column A (rows 3..200)
    {
      repeatCell: {
        range: {
          sheetId: mainSheetId,
          startRowIndex: 2,
          endRowIndex: 200,
          startColumnIndex: 0,
          endColumnIndex: 1,
        },
        cell: {
          userEnteredFormat: {
            numberFormat: { type: 'DATE', pattern: 'yyyy-mm-dd' },
          },
        },
        fields: 'userEnteredFormat.numberFormat',
      },
    },
    // Number format on Column D (Amount, rows 3..200)
    {
      repeatCell: {
        range: {
          sheetId: mainSheetId,
          startRowIndex: 2,
          endRowIndex: 200,
          startColumnIndex: 3,
          endColumnIndex: 4,
        },
        cell: {
          userEnteredFormat: {
            numberFormat: { type: 'NUMBER', pattern: '#,##0.##' },
          },
        },
        fields: 'userEnteredFormat.numberFormat',
      },
    },
    // Dropdown validation: Type (Column B, rows 3..200)
    {
      setDataValidation: {
        range: {
          sheetId: mainSheetId,
          startRowIndex: 2,
          endRowIndex: 200,
          startColumnIndex: 1,
          endColumnIndex: 2,
        },
        rule: {
          condition: {
            type: 'ONE_OF_LIST',
            values: types.map((v) => ({ userEnteredValue: v })),
          },
          showCustomUi: true,
          strict: false,
        },
      },
    },
    // Dropdown validation: Category (Column C, rows 3..200)
    {
      setDataValidation: {
        range: {
          sheetId: mainSheetId,
          startRowIndex: 2,
          endRowIndex: 200,
          startColumnIndex: 2,
          endColumnIndex: 3,
        },
        rule: {
          condition: {
            type: 'ONE_OF_LIST',
            values: categories.map((v) => ({ userEnteredValue: v })),
          },
          showCustomUi: true,
          strict: false,
        },
      },
    },
    // Dropdown validation: Currency (Column E, rows 3..200)
    {
      setDataValidation: {
        range: {
          sheetId: mainSheetId,
          startRowIndex: 2,
          endRowIndex: 200,
          startColumnIndex: 4,
          endColumnIndex: 5,
        },
        rule: {
          condition: {
            type: 'ONE_OF_LIST',
            values: currencies.map((v) => ({ userEnteredValue: v })),
          },
          showCustomUi: true,
          strict: false,
        },
      },
    },
    {
      autoResizeDimensions: {
        dimensions: { sheetId: mainSheetId, dimension: 'COLUMNS', startIndex: 0, endIndex: 6 },
      },
    },
  ];

  if (typeof guideSheetId === 'number') {
    requests.push({
      autoResizeDimensions: {
        dimensions: { sheetId: guideSheetId, dimension: 'COLUMNS', startIndex: 0, endIndex: 1 },
      },
    });
  }

  return requests;
}

async function applyTemplatePolishBestEffort(
  spreadsheetId: string,
  token: string,
  lang: LangCode,
  defaultCurrency: CurrencyCode
): Promise<void> {
  try {
    const metaRes = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}?fields=sheets.properties`,
      {
        headers: { Authorization: `Bearer ${token}` },
      }
    );
    if (!metaRes.ok) return;
    const meta = (await metaRes.json()) as {
      sheets?: Array<{ properties?: { sheetId?: number } }>;
    };
    const mainSheetId = meta.sheets?.[0]?.properties?.sheetId ?? 0;
    const guideSheetId = meta.sheets?.[1]?.properties?.sheetId;
    const requests = buildTemplateFormattingAndValidationRequests(
      mainSheetId,
      guideSheetId,
      lang,
      defaultCurrency
    );

    await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}:batchUpdate`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ requests }),
      }
    );
  } catch {
    // Non-fatal formatting polish
  }
}

async function createViaSheetsApiPrimary(
  token: string,
  title: string,
  lang: LangCode,
  defaultCurrency: CurrencyCode,
  now: Date
): Promise<CreatedGoogleSheetResult> {
  const payload = buildGoogleSheetsTemplatePayload(title, lang, defaultCurrency, now);

  const res = await fetch('https://sheets.googleapis.com/v4/spreadsheets', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  if (res.status === 401) {
    cachedAccessToken = null;
    throw new Error('AUTH_EXPIRED');
  }
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`SHEETS_API_ERROR:${res.status}:${errText}`);
  }

  const data = (await res.json()) as {
    spreadsheetId?: string;
    spreadsheetUrl?: string;
  };
  if (!data.spreadsheetId) {
    throw new Error('INVALID_SHEETS_RESPONSE');
  }

  // Wait briefly for dropdown validations & column sizing so the sheet opens fully styled
  await applyTemplatePolishBestEffort(data.spreadsheetId, token, lang, defaultCurrency);

  return {
    spreadsheetId: data.spreadsheetId,
    spreadsheetUrl: resolveGoogleSheetOpenUrl(data.spreadsheetId, data.spreadsheetUrl),
    title,
    savedToDrive: true,
    deliveryMode: 'drive_direct',
  };
}

/**
 * Creates a clean, fillable NeuroMint template directly on the user's Google Drive:
 * - Primary: Google Sheets v4 API (frozen headers, Row 2 format hints, native dropdowns, Guide tab)
 * - Secondary fallback: Google Drive multipart .xlsx upload converted to Google Sheet
 */
export async function createGoogleSheetsTemplate(
  lang: LangCode,
  defaultCurrency: CurrencyCode,
  now = new Date()
): Promise<CreatedGoogleSheetResult> {
  let token = cachedAccessToken;
  if (!token) {
    const authRes = await signInForGoogleSheets();
    token = authRes.accessToken;
  }

  const title = pickLang(
    lang,
    'NeuroMint — Fillable Budget Template',
    'NeuroMint — Шаблон таблицы операций',
    'NeuroMint — Шаблон таблиці операцій'
  );

  // 1. Primary path: Native Google Sheets API v4 (guarantees styled headers, format hints & dropdowns)
  try {
    return await createViaSheetsApiPrimary(token, title, lang, defaultCurrency, now);
  } catch (err) {
    if ((err as { message?: string })?.message === 'AUTH_EXPIRED') {
      throw err;
    }
    // Fall through to Drive multipart upload fallback
  }

  // 2. Secondary path: Upload the .xlsx template to Google Drive & convert to Google Sheet
  const { buffer, fileName } = buildExcelTemplateBuffer(lang, defaultCurrency, now);
  const xlsxBytes = new Uint8Array(buffer);

  const uploadToDrive = async (
    uploadTitle: string,
    targetMime: string
  ): Promise<{ id: string; name?: string; webViewLink?: string }> => {
    const multipart = buildDriveMultipartSheetUploadBody(
      uploadTitle,
      xlsxBytes,
      'neuromint_drive_sheet_boundary',
      targetMime
    );
    const uploadBlob = new Blob(
      [
        multipart.body.buffer.slice(
          multipart.body.byteOffset,
          multipart.body.byteOffset + multipart.body.byteLength
        ) as ArrayBuffer,
      ],
      { type: multipart.contentType }
    );
    const driveRes = await fetch(GOOGLE_DRIVE_UPLOAD_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': multipart.contentType,
      },
      body: uploadBlob,
    });

    if (driveRes.status === 401) {
      cachedAccessToken = null;
      throw new Error('AUTH_EXPIRED');
    }
    if (driveRes.status === 403) {
      const errText = await driveRes.text().catch(() => '');
      throw new Error(`API_FORBIDDEN:${errText}`);
    }
    if (!driveRes.ok) {
      const errText = await driveRes.text().catch(() => '');
      throw new Error(`DRIVE_API_ERROR:${driveRes.status}:${errText}`);
    }

    const fileData = (await driveRes.json()) as {
      id?: string;
      name?: string;
      webViewLink?: string;
    };
    if (!fileData.id) {
      throw new Error('INVALID_DRIVE_RESPONSE');
    }
    return { id: fileData.id, name: fileData.name, webViewLink: fileData.webViewLink };
  };

  try {
    const fileData = await uploadToDrive(title, GOOGLE_SHEET_MIME);
    await applyTemplatePolishBestEffort(fileData.id, token, lang, defaultCurrency);
    return {
      spreadsheetId: fileData.id,
      spreadsheetUrl: resolveGoogleSheetOpenUrl(fileData.id, fileData.webViewLink, false),
      title: fileData.name || title,
      savedToDrive: true,
      deliveryMode: 'drive_direct',
    };
  } catch (err) {
    if ((err as { message?: string })?.message === 'AUTH_EXPIRED') {
      throw err;
    }
    // 3. Tertiary path: Save raw .xlsx file directly to Google Drive (works even if Sheets conversion is unavailable)
    const rawFile = await uploadToDrive(fileName, XLSX_MIME);
    return {
      spreadsheetId: rawFile.id,
      spreadsheetUrl: resolveGoogleSheetOpenUrl(rawFile.id, rawFile.webViewLink, true),
      title: rawFile.name || fileName,
      fileName,
      savedToDrive: true,
      deliveryMode: 'drive_direct',
    };
  }
}

/**
 * Pure payload builder for Google Sheets API v4 (Utilities tab — 5 defined columns):
 * Date | Service | Amount | Currency | Meter / Note + Guide sheet.
 */
export function buildUtilitiesGoogleSheetsTemplatePayload(
  title: string,
  lang: LangCode,
  defaultCurrency: CurrencyCode,
  now = new Date()
) {
  const template = buildUtilitiesTemplateRows(lang, defaultCurrency, now);
  return {
    properties: { title },
    sheets: [
      {
        properties: {
          sheetId: 0,
          title: template.mainSheetName,
          gridProperties: {
            rowCount: 250,
            columnCount: 5,
            frozenRowCount: 2,
          },
        },
        data: [
          {
            startRow: 0,
            startColumn: 0,
            rowData: [
              toGridRow(template.headers, 'header'),
              toGridRow(template.formatHintRow, 'hint'),
              ...template.sampleRows.map((row) => toGridRow(row, 'normal')),
            ],
          },
        ],
      },
      {
        properties: {
          sheetId: 1,
          title: template.guideSheetName,
          gridProperties: {
            rowCount: 24,
            columnCount: 2,
          },
        },
        data: [
          {
            startRow: 0,
            startColumn: 0,
            rowData: template.guideRows.map((row, idx) =>
              toGridRow(row, idx === 0 ? 'header' : 'normal')
            ),
          },
        ],
      },
    ],
  };
}

export function buildUtilitiesTemplateFormattingRequests(
  mainSheetId: number,
  guideSheetId: number | undefined,
  lang: LangCode,
  defaultCurrency: CurrencyCode
): unknown[] {
  const template = buildUtilitiesTemplateRows(lang, defaultCurrency);
  const requests: unknown[] = [
    {
      updateSheetProperties: {
        properties: { sheetId: mainSheetId, gridProperties: { frozenRowCount: 2 } },
        fields: 'gridProperties.frozenRowCount',
      },
    },
    // Styled cyan-slate header Row 1
    {
      repeatCell: {
        range: {
          sheetId: mainSheetId,
          startRowIndex: 0,
          endRowIndex: 1,
          startColumnIndex: 0,
          endColumnIndex: 4,
        },
        cell: {
          userEnteredFormat: {
            backgroundColor: { red: 0.05, green: 0.21, blue: 0.29 },
            textFormat: {
              bold: true,
              foregroundColor: { red: 1, green: 1, blue: 1 },
              fontSize: 10,
            },
          },
        },
        fields: 'userEnteredFormat(backgroundColor,textFormat)',
      },
    },
    // Subtle cyan hint Row 2
    {
      repeatCell: {
        range: {
          sheetId: mainSheetId,
          startRowIndex: 1,
          endRowIndex: 2,
          startColumnIndex: 0,
          endColumnIndex: 4,
        },
        cell: {
          userEnteredFormat: {
            backgroundColor: { red: 0.91, green: 0.97, blue: 0.99 },
            textFormat: {
              italic: true,
              foregroundColor: { red: 0.24, green: 0.42, blue: 0.5 },
              fontSize: 9,
            },
          },
        },
        fields: 'userEnteredFormat(backgroundColor,textFormat)',
      },
    },
    // Date format on Column A (rows 3..200)
    {
      repeatCell: {
        range: {
          sheetId: mainSheetId,
          startRowIndex: 2,
          endRowIndex: 200,
          startColumnIndex: 0,
          endColumnIndex: 1,
        },
        cell: {
          userEnteredFormat: {
            numberFormat: { type: 'DATE', pattern: 'yyyy-mm-dd' },
          },
        },
        fields: 'userEnteredFormat.numberFormat',
      },
    },
    // Number format on Column C (Amount, rows 3..200)
    {
      repeatCell: {
        range: {
          sheetId: mainSheetId,
          startRowIndex: 2,
          endRowIndex: 200,
          startColumnIndex: 2,
          endColumnIndex: 3,
        },
        cell: {
          userEnteredFormat: {
            numberFormat: { type: 'NUMBER', pattern: '#,##0.##' },
          },
        },
        fields: 'userEnteredFormat.numberFormat',
      },
    },
    // Currency dropdown validation on Column D (rows 3..200)
    {
      setDataValidation: {
        range: {
          sheetId: mainSheetId,
          startRowIndex: 2,
          endRowIndex: 200,
          startColumnIndex: 3,
          endColumnIndex: 4,
        },
        rule: {
          condition: {
            type: 'ONE_OF_LIST',
            values: template.currencies.map((v) => ({ userEnteredValue: v })),
          },
          showCustomUi: true,
          strict: false,
        },
      },
    },
    {
      autoResizeDimensions: {
        dimensions: { sheetId: mainSheetId, dimension: 'COLUMNS', startIndex: 0, endIndex: 4 },
      },
    },
  ];

  if (typeof guideSheetId === 'number') {
    requests.push({
      autoResizeDimensions: {
        dimensions: { sheetId: guideSheetId, dimension: 'COLUMNS', startIndex: 0, endIndex: 1 },
      },
    });
  }

  return requests;
}

async function applyUtilitiesTemplatePolishBestEffort(
  spreadsheetId: string,
  token: string,
  lang: LangCode,
  defaultCurrency: CurrencyCode
): Promise<void> {
  try {
    const metaRes = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}?fields=sheets.properties`,
      {
        headers: { Authorization: `Bearer ${token}` },
      }
    );
    if (!metaRes.ok) return;
    const meta = (await metaRes.json()) as {
      sheets?: Array<{ properties?: { sheetId?: number } }>;
    };
    const mainSheetId = meta.sheets?.[0]?.properties?.sheetId ?? 0;
    const guideSheetId = meta.sheets?.[1]?.properties?.sheetId;
    const requests = buildUtilitiesTemplateFormattingRequests(
      mainSheetId,
      guideSheetId,
      lang,
      defaultCurrency
    );

    await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}:batchUpdate`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ requests }),
      }
    );
  } catch {
    // Non-fatal formatting polish
  }
}

/**
 * Creates a clean, fillable NeuroMint Utilities template directly on the user's Google Drive:
 * - Primary: Google Sheets v4 API (frozen headers, Row 2 format hints, currency dropdown, Guide tab)
 * - Secondary fallback: Google Drive multipart .xlsx upload converted to Google Sheet
 * - Tertiary fallback: raw .xlsx saved to Google Drive
 */
export async function createUtilitiesGoogleSheetsTemplate(
  lang: LangCode,
  defaultCurrency: CurrencyCode,
  now = new Date()
): Promise<CreatedGoogleSheetResult> {
  let token = cachedAccessToken;
  if (!token) {
    const authRes = await signInForGoogleSheets();
    token = authRes.accessToken;
  }

  const title = pickLang(
    lang,
    'NeuroMint — Utilities Template',
    'NeuroMint — Шаблон коммуналки',
    'NeuroMint — Шаблон комуналки'
  );

  // 1. Primary path: Native Google Sheets API v4
  try {
    const payload = buildUtilitiesGoogleSheetsTemplatePayload(title, lang, defaultCurrency, now);
    const res = await fetch('https://sheets.googleapis.com/v4/spreadsheets', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
    if (res.status === 401) {
      cachedAccessToken = null;
      throw new Error('AUTH_EXPIRED');
    }
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`SHEETS_API_ERROR:${res.status}:${errText}`);
    }
    const data = (await res.json()) as {
      spreadsheetId?: string;
      spreadsheetUrl?: string;
    };
    if (!data.spreadsheetId) {
      throw new Error('INVALID_SHEETS_RESPONSE');
    }
    await applyUtilitiesTemplatePolishBestEffort(data.spreadsheetId, token, lang, defaultCurrency);
    return {
      spreadsheetId: data.spreadsheetId,
      spreadsheetUrl: resolveGoogleSheetOpenUrl(data.spreadsheetId, data.spreadsheetUrl),
      title,
      savedToDrive: true,
      deliveryMode: 'drive_direct',
    };
  } catch (err) {
    if ((err as { message?: string })?.message === 'AUTH_EXPIRED') {
      throw err;
    }
  }

  // 2. Secondary path: Upload .xlsx template to Google Drive & convert to Google Sheet
  const { buffer, fileName } = buildUtilitiesTemplateBuffer(lang, defaultCurrency, now);
  const xlsxBytes = new Uint8Array(buffer);

  const uploadToDrive = async (
    uploadTitle: string,
    targetMime: string
  ): Promise<{ id: string; name?: string; webViewLink?: string }> => {
    const multipart = buildDriveMultipartSheetUploadBody(
      uploadTitle,
      xlsxBytes,
      'neuromint_util_sheet_boundary',
      targetMime
    );
    const uploadBlob = new Blob(
      [
        multipart.body.buffer.slice(
          multipart.body.byteOffset,
          multipart.body.byteOffset + multipart.body.byteLength
        ) as ArrayBuffer,
      ],
      { type: multipart.contentType }
    );
    const driveRes = await fetch(GOOGLE_DRIVE_UPLOAD_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': multipart.contentType,
      },
      body: uploadBlob,
    });

    if (driveRes.status === 401) {
      cachedAccessToken = null;
      throw new Error('AUTH_EXPIRED');
    }
    if (driveRes.status === 403) {
      const errText = await driveRes.text().catch(() => '');
      throw new Error(`API_FORBIDDEN:${errText}`);
    }
    if (!driveRes.ok) {
      const errText = await driveRes.text().catch(() => '');
      throw new Error(`DRIVE_API_ERROR:${driveRes.status}:${errText}`);
    }

    const fileData = (await driveRes.json()) as {
      id?: string;
      name?: string;
      webViewLink?: string;
    };
    if (!fileData.id) {
      throw new Error('INVALID_DRIVE_RESPONSE');
    }
    return { id: fileData.id, name: fileData.name, webViewLink: fileData.webViewLink };
  };

  try {
    const fileData = await uploadToDrive(title, GOOGLE_SHEET_MIME);
    await applyUtilitiesTemplatePolishBestEffort(fileData.id, token, lang, defaultCurrency);
    return {
      spreadsheetId: fileData.id,
      spreadsheetUrl: resolveGoogleSheetOpenUrl(fileData.id, fileData.webViewLink, false),
      title: fileData.name || title,
      savedToDrive: true,
      deliveryMode: 'drive_direct',
    };
  } catch (err) {
    if ((err as { message?: string })?.message === 'AUTH_EXPIRED') {
      throw err;
    }
    const rawFile = await uploadToDrive(fileName, XLSX_MIME);
    return {
      spreadsheetId: rawFile.id,
      spreadsheetUrl: resolveGoogleSheetOpenUrl(rawFile.id, rawFile.webViewLink, true),
      title: rawFile.name || fileName,
      fileName,
      savedToDrive: true,
      deliveryMode: 'drive_direct',
    };
  }
}


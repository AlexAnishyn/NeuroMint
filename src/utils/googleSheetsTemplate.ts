import { getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  type Auth,
  type User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import { pickLang } from '../data/constants';
import type { CurrencyCode, LangCode } from '../types';
import { buildExcelTemplateBuffer, buildExcelTemplateRows } from './excelTemplate';

export const SHEETS_SCOPES = [
  'https://www.googleapis.com/auth/spreadsheets',
  'https://www.googleapis.com/auth/drive.file',
] as const;

export const GOOGLE_DRIVE_UPLOAD_URL =
  'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink';
export const GOOGLE_SHEET_MIME = 'application/vnd.google-apps.spreadsheet';
export const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

let appInstance: FirebaseApp | null = null;
let authInstance: Auth | null = null;
let isSigningIn = false;
// In-memory OAuth access token cache only (never stored in localStorage/sessionStorage)
let cachedAccessToken: string | null = null;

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

export function initGoogleSheetsAuth(
  onAuthChange: (state: { signedIn: boolean; email: string | null; hasToken: boolean }) => void
): () => void {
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

export async function signInForGoogleSheets(): Promise<{ email: string | null; accessToken: string }> {
  const auth = ensureFirebaseAuth();
  const provider = new GoogleAuthProvider();
  SHEETS_SCOPES.forEach((scope) => provider.addScope(scope));

  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('NO_ACCESS_TOKEN');
    }
    cachedAccessToken = credential.accessToken;
    return { email: result.user.email, accessToken: cachedAccessToken };
  } finally {
    isSigningIn = false;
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

function toGridRow(cells: Array<string | number>, isHeader = false) {
  return {
    values: cells.map((val) => {
      const userEnteredValue =
        typeof val === 'number' ? { numberValue: val } : { stringValue: String(val) };
      if (isHeader) {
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
      return { userEnteredValue };
    }),
  };
}

export interface CreatedGoogleSheetResult {
  spreadsheetId: string;
  spreadsheetUrl: string;
  title: string;
  savedToDrive: boolean;
}

export function buildDriveMultipartSheetUploadBody(
  title: string,
  xlsxBytes: Uint8Array,
  boundary = 'neuromint_drive_sheet_boundary'
): { contentType: string; body: Uint8Array } {
  const encoder = new TextEncoder();
  const metadataJson = JSON.stringify({
    name: title,
    mimeType: GOOGLE_SHEET_MIME,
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

export function resolveGoogleSheetOpenUrl(spreadsheetId: string, webViewLink?: string): string {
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

async function applyHeaderFormattingBestEffort(spreadsheetId: string, token: string): Promise<void> {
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

    const requests: unknown[] = [
      {
        updateSheetProperties: {
          properties: { sheetId: mainSheetId, gridProperties: { frozenRowCount: 1 } },
          fields: 'gridProperties.frozenRowCount',
        },
      },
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

async function createViaSheetsApiFallback(
  token: string,
  title: string,
  lang: LangCode,
  defaultCurrency: CurrencyCode,
  now: Date
): Promise<CreatedGoogleSheetResult> {
  const template = buildExcelTemplateRows(lang, defaultCurrency, now);
  const payload = {
    properties: { title },
    sheets: [
      {
        properties: {
          sheetId: 0,
          title: template.mainSheetName,
          gridProperties: { frozenRowCount: 1 },
        },
        data: [
          {
            startRow: 0,
            startColumn: 0,
            rowData: [
              toGridRow(template.headers, true),
              ...template.sampleRows.map((row) => toGridRow(row, false)),
            ],
          },
        ],
      },
      {
        properties: {
          sheetId: 1,
          title: template.guideSheetName,
        },
        data: [
          {
            startRow: 0,
            startColumn: 0,
            rowData: template.guideRows.map((row, idx) => toGridRow(row, idx === 0)),
          },
        ],
      },
    ],
  };

  const res = await fetch('https://sheets.googleapis.com/v4/spreadsheets', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  if (res.status === 401 || res.status === 403) {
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

  void applyHeaderFormattingBestEffort(data.spreadsheetId, token);

  return {
    spreadsheetId: data.spreadsheetId,
    spreadsheetUrl: resolveGoogleSheetOpenUrl(data.spreadsheetId, data.spreadsheetUrl),
    title,
    savedToDrive: true,
  };
}

/**
 * Uploads the NeuroMint .xlsx template directly to the user's Google Drive and converts it
 * into a native Google Sheet (with Sheets API fallback), returning its direct edit URL.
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
    'NeuroMint — Budget Template',
    'NeuroMint — Образец таблицы операций',
    'NeuroMint — Зразок таблиці операцій'
  );

  // Primary path: upload the exact .xlsx sample directly to Google Drive as a native Google Sheet
  const { buffer } = buildExcelTemplateBuffer(lang, defaultCurrency, now);
  const multipart = buildDriveMultipartSheetUploadBody(title, new Uint8Array(buffer));
  const uploadBlob = new Blob(
    [
      multipart.body.buffer.slice(
        multipart.body.byteOffset,
        multipart.body.byteOffset + multipart.body.byteLength
      ) as ArrayBuffer,
    ],
    { type: multipart.contentType }
  );

  try {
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

    if (driveRes.ok) {
      const fileData = (await driveRes.json()) as {
        id?: string;
        name?: string;
        webViewLink?: string;
      };
      if (fileData.id) {
        void applyHeaderFormattingBestEffort(fileData.id, token);
        return {
          spreadsheetId: fileData.id,
          spreadsheetUrl: resolveGoogleSheetOpenUrl(fileData.id, fileData.webViewLink),
          title: fileData.name || title,
          savedToDrive: true,
        };
      }
    }
  } catch (err) {
    if ((err as { message?: string })?.message === 'AUTH_EXPIRED') {
      throw err;
    }
    // Fall through to Sheets v4 API fallback if Drive API is disabled or returned 403/network error
  }

  // Fallback path: direct Google Sheets v4 API creation (also saved in user's Google Drive)
  return createViaSheetsApiFallback(token, title, lang, defaultCurrency, now);
}


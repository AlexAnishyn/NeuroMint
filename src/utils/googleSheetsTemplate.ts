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
import { buildExcelTemplateRows } from './excelTemplate';

export const SHEETS_SCOPES = ['https://www.googleapis.com/auth/spreadsheets'] as const;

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
}

/**
 * Creates a ready-to-fill NeuroMint sample spreadsheet directly in the user's Google Sheets
 * using the Google Sheets v4 API and returns its direct URL to open in Google Sheets.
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

  const template = buildExcelTemplateRows(lang, defaultCurrency, now);
  const title = pickLang(
    lang,
    'NeuroMint — Budget Template',
    'NeuroMint — Образец таблицы операций',
    'NeuroMint — Зразок таблиці операцій'
  );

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
  if (!data.spreadsheetId || !data.spreadsheetUrl) {
    throw new Error('INVALID_SHEETS_RESPONSE');
  }

  // Auto-resize columns cleanly (non-fatal best effort)
  void fetch(`https://sheets.googleapis.com/v4/spreadsheets/${data.spreadsheetId}:batchUpdate`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      requests: [
        {
          autoResizeDimensions: {
            dimensions: { sheetId: 0, dimension: 'COLUMNS', startIndex: 0, endIndex: 6 },
          },
        },
        {
          autoResizeDimensions: {
            dimensions: { sheetId: 1, dimension: 'COLUMNS', startIndex: 0, endIndex: 1 },
          },
        },
      ],
    }),
  }).catch(() => {});

  return {
    spreadsheetId: data.spreadsheetId,
    spreadsheetUrl: data.spreadsheetUrl,
    title,
  };
}

import test from 'node:test';
import assert from 'node:assert/strict';
import { buildExcelTemplateBuffer } from './excelTemplate';
import {
  GOOGLE_SHEET_MIME,
  SHEETS_SCOPES,
  XLSX_MIME,
  buildDriveMultipartSheetUploadBody,
  buildGoogleDriveHandoffUrl,
  buildGoogleSheetsAuthProvider,
  buildGoogleSheetsTemplatePayload,
  buildTemplateFormattingAndValidationRequests,
  isLoopbackHostname,
  resolveGoogleSheetOpenUrl,
} from './googleSheetsTemplate';

test('Google Sheets/Drive integration requests both spreadsheets and drive.file scopes and account picker', () => {
  assert.ok(SHEETS_SCOPES.includes('https://www.googleapis.com/auth/spreadsheets'));
  assert.ok(SHEETS_SCOPES.includes('https://www.googleapis.com/auth/drive.file'));

  const provider = buildGoogleSheetsAuthProvider() as unknown as {
    getCustomParameters?: () => Record<string, string>;
    customParameters?: Record<string, string>;
  };
  const params = provider.getCustomParameters?.() || provider.customParameters || {};
  assert.equal(params.prompt, 'select_account', 'Google Drive auth must always prompt for account selection');
});

test('buildGoogleSheetsTemplatePayload creates a styled template with headers, format hints, 3 example rows, and Guide sheet', () => {
  const payload = buildGoogleSheetsTemplatePayload(
    'NeuroMint — Шаблон таблицы операций',
    'ru',
    'UAH',
    new Date('2026-12-09T00:00:00Z')
  );

  assert.equal(payload.sheets.length, 2);
  const mainSheet = payload.sheets[0];
  assert.equal(mainSheet.properties.title, 'Операции');
  assert.equal(mainSheet.properties.gridProperties.frozenRowCount, 2);

  const rows = mainSheet.data[0].rowData;
  assert.equal(rows.length, 5, 'Main sheet must contain header + format hint + 3 clear sample rows');
  assert.equal(rows[0].values[0].userEnteredValue.stringValue, 'Дата');
  assert.equal(rows[0].values[3].userEnteredValue.stringValue, 'Сумма');
  assert.equal(rows[1].values[0].userEnteredValue.stringValue, 'ГГГГ-ММ-ДД');
  assert.equal(rows[2].values[3].userEnteredValue.numberValue, 35000);
  assert.equal(rows[3].values[3].userEnteredValue.numberValue, 1250);

  const requests = buildTemplateFormattingAndValidationRequests(0, 1, 'ru', 'UAH');
  const validationReqs = requests.filter(
    (r) => typeof r === 'object' && r !== null && 'setDataValidation' in r
  );
  assert.equal(validationReqs.length, 3, 'Should attach Type, Category, and Currency dropdowns');
});

test('buildDriveMultipartSheetUploadBody embeds Google Sheet conversion metadata and full .xlsx binary payload', () => {
  const { buffer } = buildExcelTemplateBuffer('ru', 'UAH', new Date('2026-12-09T00:00:00Z'));
  const xlsxBytes = new Uint8Array(buffer);
  assert.ok(xlsxBytes.length > 500, 'Generated Excel workbook should be non-empty');
  assert.equal(xlsxBytes[0], 0x50);
  assert.equal(xlsxBytes[1], 0x4b);

  const title = 'NeuroMint — Шаблон таблицы операций';
  const { contentType, body } = buildDriveMultipartSheetUploadBody(title, xlsxBytes, 'test_boundary');

  assert.equal(contentType, 'multipart/related; boundary=test_boundary');
  assert.ok(body.length > xlsxBytes.length);

  const headText = new TextDecoder().decode(body.subarray(0, 400));
  assert.ok(headText.includes('--test_boundary'));
  assert.ok(headText.includes(`"mimeType":"${GOOGLE_SHEET_MIME}"`));
  assert.ok(headText.includes(`"name":"${title}"`));
  assert.ok(headText.includes(`Content-Type: ${XLSX_MIME}`));

  const tailText = new TextDecoder().decode(body.subarray(body.length - 30));
  assert.ok(tailText.endsWith('--test_boundary--'));
});

test('resolveGoogleSheetOpenUrl prefers Google Sheets webViewLink and falls back to canonical edit URL', () => {
  assert.equal(
    resolveGoogleSheetOpenUrl('abc123', 'https://docs.google.com/spreadsheets/d/abc123/edit?usp=drivesdk'),
    'https://docs.google.com/spreadsheets/d/abc123/edit?usp=drivesdk'
  );
  assert.equal(
    resolveGoogleSheetOpenUrl('abc123', 'https://drive.google.com/file/d/abc123/view'),
    'https://docs.google.com/spreadsheets/d/abc123/edit'
  );
  assert.equal(
    resolveGoogleSheetOpenUrl('abc123'),
    'https://docs.google.com/spreadsheets/d/abc123/edit'
  );
  assert.equal(
    resolveGoogleSheetOpenUrl('abc123', 'https://drive.google.com/file/d/abc123/view', true),
    'https://drive.google.com/file/d/abc123/view'
  );
  assert.equal(
    resolveGoogleSheetOpenUrl('abc123', undefined, true),
    'https://drive.google.com/file/d/abc123/view'
  );
});

test('buildDriveMultipartSheetUploadBody supports raw .xlsx Drive fallback when Sheets conversion is unavailable', () => {
  const { buffer, fileName } = buildExcelTemplateBuffer('ru', 'UAH', new Date('2026-12-09T00:00:00Z'));
  const xlsxBytes = new Uint8Array(buffer);
  const { body } = buildDriveMultipartSheetUploadBody(fileName, xlsxBytes, 'raw_boundary', XLSX_MIME);
  const headText = new TextDecoder().decode(body.subarray(0, 420));
  assert.ok(headText.includes(`"mimeType":"${XLSX_MIME}"`));
  assert.ok(headText.includes(`"name":"${fileName}"`));
});

test('buildGoogleDriveHandoffUrl rewrites Android APK 127.0.0.1 to local localhost URL with zero run.app dependency', () => {
  const urlStr = buildGoogleDriveHandoffUrl('ru', 'UAH', 'http://127.0.0.1:48921/');
  const parsed = new URL(urlStr);
  assert.equal(parsed.protocol, 'http:');
  assert.equal(parsed.hostname, 'localhost');
  assert.equal(parsed.port, '48921');
  assert.equal(parsed.searchParams.get('autostart'), '1');
  assert.equal(parsed.searchParams.get('gdrive_template'), '1');
  assert.equal(parsed.searchParams.get('lang'), 'ru');
  assert.equal(parsed.searchParams.get('currency'), 'UAH');
  assert.equal(urlStr.includes('run.app'), false, 'Must NEVER redirect Android APK to ephemeral run.app preview URL');
  assert.equal(isLoopbackHostname('localhost'), true);
  assert.equal(isLoopbackHostname('127.0.0.1'), true);
  assert.equal(isLoopbackHostname('neuromint.app'), false);
});


import test from 'node:test';
import assert from 'node:assert/strict';
import { buildExcelTemplateBuffer } from './excelTemplate';
import {
  GOOGLE_SHEET_MIME,
  SHEETS_SCOPES,
  XLSX_MIME,
  buildDriveMultipartSheetUploadBody,
  resolveGoogleSheetOpenUrl,
} from './googleSheetsTemplate';

test('Google Sheets/Drive integration requests both spreadsheets and drive.file scopes', () => {
  assert.ok(SHEETS_SCOPES.includes('https://www.googleapis.com/auth/spreadsheets'));
  assert.ok(SHEETS_SCOPES.includes('https://www.googleapis.com/auth/drive.file'));
});

test('buildDriveMultipartSheetUploadBody embeds Google Sheet conversion metadata and full .xlsx binary payload', () => {
  const { buffer } = buildExcelTemplateBuffer('ru', 'UAH', new Date('2026-12-07T00:00:00Z'));
  const xlsxBytes = new Uint8Array(buffer);
  assert.ok(xlsxBytes.length > 500, 'Generated Excel workbook should be non-empty');
  // ZIP/XLSX magic signature "PK\x03\x04"
  assert.equal(xlsxBytes[0], 0x50);
  assert.equal(xlsxBytes[1], 0x4b);

  const title = 'NeuroMint — Образец таблицы операций';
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
});

import * as Comlink from 'comlink';
import type { CurrencyCode, ExchangeRates, LangCode, UtilityRecord } from '../types';
import type { ExcelTemplateArtifact } from './excelTemplate';
import type { SmartImportResult } from './smartSpreadsheetParser';
import type {
  UtilitiesImportResult,
  UtilitiesSpreadsheetArtifact,
} from './utilitiesSpreadsheet';
import type { SpreadsheetWorkerApi } from '../workers/spreadsheetWorker';

let workerProxy: Comlink.Remote<SpreadsheetWorkerApi> | null = null;
let workerUnavailable = false;

function getSpreadsheetWorker(): Comlink.Remote<SpreadsheetWorkerApi> | null {
  if (workerUnavailable) return null;
  if (workerProxy) return workerProxy;
  if (typeof Worker === 'undefined') {
    workerUnavailable = true;
    return null;
  }
  try {
    const worker = new Worker(
      new URL('../workers/spreadsheetWorker.ts', import.meta.url),
      { type: 'module' }
    );
    worker.onerror = () => {
      workerUnavailable = true;
      workerProxy = null;
    };
    workerProxy = Comlink.wrap<SpreadsheetWorkerApi>(worker);
    return workerProxy;
  } catch {
    workerUnavailable = true;
    return null;
  }
}

export async function parseTransactionsSpreadsheetOffThread(
  buffer: ArrayBuffer,
  fileName: string,
  options: { defaultCurrency: CurrencyCode; rates: ExchangeRates; now?: Date }
): Promise<SmartImportResult> {
  const worker = getSpreadsheetWorker();
  if (worker) {
    try {
      // Clone before zero-copy transfer so fallback still has bytes if worker crashes
      const copy = buffer.slice(0);
      return await worker.parseTransactions(
        Comlink.transfer(copy, [copy]),
        fileName,
        {
          defaultCurrency: options.defaultCurrency,
          rates: options.rates,
          nowMs: (options.now || new Date()).getTime(),
        }
      );
    } catch {
      workerUnavailable = true;
      workerProxy = null;
    }
  }
  const mod = await import('./smartSpreadsheetParser');
  return mod.parseSpreadsheetBuffer(buffer, fileName, options);
}

export async function parseUtilitiesSpreadsheetOffThread(
  buffer: ArrayBuffer,
  fileName: string,
  options: { defaultCurrency: CurrencyCode; rates: ExchangeRates; now?: Date }
): Promise<UtilitiesImportResult> {
  const worker = getSpreadsheetWorker();
  if (worker) {
    try {
      const copy = buffer.slice(0);
      return await worker.parseUtilities(
        Comlink.transfer(copy, [copy]),
        fileName,
        {
          defaultCurrency: options.defaultCurrency,
          rates: options.rates,
          nowMs: (options.now || new Date()).getTime(),
        }
      );
    } catch {
      workerUnavailable = true;
      workerProxy = null;
    }
  }
  const mod = await import('./utilitiesSpreadsheet');
  return mod.parseUtilitiesSpreadsheetBuffer(buffer, fileName, options);
}

export async function buildExcelTemplateOffThread(
  lang: LangCode,
  defaultCurrency: CurrencyCode,
  now = new Date()
): Promise<ExcelTemplateArtifact> {
  const worker = getSpreadsheetWorker();
  if (worker) {
    try {
      return await worker.buildTransactionsTemplate(lang, defaultCurrency, now.getTime());
    } catch {
      workerUnavailable = true;
      workerProxy = null;
    }
  }
  const mod = await import('./excelTemplate');
  return mod.buildExcelTemplateBuffer(lang, defaultCurrency, now);
}

export async function buildUtilitiesTemplateOffThread(
  lang: LangCode,
  defaultCurrency: CurrencyCode,
  now = new Date()
): Promise<UtilitiesSpreadsheetArtifact> {
  const worker = getSpreadsheetWorker();
  if (worker) {
    try {
      return await worker.buildUtilitiesTemplate(lang, defaultCurrency, now.getTime());
    } catch {
      workerUnavailable = true;
      workerProxy = null;
    }
  }
  const mod = await import('./utilitiesSpreadsheet');
  return mod.buildUtilitiesTemplateBuffer(lang, defaultCurrency, now);
}

export async function buildUtilitiesExportOffThread(
  utilities: UtilityRecord[],
  lang: LangCode,
  defaultCurrency: CurrencyCode,
  now = new Date()
): Promise<UtilitiesSpreadsheetArtifact> {
  const worker = getSpreadsheetWorker();
  if (worker) {
    try {
      return await worker.buildUtilitiesExport(utilities, lang, defaultCurrency, now.getTime());
    } catch {
      workerUnavailable = true;
      workerProxy = null;
    }
  }
  const mod = await import('./utilitiesSpreadsheet');
  return mod.buildUtilitiesExportBuffer(utilities, lang, defaultCurrency, now);
}

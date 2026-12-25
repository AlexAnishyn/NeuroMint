import * as Comlink from 'comlink';
import type { CurrencyCode, ExchangeRates, LangCode, UtilityRecord } from '../types';
import {
  buildExcelTemplateBuffer,
  type ExcelTemplateArtifact,
} from '../utils/excelTemplate';
import {
  parseSpreadsheetBuffer,
  type SmartImportOptions,
  type SmartImportResult,
} from '../utils/smartSpreadsheetParser';
import {
  buildUtilitiesExportBuffer,
  buildUtilitiesTemplateBuffer,
  parseUtilitiesSpreadsheetBuffer,
  type UtilitiesImportResult,
  type UtilitiesSpreadsheetArtifact,
} from '../utils/utilitiesSpreadsheet';

export interface SpreadsheetWorkerApi {
  parseTransactions(
    buffer: ArrayBuffer,
    fileName: string,
    options: Omit<SmartImportOptions, 'now'> & { nowMs?: number }
  ): SmartImportResult;

  parseUtilities(
    buffer: ArrayBuffer,
    fileName: string,
    options: { defaultCurrency: CurrencyCode; rates: ExchangeRates; nowMs?: number }
  ): UtilitiesImportResult;

  buildTransactionsTemplate(
    lang: LangCode,
    defaultCurrency: CurrencyCode,
    nowMs: number
  ): ExcelTemplateArtifact;

  buildUtilitiesTemplate(
    lang: LangCode,
    defaultCurrency: CurrencyCode,
    nowMs: number
  ): UtilitiesSpreadsheetArtifact;

  buildUtilitiesExport(
    utilities: UtilityRecord[],
    lang: LangCode,
    defaultCurrency: CurrencyCode,
    nowMs: number
  ): UtilitiesSpreadsheetArtifact;
}

const workerApi: SpreadsheetWorkerApi = {
  parseTransactions(buffer, fileName, options) {
    return parseSpreadsheetBuffer(buffer, fileName, {
      defaultCurrency: options.defaultCurrency,
      rates: options.rates,
      now: options.nowMs ? new Date(options.nowMs) : new Date(),
    });
  },

  parseUtilities(buffer, fileName, options) {
    return parseUtilitiesSpreadsheetBuffer(buffer, fileName, {
      defaultCurrency: options.defaultCurrency,
      rates: options.rates,
      now: options.nowMs ? new Date(options.nowMs) : new Date(),
    });
  },

  buildTransactionsTemplate(lang, defaultCurrency, nowMs) {
    const artifact = buildExcelTemplateBuffer(lang, defaultCurrency, new Date(nowMs));
    return Comlink.transfer(artifact, [artifact.buffer]);
  },

  buildUtilitiesTemplate(lang, defaultCurrency, nowMs) {
    const artifact = buildUtilitiesTemplateBuffer(lang, defaultCurrency, new Date(nowMs));
    return Comlink.transfer(artifact, [artifact.buffer]);
  },

  buildUtilitiesExport(utilities, lang, defaultCurrency, nowMs) {
    const artifact = buildUtilitiesExportBuffer(utilities, lang, defaultCurrency, new Date(nowMs));
    return Comlink.transfer(artifact, [artifact.buffer]);
  },
};

Comlink.expose(workerApi);

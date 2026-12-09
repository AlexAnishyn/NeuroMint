import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  CreditCard,
  ExternalLink,
  Eye,
  EyeOff,
  FlaskConical,
  Landmark,
  RefreshCw,
  Shield,
  Unlink,
} from 'lucide-react';
import { pickLang } from '../data/constants';
import type { ExchangeRates, LangCode, Transaction } from '../types';
import { tryOpenNativeExternalUrl } from '../utils/googleSheetsTemplate';
import {
  MONOBANK_PORTAL_URL,
  MONOBANK_RATE_LIMIT_MS,
  buildDemoMonobankClientInfo,
  buildDemoMonobankStatement,
  convertMonobankStatementToTransactions,
  fetchMonobankClientInfo,
  fetchMonobankStatement,
  formatMonobankAccountLabel,
  formatMonobankError,
  isValidMonobankTokenFormat,
  loadMonobankConfig,
  maskMonobankToken,
  pickDefaultMonobankAccountId,
  sanitizeMonobankToken,
  saveMonobankConfig,
  type MonobankSavedConfig,
} from '../utils/monobankSync';

export interface MonobankCardSectionProps {
  lang: LangCode;
  rates: ExchangeRates;
  onMergeBankTransactions: (incoming: Transaction[]) => { addedCount: number; skippedCount: number };
  onToast: (msg: string) => void;
}

const SYNC_PERIOD_OPTIONS = [7, 14, 30] as const;

export function MonobankCardSection({
  lang,
  rates,
  onMergeBankTransactions,
  onToast,
}: MonobankCardSectionProps) {
  const [config, setConfig] = useState<MonobankSavedConfig | null>(() => loadMonobankConfig());
  const [sessionToken, setSessionToken] = useState<string>(() => loadMonobankConfig()?.token || '');
  const [tokenInput, setTokenInput] = useState('');
  const [showToken, setShowToken] = useState(false);
  const [rememberToken, setRememberToken] = useState(true);
  const [guideExpanded, setGuideExpanded] = useState(true);
  const [syncDays, setSyncDays] = useState<number>(14);
  const [connecting, setConnecting] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [cooldownUntilMs, setCooldownUntilMs] = useState<number>(0);
  const [cooldownSecLeft, setCooldownSecLeft] = useState<number>(0);

  // Live 1s countdown while Monobank's 60s rate-limit cooldown is active
  useEffect(() => {
    if (!cooldownUntilMs || cooldownUntilMs <= Date.now()) {
      setCooldownSecLeft(0);
      return;
    }
    const tick = () => {
      const left = Math.max(0, Math.ceil((cooldownUntilMs - Date.now()) / 1000));
      setCooldownSecLeft(left);
      if (left <= 0) setCooldownUntilMs(0);
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [cooldownUntilMs]);

  const handleConnectReal = async () => {
    const clean = sanitizeMonobankToken(tokenInput);
    setErrorMsg(null);
    if (!isValidMonobankTokenFormat(clean)) {
      setErrorMsg(
        pickLang(
          lang,
          'Paste the full personal token from api.monobank.ua (at least 20 characters)',
          'Вставьте полный личный токен с api.monobank.ua (минимум 20 символов)',
          'Вставте повний особистий токен з api.monobank.ua (мінімум 20 символів)'
        )
      );
      return;
    }

    setConnecting(true);
    try {
      const info = await fetchMonobankClientInfo(clean);
      const selectedAccountId = pickDefaultMonobankAccountId(info.accounts);
      const nextConfig: MonobankSavedConfig = {
        connected: true,
        isDemo: false,
        clientName: info.name,
        accounts: info.accounts,
        selectedAccountId,
        rememberToken,
        token: rememberToken ? clean : undefined,
      };
      setSessionToken(clean);
      setConfig(nextConfig);
      saveMonobankConfig(nextConfig);
      setTokenInput('');
      setErrorMsg(null);
      onToast(
        pickLang(
          lang,
          `Monobank connected (${info.name})`,
          `Monobank подключён (${info.name})`,
          `Monobank підключено (${info.name})`
        )
      );
    } catch (err) {
      setErrorMsg(formatMonobankError(err, lang));
    } finally {
      setConnecting(false);
    }
  };

  const handleConnectDemo = () => {
    setErrorMsg(null);
    const demoInfo = buildDemoMonobankClientInfo(lang);
    const nextConfig: MonobankSavedConfig = {
      connected: true,
      isDemo: true,
      clientName: demoInfo.name,
      accounts: demoInfo.accounts,
      selectedAccountId: pickDefaultMonobankAccountId(demoInfo.accounts),
      rememberToken: false,
    };
    setSessionToken('');
    setConfig(nextConfig);
    saveMonobankConfig(nextConfig);
    onToast(
      pickLang(
        lang,
        'Monobank test mode enabled — tap Sync to preview',
        'Тестовый режим Monobank включён — нажмите «Синхронизировать»',
        'Тестовий режим Monobank увімкнено — натисніть «Синхронізувати»'
      )
    );
  };

  const handleSelectAccount = (accountId: string) => {
    if (!config) return;
    const next: MonobankSavedConfig = { ...config, selectedAccountId: accountId };
    setConfig(next);
    saveMonobankConfig(next);
  };

  const handleSync = async () => {
    if (!config || syncing) return;
    setErrorMsg(null);

    const activeAccount =
      config.accounts.find((a) => a.id === config.selectedAccountId) || config.accounts[0];
    const accCurrencyCode = activeAccount?.currencyCode || 980;

    if (config.isDemo) {
      setSyncing(true);
      try {
        await new Promise((r) => window.setTimeout(r, 360));
        const items = buildDemoMonobankStatement(Date.now());
        const txs = convertMonobankStatementToTransactions(items, accCurrencyCode, rates);
        const { addedCount, skippedCount } = onMergeBankTransactions(txs);
        const updated: MonobankSavedConfig = {
          ...config,
          lastSyncedAt: new Date().toISOString(),
          lastSyncedAdded: addedCount,
        };
        setConfig(updated);
        saveMonobankConfig(updated);
        onToast(
          addedCount > 0
            ? pickLang(
                lang,
                `Monobank demo: added ${addedCount} operations`,
                `Monobank (тест): добавлено ${addedCount} опер.`,
                `Monobank (тест): додано ${addedCount} опер.`
              )
            : pickLang(
                lang,
                `All ${skippedCount} demo operations are already synced`,
                `Все ${skippedCount} тестовых операций уже загружены (без дубликатов)`,
                `Усі ${skippedCount} тестових операцій вже завантажено (без дублікатів)`
              )
        );
      } finally {
        setSyncing(false);
      }
      return;
    }

    const activeToken = sanitizeMonobankToken(sessionToken || config.token || '');
    if (!isValidMonobankTokenFormat(activeToken)) {
      setErrorMsg(
        pickLang(
          lang,
          'Session token cleared — paste your Monobank token below to sync again',
          'Ключ сессии очищен — вставьте токен Monobank ниже для синхронизации',
          'Ключ сесії очищено — вставте токен Monobank нижче для синхронізації'
        )
      );
      return;
    }

    if (cooldownSecLeft > 0) {
      setErrorMsg(
        pickLang(
          lang,
          `Monobank allows 1 sync per 60s — wait ${cooldownSecLeft}s`,
          `Monobank разрешает 1 запрос в 60 сек — подождите ${cooldownSecLeft} сек`,
          `Monobank дозволяє 1 запит на 60 сек — зачекайте ${cooldownSecLeft} сек`
        )
      );
      return;
    }

    setSyncing(true);
    try {
      const items = await fetchMonobankStatement(activeToken, config.selectedAccountId, syncDays);
      setCooldownUntilMs(Date.now() + MONOBANK_RATE_LIMIT_MS);
      const txs = convertMonobankStatementToTransactions(items, accCurrencyCode, rates);
      const { addedCount, skippedCount } = onMergeBankTransactions(txs);
      const updated: MonobankSavedConfig = {
        ...config,
        lastSyncedAt: new Date().toISOString(),
        lastSyncedAdded: addedCount,
      };
      setConfig(updated);
      saveMonobankConfig(updated);
      onToast(
        addedCount > 0
          ? pickLang(
              lang,
              `Monobank: imported ${addedCount} new operations`,
              `Monobank: загружено ${addedCount} новых операций`,
              `Monobank: завантажено ${addedCount} нових операцій`
            )
          : pickLang(
              lang,
              `Up to date (${skippedCount} operations already imported)`,
              `Всё актуально (${skippedCount} операций уже есть, дубликаты пропущены)`,
              `Усе актуально (${skippedCount} операцій вже є, дублікати пропущено)`
            )
      );
    } catch (err) {
      setErrorMsg(formatMonobankError(err, lang));
    } finally {
      setSyncing(false);
    }
  };

  const handleDisconnect = () => {
    setConfig(null);
    setSessionToken('');
    setTokenInput('');
    setErrorMsg(null);
    setCooldownUntilMs(0);
    saveMonobankConfig(null);
    onToast(
      pickLang(
        lang,
        'Monobank disconnected and token removed',
        'Monobank отключён, ключ удалён с устройства',
        'Monobank відключено, ключ видалено з пристрою'
      )
    );
  };

  const needsSessionTokenReentry = Boolean(
    config?.connected && !config.isDemo && !sanitizeMonobankToken(sessionToken || config.token || '')
  );

  return (
    <div className="space-y-2 pt-1" data-testid="settings-monobank-section">
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <div className="text-[11px] font-extrabold text-muted flex items-center gap-1.5">
          <Landmark className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
          <span>
            {pickLang(
              lang,
              'Bank Card Sync (Test)',
              'Подключение банка (тест)',
              'Підключення банку (тест)'
            )}
          </span>
        </div>
        <span className="text-[10px] font-black text-indigo-600 dark:text-indigo-300">
          Monobank API
        </span>
      </div>

      <div className="app-subsurface p-3 space-y-2.5 border border-indigo-500/25">
        {/* Card Brand Header */}
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1 flex items-start gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-slate-900 text-white border border-slate-700 flex items-center justify-center shrink-0 mt-0.5">
              <CreditCard className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-black leading-snug break-words">
                Monobank ({pickLang(lang, 'Read-only API', 'Только просмотр', 'Тільки перегляд')})
              </div>
              <div className="text-[10px] font-bold text-muted leading-snug mt-0.5 break-words">
                {config?.connected
                  ? config.isDemo
                    ? pickLang(
                        lang,
                        'Demo card connected — safe preview mode',
                        'Подключена демо-карта для проверки автозагрузки',
                        'Підключено демо-картку для перевірки автозавантаження'
                      )
                    : pickLang(
                        lang,
                        `Connected: ${config.clientName}`,
                        `Подключено: ${config.clientName}`,
                        `Підключено: ${config.clientName}`
                      )
                  : pickLang(
                      lang,
                      'Auto-import card expenses & incomes via personal key',
                      'Автозагрузка трат и доходов по личному API-ключу',
                      'Автозавантаження витрат і доходів за особистим API-ключем'
                    )}
              </div>
            </div>
          </div>
          {config?.connected && (
            <CheckCircle2 className="w-4.5 h-4.5 text-emerald-500 shrink-0 mt-0.5" />
          )}
        </div>

        {/* DISCONNECTED: Step-by-step effortless setup */}
        {!config?.connected ? (
          <div className="space-y-2.5">
            {/* Simple 3-step instructions toggleable */}
            <div className="app-surface rounded-[var(--radius-input)] p-2.5 border space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-black leading-snug">
                  {pickLang(
                    lang,
                    'How to get your free key (1 min)',
                    'Как получить бесплатный ключ за 1 минуту',
                    'Як отримати безкоштовний ключ за 1 хвилину'
                  )}
                </span>
                <button
                  type="button"
                  onClick={() => setGuideExpanded((v) => !v)}
                  className="text-[10px] font-extrabold text-indigo-600 dark:text-indigo-300 shrink-0 cursor-pointer"
                >
                  {guideExpanded
                    ? pickLang(lang, 'Hide', 'Скрыть', 'Сховати')
                    : pickLang(lang, 'Show', 'Показать', 'Показати')}
                </button>
              </div>

              {guideExpanded && (
                <div className="space-y-1.5 text-[11px] font-semibold text-muted leading-snug">
                  <div>
                    1.{' '}
                    {pickLang(
                      lang,
                      'Open api.monobank.ua and scan the QR code in the Monobank app.',
                      'Откройте api.monobank.ua и отсканируйте QR-код в приложении Monobank.',
                      'Відкрийте api.monobank.ua та відскануйте QR-код у додатку Monobank.'
                    )}
                  </div>
                  <div>
                    2.{' '}
                    {pickLang(
                      lang,
                      'Tap "Activate" and copy your personal X-Token.',
                      'Нажмите «Активировать» и скопируйте личный токен.',
                      'Натисніть «Активувати» та скопіюйте особистий токен.'
                    )}
                  </div>
                  <div>
                    3.{' '}
                    {pickLang(
                      lang,
                      'Paste the token below and tap "Connect Monobank".',
                      'Вставьте токен в поле ниже и нажмите «Подключить Monobank».',
                      'Вставте токен у поле нижче та натисніть «Підключити Monobank».'
                    )}
                  </div>

                  <a
                    href={MONOBANK_PORTAL_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-testid="monobank-open-portal"
                    onClick={(e) => {
                      if (tryOpenNativeExternalUrl(MONOBANK_PORTAL_URL)) {
                        e.preventDefault();
                      }
                    }}
                    className="mt-1 inline-flex items-center gap-1.5 text-[11px] font-black text-indigo-600 dark:text-indigo-300 hover:underline"
                  >
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {pickLang(
                        lang,
                        'Open api.monobank.ua',
                        'Открыть api.monobank.ua',
                        'Відкрити api.monobank.ua'
                      )}
                    </span>
                  </a>
                </div>
              )}
            </div>

            {/* Token input */}
            <div className="space-y-1.5">
              <label
                htmlFor="monobank-token-input"
                className="block text-[10px] font-extrabold text-muted"
              >
                {pickLang(lang, 'Personal Monobank API Token', 'Личный API-ключ Monobank', 'Особистий API-ключ Monobank')}
              </label>
              <div className="relative flex items-center">
                <input
                  id="monobank-token-input"
                  data-testid="monobank-token-input"
                  type={showToken ? 'text' : 'password'}
                  value={tokenInput}
                  onChange={(e) => {
                    setTokenInput(e.target.value);
                    if (errorMsg) setErrorMsg(null);
                  }}
                  autoComplete="off"
                  spellCheck={false}
                  placeholder={pickLang(
                    lang,
                    'Paste your token here...',
                    'Вставьте скопированный токен...',
                    'Вставте скопійований токен...'
                  )}
                  className="app-input w-full pl-3 pr-9 py-2 text-xs font-bold"
                />
                <button
                  type="button"
                  onClick={() => setShowToken((v) => !v)}
                  aria-label={pickLang(lang, 'Toggle token visibility', 'Показать или скрыть ключ', 'Показати або сховати ключ')}
                  className="absolute right-2 p-1 text-muted hover:opacity-80 cursor-pointer"
                >
                  {showToken ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Remember locally checkbox + clear privacy reassurance */}
            <label className="flex items-start gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={rememberToken}
                onChange={(e) => setRememberToken(e.target.checked)}
                className="mt-0.5 accent-indigo-600 cursor-pointer shrink-0"
              />
              <span className="text-[10px] font-bold text-muted leading-snug break-words">
                {pickLang(
                  lang,
                  'Remember key on this device (sent directly to Monobank over HTTPS, read-only)',
                  'Запомнить ключ на этом устройстве (идёт напрямую в Monobank, только чтение выписки)',
                  'Запамʼятати ключ на цьому пристрої (йде напряму в Monobank, лише читання виписки)'
                )}
              </span>
            </label>

            {errorMsg && (
              <div
                role="alert"
                data-testid="monobank-error-msg"
                className="text-[11px] font-bold text-rose-600 dark:text-rose-400 leading-snug break-words"
              >
                {errorMsg}
              </div>
            )}

            {/* Primary Connect + Test Mode Demo buttons */}
            <div className="space-y-1.5">
              <button
                type="button"
                data-testid="monobank-connect-btn"
                disabled={connecting}
                onClick={() => void handleConnectReal()}
                className="w-full py-2.5 px-3 rounded-[var(--radius-input)] text-xs font-black text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 flex items-center justify-center gap-1.5 text-center whitespace-normal leading-snug transition-colors cursor-pointer"
              >
                <Shield className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {connecting
                    ? pickLang(lang, 'Connecting...', 'Подключение...', 'Підключення...')
                    : pickLang(lang, 'Connect Monobank', 'Подключить Monobank', 'Підключити Monobank')}
                </span>
              </button>

              <button
                type="button"
                data-testid="monobank-demo-btn"
                disabled={connecting}
                onClick={handleConnectDemo}
                className="w-full app-surface border py-2 px-3 rounded-[var(--radius-input)] text-[11px] font-extrabold flex items-center justify-center gap-1.5 text-center whitespace-normal leading-snug hover:opacity-90 transition-opacity cursor-pointer"
              >
                <FlaskConical className="w-3.5 h-3.5 text-teal-500 shrink-0" />
                <span>
                  {pickLang(
                    lang,
                    'Try test mode (demo card)',
                    'Проверить в тестовом режиме (демо-карта)',
                    'Перевірити в тестовому режимі (демо-картка)'
                  )}
                </span>
              </button>
            </div>
          </div>
        ) : (
          /* CONNECTED STATE: Card picker + Period selector + One-tap Sync + Safe Disconnect */
          <div className="space-y-2.5" data-testid="monobank-connected-panel">
            {!config.isDemo && (sessionToken || config.token) && (
              <div className="text-[10px] font-bold text-muted flex items-center justify-between gap-2">
                <span>
                  {pickLang(lang, 'API key', 'API-ключ', 'API-ключ')}:{' '}
                  <span className="font-mono">
                    {maskMonobankToken(sessionToken || config.token || '')}
                  </span>
                </span>
              </div>
            )}

            {needsSessionTokenReentry && (
              <div className="space-y-1">
                <input
                  type="password"
                  value={sessionToken}
                  onChange={(e) => setSessionToken(e.target.value)}
                  placeholder={pickLang(
                    lang,
                    'Paste token for this session...',
                    'Вставьте токен для этой сессии...',
                    'Вставте токен для цієї сесії...'
                  )}
                  className="app-input w-full px-3 py-2 text-xs font-bold"
                />
              </div>
            )}

            {/* Account / Card Picker */}
            {config.accounts.length > 0 && (
              <div>
                <label className="block text-[10px] font-extrabold text-muted mb-1">
                  {pickLang(lang, 'Select card to sync', 'Карта для загрузки операций', 'Картка для завантаження операцій')}
                </label>
                <select
                  data-testid="monobank-account-select"
                  value={config.selectedAccountId}
                  onChange={(e) => handleSelectAccount(e.target.value)}
                  className="app-input w-full px-2.5 py-2 text-xs font-extrabold cursor-pointer"
                >
                  {config.accounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {formatMonobankAccountLabel(acc, lang)}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Period selector */}
            <div>
              <div className="text-[10px] font-extrabold text-muted mb-1">
                {pickLang(lang, 'Load operations for', 'Загрузить операции за', 'Завантажити операції за')}
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {SYNC_PERIOD_OPTIONS.map((days) => (
                  <button
                    key={days}
                    type="button"
                    onClick={() => setSyncDays(days)}
                    className={`py-1.5 px-2 rounded-[var(--radius-input)] text-[11px] font-black border text-center whitespace-normal leading-tight transition-colors cursor-pointer ${
                      syncDays === days
                        ? 'bg-indigo-600 text-white border-indigo-500'
                        : 'app-surface hover:opacity-90'
                    }`}
                  >
                    {days} {pickLang(lang, 'days', 'дн.', 'дн.')}
                  </button>
                ))}
              </div>
            </div>

            {errorMsg && (
              <div
                role="alert"
                data-testid="monobank-error-msg"
                className="text-[11px] font-bold text-rose-600 dark:text-rose-400 leading-snug break-words"
              >
                {errorMsg}
              </div>
            )}

            {/* Primary Sync Button */}
            <button
              type="button"
              data-testid="monobank-sync-btn"
              disabled={syncing || (!config.isDemo && cooldownSecLeft > 0)}
              onClick={() => void handleSync()}
              className="w-full py-2.5 px-3 rounded-[var(--radius-input)] text-xs font-black text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 flex items-center justify-center gap-1.5 text-center whitespace-normal leading-snug shadow-sm transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${syncing ? 'animate-spin' : ''}`} />
              <span>
                {syncing
                  ? pickLang(lang, 'Syncing...', 'Загрузка операций...', 'Завантаження операцій...')
                  : !config.isDemo && cooldownSecLeft > 0
                    ? pickLang(
                        lang,
                        `Wait ${cooldownSecLeft}s (Monobank limit)`,
                        `Подождите ${cooldownSecLeft} сек (лимит Monobank)`,
                        `Зачекайте ${cooldownSecLeft} сек (ліміт Monobank)`
                      )
                    : pickLang(
                        lang,
                        'Sync operations now',
                        'Синхронизировать операции',
                        'Синхронізувати операції'
                      )}
              </span>
            </button>

            {config.lastSyncedAt && (
              <div className="text-[10px] font-bold text-muted leading-snug">
                {pickLang(
                  lang,
                  `Last sync: ${new Date(config.lastSyncedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} · duplicates skipped automatically`,
                  `Последняя синхронизация: ${new Date(config.lastSyncedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} · дубликаты пропускаются`,
                  `Остання синхронізація: ${new Date(config.lastSyncedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} · дублікати пропускаються`
                )}
              </div>
            )}

            <button
              type="button"
              data-testid="monobank-disconnect-btn"
              onClick={handleDisconnect}
              className="w-full py-1.5 px-2 text-[11px] font-extrabold text-rose-500 hover:opacity-80 flex items-center justify-center gap-1 cursor-pointer"
            >
              <Unlink className="w-3.5 h-3.5 shrink-0" />
              <span>
                {pickLang(
                  lang,
                  'Disconnect & delete key',
                  'Отключить и удалить ключ',
                  'Відключити та видалити ключ'
                )}
              </span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

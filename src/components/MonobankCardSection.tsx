import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  CreditCard,
  ExternalLink,
  Eye,
  EyeOff,
  Landmark,
  RefreshCw,
  Shield,
  Unlink,
} from 'lucide-react';
import { pickLang } from '../data/constants';
import type { ExchangeRates, LangCode, Transaction } from '../types';
import { tryOpenNativeExternalUrl } from '../utils/googleSheetsTemplate';
import {
  MONOBANK_CONFIG_EVENT,
  MONOBANK_PORTAL_URL,
  MONOBANK_RATE_LIMIT_MS,
  convertMonobankStatementWithLocalization,
  fetchMonobankClientInfo,
  fetchMonobankStatement,
  formatMonobankAccountLabel,
  formatMonobankError,
  formatMonobankOwnBalance,
  isValidMonobankTokenFormat,
  loadMonobankConfig,
  maskMonobankToken,
  pickDefaultSelectedAccountIds,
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
  const [guideExpanded, setGuideExpanded] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [cooldownSecLeft, setCooldownSecLeft] = useState<number>(0);

  // Stay synchronized if App.tsx background auto-sync updates config/timestamps
  useEffect(() => {
    const onExternalUpdate = () => {
      const latest = loadMonobankConfig();
      setConfig(latest);
      if (latest?.token) {
        setSessionToken((prev) => prev || latest.token || '');
      }
    };
    window.addEventListener(MONOBANK_CONFIG_EVENT, onExternalUpdate);
    return () => window.removeEventListener(MONOBANK_CONFIG_EVENT, onExternalUpdate);
  }, []);

  // Live 1s countdown synced to shared config.lastApiCallAt so manual & auto-sync share the 60s window
  useEffect(() => {
    const lastCall = config?.lastApiCallAt || 0;
    const until = lastCall > 0 ? lastCall + MONOBANK_RATE_LIMIT_MS : 0;
    if (!until || until <= Date.now()) {
      setCooldownSecLeft(0);
      return;
    }
    const tick = () => {
      const left = Math.max(0, Math.ceil((until - Date.now()) / 1000));
      setCooldownSecLeft(left);
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [config?.lastApiCallAt]);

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
      const selectedAccountIds = pickDefaultSelectedAccountIds(info.accounts);
      const nextConfig: MonobankSavedConfig = {
        connected: true,
        clientName: info.name,
        accounts: info.accounts,
        selectedAccountIds,
        autoSync: true,
        syncDays: 14,
        rememberToken,
        token: rememberToken ? clean : undefined,
        cardLastSynced: {},
      };
      setSessionToken(clean);
      setConfig(nextConfig);
      saveMonobankConfig(nextConfig);
      setTokenInput('');
      setErrorMsg(null);

      // Immediately pull operations for the first selected real card right after connecting!
      const primaryAccount =
        info.accounts.find((a) => a.id === selectedAccountIds[0]) || info.accounts[0];
      if (primaryAccount) {
        try {
          const items = await fetchMonobankStatement(clean, primaryAccount.id, nextConfig.syncDays);
          const nowMs = Date.now();
          const txs = await convertMonobankStatementWithLocalization(
            items,
            primaryAccount.currencyCode,
            rates,
            lang
          );
          const { addedCount } = onMergeBankTransactions(txs);
          const syncedConfig: MonobankSavedConfig = {
            ...nextConfig,
            lastSyncedAt: new Date(nowMs).toISOString(),
            lastSyncedAdded: addedCount,
            lastApiCallAt: nowMs,
            cardLastSynced: { [primaryAccount.id]: nowMs },
          };
          setConfig(syncedConfig);
          saveMonobankConfig(syncedConfig);
          onToast(
            addedCount > 0
              ? pickLang(
                  lang,
                  `Monobank connected (${info.name}) · loaded ${addedCount} operations`,
                  `Monobank подключён (${info.name}) · загружено ${addedCount} опер.`,
                  `Monobank підключено (${info.name}) · завантажено ${addedCount} опер.`
                )
              : pickLang(
                  lang,
                  `Monobank connected (${info.name})`,
                  `Monobank подключён (${info.name})`,
                  `Monobank підключено (${info.name})`
                )
          );
          return;
        } catch {
          // Non-fatal: cards are already connected; auto-sync or manual button will pull next
        }
      }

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

  const handleToggleAccount = (accountId: string) => {
    if (!config) return;
    const exists = config.selectedAccountIds.includes(accountId);
    const nextIds = exists
      ? config.selectedAccountIds.filter((id) => id !== accountId)
      : [...config.selectedAccountIds, accountId];
    // Always keep at least 1 card selected
    if (nextIds.length === 0) return;
    const next: MonobankSavedConfig = { ...config, selectedAccountIds: nextIds };
    setConfig(next);
    saveMonobankConfig(next);
  };

  const handleToggleAutoSync = () => {
    if (!config) return;
    const next: MonobankSavedConfig = { ...config, autoSync: !config.autoSync };
    setConfig(next);
    saveMonobankConfig(next);
  };

  const handleChangeSyncDays = (days: number) => {
    if (!config) return;
    const next: MonobankSavedConfig = { ...config, syncDays: days };
    setConfig(next);
    saveMonobankConfig(next);
  };

  const handleSyncNow = async () => {
    if (!config || syncing) return;
    setErrorMsg(null);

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

    const selectedAccounts = config.accounts.filter((a) => config.selectedAccountIds.includes(a.id));
    if (selectedAccounts.length === 0) return;

    // Sync the least-recently-synced selected card first (respecting Monobank's 1-req/60s rule)
    const cardMap = config.cardLastSynced || {};
    const targetAccount = [...selectedAccounts].sort(
      (a, b) => (cardMap[a.id] || 0) - (cardMap[b.id] || 0)
    )[0];

    setSyncing(true);
    try {
      const items = await fetchMonobankStatement(activeToken, targetAccount.id, config.syncDays);
      const nowMs = Date.now();
      const txs = await convertMonobankStatementWithLocalization(
        items,
        targetAccount.currencyCode,
        rates,
        lang
      );
      const { addedCount, skippedCount } = onMergeBankTransactions(txs);

      const updated: MonobankSavedConfig = {
        ...config,
        lastSyncedAt: new Date(nowMs).toISOString(),
        lastSyncedAdded: addedCount,
        lastApiCallAt: nowMs,
        cardLastSynced: {
          ...cardMap,
          [targetAccount.id]: nowMs,
        },
      };
      setConfig(updated);
      saveMonobankConfig(updated);

      const remainingCards = selectedAccounts.length - 1;
      const cardLabel = formatMonobankAccountLabel(targetAccount, lang);
      onToast(
        addedCount > 0
          ? pickLang(
              lang,
              `${cardLabel}: +${addedCount} operations`,
              `${cardLabel}: +${addedCount} новых опер.`,
              `${cardLabel}: +${addedCount} нових опер.`
            )
          : remainingCards > 0 && config.autoSync
            ? pickLang(
                lang,
                `${cardLabel} up to date (${skippedCount} existing) — next card auto-syncs in 60s`,
                `${cardLabel} актуальна — следующая карта догрузится автоматически через 60 сек`,
                `${cardLabel} актуальна — наступна картка довантажиться автоматично за 60 сек`
              )
            : pickLang(
                lang,
                `Up to date (${skippedCount} operations already imported)`,
                `Всё актуально (${skippedCount} опер. уже загружены, дубликаты пропущены)`,
                `Усе актуально (${skippedCount} опер. вже завантажено, дублікати пропущено)`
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
    setCooldownSecLeft(0);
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
    config?.connected && !sanitizeMonobankToken(sessionToken || config.token || '')
  );

  const handleInputFocus = (e: React.FocusEvent<HTMLInputElement>) => {
    const el = e.currentTarget;
    window.setTimeout(() => {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 140);
  };

  return (
    <div className="space-y-2 pt-1" data-testid="settings-monobank-section">
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <div className="text-[11px] font-extrabold text-muted flex items-center gap-1.5">
          <Landmark className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
          <span>
            {pickLang(
              lang,
              'Bank Card Auto-Sync',
              'Автосинхронизация банка',
              'Автосинхронізація банку'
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
                Monobank ({pickLang(lang, 'Read-only API', 'Только чтение выписки', 'Тільки читання виписки')})
              </div>
              <div className="text-[10px] font-bold text-muted leading-snug mt-0.5 break-words">
                {config?.connected
                  ? pickLang(
                      lang,
                      `Connected: ${config.clientName} (${config.selectedAccountIds.length} of ${config.accounts.length} cards)`,
                      `Подключено: ${config.clientName} (выбрано карт: ${config.selectedAccountIds.length} из ${config.accounts.length})`,
                      `Підключено: ${config.clientName} (обрано карток: ${config.selectedAccountIds.length} із ${config.accounts.length})`
                    )
                  : pickLang(
                      lang,
                      'Auto-import real card expenses & incomes directly from Monobank',
                      'Автозагрузка реальных трат и доходов по вашим картам Monobank',
                      'Автозавантаження реальних витрат і доходів за вашими картками Monobank'
                    )}
              </div>
            </div>
          </div>
          {config?.connected && (
            <CheckCircle2 className="w-4.5 h-4.5 text-emerald-500 shrink-0 mt-0.5" />
          )}
        </div>

        {/* DISCONNECTED: Mobile-first step-by-step setup (NO demo button) */}
        {!config?.connected ? (
          <div className="space-y-2.5">
            <div className="app-surface rounded-[var(--radius-input)] p-2.5 border space-y-2">
              <button
                type="button"
                data-testid="monobank-guide-toggle"
                aria-expanded={guideExpanded}
                onClick={() => setGuideExpanded((v) => !v)}
                className="w-full flex items-center justify-between gap-2 text-left cursor-pointer"
              >
                <span className="text-[11px] font-black leading-snug">
                  {pickLang(
                    lang,
                    'How to get your free key on phone (1 min)',
                    'Как подключить с телефона за 1 минуту',
                    'Як підключити з телефону за 1 хвилину'
                  )}
                </span>
                <span className="text-[10px] font-extrabold text-indigo-600 dark:text-indigo-300 shrink-0">
                  {guideExpanded
                    ? pickLang(lang, 'Hide', 'Скрыть', 'Сховати')
                    : pickLang(lang, 'Show', 'Показать', 'Показати')}
                </span>
              </button>

              {guideExpanded && (
                <div
                  data-testid="monobank-guide-content"
                  className="space-y-1.5 text-[11px] font-semibold text-muted leading-snug"
                >
                  <div>
                    1.{' '}
                    {pickLang(
                      lang,
                      'Tap the link below to open api.monobank.ua and tap directly on the QR code on screen — Monobank app will open automatically. (If using a PC, scan the QR with Monobank).',
                      'Откройте api.monobank.ua и нажмите прямо на QR-код на экране (или кнопку под ним) — откроется приложение Monobank. (Если с компьютера — отсканируйте QR в Monobank).',
                      'Відкрийте api.monobank.ua і натисніть прямо на QR-код на екрані (або кнопку під ним) — відкриється додаток Monobank. (Якщо з компʼютера — відскануйте QR у Monobank).'
                    )}
                  </div>
                  <div>
                    2.{' '}
                    {pickLang(
                      lang,
                      'Confirm login in Monobank, return to api.monobank.ua, tap "Activate" and copy your personal token.',
                      'Подтвердите вход в Monobank, вернитесь в браузер на api.monobank.ua, нажмите «Активировать» и скопируйте токен.',
                      'Підтвердіть вхід у Monobank, поверніться в браузер на api.monobank.ua, натисніть «Активувати» та скопіюйте токен.'
                    )}
                  </div>
                  <div>
                    3.{' '}
                    {pickLang(
                      lang,
                      'Paste the token below and tap "Connect Monobank" — your real cards will appear.',
                      'Вставьте токен ниже и нажмите «Подключить Monobank» — загрузятся ваши реальные карты.',
                      'Вставте токен нижче та натисніть «Підключити Monobank» — завантажаться ваші реальні картки.'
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
                  onFocus={handleInputFocus}
                  onChange={(e) => {
                    setTokenInput(e.target.value);
                    if (errorMsg) setErrorMsg(null);
                  }}
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="off"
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

            {/* Remember locally checkbox + honest one-way privacy explanation */}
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
                  'Save key locally for auto-sync (one-way read-only: Monobank cannot read any data from NeuroMint)',
                  'Сохранить ключ для автосинхронизации (связь односторонняя — Monobank не видит данные приложения)',
                  'Зберегти ключ для автосинхронізації (звʼязок односторонній — Monobank не бачить дані додатку)'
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
          </div>
        ) : (
          /* CONNECTED STATE: Multi-card checkbox list + Auto-Sync toggle + Period + Sync Now + Disconnect */
          <div className="space-y-2.5" data-testid="monobank-connected-panel">
            {(sessionToken || config.token) && (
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
                  onFocus={handleInputFocus}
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

            {/* Multi-card checkbox list with real card balances */}
            {config.accounts.length > 0 && (
              <div className="space-y-1.5" data-testid="monobank-cards-list">
                <div className="text-[10px] font-extrabold text-muted">
                  {pickLang(
                    lang,
                    'Select cards to sync (you can choose multiple)',
                    'Выберите карты для синхронизации (можно несколько)',
                    'Оберіть картки для синхронізації (можна декілька)'
                  )}
                </div>
                <div className="space-y-1.5">
                  {config.accounts.map((acc) => {
                    const checked = config.selectedAccountIds.includes(acc.id);
                    const syncedMs = config.cardLastSynced?.[acc.id];
                    return (
                      <label
                        key={acc.id}
                        data-testid={`monobank-card-item-${acc.id}`}
                        className={`app-surface flex items-center justify-between gap-2 px-2.5 py-2 rounded-[var(--radius-input)] border cursor-pointer transition-colors ${
                          checked ? 'border-indigo-500/60' : 'opacity-70'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0 flex-1">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => handleToggleAccount(acc.id)}
                            className="accent-indigo-600 cursor-pointer shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="text-[11px] font-black leading-tight truncate">
                              {formatMonobankAccountLabel(acc, lang)}
                            </div>
                            <div className="text-[10px] font-bold text-muted leading-tight mt-0.5">
                              {formatMonobankOwnBalance(acc)}
                              {syncedMs
                                ? ` · ${new Date(syncedMs).toLocaleTimeString([], {
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })}`
                                : ''}
                            </div>
                          </div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Auto-sync toggle */}
            <div className="app-surface px-2.5 py-2 rounded-[var(--radius-input)] border flex items-center justify-between gap-2">
              <div className="min-w-0 flex-1">
                <div className="text-[11px] font-black leading-tight">
                  {pickLang(lang, 'Auto-sync operations', 'Автосинхронизация операций', 'Автосинхронізація операцій')}
                </div>
                <div className="text-[10px] font-bold text-muted leading-snug mt-0.5">
                  {pickLang(
                    lang,
                    'Automatically pulls new card transactions on launch & in background',
                    'Автоматически подтягивает новые операции при входе и в фоне (с учётом лимита 60 сек)',
                    'Автоматично підтягує нові операції при вході та у фоні (з урахуванням ліміту 60 сек)'
                  )}
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={config.autoSync}
                data-testid="monobank-autosync-toggle"
                onClick={handleToggleAutoSync}
                className={`relative inline-flex h-5.5 w-10 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                  config.autoSync
                    ? 'bg-emerald-600'
                    : 'bg-slate-400/45 dark:bg-slate-600/70'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                    config.autoSync ? 'translate-x-5' : 'translate-x-0.75'
                  }`}
                />
              </button>
            </div>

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
                    onClick={() => handleChangeSyncDays(days)}
                    className={`py-1.5 px-2 rounded-[var(--radius-input)] text-[11px] font-black border text-center whitespace-normal leading-tight transition-colors cursor-pointer ${
                      config.syncDays === days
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

            {/* Manual Sync Now Button */}
            <button
              type="button"
              data-testid="monobank-sync-btn"
              disabled={syncing || cooldownSecLeft > 0}
              onClick={() => void handleSyncNow()}
              className="w-full py-2.5 px-3 rounded-[var(--radius-input)] text-xs font-black text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 flex items-center justify-center gap-1.5 text-center whitespace-normal leading-snug shadow-sm transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${syncing ? 'animate-spin' : ''}`} />
              <span>
                {syncing
                  ? pickLang(lang, 'Syncing...', 'Загрузка операций...', 'Завантаження операцій...')
                  : cooldownSecLeft > 0
                    ? pickLang(
                        lang,
                        `Wait ${cooldownSecLeft}s (Monobank limit)`,
                        `Подождите ${cooldownSecLeft} сек (лимит Monobank)`,
                        `Зачекайте ${cooldownSecLeft} сек (ліміт Monobank)`
                      )
                    : pickLang(
                        lang,
                        'Sync now',
                        'Синхронизировать сейчас',
                        'Синхронізувати зараз'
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

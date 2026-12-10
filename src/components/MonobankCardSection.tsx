import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  Clock,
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
import type { ExchangeRates, LangCode, Transaction, UiStyle } from '../types';
import { tryOpenNativeExternalUrl } from '../utils/googleSheetsTemplate';
import {
  MONOBANK_CONFIG_EVENT,
  MONOBANK_PORTAL_URL,
  MONOBANK_RATE_LIMIT_MS,
  MonobankApiError,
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
  summarizeMonobankSyncResult,
  type MonobankSavedConfig,
} from '../utils/monobankSync';

export interface MonobankCardSectionProps {
  lang: LangCode;
  uiStyle?: UiStyle;
  rates: ExchangeRates;
  onMergeBankTransactions: (incoming: Transaction[]) => { addedCount: number; skippedCount: number };
  onToast: (msg: string) => void;
}

const SYNC_PERIOD_OPTIONS = [7, 14, 30] as const;

interface GuideThemeConfig {
  fontFamily: string;
  headingFontFamily: string;
  toggleBadge: string;
  togglePillText: (lang: LangCode) => string;
  containerClass: string;
  headerAccentClass: string;
  stepCardClass: string;
  stepBadgeClass: string;
  stepMarkers: [string, string, string];
  stepEmojis: [string, string, string];
  tipEmoji: string;
  tipClass: string;
  ctaEmoji: string;
  ctaClass: string;
  dividerOrnament?: string;
}

const GUIDE_STYLE_THEMES: Record<UiStyle, GuideThemeConfig> = {
  base: {
    fontFamily: "'Rubik', 'Inter', sans-serif",
    headingFontFamily: "'Rubik', 'Inter', sans-serif",
    toggleBadge: '🚀',
    togglePillText: (lang) => pickLang(lang, '1 min setup', 'Быстрый старт', 'Швидкий старт'),
    containerClass:
      'rounded-[var(--radius-input)] border border-indigo-500/30 bg-gradient-to-br from-indigo-500/[0.08] via-sky-500/[0.05] to-transparent',
    headerAccentClass: 'text-indigo-600 dark:text-indigo-300',
    stepCardClass:
      'rounded-xl border border-indigo-500/20 bg-white/70 dark:bg-slate-900/55 px-2.5 py-2 shadow-xs',
    stepBadgeClass:
      'bg-gradient-to-br from-indigo-600 to-sky-500 text-white shadow-xs rounded-lg',
    stepMarkers: ['1', '2', '3'],
    stepEmojis: ['📱', '🔑', '⚡'],
    tipEmoji: '💡',
    tipClass:
      'rounded-lg bg-sky-500/10 border border-sky-500/20 text-sky-900 dark:text-sky-200',
    ctaEmoji: '🔗',
    ctaClass:
      'rounded-xl bg-gradient-to-r from-indigo-600 to-sky-600 hover:from-indigo-500 hover:to-sky-500 text-white shadow-sm',
  },
  minimal: {
    fontFamily: "'Inter', sans-serif",
    headingFontFamily: "'JetBrains Mono', monospace",
    toggleBadge: '⌘',
    togglePillText: (lang) => pickLang(lang, 'GUIDE · 03 STEPS', 'ГАЙД · 03 ШАГА', 'ГАЙД · 03 КРОКИ'),
    containerClass:
      'rounded-md border border-slate-500/35 bg-transparent',
    headerAccentClass: 'text-slate-700 dark:text-slate-200 font-mono tracking-wider uppercase',
    stepCardClass:
      'border-l-2 border-slate-900/70 dark:border-slate-200/75 pl-2.5 py-1 bg-slate-500/[0.04]',
    stepBadgeClass:
      'font-mono text-[10px] tracking-tight border border-slate-400/50 dark:border-slate-500/60 bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 rounded-sm',
    stepMarkers: ['01', '02', '03'],
    stepEmojis: ['◈', '◎', '▸'],
    tipEmoji: '⌘',
    tipClass:
      'border border-dashed border-slate-400/45 text-muted font-mono',
    ctaEmoji: '↗',
    ctaClass:
      'rounded-sm border border-slate-900 dark:border-slate-100 bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-950 hover:opacity-90 font-mono uppercase tracking-wider',
  },
  glass: {
    fontFamily: "'Comfortaa', 'Inter', sans-serif",
    headingFontFamily: "'Comfortaa', 'Inter', sans-serif",
    toggleBadge: '💎',
    togglePillText: (lang) => pickLang(lang, 'Crystal guide', 'Гайд · 3 шага', 'Гайд · 3 кроки'),
    containerClass:
      'rounded-2xl border border-cyan-300/35 bg-gradient-to-br from-cyan-400/15 via-indigo-400/10 to-fuchsia-400/10 backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,255,255,0.35)]',
    headerAccentClass: 'text-cyan-700 dark:text-cyan-200',
    stepCardClass:
      'rounded-xl border border-white/30 dark:border-cyan-200/20 bg-white/45 dark:bg-white/[0.06] backdrop-blur-sm px-2.5 py-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.4)]',
    stepBadgeClass:
      'rounded-full bg-gradient-to-tr from-cyan-500 via-sky-500 to-indigo-500 text-white shadow-sm',
    stepMarkers: ['1', '2', '3'],
    stepEmojis: ['🌊', '🫧', '✨'],
    tipEmoji: '❄️',
    tipClass:
      'rounded-xl border border-cyan-400/30 bg-cyan-500/10 text-cyan-950 dark:text-cyan-100',
    ctaEmoji: '💎',
    ctaClass:
      'rounded-full border border-white/40 bg-gradient-to-r from-cyan-500/90 via-sky-500/90 to-indigo-500/90 hover:brightness-110 text-white shadow-md backdrop-blur-sm',
  },
  neomorph: {
    fontFamily: "'Balsamiq Sans', 'Comfortaa', sans-serif",
    headingFontFamily: "'Balsamiq Sans', 'Comfortaa', sans-serif",
    toggleBadge: '🧸',
    togglePillText: (lang) => pickLang(lang, 'Easy 3 steps', 'Легко за 1 мин', 'Легко за 1 хв'),
    containerClass:
      'rounded-2xl border border-amber-500/25 bg-gradient-to-br from-amber-500/[0.09] via-orange-400/[0.06] to-rose-400/[0.05] shadow-[inset_2px_2px_6px_rgba(15,23,42,0.08),inset_-2px_-2px_6px_rgba(255,255,255,0.35)]',
    headerAccentClass: 'text-amber-700 dark:text-amber-300',
    stepCardClass:
      'rounded-2xl border border-amber-500/20 bg-white/65 dark:bg-slate-800/65 px-2.5 py-2 shadow-[3px_3px_8px_rgba(15,23,42,0.08),-2px_-2px_6px_rgba(255,255,255,0.28)]',
    stepBadgeClass:
      'rounded-xl bg-gradient-to-br from-amber-500 to-orange-500 text-white shadow-sm',
    stepMarkers: ['1', '2', '3'],
    stepEmojis: ['📲', '🗝️', '🌟'],
    tipEmoji: '🧡',
    tipClass:
      'rounded-2xl bg-amber-500/12 border border-amber-500/25 text-amber-950 dark:text-amber-100',
    ctaEmoji: '🚀',
    ctaClass:
      'rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 hover:brightness-105 text-white shadow-[3px_4px_10px_rgba(234,88,12,0.28)]',
  },
  organic: {
    fontFamily: "'Lora', 'Cormorant Garamond', Georgia, serif",
    headingFontFamily: "'Cormorant Garamond', 'Lora', Georgia, serif",
    toggleBadge: '🌿',
    togglePillText: (lang) => pickLang(lang, 'Field guide', 'Памятка · 3 шага', 'Памʼятка · 3 кроки'),
    containerClass:
      'rounded-2xl border border-emerald-700/30 bg-gradient-to-br from-emerald-800/[0.09] via-amber-700/[0.05] to-transparent',
    headerAccentClass: 'text-emerald-800 dark:text-emerald-300',
    stepCardClass:
      'rounded-xl border border-emerald-700/20 bg-emerald-950/[0.04] dark:bg-emerald-950/35 px-2.5 py-2',
    stepBadgeClass:
      'rounded-full border border-amber-400/50 bg-emerald-800 text-amber-100 shadow-xs',
    stepMarkers: ['1', '2', '3'],
    stepEmojis: ['🌱', '🍯', '🌻'],
    tipEmoji: '🍂',
    tipClass:
      'rounded-xl border border-amber-600/25 bg-amber-500/10 text-emerald-950 dark:text-amber-100',
    ctaEmoji: '🍃',
    ctaClass:
      'rounded-xl border border-amber-400/40 bg-gradient-to-r from-emerald-800 to-emerald-700 hover:brightness-110 text-amber-50 shadow-sm',
    dividerOrnament: '❧',
  },
  gothic: {
    fontFamily: "'Philosopher', 'Cormorant Garamond', Georgia, serif",
    headingFontFamily: "'Cinzel', 'Philosopher', Georgia, serif",
    toggleBadge: '🕯️',
    togglePillText: (lang) => pickLang(lang, 'CHRONICLE', 'СВИТОК · III', 'СУВІЙ · III'),
    containerClass:
      'rounded-lg border border-amber-500/40 bg-gradient-to-b from-[#1a0b12]/90 via-[#12070d]/92 to-[#0b0509]/95 text-amber-50 shadow-[inset_0_1px_0_rgba(245,197,102,0.22)]',
    headerAccentClass: 'text-amber-300 tracking-wider uppercase',
    stepCardClass:
      'rounded-md border border-amber-500/25 bg-black/35 px-2.5 py-2 shadow-[inset_0_0_12px_rgba(127,29,29,0.22)]',
    stepBadgeClass:
      'rounded-sm border border-amber-400/60 bg-gradient-to-b from-[#4c0519] to-[#26040d] text-amber-200 font-serif',
    stepMarkers: ['I', 'II', 'III'],
    stepEmojis: ['🕯️', '🗝️', '⚔️'],
    tipEmoji: '🦇',
    tipClass:
      'rounded-md border border-amber-500/30 bg-rose-950/45 text-amber-100/90',
    ctaEmoji: '⚜️',
    ctaClass:
      'rounded-md border border-amber-400/65 bg-gradient-to-r from-[#58081e] via-[#7c0e2a] to-[#58081e] hover:brightness-115 text-amber-100 shadow-md tracking-wide',
    dividerOrnament: '✦',
  },
};

export function MonobankCardSection({
  lang,
  uiStyle = 'base',
  rates,
  onMergeBankTransactions,
  onToast,
}: MonobankCardSectionProps) {
  const [config, setConfig] = useState<MonobankSavedConfig | null>(() => loadMonobankConfig());
  const [sessionToken, setSessionToken] = useState<string>(() => loadMonobankConfig()?.token || '');
  const [tokenInput, setTokenInput] = useState('');
  const [showToken, setShowToken] = useState(false);
  const [rememberToken, setRememberToken] = useState(true);
  // Collapsed/hidden by default as requested
  const [guideExpanded, setGuideExpanded] = useState(false);
  const [connectPhase, setConnectPhase] = useState<'idle' | 'checking' | 'loading_ops'>('idle');
  const [syncing, setSyncing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [cooldownSecLeft, setCooldownSecLeft] = useState<number>(0);

  const connecting = connectPhase !== 'idle';
  const guideTheme = GUIDE_STYLE_THEMES[uiStyle] || GUIDE_STYLE_THEMES.base;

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

    setConnectPhase('checking');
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
        setConnectPhase('loading_ops');
        const cardLabel = formatMonobankAccountLabel(primaryAccount, lang);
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
          const syncStatus =
            addedCount > 0 ? 'loaded' : txs.length > 0 ? 'up_to_date' : 'empty';
          const syncedConfig: MonobankSavedConfig = {
            ...nextConfig,
            lastSyncedAt: new Date(nowMs).toISOString(),
            lastSyncedAdded: addedCount,
            lastSyncedTotal: txs.length,
            lastSyncStatus: syncStatus,
            lastSyncedCardLabel: cardLabel,
            lastSyncedPeriodDays: nextConfig.syncDays,
            lastSyncError: undefined,
            lastApiCallAt: nowMs,
            cardLastSynced: { [primaryAccount.id]: nowMs },
          };
          setConfig(syncedConfig);
          saveMonobankConfig(syncedConfig);
          onToast(
            addedCount > 0
              ? pickLang(
                  lang,
                  `Monobank connected (${info.name}) · loaded +${addedCount} operations`,
                  `Monobank подключён (${info.name}) · загружено +${addedCount} опер.`,
                  `Monobank підключено (${info.name}) · завантажено +${addedCount} опер.`
                )
              : txs.length > 0
                ? pickLang(
                    lang,
                    `Monobank connected (${info.name}) · all ${txs.length} operations already imported`,
                    `Monobank подключён (${info.name}) · все ${txs.length} опер. уже в бюджете`,
                    `Monobank підключено (${info.name}) · усі ${txs.length} опер. вже в бюджеті`
                  )
                : pickLang(
                    lang,
                    `Monobank connected (${info.name}) · no operations in the last ${nextConfig.syncDays} days`,
                    `Monobank подключён (${info.name}) · за ${nextConfig.syncDays} дн. операций пока нет`,
                    `Monobank підключено (${info.name}) · за ${nextConfig.syncDays} дн. операцій поки немає`
                  )
          );
          return;
        } catch (syncErr) {
          // Record exact reason visibly so the user knows cards connected & why statement paused
          const nowMs = Date.now();
          const isRateLimited =
            syncErr instanceof MonobankApiError && syncErr.code === 'RATE_LIMITED';
          const reason = formatMonobankError(syncErr, lang);
          const failedSyncConfig: MonobankSavedConfig = {
            ...nextConfig,
            lastSyncStatus: 'error',
            lastSyncedCardLabel: cardLabel,
            lastSyncedPeriodDays: nextConfig.syncDays,
            lastSyncError: reason,
            lastApiCallAt: isRateLimited ? nowMs : undefined,
          };
          setConfig(failedSyncConfig);
          saveMonobankConfig(failedSyncConfig);
          onToast(
            pickLang(
              lang,
              `Monobank connected (${info.name}) — tap Sync in a moment to pull operations`,
              `Monobank подключён (${info.name}) — операции не успели загрузиться, см. статус ниже`,
              `Monobank підключено (${info.name}) — операції не встигли завантажитись, див. статус нижче`
            )
          );
          return;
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
      setConnectPhase('idle');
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
      const cardLabel = formatMonobankAccountLabel(targetAccount, lang);
      const syncStatus =
        addedCount > 0 ? 'loaded' : txs.length > 0 ? 'up_to_date' : 'empty';

      const updated: MonobankSavedConfig = {
        ...config,
        lastSyncedAt: new Date(nowMs).toISOString(),
        lastSyncedAdded: addedCount,
        lastSyncedTotal: txs.length,
        lastSyncStatus: syncStatus,
        lastSyncedCardLabel: cardLabel,
        lastSyncedPeriodDays: config.syncDays,
        lastSyncError: undefined,
        lastApiCallAt: nowMs,
        cardLastSynced: {
          ...cardMap,
          [targetAccount.id]: nowMs,
        },
      };
      setConfig(updated);
      saveMonobankConfig(updated);

      const remainingCards = selectedAccounts.length - 1;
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
      const errText = formatMonobankError(err, lang);
      setErrorMsg(errText);
      const isRateLimited = err instanceof MonobankApiError && err.code === 'RATE_LIMITED';
      const failedUpdate: MonobankSavedConfig = {
        ...config,
        lastSyncStatus: 'error',
        lastSyncError: errText,
        lastApiCallAt: isRateLimited ? Date.now() : config.lastApiCallAt,
      };
      setConfig(failedUpdate);
      saveMonobankConfig(failedUpdate);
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

  const syncSummary = config?.connected ? summarizeMonobankSyncResult(config, lang) : null;
  const cooldownTotalSec = Math.round(MONOBANK_RATE_LIMIT_MS / 1000);
  const cooldownProgressPct =
    cooldownSecLeft > 0 ? Math.min(100, Math.max(2, ((cooldownTotalSec - cooldownSecLeft) / cooldownTotalSec) * 100)) : 100;

  const guideSteps = [
    {
      title: pickLang(lang, 'Open & tap QR', 'Откройте и нажмите QR', 'Відкрийте та натисніть QR'),
      desc: pickLang(
        lang,
        'Open api.monobank.ua and tap the QR code — the Monobank app launches automatically.',
        'Откройте api.monobank.ua и нажмите на QR-код — сразу откроется приложение Monobank.',
        'Відкрийте api.monobank.ua і натисніть на QR-код — одразу відкриється додаток Monobank.'
      ),
    },
    {
      title: pickLang(lang, 'Activate & copy', 'Активируйте токен', 'Активуйте токен'),
      desc: pickLang(
        lang,
        'Confirm in Monobank, return to the page, tap "Activate" and copy your key.',
        'Подтвердите вход, вернитесь на страницу, нажмите «Активировать» и скопируйте ключ.',
        'Підтвердіть вхід, поверніться на сторінку, натисніть «Активувати» та скопіюйте ключ.'
      ),
    },
    {
      title: pickLang(lang, 'Paste & connect', 'Вставьте и подключите', 'Вставте та підключіть'),
      desc: pickLang(
        lang,
        'Paste the key below — your real cards and recent operations load right away.',
        'Вставьте ключ в поле ниже — ваши карты и последние операции загрузятся сразу.',
        'Вставте ключ у поле нижче — ваші картки та останні операції завантажаться одразу.'
      ),
    },
  ];

  const bannerToneClasses: Record<'success' | 'info' | 'warning' | 'error', string> = {
    success:
      'border-emerald-500/45 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200',
    info:
      'border-sky-500/40 bg-sky-500/10 text-sky-900 dark:text-sky-200',
    warning:
      'border-amber-500/45 bg-amber-500/10 text-amber-900 dark:text-amber-200',
    error:
      'border-rose-500/45 bg-rose-500/10 text-rose-800 dark:text-rose-200',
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

        {/* DISCONNECTED: Styled collapsible designer guide + token form */}
        {!config?.connected ? (
          <div className="space-y-2.5">
            <div
              data-testid="monobank-guide-box"
              data-guide-style={uiStyle}
              className={`p-2.5 transition-all ${guideTheme.containerClass}`}
              style={{ fontFamily: guideTheme.fontFamily }}
            >
              <button
                type="button"
                data-testid="monobank-guide-toggle"
                aria-expanded={guideExpanded}
                onClick={() => setGuideExpanded((v) => !v)}
                className="w-full flex items-center justify-between gap-2 text-left cursor-pointer"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="text-base leading-none shrink-0 select-none"
                    aria-hidden="true"
                  >
                    {guideTheme.toggleBadge}
                  </span>
                  <div className="min-w-0">
                    <div
                      className="text-[11.5px] font-extrabold leading-tight truncate"
                      style={{ fontFamily: guideTheme.headingFontFamily }}
                    >
                      {pickLang(
                        lang,
                        'How to get your key in 1 min',
                        'Как подключить с телефона за 1 мин',
                        'Як підключити з телефону за 1 хв'
                      )}
                    </div>
                    <div
                      className={`text-[9.5px] font-bold leading-tight mt-0.5 ${guideTheme.headerAccentClass}`}
                    >
                      {guideTheme.togglePillText(lang)}
                    </div>
                  </div>
                </div>
                <span
                  className={`inline-flex items-center gap-0.5 text-[10px] font-extrabold shrink-0 ${guideTheme.headerAccentClass}`}
                >
                  <span>
                    {guideExpanded
                      ? pickLang(lang, 'Hide', 'Скрыть', 'Сховати')
                      : pickLang(lang, 'Show', 'Открыть', 'Відкрити')}
                  </span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 transition-transform duration-200 ${
                      guideExpanded ? 'rotate-180' : ''
                    }`}
                  />
                </span>
              </button>

              {guideExpanded && (
                <div
                  data-testid="monobank-guide-content"
                  className="mt-2.5 pt-2 border-t border-current/10 space-y-2"
                >
                  {guideTheme.dividerOrnament && (
                    <div className="flex items-center justify-center gap-2 text-[10px] opacity-65 select-none">
                      <span className="h-px flex-1 bg-current opacity-30" />
                      <span>{guideTheme.dividerOrnament}</span>
                      <span className="h-px flex-1 bg-current opacity-30" />
                    </div>
                  )}

                  <div className="space-y-1.5">
                    {guideSteps.map((step, idx) => (
                      <div
                        key={idx}
                        data-testid={`monobank-guide-step-${idx + 1}`}
                        className={`flex items-start gap-2.5 ${guideTheme.stepCardClass}`}
                      >
                        <div
                          className={`w-6 h-6 shrink-0 flex items-center justify-center text-[10.5px] font-black mt-0.5 ${guideTheme.stepBadgeClass}`}
                          style={{ fontFamily: guideTheme.headingFontFamily }}
                        >
                          {guideTheme.stepMarkers[idx]}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div
                            className="text-[11.5px] font-extrabold leading-snug flex items-center gap-1.5"
                            style={{ fontFamily: guideTheme.headingFontFamily }}
                          >
                            <span aria-hidden="true" className="text-[12.5px] leading-none">
                              {guideTheme.stepEmojis[idx]}
                            </span>
                            <span>{step.title}</span>
                          </div>
                          <p
                            className={`text-[10.5px] font-medium leading-snug mt-0.5 ${
                              uiStyle === 'gothic' ? 'text-amber-100/80' : 'text-muted'
                            }`}
                          >
                            {step.desc}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Compact PC/Phone hint */}
                  <div
                    className={`px-2.5 py-1.5 text-[10px] font-bold leading-snug flex items-center gap-1.5 ${guideTheme.tipClass}`}
                  >
                    <span aria-hidden="true" className="shrink-0">
                      {guideTheme.tipEmoji}
                    </span>
                    <span>
                      {pickLang(
                        lang,
                        'On PC? Simply scan the QR code with the Monobank mobile app.',
                        'С компьютера? Просто отсканируйте QR-код камерой в Monobank.',
                        'З компʼютера? Просто відскануйте QR-код камерою у Monobank.'
                      )}
                    </span>
                  </div>

                  {/* Styled CTA button */}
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
                    className={`w-full py-2 px-3 text-[11px] font-black flex items-center justify-center gap-1.5 transition-all ${guideTheme.ctaClass}`}
                    style={{ fontFamily: guideTheme.headingFontFamily }}
                  >
                    <span aria-hidden="true">{guideTheme.ctaEmoji}</span>
                    <span>
                      {pickLang(
                        lang,
                        'Open api.monobank.ua',
                        'Открыть api.monobank.ua',
                        'Відкрити api.monobank.ua'
                      )}
                    </span>
                    <ExternalLink className="w-3.5 h-3.5 shrink-0 opacity-85" />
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
              className="w-full py-2.5 px-3 rounded-[var(--radius-input)] text-xs font-black text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-75 flex items-center justify-center gap-1.5 text-center whitespace-normal leading-snug transition-colors cursor-pointer"
            >
              {connecting ? (
                <RefreshCw className="w-3.5 h-3.5 shrink-0 animate-spin" />
              ) : (
                <Shield className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>
                {connectPhase === 'checking'
                  ? pickLang(
                      lang,
                      'Verifying token & cards...',
                      'Проверяем ключ и карты...',
                      'Перевіряємо ключ і картки...'
                    )
                  : connectPhase === 'loading_ops'
                    ? pickLang(
                        lang,
                        'Loading card operations...',
                        'Загружаем операции по карте...',
                        'Завантажуємо операції за карткою...'
                      )
                    : pickLang(lang, 'Connect Monobank', 'Подключить Monobank', 'Підключити Monobank')}
              </span>
            </button>
          </div>
        ) : (
          /* CONNECTED STATE: Clear sync status banner + Multi-card list + Auto-Sync + Period + Cooldown-aware button */
          <div className="space-y-2.5" data-testid="monobank-connected-panel">
            {/* Impossible-to-miss sync result status banner so user always knows if data pulled */}
            {syncSummary && (
              <div
                data-testid="monobank-sync-status"
                data-sync-tone={syncSummary.tone}
                className={`rounded-[var(--radius-input)] border px-2.5 py-2 flex items-start gap-2 ${
                  bannerToneClasses[syncSummary.tone]
                }`}
              >
                {syncSummary.tone === 'error' ? (
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                ) : syncSummary.tone === 'warning' ? (
                  <Clock className="w-4 h-4 shrink-0 mt-0.5" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                )}
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] font-black leading-snug break-words">
                    {syncSummary.headline}
                  </div>
                  <div className="text-[10px] font-bold opacity-85 leading-snug mt-0.5 break-words">
                    {syncSummary.detail}
                  </div>
                </div>
              </div>
            )}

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
                                ? ` · ✓ ${new Date(syncedMs).toLocaleTimeString([], {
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

            {/* Manual Sync Now Button with explicit post-sync state + live cooldown progress bar */}
            <div className="space-y-1">
              <button
                type="button"
                data-testid="monobank-sync-btn"
                disabled={syncing || cooldownSecLeft > 0}
                onClick={() => void handleSyncNow()}
                className={`relative overflow-hidden w-full py-2.5 px-3 rounded-[var(--radius-input)] text-xs font-black text-white flex items-center justify-center gap-1.5 text-center whitespace-normal leading-snug shadow-sm transition-colors ${
                  cooldownSecLeft > 0
                    ? 'bg-emerald-700/85 cursor-not-allowed'
                    : 'bg-emerald-600 hover:bg-emerald-700 cursor-pointer disabled:opacity-65'
                }`}
              >
                {cooldownSecLeft > 0 ? (
                  <Clock className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${syncing ? 'animate-spin' : ''}`} />
                )}
                <span>
                  {syncing
                    ? pickLang(lang, 'Syncing operations...', 'Загрузка операций...', 'Завантаження операцій...')
                    : cooldownSecLeft > 0
                      ? config.lastSyncStatus === 'error'
                        ? pickLang(
                            lang,
                            `Retry available in ${cooldownSecLeft}s`,
                            `Повтор доступен через ${cooldownSecLeft} сек`,
                            `Повтор доступний за ${cooldownSecLeft} сек`
                          )
                        : pickLang(
                            lang,
                            `Synced ✓ · next refresh in ${cooldownSecLeft}s`,
                            `Данные загружены ✓ · след. запрос через ${cooldownSecLeft} сек`,
                            `Дані завантажено ✓ · наст. запит за ${cooldownSecLeft} сек`
                          )
                      : pickLang(
                          lang,
                          'Sync now',
                          'Синхронизировать сейчас',
                          'Синхронізувати зараз'
                        )}
                </span>
                {cooldownSecLeft > 0 && (
                  <span
                    aria-hidden="true"
                    className="absolute bottom-0.5 inset-x-4 h-[3px] rounded-full bg-black/20 overflow-hidden"
                  >
                    <span
                      className="block h-full rounded-full bg-white/80 transition-all duration-1000 ease-linear"
                      style={{ width: `${cooldownProgressPct}%` }}
                    />
                  </span>
                )}
              </button>

              {cooldownSecLeft > 0 && (
                <div className="text-[10px] font-bold text-muted text-center leading-snug">
                  {pickLang(
                    lang,
                    'Monobank allows 1 request per minute — initial data is already pulled',
                    'Лимит Monobank: 1 запрос в минуту — первичные данные уже загружены выше',
                    'Ліміт Monobank: 1 запит на хвилину — первинні дані вже завантажено вище'
                  )}
                </div>
              )}
            </div>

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

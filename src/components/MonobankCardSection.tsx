import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Bell,
  CheckCircle2,
  ChevronDown,
  Clock,
  CreditCard,
  ExternalLink,
  Eye,
  EyeOff,
  History,
  Landmark,
  RefreshCw,
  Shield,
  Unlink,
  Webhook,
} from 'lucide-react';
import { pickLang } from '../data/constants';
import type { ExchangeRates, LangCode, Transaction, UiStyle } from '../types';
import {
  loadMonobankNotificationsEnabled,
  saveMonobankNotificationsEnabled,
  syncNativeMonobankBackground,
} from '../utils/autoBackup';
import { tryOpenNativeExternalUrl } from '../utils/googleSheetsTemplate';
import {
  MONOBANK_CONFIG_EVENT,
  MONOBANK_PORTAL_URL,
  MONOBANK_RATE_LIMIT_MS,
  MONOBANK_SYNCING_EVENT,
  MonobankApiError,
  convertMonobankStatementWithLocalization,
  fetchMonobankClientInfo,
  fetchMonobankStatement,
  formatMonobankAccountLabel,
  formatMonobankError,
  formatMonobankOwnBalance,
  isValidMonobankTokenFormat,
  isValidMonobankWebhookUrl,
  loadMonobankConfig,
  maskMonobankToken,
  pickDefaultSelectedAccountIds,
  registerMonobankWebhook,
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

const HISTORY_DAY_OPTIONS = [1, 2, 3, 5, 7, 10, 14, 21, 30] as const;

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
      'font-mono text-[0.72rem] tracking-tight border border-slate-400/50 dark:border-slate-500/60 bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 rounded-sm',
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
  const [connectPhase, setConnectPhase] = useState<'idle' | 'checking'>('idle');
  const [syncing, setSyncing] = useState(false);
  const [externalSyncing, setExternalSyncing] = useState(false);
  const [syncingCardLabel, setSyncingCardLabel] = useState<string | undefined>(undefined);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [cooldownSecLeft, setCooldownSecLeft] = useState<number>(0);
  const [notifEnabled, setNotifEnabled] = useState<boolean>(() =>
    loadMonobankNotificationsEnabled()
  );
  const [webhookExpanded, setWebhookExpanded] = useState(false);
  const [webhookInput, setWebhookInput] = useState<string>(() => loadMonobankConfig()?.webHookUrl || '');
  const [webhookBusy, setWebhookBusy] = useState(false);

  const connecting = connectPhase !== 'idle';
  const isAnySyncing = syncing || externalSyncing;
  const guideTheme = GUIDE_STYLE_THEMES[uiStyle] || GUIDE_STYLE_THEMES.base;

  const handleToggleNotifications = async () => {
    try {
      if (notifEnabled) {
        saveMonobankNotificationsEnabled(false);
        setNotifEnabled(false);
        syncNativeMonobankBackground(config, lang);
        onToast(
          pickLang(
            lang,
            'New operation alerts disabled',
            'Уведомления о новых операциях отключены',
            'Сповіщення про нові операції вимкнено'
          )
        );
        return;
      }

      const w = window as unknown as {
        NeuroMintMonobankBg?: { postMessage?: (msg: string) => void };
      };
      if (typeof w.NeuroMintMonobankBg?.postMessage === 'function') {
        w.NeuroMintMonobankBg.postMessage(JSON.stringify({ action: 'requestPermission' }));
        saveMonobankNotificationsEnabled(true);
        setNotifEnabled(true);
        syncNativeMonobankBackground(config, lang);
        onToast(
          pickLang(
            lang,
            'System notifications enabled for new Monobank operations',
            'Уведомления о новых операциях Monobank включены',
            'Сповіщення про нові операції Monobank увімкнено'
          )
        );
        return;
      }

      if (typeof Notification !== 'undefined') {
        if (Notification.permission === 'granted') {
          saveMonobankNotificationsEnabled(true);
          setNotifEnabled(true);
          onToast(
            pickLang(
              lang,
              'Notifications enabled — new card operations will alert you',
              'Уведомления включены — вы получите оповещение о новых операциях',
              'Сповіщення увімкнено — ви отримаєте повідомлення про нові операції'
            )
          );
          return;
        }
        try {
          const res = await Notification.requestPermission();
          if (res === 'granted' || res === 'default') {
            saveMonobankNotificationsEnabled(true);
            setNotifEnabled(true);
            onToast(
              pickLang(
                lang,
                'Notifications enabled — new card operations will alert you',
                'Уведомления включены — вы получите оповещение о новых операциях',
                'Сповіщення увімкнено — ви отримаєте повідомлення про нові операції'
              )
            );
            return;
          }
        } catch {
          // Fall through to local preference save
        }
      }

      // Persist preference even in restricted WebView/browser contexts so the toggle never resets on restart
      saveMonobankNotificationsEnabled(true);
      setNotifEnabled(true);
      onToast(
        pickLang(
          lang,
          'New operation alerts enabled',
          'Уведомления о новых операциях включены',
          'Сповіщення про нові операції увімкнено'
        )
      );
    } catch {
      // ignore
    }
  };

  // Stay synchronized in real time when App.tsx background auto-sync or local actions update status/config
  useEffect(() => {
    const onExternalUpdate = () => {
      const latest = loadMonobankConfig();
      setConfig(latest);
      if (latest?.token) {
        setSessionToken((prev) => prev || latest.token || '');
      }
    };
    const onSyncingChanged = (e: Event) => {
      const detail = (e as CustomEvent<{ syncing?: boolean; cardLabel?: string }>).detail;
      setExternalSyncing(Boolean(detail?.syncing));
      setSyncingCardLabel(detail?.syncing ? detail.cardLabel : undefined);
    };
    window.addEventListener(MONOBANK_CONFIG_EVENT, onExternalUpdate);
    window.addEventListener(MONOBANK_SYNCING_EVENT, onSyncingChanged);
    window.addEventListener('storage', onExternalUpdate);
    return () => {
      window.removeEventListener(MONOBANK_CONFIG_EVENT, onExternalUpdate);
      window.removeEventListener(MONOBANK_SYNCING_EVENT, onSyncingChanged);
      window.removeEventListener('storage', onExternalUpdate);
    };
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
      const nowSec = Math.floor(Date.now() / 1000);
      const nextConfig: MonobankSavedConfig = {
        connected: true,
        clientName: info.name,
        accounts: info.accounts,
        selectedAccountIds,
        autoSync: true,
        syncDays: 7,
        liveSinceSec: nowSec,
        rememberToken,
        token: rememberToken ? clean : undefined,
        cardLastSynced: {},
        webHookUrl: info.webHookUrl,
      };
      setSessionToken(clean);
      setConfig(nextConfig);
      setWebhookInput(info.webHookUrl || '');
      saveMonobankConfig(nextConfig);
      // Enable push/system notifications out of the box when connecting Monobank
      saveMonobankNotificationsEnabled(true);
      setNotifEnabled(true);
      try {
        const w = window as unknown as {
          NeuroMintMonobankBg?: { postMessage?: (msg: string) => void };
        };
        if (typeof w.NeuroMintMonobankBg?.postMessage === 'function') {
          w.NeuroMintMonobankBg.postMessage(JSON.stringify({ action: 'requestPermission' }));
        }
      } catch {
        // non-fatal
      }
      syncNativeMonobankBackground(nextConfig, lang);
      setTokenInput('');
      setErrorMsg(null);

      // Live auto-sync starts immediately from now without pulling old historical operations
      onToast(
        pickLang(
          lang,
          `Monobank connected (${info.name}) — live auto-sync & alerts are active`,
          `Monobank подключён (${info.name}) — автосинхронизация и уведомления активны`,
          `Monobank підключено (${info.name}) — автосинхронізація та сповіщення активні`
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

    const targetCardLabel = formatMonobankAccountLabel(targetAccount, lang);
    const freshBeforeSync = loadMonobankConfig() || config;
    const effectiveSyncDays = freshBeforeSync.syncDays || config.syncDays || 7;
    setSyncing(true);
    setSyncingCardLabel(targetCardLabel);
    try {
      const items = await fetchMonobankStatement(activeToken, targetAccount.id, effectiveSyncDays);
      const nowMs = Date.now();
      const txs = await convertMonobankStatementWithLocalization(
        items,
        targetAccount.currencyCode,
        rates,
        lang
      );
      const { addedCount, skippedCount } = onMergeBankTransactions(txs);
      const syncStatus =
        addedCount > 0 ? 'loaded' : txs.length > 0 ? 'up_to_date' : 'empty';

      const freshBase = loadMonobankConfig() || config;
      const updated: MonobankSavedConfig = {
        ...freshBase,
        lastSyncedAt: new Date(nowMs).toISOString(),
        lastSyncedAdded: addedCount,
        lastSyncedTotal: txs.length,
        lastSyncStatus: syncStatus,
        lastSyncedCardLabel: targetCardLabel,
        lastSyncedPeriodDays: freshBase.syncDays,
        lastSyncError: undefined,
        lastApiCallAt: nowMs,
        cardLastSynced: {
          ...(freshBase.cardLastSynced || cardMap),
          [targetAccount.id]: nowMs,
        },
      };
      setConfig(updated);
      setCooldownSecLeft(Math.ceil(MONOBANK_RATE_LIMIT_MS / 1000));
      saveMonobankConfig(updated);

      const remainingCards = selectedAccounts.length - 1;
      onToast(
        addedCount > 0
          ? pickLang(
              lang,
              `${targetCardLabel}: +${addedCount} operations`,
              `${targetCardLabel}: +${addedCount} новых опер.`,
              `${targetCardLabel}: +${addedCount} нових опер.`
            )
          : remainingCards > 0 && freshBase.autoSync
            ? pickLang(
                lang,
                `${targetCardLabel} up to date (${skippedCount} existing) — next card auto-syncs in 60s`,
                `${targetCardLabel} актуальна — следующая карта догрузится автоматически через 60 сек`,
                `${targetCardLabel} актуальна — наступна картка довантажиться автоматично за 60 сек`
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
      const freshBase = loadMonobankConfig() || config;
      const nowMs = Date.now();
      const failedUpdate: MonobankSavedConfig = {
        ...freshBase,
        lastSyncStatus: 'error',
        lastSyncedCardLabel: targetCardLabel,
        lastSyncError: errText,
        lastApiCallAt: isRateLimited ? nowMs : freshBase.lastApiCallAt,
      };
      setConfig(failedUpdate);
      if (isRateLimited) {
        setCooldownSecLeft(Math.ceil(MONOBANK_RATE_LIMIT_MS / 1000));
      }
      saveMonobankConfig(failedUpdate);
    } finally {
      setSyncing(false);
      setSyncingCardLabel(undefined);
    }
  };

  const handleSaveWebhook = async () => {
    if (!config || webhookBusy) return;
    setErrorMsg(null);
    const activeToken = sanitizeMonobankToken(sessionToken || config.token || '');
    if (!isValidMonobankTokenFormat(activeToken)) {
      setErrorMsg(
        pickLang(
          lang,
          'Paste your Monobank token first to configure a webhook',
          'Сначала укажите токен Monobank для настройки Webhook',
          'Спочатку вкажіть токен Monobank для налаштування Webhook'
        )
      );
      return;
    }
    const cleanUrl = webhookInput.trim();
    if (!isValidMonobankWebhookUrl(cleanUrl)) {
      setErrorMsg(
        pickLang(
          lang,
          'Webhook URL must start with https://',
          'URL вебхука должен начинаться с https://',
          'URL вебхука має починатися з https://'
        )
      );
      return;
    }
    setWebhookBusy(true);
    try {
      await registerMonobankWebhook(activeToken, cleanUrl);
      const next: MonobankSavedConfig = {
        ...config,
        webHookUrl: cleanUrl || undefined,
      };
      setConfig(next);
      saveMonobankConfig(next);
      onToast(
        cleanUrl
          ? pickLang(
              lang,
              'Monobank Webhook registered',
              'Webhook Monobank подключён',
              'Webhook Monobank підключено'
            )
          : pickLang(
              lang,
              'Monobank Webhook cleared',
              'Webhook Monobank отключён',
              'Webhook Monobank вимкнено'
            )
      );
    } catch (err) {
      setErrorMsg(formatMonobankError(err, lang));
    } finally {
      setWebhookBusy(false);
    }
  };

  const handleDisconnect = () => {
    setConfig(null);
    setSessionToken('');
    setTokenInput('');
    setWebhookInput('');
    setErrorMsg(null);
    setCooldownSecLeft(0);
    saveMonobankConfig(null);
    syncNativeMonobankBackground(null, lang);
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

  const syncSummary = config?.connected
    ? summarizeMonobankSyncResult(config, lang, {
        isSyncing: isAnySyncing,
        syncingCardLabel,
      })
    : null;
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
      title: pickLang(lang, 'Paste & choose cards', 'Вставьте и выберите карты', 'Вставте та оберіть картки'),
      desc: pickLang(
        lang,
        'Paste the key below, choose your cards & period, then load operations.',
        'Вставьте ключ ниже, выберите нужные карты и период, затем загрузите операции.',
        'Вставте ключ нижче, оберіть потрібні картки та період, потім завантажте операції.'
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
              className={`p-3 transition-all ${guideTheme.containerClass}`}
              style={{ fontFamily: guideTheme.fontFamily }}
            >
              <button
                type="button"
                data-testid="monobank-guide-toggle"
                aria-expanded={guideExpanded}
                onClick={() => setGuideExpanded((v) => !v)}
                className="w-full flex items-start justify-between gap-2 text-left cursor-pointer"
              >
                <div className="flex items-start gap-2 min-w-0 flex-1">
                  <span
                    className="text-[1.1rem] leading-none shrink-0 select-none mt-0.5"
                    aria-hidden="true"
                  >
                    {guideTheme.toggleBadge}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div
                      data-testid="monobank-guide-heading"
                      className="text-[0.84rem] font-extrabold leading-snug whitespace-normal break-words"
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
                      className={`text-[0.72rem] font-bold leading-snug mt-0.5 whitespace-normal break-words ${guideTheme.headerAccentClass}`}
                    >
                      {guideTheme.togglePillText(lang)}
                    </div>
                  </div>
                </div>
                <span
                  className={`inline-flex items-center gap-0.5 text-[0.75rem] font-extrabold shrink-0 mt-0.5 ${guideTheme.headerAccentClass}`}
                >
                  <span>
                    {guideExpanded
                      ? pickLang(lang, 'Hide', 'Скрыть', 'Сховати')
                      : pickLang(lang, 'Show', 'Открыть', 'Відкрити')}
                  </span>
                  <ChevronDown
                    className={`w-[0.95rem] h-[0.95rem] transition-transform duration-200 ${
                      guideExpanded ? 'rotate-180' : ''
                    }`}
                  />
                </span>
              </button>

              {guideExpanded && (
                <div
                  data-testid="monobank-guide-content"
                  className="mt-3 pt-2.5 border-t border-current/10 space-y-2.5"
                >
                  {guideTheme.dividerOrnament && (
                    <div className="flex items-center justify-center gap-2 text-[0.75rem] opacity-65 select-none">
                      <span className="h-px flex-1 bg-current opacity-30" />
                      <span>{guideTheme.dividerOrnament}</span>
                      <span className="h-px flex-1 bg-current opacity-30" />
                    </div>
                  )}

                  <div className="space-y-2">
                    {guideSteps.map((step, idx) => (
                      <div
                        key={idx}
                        data-testid={`monobank-guide-step-${idx + 1}`}
                        className={`flex items-start gap-2.5 ${guideTheme.stepCardClass}`}
                      >
                        <div
                          className={`w-[1.65rem] h-[1.65rem] shrink-0 flex items-center justify-center text-[0.75rem] font-black mt-0.5 ${guideTheme.stepBadgeClass}`}
                          style={{ fontFamily: guideTheme.headingFontFamily }}
                        >
                          {guideTheme.stepMarkers[idx]}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div
                            className="text-[0.84rem] font-extrabold leading-snug flex items-start gap-1.5"
                            style={{ fontFamily: guideTheme.headingFontFamily }}
                          >
                            <span aria-hidden="true" className="text-[0.92rem] leading-snug shrink-0">
                              {guideTheme.stepEmojis[idx]}
                            </span>
                            <span className="min-w-0 flex-1 break-words">{step.title}</span>
                          </div>
                          <p
                            className={`text-[0.78rem] font-medium leading-snug mt-0.5 break-words ${
                              uiStyle === 'gothic' ? 'text-amber-100/85' : 'text-muted'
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
                    className={`px-3 py-2 text-[0.76rem] font-bold leading-snug flex items-start gap-2 ${guideTheme.tipClass}`}
                  >
                    <span aria-hidden="true" className="shrink-0 text-[0.9rem] leading-snug">
                      {guideTheme.tipEmoji}
                    </span>
                    <span className="break-words">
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
                    className={`w-full py-2.5 px-3 text-[0.82rem] font-black flex items-center justify-center gap-1.5 text-center whitespace-normal leading-snug transition-all ${guideTheme.ctaClass}`}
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
                    <ExternalLink className="w-[0.95rem] h-[0.95rem] shrink-0 opacity-85" />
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
                  : pickLang(lang, 'Connect Monobank', 'Подключить Monobank', 'Підключити Monobank')}
              </span>
            </button>
          </div>
        ) : (
          /* CONNECTED STATE: Real-time sync status banner + Multi-card list + Auto-Sync + Period + Controlled Load button */
          <div className="space-y-2.5" data-testid="monobank-connected-panel">
            {/* Real-time status banner updating live on selection changes, loading & sync completion */}
            {syncSummary && (
              <div
                data-testid="monobank-sync-status"
                data-sync-tone={syncSummary.tone}
                className={`rounded-[var(--radius-input)] border px-2.5 py-2 flex items-start gap-2 transition-colors ${
                  bannerToneClasses[syncSummary.tone]
                }`}
              >
                {isAnySyncing ? (
                  <RefreshCw className="w-4 h-4 shrink-0 mt-0.5 animate-spin" />
                ) : syncSummary.tone === 'error' ? (
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                ) : syncSummary.tone === 'warning' ? (
                  <Clock className="w-4 h-4 shrink-0 mt-0.5" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                )}
                <div className="min-w-0 flex-1">
                  <div className="text-[0.76rem] font-black leading-snug break-words">
                    {syncSummary.headline}
                  </div>
                  <div className="text-[0.7rem] font-bold opacity-85 leading-snug mt-0.5 break-words">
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

            {/* Push / System Notifications for new operations (persisted across restarts) */}
            <div className="rounded-[var(--radius-input)] app-surface border px-2.5 py-2">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0 flex items-center gap-2">
                  <Bell className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-[11px] font-extrabold leading-tight">
                      {pickLang(lang, 'New operation alerts', 'Уведомления о новых операциях', 'Сповіщення про нові операції')}
                    </div>
                    <div className="text-[10px] text-muted leading-tight">
                      {notifEnabled
                        ? pickLang(lang, 'Active (app open & background)', 'Активны (в приложении и в фоне)', 'Активні (у додатку та у фоні)')
                        : pickLang(lang, 'Get alerted when card spend arrives', 'Оповещать при появлении трат по карте', 'Повідомляти про нові витрати з картки')}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={notifEnabled}
                  data-testid="monobank-notif-btn"
                  onClick={() => void handleToggleNotifications()}
                  className={`relative inline-flex h-5.5 w-10 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                    notifEnabled
                      ? 'bg-emerald-600'
                      : 'bg-slate-400/45 dark:bg-slate-600/70'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                      notifEnabled ? 'translate-x-5' : 'translate-x-0.75'
                    }`}
                  />
                </button>
              </div>
            </div>

            {/* Optional Historical Pull — compact past-days dropdown + optional button */}
            <div className="rounded-[var(--radius-input)] border border-slate-400/25 p-2.5 space-y-2 app-surface">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <History className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                  <span className="text-[11px] font-extrabold leading-tight">
                    {pickLang(
                      lang,
                      'Load past operations (optional)',
                      'Загрузить старые операции (необязательно)',
                      'Завантажити старі операції (необовʼязково)'
                    )}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <select
                  data-testid="monobank-history-days-select"
                  aria-label={pickLang(lang, 'Past days to load', 'За сколько прошлых дней загрузить', 'За скільки минулих днів завантажити')}
                  value={config.syncDays}
                  onChange={(e) => handleChangeSyncDays(Number(e.target.value) || 7)}
                  className="app-input flex-1 min-w-0 px-2.5 py-2 text-xs font-extrabold cursor-pointer"
                >
                  {HISTORY_DAY_OPTIONS.map((days) => (
                    <option key={days} value={days}>
                      {pickLang(
                        lang,
                        `Last ${days} ${days === 1 ? 'day' : 'days'}`,
                        `За последние ${days} ${days === 1 ? 'день' : days <= 4 ? 'дня' : 'дней'}`,
                        `За останні ${days} ${days === 1 ? 'день' : days <= 4 ? 'дні' : 'днів'}`
                      )}
                    </option>
                  ))}
                </select>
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

              {/* Controlled Optional History Load Button — minimal "Данные загружены · N сек" during 60s cooldown */}
              <button
                type="button"
                data-testid="monobank-sync-btn"
                disabled={isAnySyncing || cooldownSecLeft > 0}
                onClick={() => void handleSyncNow()}
                className={`relative overflow-hidden w-full py-2 px-3 rounded-[var(--radius-input)] text-xs font-black text-white flex items-center justify-center gap-1.5 text-center whitespace-normal leading-snug shadow-sm transition-colors ${
                  cooldownSecLeft > 0
                    ? 'bg-emerald-700/85 cursor-not-allowed'
                    : 'bg-emerald-600 hover:bg-emerald-700 cursor-pointer disabled:opacity-65'
                }`}
              >
                {cooldownSecLeft > 0 ? (
                  <Clock className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${isAnySyncing ? 'animate-spin' : ''}`} />
                )}
                <span>
                  {isAnySyncing
                    ? pickLang(lang, 'Loading operations...', 'Загрузка операций...', 'Завантаження операцій...')
                    : cooldownSecLeft > 0
                      ? pickLang(
                          lang,
                          `Data loaded · ${cooldownSecLeft}s`,
                          `Данные загружены · ${cooldownSecLeft} сек`,
                          `Дані завантажено · ${cooldownSecLeft} сек`
                        )
                      : pickLang(
                          lang,
                          'Load past operations',
                          'Загрузить старые операции',
                          'Завантажити старі операції'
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
            </div>

            {/* Optional Real-Time Webhook Relay (for Cloudflare Worker / FCM sub-second pushes) */}
            <div className="rounded-[var(--radius-input)] app-surface border px-2.5 py-2 space-y-2">
              <button
                type="button"
                data-testid="monobank-webhook-toggle"
                aria-expanded={webhookExpanded}
                onClick={() => setWebhookExpanded((v) => !v)}
                className="w-full flex items-center justify-between gap-2 text-left cursor-pointer"
              >
                <div className="min-w-0 flex items-center gap-2">
                  <Webhook className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-[11px] font-extrabold leading-tight">
                      {pickLang(lang, 'Instant Push Webhook', 'Мгновенный Webhook (push)', 'Миттєвий Webhook (push)')}
                    </div>
                    <div className="text-[10px] text-muted leading-tight truncate">
                      {config.webHookUrl
                        ? config.webHookUrl
                        : pickLang(
                            lang,
                            'Optional HTTPS endpoint (e.g. Cloudflare Worker)',
                            'Опциональный HTTPS-адрес (напр., Cloudflare Worker)',
                            'Опціональна HTTPS-адреса (напр., Cloudflare Worker)'
                          )}
                    </div>
                  </div>
                </div>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-muted shrink-0 transition-transform ${
                    webhookExpanded ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {webhookExpanded && (
                <div data-testid="monobank-webhook-panel" className="space-y-2 pt-1.5 border-t border-slate-400/20">
                  <input
                    type="url"
                    data-testid="monobank-webhook-input"
                    value={webhookInput}
                    onFocus={handleInputFocus}
                    onChange={(e) => {
                      setWebhookInput(e.target.value);
                      if (errorMsg) setErrorMsg(null);
                    }}
                    placeholder="https://your-worker.workers.dev/monobank"
                    autoComplete="off"
                    spellCheck={false}
                    className="app-input w-full px-2.5 py-1.5 text-xs font-bold"
                  />
                  <button
                    type="button"
                    data-testid="monobank-webhook-save-btn"
                    disabled={webhookBusy}
                    onClick={() => void handleSaveWebhook()}
                    className="w-full py-1.5 px-3 rounded-[var(--radius-input)] text-[11px] font-black text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-65 cursor-pointer transition-colors"
                  >
                    {webhookBusy
                      ? pickLang(lang, 'Saving...', 'Сохраняем...', 'Зберігаємо...')
                      : webhookInput.trim()
                        ? pickLang(lang, 'Register Webhook', 'Применить Webhook', 'Застосувати Webhook')
                        : pickLang(lang, 'Clear Webhook', 'Отключить Webhook', 'Вимкнути Webhook')}
                  </button>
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

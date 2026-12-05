import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Mic, Moon, Sun } from 'lucide-react';
import { AnalyticsTab } from './components/AnalyticsTab';
import { CalendarModal } from './components/CalendarModal';
import { FullscreenChartModal } from './components/FullscreenChartModal';
import { HeroBalanceCard } from './components/HeroBalanceCard';
import { OperationsTab } from './components/OperationsTab';
import { PlanEditorModal, type PlanEditorTarget } from './components/PlanEditorModal';
import { PlanTab } from './components/PlanTab';
import { SettingsModal } from './components/SettingsModal';
import { SplashLoader } from './components/SplashLoader';
import { TransactionModal } from './components/TransactionModal';
import { UnifiedDatePickerModal } from './components/UnifiedDatePickerModal';
import { VoiceModal } from './components/VoiceModal';
import {
  EXPENSE_CATEGORIES,
  I18N,
  INCOME_CATEGORIES,
  INITIAL_TRANSACTIONS,
  STORAGE_KEY_COUNTRY,
  STORAGE_KEY_DEFCURR,
  STORAGE_KEY_LANG,
  STORAGE_KEY_ONBOARDED,
  STORAGE_KEY_PLAN,
  STORAGE_KEY_RATES,
  STORAGE_KEY_SCALE,
  STORAGE_KEY_STYLE,
  STORAGE_KEY_THEME,
  STORAGE_KEY_TX,
  countryById,
  pickLang,
} from './data/constants';
import type {
  ActiveTab,
  CategoryLimit,
  CurrencyCode,
  ExchangeRates,
  FullscreenChartPayload,
  LangCode,
  OperationsFilter,
  SavingsGoal,
  Transaction,
  TxType,
  UiStyle,
} from './types';
import { pad2 } from './utils/analyticsMath';
import { availableCurrenciesForCountry, convertCurrency, formatMoney, toUAH, txAmountUAH } from './utils/currency';
import { computeAvailableForGoalUAH, getPlanMonth, limitsAreHealthy } from './utils/forecastMath';

function safeStorageGet(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeStorageSet(key: string, val: string): void {
  try {
    localStorage.setItem(key, val);
  } catch {
    // ignore quota errors
  }
}

function loadInitialTransactions(): { items: Transaction[]; isDemoSeed: boolean } {
  try {
    const raw = safeStorageGet(STORAGE_KEY_TX);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return { items: parsed, isDemoSeed: false };
    }
  } catch {
    // fallback
  }
  return { items: INITIAL_TRANSACTIONS, isDemoSeed: true };
}

function loadInitialPlan(): { limits: CategoryLimit[]; goals: SavingsGoal[] } {
  try {
    const raw = safeStorageGet(STORAGE_KEY_PLAN);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return {
          limits: Array.isArray(parsed.limits) ? parsed.limits : [],
          goals: Array.isArray(parsed.goals) ? parsed.goals : [],
        };
      }
    }
  } catch {
    // ignore
  }
  return { limits: [], goals: [] };
}

interface UnifiedDateRequest {
  value: string;
  title: string;
  allowClear: boolean;
  onSelect: (iso: string) => void;
}

export default function App() {
  const initialTxLoad = useMemo(() => loadInitialTransactions(), []);
  const initialPlanLoad = useMemo(() => loadInitialPlan(), []);
  const now = useMemo(() => new Date(), []);

  const autostart = useMemo(() => {
    try {
      const sp = new URLSearchParams(window.location.search);
      return sp.get('autostart') === '1';
    } catch {
      return false;
    }
  }, []);

  // Settings & preferences
  const [onboarded, setOnboarded] = useState<boolean>(() => {
    if (autostart) return true;
    return safeStorageGet(STORAGE_KEY_ONBOARDED) === '1';
  });
  const [countryId, setCountryId] = useState<string>(() => safeStorageGet(STORAGE_KEY_COUNTRY) || 'UA');
  const [lang, setLang] = useState<LangCode>(() => {
    const stored = safeStorageGet(STORAGE_KEY_LANG);
    return stored === 'en' || stored === 'uk' || stored === 'ru' ? stored : 'ru';
  });
  const [defaultCurrency, setDefaultCurrency] = useState<CurrencyCode>(() => {
    const stored = safeStorageGet(STORAGE_KEY_DEFCURR);
    if (stored === 'UAH' || stored === 'USD' || stored === 'EUR' || stored === 'RUB') return stored;
    return 'UAH';
  });
  const [displayCurrency, setDisplayCurrency] = useState<CurrencyCode>(() => {
    const stored = safeStorageGet(STORAGE_KEY_DEFCURR);
    if (stored === 'UAH' || stored === 'USD' || stored === 'EUR' || stored === 'RUB') return stored;
    return 'UAH';
  });
  const [darkMode, setDarkMode] = useState<boolean>(() => safeStorageGet(STORAGE_KEY_THEME) === '1');
  const [uiStyle, setUiStyle] = useState<UiStyle>(() => {
    const stored = safeStorageGet(STORAGE_KEY_STYLE);
    if (
      stored === 'base' ||
      stored === 'minimal' ||
      stored === 'glass' ||
      stored === 'neomorph' ||
      stored === 'organic' ||
      stored === 'gothic'
    ) {
      return stored;
    }
    return 'base';
  });
  const [uiScale, setUiScale] = useState<number>(() => {
    const n = Number(safeStorageGet(STORAGE_KEY_SCALE));
    if (n >= 85 && n <= 125) return n;
    return 100;
  });

  // Exchange rates
  const [rates, setRates] = useState<ExchangeRates>(() => {
    try {
      const raw = safeStorageGet(STORAGE_KEY_RATES);
      if (raw) {
        const p = JSON.parse(raw);
        if (p && p.USD && p.EUR && p.RUB) return p;
      }
    } catch {
      // ignore
    }
    return { USD: 41.5, EUR: 45.2, RUB: 0.47 };
  });

  // Core data
  const [transactions, setTransactions] = useState<Transaction[]>(initialTxLoad.items);
  const [limits, setLimits] = useState<CategoryLimit[]>(initialPlanLoad.limits);
  const [goals, setGoals] = useState<SavingsGoal[]>(initialPlanLoad.goals);

  // Navigation & period state
  const [activeTab, setActiveTab] = useState<ActiveTab>('operations');
  const [opsFilter, setOpsFilter] = useState<OperationsFilter>('all');
  const [activeYear, setActiveYear] = useState<number>(() =>
    initialTxLoad.isDemoSeed ? 2026 : now.getFullYear()
  );
  const [activeMonth, setActiveMonth] = useState<number>(() =>
    initialTxLoad.isDemoSeed ? 10 : now.getMonth()
  );
  const [activeRangeStart, setActiveRangeStart] = useState<string | null>(null);
  const [activeRangeEnd, setActiveRangeEnd] = useState<string | null>(null);
  const [isAllTime, setIsAllTime] = useState<boolean>(false);

  // Analytics visual state
  const [showChartNumbers, setShowChartNumbers] = useState<boolean>(false);
  const [fullscreenChart, setFullscreenChart] = useState<FullscreenChartPayload | null>(null);

  // Modals
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [txModalState, setTxModalState] = useState<{
    open: boolean;
    editing: Transaction | null;
    initialType: TxType;
  }>({ open: false, editing: null, initialType: 'expense' });
  const [planEditorTarget, setPlanEditorTarget] = useState<PlanEditorTarget>(null);
  const [datePickerReq, setDatePickerReq] = useState<UnifiedDateRequest | null>(null);

  // Brief launch splash for returning users (tap anywhere to skip)
  const [launchSplashVisible, setLaunchSplashVisible] = useState<boolean>(() => onboarded);
  const [launchSplashFading, setLaunchSplashFading] = useState<boolean>(false);

  useEffect(() => {
    if (!launchSplashVisible) return;
    const fadeTimer = window.setTimeout(() => setLaunchSplashFading(true), 1050);
    const hideTimer = window.setTimeout(() => setLaunchSplashVisible(false), 1380);
    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(hideTimer);
    };
  }, [launchSplashVisible]);

  // Dynamic header brand fit check (hides brand cleanly when scale/screen width can't fit full NeuroMint title)
  const headerRowRef = useRef<HTMLDivElement | null>(null);
  const headerBrandRef = useRef<HTMLDivElement | null>(null);
  const headerControlsRef = useRef<HTMLDivElement | null>(null);
  const brandNaturalWidthRef = useRef<number>(138);
  const [hideHeaderTitle, setHideHeaderTitle] = useState<boolean>(false);

  // Toast
  const [toastMsg, setToastMsg] = useState('');
  const toastTimerRef = useRef<number | null>(null);
  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMsg(''), 2800);
  }, []);

  // Sync theme, style, and scale to <html>
  useEffect(() => {
    const html = document.documentElement;
    html.classList.toggle('dark-mode', darkMode);
    html.setAttribute('data-ui-style', uiStyle);
    html.style.fontSize = `${(uiScale / 100) * 16}px`;
    html.classList.toggle('high-zoom-layout', uiScale >= 115);
  }, [darkMode, uiStyle, uiScale]);

  // Persist data
  useEffect(() => {
    safeStorageSet(STORAGE_KEY_TX, JSON.stringify(transactions));
  }, [transactions]);

  useEffect(() => {
    safeStorageSet(STORAGE_KEY_PLAN, JSON.stringify({ limits, goals }));
  }, [limits, goals]);

  useEffect(() => {
    safeStorageSet(STORAGE_KEY_THEME, darkMode ? '1' : '0');
  }, [darkMode]);

  useEffect(() => {
    safeStorageSet(STORAGE_KEY_STYLE, uiStyle);
  }, [uiStyle]);

  useEffect(() => {
    safeStorageSet(STORAGE_KEY_SCALE, String(uiScale));
  }, [uiScale]);

  useEffect(() => {
    safeStorageSet(STORAGE_KEY_LANG, lang);
  }, [lang]);

  useEffect(() => {
    safeStorageSet(STORAGE_KEY_COUNTRY, countryId);
  }, [countryId]);

  useEffect(() => {
    safeStorageSet(STORAGE_KEY_DEFCURR, defaultCurrency);
  }, [defaultCurrency]);

  // Live currency rate refresh (silent best-effort)
  useEffect(() => {
    let cancelled = false;
    fetch('https://open.er-api.com/v6/latest/UAH')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled || !data?.rates) return;
        const next: ExchangeRates = {
          USD: data.rates.USD ? Number((1 / data.rates.USD).toFixed(2)) : 41.5,
          EUR: data.rates.EUR ? Number((1 / data.rates.EUR).toFixed(2)) : 45.2,
          RUB: data.rates.RUB ? Number((1 / data.rates.RUB).toFixed(3)) : 0.47,
        };
        setRates(next);
        safeStorageSet(STORAGE_KEY_RATES, JSON.stringify(next));
      })
      .catch(() => {
        // Keep cached fallback rates offline
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const dict = I18N[lang] || I18N.ru;
  const availableCurrencies = useMemo(() => availableCurrenciesForCountry(countryId), [countryId]);

  const periodLabel = useMemo(() => {
    if (isAllTime) return pickLang(lang, 'All time', 'Всё время', 'Весь час');
    if (activeRangeStart && activeRangeEnd) {
      if (activeRangeStart === activeRangeEnd) {
        const [y, m, d] = activeRangeStart.split('-').map(Number);
        return `${pad2(d)}.${pad2(m)}.${y}`;
      }
      const [sy, sm, sd] = activeRangeStart.split('-').map(Number);
      const [ey, em, ed] = activeRangeEnd.split('-').map(Number);
      if (sy === ey) {
        return `${pad2(sd)}.${pad2(sm)} – ${pad2(ed)}.${pad2(em)}.${ey}`;
      }
      return `${pad2(sd)}.${pad2(sm)}.${String(sy).slice(2)} – ${pad2(ed)}.${pad2(em)}.${String(ey).slice(2)}`;
    }
    return `${dict.months[activeMonth]} ${activeYear}`;
  }, [isAllTime, activeRangeStart, activeRangeEnd, activeMonth, activeYear, dict.months, lang]);

  // Measure header fit so NeuroMint hides cleanly whenever it cannot fit completely on screen
  useEffect(() => {
    const measureHeaderFit = () => {
      if (uiScale >= 115) {
        setHideHeaderTitle(true);
        return;
      }
      const row = headerRowRef.current;
      const controls = headerControlsRef.current;
      const brand = headerBrandRef.current;
      if (!row || !controls) return;

      if (brand && brand.offsetWidth > 0) {
        brandNaturalWidthRef.current = brand.scrollWidth;
      } else {
        brandNaturalWidthRef.current = Math.round(136 * (uiScale / 100));
      }

      const cs = window.getComputedStyle(row);
      const padX = (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0);
      const availableW = row.clientWidth - padX;
      const neededW = brandNaturalWidthRef.current + controls.scrollWidth + 8;
      setHideHeaderTitle(neededW > availableW);
    };

    const rafId = window.requestAnimationFrame(measureHeaderFit);
    window.addEventListener('resize', measureHeaderFit);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(measureHeaderFit).catch(() => {});
    }
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', measureHeaderFit);
    };
  }, [uiScale, uiStyle, periodLabel, lang]);

  const periodTransactions = useMemo(() => {
    if (isAllTime) return transactions;
    if (activeRangeStart && activeRangeEnd) {
      return transactions.filter((tx) => tx.date >= activeRangeStart && tx.date <= activeRangeEnd);
    }
    const ym = `${activeYear}-${pad2(activeMonth + 1)}`;
    return transactions.filter((tx) => tx.date && tx.date.startsWith(ym));
  }, [transactions, isAllTime, activeRangeStart, activeRangeEnd, activeYear, activeMonth]);

  const { totalIncomeUAH, totalExpenseUAH } = useMemo(() => {
    let inc = 0;
    let exp = 0;
    periodTransactions.forEach((tx) => {
      const u = txAmountUAH(tx, rates);
      if (tx.type === 'income') inc += u;
      else exp += u;
    });
    return { totalIncomeUAH: inc, totalExpenseUAH: exp };
  }, [periodTransactions, rates]);

  const planMonth = useMemo(
    () => getPlanMonth(activeYear, activeMonth, activeRangeStart, activeRangeEnd, isAllTime),
    [activeYear, activeMonth, activeRangeStart, activeRangeEnd, isAllTime]
  );

  const healthyLimits = useMemo(
    () =>
      limitsAreHealthy(
        limits,
        transactions,
        planMonth.year,
        planMonth.month,
        defaultCurrency,
        rates
      ),
    [limits, transactions, planMonth.year, planMonth.month, defaultCurrency, rates]
  );

  const defaultTxDateIso = useMemo(() => {
    const todayIso = `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
    if (isAllTime) return todayIso;
    if (activeRangeStart && activeRangeEnd) {
      if (todayIso >= activeRangeStart && todayIso <= activeRangeEnd) return todayIso;
      return activeRangeEnd;
    }
    if (activeYear === now.getFullYear() && activeMonth === now.getMonth()) return todayIso;
    const dim = new Date(activeYear, activeMonth + 1, 0).getDate();
    const d = Math.min(now.getDate(), dim);
    return `${activeYear}-${pad2(activeMonth + 1)}-${pad2(d)}`;
  }, [now, isAllTime, activeRangeStart, activeRangeEnd, activeYear, activeMonth]);

  const openUnifiedDatePicker = useCallback(
    (currentIso: string, title: string, allowClear: boolean, onSelect: (iso: string) => void) => {
      setDatePickerReq({ value: currentIso, title, allowClear, onSelect });
    },
    []
  );

  const handleCycleCurrency = () => {
    const idx = availableCurrencies.indexOf(displayCurrency);
    const next = availableCurrencies[(idx + 1) % availableCurrencies.length] || defaultCurrency;
    setDisplayCurrency(next);
  };

  const handleSaveTransaction = (tx: Transaction, isEdit: boolean) => {
    setTransactions((prev) =>
      isEdit ? prev.map((item) => (item.id === tx.id ? tx : item)) : [tx, ...prev]
    );
    showToast(
      isEdit
        ? pickLang(lang, 'Transaction updated', 'Операция обновлена', 'Операцію оновлено')
        : pickLang(lang, 'Transaction added', 'Операция добавлена', 'Операцію додано')
    );
  };

  const handleDeleteTransaction = (id: string) => {
    setTransactions((prev) => prev.filter((tx) => tx.id !== id));
    showToast(pickLang(lang, 'Transaction deleted', 'Операция удалена', 'Операцію видалено'));
  };

  const handleApplyVoiceTransactions = (txs: Transaction[]) => {
    setTransactions((prev) => [...txs, ...prev]);
    showToast(
      pickLang(
        lang,
        `Added ${txs.length} transaction(s)`,
        `Добавлено операций: ${txs.length}`,
        `Додано операцій: ${txs.length}`
      )
    );
  };

  const handleSaveLimit = (lim: CategoryLimit) => {
    setLimits((prev) => {
      const exists = prev.some((x) => x.id === lim.id);
      return exists ? prev.map((x) => (x.id === lim.id ? lim : x)) : [...prev, lim];
    });
    showToast(pickLang(lang, 'Limit saved', 'Лимит сохранён', 'Ліміт збережено'));
  };

  const handleDeleteLimit = (id: string) => {
    setLimits((prev) => prev.filter((x) => x.id !== id));
    showToast(pickLang(lang, 'Limit removed', 'Лимит удалён', 'Ліміт видалено'));
  };

  const shiftActivePeriod = (delta: number) => {
    if (activeRangeStart && activeRangeEnd) {
      const [sy, sm, sd] = activeRangeStart.split('-').map(Number);
      const [ey, em, ed] = activeRangeEnd.split('-').map(Number);
      const sDt = new Date(sy, sm - 1, sd);
      const eDt = new Date(ey, em - 1, ed);
      const spanDays = Math.max(1, Math.round((eDt.getTime() - sDt.getTime()) / 86400000) + 1);
      sDt.setDate(sDt.getDate() + delta * spanDays);
      eDt.setDate(eDt.getDate() + delta * spanDays);
      const nextStart = `${sDt.getFullYear()}-${pad2(sDt.getMonth() + 1)}-${pad2(sDt.getDate())}`;
      const nextEnd = `${eDt.getFullYear()}-${pad2(eDt.getMonth() + 1)}-${pad2(eDt.getDate())}`;
      setActiveRangeStart(nextStart);
      setActiveRangeEnd(nextEnd);
      setActiveYear(sDt.getFullYear());
      setActiveMonth(sDt.getMonth());
      setIsAllTime(false);
      return;
    }
    const nextDt = new Date(activeYear, activeMonth + delta, 1);
    setActiveYear(nextDt.getFullYear());
    setActiveMonth(nextDt.getMonth());
    setIsAllTime(false);
    setActiveRangeStart(null);
    setActiveRangeEnd(null);
  };

  const handleSaveGoal = (goal: SavingsGoal): boolean => {
    const existing = goals.find((x) => x.id === goal.id);
    const curr = goal.currency || defaultCurrency;
    const prevSavedUAH = existing
      ? toUAH(Math.max(0, Number(existing.saved) || 0), existing.currency || defaultCurrency, rates)
      : 0;
    const nextSavedUAH = toUAH(Math.max(0, Number(goal.saved) || 0), curr, rates);

    // Internal balance counter: allow decreases freely; cap increases to unallocated net balance
    if (nextSavedUAH > prevSavedUAH + 0.5) {
      const maxForGoalUAH = computeAvailableForGoalUAH(
        transactions,
        goals,
        defaultCurrency,
        rates,
        goal.id
      );
      if (nextSavedUAH > maxForGoalUAH + 0.5) {
        showToast(
          pickLang(
            lang,
            `Not enough balance for goal (available: ${formatMoney(maxForGoalUAH, lang, displayCurrency, rates, false)})`,
            `Недостаточно средств на балансе для цели (доступно: ${formatMoney(maxForGoalUAH, lang, displayCurrency, rates, false)})`,
            `Недостатньо коштів на балансі для цілі (доступно: ${formatMoney(maxForGoalUAH, lang, displayCurrency, rates, false)})`
          )
        );
        return false;
      }
    }

    setGoals((prev) => {
      const exists = prev.some((x) => x.id === goal.id);
      return exists ? prev.map((x) => (x.id === goal.id ? goal : x)) : [...prev, goal];
    });
    showToast(pickLang(lang, 'Goal saved', 'Цель сохранена', 'Ціль збережено'));
    return true;
  };

  const handleDeleteGoal = (id: string) => {
    setGoals((prev) => prev.filter((x) => x.id !== id));
    showToast(pickLang(lang, 'Goal removed', 'Цель удалена', 'Ціль видалено'));
  };

  const handleTopUpGoal = (goalId: string, amountInDisplayCurr: number) => {
    const goal = goals.find((g) => g.id === goalId);
    if (!goal || amountInDisplayCurr <= 0) return;
    const goalCurr = goal.currency || defaultCurrency;
    const addUAH = toUAH(amountInDisplayCurr, displayCurrency, rates);
    const addedInGoalCurr =
      Math.round(convertCurrency(amountInDisplayCurr, displayCurrency, goalCurr, rates) * 100) / 100;
    const curSavedUAH = toUAH(Math.max(0, Number(goal.saved) || 0), goalCurr, rates);
    const maxForGoalUAH = computeAvailableForGoalUAH(
      transactions,
      goals,
      defaultCurrency,
      rates,
      goal.id
    );
    const remainingRoomUAH = Math.max(0, maxForGoalUAH - curSavedUAH);

    // Internal balance check ONLY — never creates or mutates transactions / visible balance
    if (addUAH > remainingRoomUAH + 0.5) {
      showToast(
        pickLang(
          lang,
          `Not enough free balance (available: ${formatMoney(remainingRoomUAH, lang, displayCurrency, rates, false)})`,
          `Недостаточно средств на балансе (доступно: ${formatMoney(remainingRoomUAH, lang, displayCurrency, rates, false)})`,
          `Недостатньо коштів на балансі (доступно: ${formatMoney(remainingRoomUAH, lang, displayCurrency, rates, false)})`
        )
      );
      return;
    }

    setGoals((prev) =>
      prev.map((g) =>
        g.id === goalId
          ? {
              ...g,
              saved: Math.round(((Number(g.saved) || 0) + addedInGoalCurr) * 100) / 100,
            }
          : g
      )
    );
    showToast(pickLang(lang, 'Goal topped up', 'Цель пополнена', 'Ціль поповнено'));
  };

  const handleExportJson = () => {
    const payload = {
      version: 'neuromint-v7',
      exportedAt: new Date().toISOString(),
      transactions,
      limits,
      goals,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `neuromint-backup-${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(pickLang(lang, 'JSON exported', 'Резервная копия сохранена', 'Резервну копію збережено'));
  };

  const handleImportJsonFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || ''));
        if (Array.isArray(parsed)) {
          setTransactions(parsed);
        } else if (parsed && typeof parsed === 'object') {
          if (Array.isArray(parsed.transactions)) setTransactions(parsed.transactions);
          if (Array.isArray(parsed.limits)) setLimits(parsed.limits);
          if (Array.isArray(parsed.goals)) setGoals(parsed.goals);
        }
        showToast(pickLang(lang, 'Backup imported', 'Данные импортированы', 'Дані імпортовано'));
      } catch {
        showToast(pickLang(lang, 'Invalid JSON file', 'Некорректный JSON файл', 'Некоректний JSON файл'));
      }
    };
    reader.readAsText(file);
  };

  const handleImportCsvFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || '').trim();
      const lines = text.split(/\r?\n/).filter((l) => l.trim());
      const imported: Transaction[] = [];
      lines.forEach((line, i) => {
        if (i === 0 && /date|дата|amount|сумма|сума/i.test(line)) return;
        const cols = line.split(/[;,\t]/).map((c) => c.replace(/^"|"$/g, '').trim());
        if (cols.length < 2) return;
        const numCol = cols.find((c) => /^-?\d+([.,]\d+)?$/.test(c.replace(/\s+/g, '')));
        if (!numCol) return;
        const rawNum = parseFloat(numCol.replace(/\s+/g, '').replace(',', '.'));
        if (!rawNum) return;
        const type: TxType = rawNum > 0 && /доход|income|зарплат|salary/i.test(line) ? 'income' : rawNum < 0 ? 'expense' : 'expense';
        const absAmt = Math.abs(rawNum);
        const dateCol = cols.find((c) => /^\d{4}-\d{2}-\d{2}$/.test(c));
        const titleCol = cols.find((c) => c !== numCol && c !== dateCol && c.length > 0) || 'CSV';
        imported.push({
          id: `tx_csv_${Date.now()}_${i}`,
          title: titleCol,
          amount: absAmt,
          currency: defaultCurrency,
          amountUAH: toUAH(absAmt, defaultCurrency, rates),
          type,
          category: type === 'income' ? INCOME_CATEGORIES[0].id : EXPENSE_CATEGORIES[7].id,
          date: dateCol || defaultTxDateIso,
        });
      });
      if (imported.length > 0) {
        setTransactions((prev) => [...imported, ...prev]);
        showToast(
          pickLang(
            lang,
            `Imported ${imported.length} rows`,
            `Импортировано строк: ${imported.length}`,
            `Імпортовано рядків: ${imported.length}`
          )
        );
      } else {
        showToast(pickLang(lang, 'No valid rows found', 'Не найдено подходящих строк', 'Не знайдено підходящих рядків'));
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="min-h-screen pb-24">
      {!onboarded && (
        <SplashLoader
          mode="onboarding"
          initialCountryId={countryId}
          initialLang={lang}
          initialCurrency={defaultCurrency}
          onComplete={(cId, lCode, curr) => {
            setCountryId(cId);
            setLang(lCode);
            setDefaultCurrency(curr);
            setDisplayCurrency(curr);
            setOnboarded(true);
            safeStorageSet(STORAGE_KEY_ONBOARDED, '1');
          }}
        />
      )}

      {onboarded && launchSplashVisible && (
        <SplashLoader
          mode="launch"
          fadingOut={launchSplashFading}
          initialCountryId={countryId}
          initialLang={lang}
          initialCurrency={defaultCurrency}
          onComplete={() => setLaunchSplashVisible(false)}
          onSkipLaunch={() => setLaunchSplashVisible(false)}
        />
      )}

      {/* FIXED TOP HEADER BAR (pinned to top like original) */}
      <header
        id="app-header"
        data-testid="fixed-app-header"
        className={`app-header-bar fixed top-0 inset-x-0 z-40 transition-colors ${
          hideHeaderTitle ? 'hide-header-title' : ''
        }`}
      >
        <div
          ref={headerRowRef}
          className="max-w-lg mx-auto px-2.5 flex items-center justify-between gap-1.5"
        >
          <div
            ref={headerBrandRef}
            data-testid="header-brand-wrap"
            className="flex items-center gap-1 shrink-0"
          >
            <svg
              className="w-[22px] h-[22px] shrink-0 drop-shadow-[0_1px_2px_rgba(4,13,22,0.35)]"
              viewBox="0 0 36 36"
              fill="none"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="nm-gold" x1="0" y1="0" x2="36" y2="36" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#fff4d2" />
                  <stop offset="50%" stopColor="#d8af63" />
                  <stop offset="100%" stopColor="#8c5f20" />
                </linearGradient>
                <linearGradient id="nm-mint" x1="4" y1="4" x2="32" y2="32" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#5eead4" />
                  <stop offset="100%" stopColor="#0f766e" />
                </linearGradient>
              </defs>
              <path
                d="M17 6C12 6 8.5 9.2 8.5 13.5C6.2 14.8 5 17.2 5.5 20C5.9 22.8 8 25 10.6 25.5C11.4 28.4 14 30.2 17 30.2"
                stroke="url(#nm-mint)"
                strokeWidth="2.1"
                strokeLinecap="round"
              />
              <path
                d="M19 6C24 6 27.5 9.2 27.5 13.5C29.8 14.8 31 17.2 30.5 20C30.1 22.8 28 25 25.4 25.5C24.6 28.4 22 30.2 19 30.2"
                stroke="url(#nm-gold)"
                strokeWidth="2.1"
                strokeLinecap="round"
              />
              <path
                d="M11.5 24.5V12L18 22.2L24.5 12V24.5"
                stroke="url(#nm-gold)"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M11.5 24.5V12L18 22.2"
                stroke="url(#nm-mint)"
                strokeWidth="1.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <h1 id="header-app-title" className="tracking-wide whitespace-nowrap">
              NeuroMint
            </h1>
          </div>

          <div
            ref={headerControlsRef}
            className="flex items-center gap-1 shrink-0 min-w-0"
          >
            <div className="header-cal-pill flex items-center shrink-0">
              <button
                type="button"
                onClick={() => shiftActivePeriod(-1)}
                aria-label={pickLang(lang, 'Previous period', 'Предыдущий период', 'Попередній період')}
                className="flex items-center justify-center font-black opacity-75 hover:opacity-100 rounded-l-full"
              >
                ‹
              </button>
              <button
                type="button"
                id="header-calendar-btn"
                data-testid="header-calendar-btn"
                onClick={() => setCalendarOpen(true)}
                className="flex items-center font-extrabold hover:opacity-85 max-w-[132px] sm:max-w-[165px]"
              >
                <span aria-hidden="true">📅</span>
                <span id="top-period-label" className="truncate">{periodLabel}</span>
              </button>
              <button
                type="button"
                onClick={() => shiftActivePeriod(1)}
                aria-label={pickLang(lang, 'Next period', 'Следующий период', 'Наступний період')}
                className="flex items-center justify-center font-black opacity-75 hover:opacity-100 rounded-r-full"
              >
                ›
              </button>
            </div>

            <button
              type="button"
              id="header-settings-btn"
              data-testid="header-settings-btn"
              onClick={() => setSettingsOpen(true)}
              aria-label={dict.settings}
              className="header-settings-btn flex items-center justify-center shrink-0 transition-transform active:scale-95"
            >
              ⚙️
            </button>

            <button
              type="button"
              id="header-theme-btn"
              data-testid="header-theme-toggle"
              onClick={() => setDarkMode((v) => !v)}
              aria-label={
                darkMode
                  ? pickLang(lang, 'Switch to light theme', 'Переключить на светлую тему', 'Перемкнути на світлу тему')
                  : pickLang(lang, 'Switch to dark theme', 'Переключить на тёмную тему', 'Перемкнути на темну тему')
              }
              title={
                darkMode
                  ? pickLang(lang, 'Dark theme', 'Тёмная тема', 'Темна тема')
                  : pickLang(lang, 'Light theme', 'Светлая тема', 'Світла тема')
              }
              className="header-settings-btn flex items-center justify-center shrink-0 transition-transform active:scale-95"
            >
              {darkMode ? (
                <Moon className="w-4 h-4 text-indigo-400" />
              ) : (
                <Sun className="w-4 h-4 text-amber-500" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Responsive Shell */}
      <div className="max-w-lg mx-auto px-3 pt-1">
        {/* HERO BALANCE CARD (3D Flip to Interactive Creatures) */}
        <HeroBalanceCard
          lang={lang}
          uiStyle={uiStyle}
          displayCurrency={displayCurrency}
          defaultCurrency={defaultCurrency}
          rates={rates}
          totalIncomeUAH={totalIncomeUAH}
          totalExpenseUAH={totalExpenseUAH}
          healthyLimits={healthyLimits}
          onCycleCurrency={handleCycleCurrency}
        />

        {/* MAIN 3-TAB NAVIGATION (Stage 1: NO duplicate calendar button below this!) */}
        <nav
          id="main-tabs"
          aria-label="Main navigation"
          className="app-surface p-1.5 grid grid-cols-3 gap-1.5 mb-3"
        >
          {(
            [
              ['operations', dict.opsTitle, 'tab-active-operations'],
              ['analytics', dict.analyticsTitle, 'tab-active-analytics'],
              ['plan', dict.postersTitle, 'tab-active-plan'],
            ] as Array<[ActiveTab, string, string]>
          ).map(([tabId, label, activeCls]) => {
            const isActive = activeTab === tabId;
            return (
              <button
                key={tabId}
                type="button"
                data-testid={`nav-tab-${tabId}`}
                onClick={() => setActiveTab(tabId)}
                className={`py-2 px-1.5 rounded-2xl text-xs font-black transition-all truncate ${
                  isActive
                    ? `tab-btn-active ${activeCls} bg-indigo-600 text-white shadow-sm`
                    : 'text-muted hover:opacity-85'
                }`}
              >
                {label}
              </button>
            );
          })}
        </nav>

        {/* ACTIVE TAB VIEW */}
        <main>
          {activeTab === 'operations' && (
            <OperationsTab
              lang={lang}
              displayCurrency={displayCurrency}
              defaultCurrency={defaultCurrency}
              rates={rates}
              transactions={periodTransactions}
              filter={opsFilter}
              onChangeFilter={setOpsFilter}
              onEditTransaction={(tx) =>
                setTxModalState({ open: true, editing: tx, initialType: tx.type })
              }
              onDeleteTransaction={handleDeleteTransaction}
            />
          )}

          {activeTab === 'analytics' && (
            <AnalyticsTab
              lang={lang}
              displayCurrency={displayCurrency}
              rates={rates}
              allTransactions={transactions}
              periodTransactions={periodTransactions}
              periodLabel={periodLabel}
              activeYear={activeYear}
              activeMonth={activeMonth}
              activeRangeStart={activeRangeStart}
              activeRangeEnd={activeRangeEnd}
              isAllTime={isAllTime}
              onOpenCalendar={() => setCalendarOpen(true)}
              onOpenFullscreen={(payload) => setFullscreenChart(payload)}
              showChartNumbers={showChartNumbers}
              onToggleChartNumbers={() => setShowChartNumbers((v) => !v)}
            />
          )}

          {activeTab === 'plan' && (
            <PlanTab
              lang={lang}
              displayCurrency={displayCurrency}
              defaultCurrency={defaultCurrency}
              rates={rates}
              transactions={transactions}
              limits={limits}
              goals={goals}
              activeYear={activeYear}
              activeMonth={activeMonth}
              activeRangeStart={activeRangeStart}
              activeRangeEnd={activeRangeEnd}
              isAllTime={isAllTime}
              onAddLimit={() => setPlanEditorTarget({ kind: 'limit' })}
              onEditLimit={(lim) => setPlanEditorTarget({ kind: 'limit', existing: lim })}
              onAddGoal={() => setPlanEditorTarget({ kind: 'goal' })}
              onEditGoal={(goal) => setPlanEditorTarget({ kind: 'goal', existing: goal })}
              onTopUpGoal={handleTopUpGoal}
            />
          )}
        </main>
      </div>

      {/* FIXED BOTTOM ACTION BAR: + Доход | 🎤 Голос | − Расход */}
      <div className="fixed bottom-0 inset-x-0 z-40 bottom-bar px-3 pt-2.5">
        <div className="max-w-lg mx-auto bottom-bar-grid">
          <button
            type="button"
            data-testid="bottom-btn-income"
            onClick={() => setTxModalState({ open: true, editing: null, initialType: 'income' })}
            className="btn-action-income font-black flex items-center justify-center gap-1 transition-transform active:scale-95"
          >
            <span>+</span>
            <span className="truncate">{dict.btnIncome}</span>
          </button>

          <button
            type="button"
            data-testid="bottom-btn-voice"
            onClick={() => setVoiceOpen(true)}
            className="btn-action-voice font-black flex items-center justify-center gap-1.5 transition-transform active:scale-95"
          >
            <Mic className="w-4 h-4 shrink-0" />
            <span className="truncate">{dict.btnVoice}</span>
          </button>

          <button
            type="button"
            data-testid="bottom-btn-expense"
            onClick={() => setTxModalState({ open: true, editing: null, initialType: 'expense' })}
            className="btn-action-expense font-black flex items-center justify-center gap-1 transition-transform active:scale-95"
          >
            <span>−</span>
            <span className="truncate">{dict.btnExpense}</span>
          </button>
        </div>
      </div>

      {/* MODALS */}
      <CalendarModal
        open={calendarOpen}
        lang={lang}
        activeYear={activeYear}
        activeMonth={activeMonth}
        activeRangeStart={activeRangeStart}
        activeRangeEnd={activeRangeEnd}
        isAllTime={isAllTime}
        transactions={transactions}
        onApplyMonth={(y, m) => {
          setActiveYear(y);
          setActiveMonth(m);
          setActiveRangeStart(null);
          setActiveRangeEnd(null);
          setIsAllTime(false);
        }}
        onApplyRange={(s, e) => {
          setActiveRangeStart(s);
          setActiveRangeEnd(e);
          setIsAllTime(false);
          const [sy, sm] = s.split('-').map(Number);
          if (sy && sm) {
            setActiveYear(sy);
            setActiveMonth(sm - 1);
          }
        }}
        onApplyAllTime={() => {
          setIsAllTime(true);
          setActiveRangeStart(null);
          setActiveRangeEnd(null);
        }}
        onClose={() => setCalendarOpen(false)}
      />

      <TransactionModal
        open={txModalState.open}
        editingTx={txModalState.editing}
        initialType={txModalState.initialType}
        lang={lang}
        defaultCurrency={defaultCurrency}
        availableCurrencies={availableCurrencies}
        rates={rates}
        defaultDateIso={defaultTxDateIso}
        onPickDate={openUnifiedDatePicker}
        onSave={handleSaveTransaction}
        onDelete={handleDeleteTransaction}
        onClose={() => setTxModalState((prev) => ({ ...prev, open: false }))}
        onToast={showToast}
      />

      <VoiceModal
        open={voiceOpen}
        lang={lang}
        defaultCurrency={defaultCurrency}
        availableCurrencies={availableCurrencies}
        rates={rates}
        activeYear={activeYear}
        activeMonth={activeMonth}
        onPickDate={openUnifiedDatePicker}
        onApplyTransactions={handleApplyVoiceTransactions}
        onClose={() => setVoiceOpen(false)}
        onToast={showToast}
      />

      <PlanEditorModal
        target={planEditorTarget}
        lang={lang}
        defaultCurrency={defaultCurrency}
        availableCurrencies={availableCurrencies}
        onPickDate={openUnifiedDatePicker}
        onSaveLimit={handleSaveLimit}
        onDeleteLimit={handleDeleteLimit}
        onSaveGoal={handleSaveGoal}
        onDeleteGoal={handleDeleteGoal}
        onClose={() => setPlanEditorTarget(null)}
      />

      <SettingsModal
        open={settingsOpen}
        lang={lang}
        countryId={countryId}
        defaultCurrency={defaultCurrency}
        availableCurrencies={availableCurrencies}
        uiScale={uiScale}
        uiStyle={uiStyle}
        onChangeCountry={(cId) => {
          const pack = countryById(cId);
          setCountryId(cId);
          setLang(pack.defLang);
          setDefaultCurrency(pack.defCurr);
          setDisplayCurrency(pack.defCurr);
        }}
        onChangeLang={setLang}
        onChangeDefaultCurrency={(curr) => {
          setDefaultCurrency(curr);
          setDisplayCurrency(curr);
        }}
        onChangeUiScale={setUiScale}
        onChangeUiStyle={setUiStyle}
        onExportJson={handleExportJson}
        onImportJsonFile={handleImportJsonFile}
        onImportCsvFile={handleImportCsvFile}
        onClose={() => setSettingsOpen(false)}
      />

      <FullscreenChartModal
        payload={fullscreenChart}
        lang={lang}
        displayCurrency={displayCurrency}
        rates={rates}
        showNumbers={showChartNumbers}
        onToggleNumbers={() => setShowChartNumbers((v) => !v)}
        onClose={() => setFullscreenChart(null)}
      />

      <UnifiedDatePickerModal
        open={Boolean(datePickerReq)}
        value={datePickerReq?.value || ''}
        title={datePickerReq?.title}
        allowClear={datePickerReq?.allowClear}
        lang={lang}
        onSelect={(iso) => {
          datePickerReq?.onSelect(iso);
        }}
        onClose={() => setDatePickerReq(null)}
      />

      {/* Toast Notification */}
      {toastMsg && (
        <div
          role="status"
          className="fixed bottom-20 left-1/2 -translate-x-1/2 z-[140] px-4 py-2 rounded-full bg-slate-900/90 text-white text-xs font-extrabold shadow-xl border border-white/15 backdrop-blur-md whitespace-nowrap"
        >
          {toastMsg}
        </div>
      )}
    </div>
  );
}

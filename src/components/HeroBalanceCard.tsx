import React, { useEffect, useRef, useState } from 'react';
import type { CreatureRuntime } from '../creatures/creatureEngine';
import { I18N, pickLang } from '../data/constants';
import type { CurrencyCode, ExchangeRates, LangCode, UiStyle } from '../types';
import { convertCurrency, formatMoney, getCurrencySymbol } from '../utils/currency';
import type { PlanBalanceSummary } from '../utils/forecastMath';

type CreatureEngineModule = typeof import('../creatures/creatureEngine');

let cachedCreatureEngine: CreatureEngineModule | null = null;
let creatureEngineLoader: Promise<CreatureEngineModule> | null = null;

function loadCreatureEngine(): Promise<CreatureEngineModule> {
  if (cachedCreatureEngine) return Promise.resolve(cachedCreatureEngine);
  if (!creatureEngineLoader) {
    creatureEngineLoader = import('../creatures/creatureEngine').then((mod) => {
      cachedCreatureEngine = mod;
      return mod;
    });
  }
  return creatureEngineLoader;
}

export interface HeroBalanceCardProps {
  lang: LangCode;
  uiStyle: UiStyle;
  displayCurrency: CurrencyCode;
  defaultCurrency: CurrencyCode;
  rates: ExchangeRates;
  totalIncomeUAH: number;
  totalExpenseUAH: number;
  healthyLimits: boolean;
  onCycleCurrency: () => void;
  mode?: 'balance' | 'plan';
  planSummary?: PlanBalanceSummary;
}

export const HeroBalanceCard = React.memo(function HeroBalanceCard({
  lang,
  uiStyle,
  displayCurrency,
  defaultCurrency,
  rates,
  totalIncomeUAH,
  totalExpenseUAH,
  healthyLimits,
  onCycleCurrency,
  mode = 'balance',
  planSummary,
}: HeroBalanceCardProps) {
  const dict = I18N[lang] || I18N.ru;
  const isPlanMode = mode === 'plan' && Boolean(planSummary);
  const netUAH = isPlanMode && planSummary
    ? planSummary.adjustedPlanBalanceUAH
    : totalIncomeUAH - totalExpenseUAH;
  const [flipped, setFlipped] = useState(false);
  const [speechText, setSpeechText] = useState<string>('');
  const [creatureTick, setCreatureTick] = useState(0);
  const [engine, setEngine] = useState<CreatureEngineModule | null>(() => cachedCreatureEngine);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const backFaceRef = useRef<HTMLDivElement | null>(null);
  const sizeRef = useRef<{ w: number; h: number }>({ w: 0, h: 0 });
  const runtimeRef = useRef<CreatureRuntime | null>(
    cachedCreatureEngine ? cachedCreatureEngine.createCreatureRuntime() : null
  );
  const holdTimerRef = useRef<number | null>(null);
  const pointerDownPosRef = useRef<{ x: number; y: number } | null>(null);
  const speechTimerRef = useRef<number | null>(null);
  const didHoldRef = useRef(false);
  const netUAHRef = useRef(netUAH);
  netUAHRef.current = netUAH;
  const uiStyleRef = useRef(uiStyle);
  uiStyleRef.current = uiStyle;

  // Reset pool index smoothly when theme changes
  useEffect(() => {
    if (runtimeRef.current) {
      runtimeRef.current.poolIdx = 0;
    }
    setCreatureTick((n) => n + 1);
  }, [uiStyle]);

  // Cache back-face dimensions with ResizeObserver to avoid synchronous DOM layout reads per frame
  useEffect(() => {
    const face = backFaceRef.current;
    if (!face) return;
    const syncSize = () => {
      sizeRef.current = {
        w: Math.max(2, face.clientWidth),
        h: Math.max(2, face.clientHeight),
      };
    };
    syncSize();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(syncSize);
    ro.observe(face);
    return () => ro.disconnect();
  }, []);

  // Native-vsync animation loop when flipped (zero frame-pacing throttle for silky 60/120fps)
  useEffect(() => {
    if (!flipped || !engine) return;
    let rafId = 0;
    if (!runtimeRef.current) {
      runtimeRef.current = engine.createCreatureRuntime();
    }
    const rt = runtimeRef.current;
    rt.lastNow = performance.now();
    const spec = engine.getActiveCreatureSpec(uiStyle, rt.poolIdx);

    const loop = (now: number) => {
      if (!document.hidden) {
        const canvas = canvasRef.current;
        if (canvas) {
          const cached = sizeRef.current;
          engine.drawCreatureFrame(
            canvas,
            rt,
            spec,
            now,
            healthyLimits,
            uiStyle,
            netUAHRef.current,
            cached.w > 2 && cached.h > 2 ? cached : undefined
          );
        }
      }
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      rt.isHolding = false;
      if (holdTimerRef.current) window.clearTimeout(holdTimerRef.current);
      if (speechTimerRef.current) window.clearTimeout(speechTimerRef.current);
    };
  }, [flipped, engine, uiStyle, healthyLimits, creatureTick]);

  const showSpeech = (msg: string, durationMs = 2800) => {
    setSpeechText(msg);
    if (speechTimerRef.current) window.clearTimeout(speechTimerRef.current);
    speechTimerRef.current = window.setTimeout(() => {
      setSpeechText('');
    }, durationMs);
  };

  const prepareCreatureForFlip = (mod: CreatureEngineModule) => {
    if (!runtimeRef.current) {
      runtimeRef.current = mod.createCreatureRuntime();
    }
    const rt = runtimeRef.current;
    const styleNow = uiStyleRef.current;
    const pool = mod.THEME_CREATURE_POOLS[styleNow] || mod.THEME_CREATURE_POOLS.base;
    rt.poolIdx = (rt.poolIdx + 1) % pool.length;
    rt.started = performance.now();
    rt.lastNow = performance.now();
    rt.particles = [];
    rt.isHolding = false;
  };

  const handleFrontFlip = () => {
    if (speechTimerRef.current) {
      window.clearTimeout(speechTimerRef.current);
      speechTimerRef.current = null;
    }
    setSpeechText('');
    setFlipped(true);
    if (engine) {
      prepareCreatureForFlip(engine);
      setCreatureTick((n) => n + 1);
    } else {
      void loadCreatureEngine().then((mod) => {
        prepareCreatureForFlip(mod);
        setEngine(mod);
        setCreatureTick((n) => n + 1);
      });
    }
  };

  const updatePointerCoords = (e: React.PointerEvent<HTMLDivElement>) => {
    const rt = runtimeRef.current;
    if (!rt) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    rt.pointerX = Math.max(-1, Math.min(1, nx));
    rt.pointerY = Math.max(-1, Math.min(1, ny));
  };

  const handleBackPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    didHoldRef.current = false;
    pointerDownPosRef.current = { x: e.clientX, y: e.clientY };
    updatePointerCoords(e);
    if (holdTimerRef.current) window.clearTimeout(holdTimerRef.current);
    holdTimerRef.current = window.setTimeout(() => {
      const mod = engine || cachedCreatureEngine;
      const rt = runtimeRef.current;
      if (!mod || !rt) return;
      didHoldRef.current = true;
      const spec = mod.getActiveCreatureSpec(uiStyle, rt.poolIdx);
      const reaction = mod.triggerHoldStart(rt, spec.kind);
      const line = mod.getCreatureHoldSpeech(spec.kind, reaction, lang, uiStyle, netUAHRef.current);
      showSpeech(line, 3000);
    }, 150);
  };

  const handleBackPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!pointerDownPosRef.current) return;
    updatePointerCoords(e);
  };

  const handleBackPointerUp = () => {
    if (holdTimerRef.current) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    const wasHolding = didHoldRef.current;
    if (runtimeRef.current) {
      runtimeRef.current.isHolding = false;
    }
    pointerDownPosRef.current = null;
    if (!wasHolding) {
      setFlipped(false);
      setSpeechText('');
    }
  };

  const showRateBadge = displayCurrency !== defaultCurrency;
  const unitRateCost = showRateBadge
    ? convertCurrency(1, displayCurrency, defaultCurrency, rates)
    : 1;
  const singleRateText = showRateBadge
    ? `1 ${getCurrencySymbol(displayCurrency)} = ${unitRateCost >= 0.1 ? unitRateCost.toFixed(2) : unitRateCost.toFixed(4)} ${getCurrencySymbol(defaultCurrency)}`
    : '';

  const activeSpec =
    engine && runtimeRef.current
      ? engine.getActiveCreatureSpec(uiStyle, runtimeRef.current.poolIdx)
      : null;
  const planGoalDeltaUAH = isPlanMode && planSummary ? planSummary.allocatedGoalsUAH : 0;

  return (
    <section
      className={`balance-flip-scene mb-3 select-none ${flipped ? 'is-flipped' : ''}`}
      aria-label={isPlanMode ? pickLang(lang, 'Plan Balance', 'Баланс плана', 'Баланс плану') : dict.netBalance}
    >
      <div className="balance-flip-inner">
        {/* FRONT FACE */}
        <div
          id="hero-balance-front"
          onClick={(e) => {
            if ((e.target as HTMLElement).closest('button')) return;
            handleFrontFlip();
          }}
          className="flip-face flip-front p-4 sm:p-5 cursor-pointer relative overflow-hidden"
        >
          <div className="flex items-start justify-between gap-2 mb-4">
            <div className="min-w-0">
              <div className="text-[11px] font-bold uppercase tracking-wider text-white/75 flex items-center flex-wrap gap-x-2 gap-y-0.5">
                <span>
                  {isPlanMode
                    ? pickLang(lang, 'Plan Balance', 'Баланс плана', 'Баланс плану')
                    : dict.netBalance}
                </span>
                {planGoalDeltaUAH > 0.5 && (
                  <span
                    data-testid="hero-plan-goal-delta"
                    className="normal-case tracking-normal text-[11px] font-extrabold text-cyan-300/95 tabular-nums"
                  >
                    🎯 −{formatMoney(planGoalDeltaUAH, lang, displayCurrency, rates, false)}
                  </span>
                )}
              </div>
              <div
                id="hero-net-balance"
                data-testid={isPlanMode ? 'hero-plan-balance' : 'hero-net-balance'}
                className="text-2xl sm:text-3xl font-black tracking-tight tabular-nums leading-tight mt-0.5 break-all text-white"
              >
                {formatMoney(netUAH, lang, displayCurrency, rates, true)}
              </div>
            </div>

            <div className="flex flex-col items-end gap-1.5 shrink-0">
              <button
                type="button"
                id="single-currency-cycle-btn"
                data-testid="currency-cycle-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  onCycleCurrency();
                }}
                aria-label={pickLang(lang, 'Switch display currency', 'Переключить валюту отображения', 'Перемкнути валюту відображення')}
                className="w-10 h-10 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/25 flex items-center justify-center text-base font-black text-white shadow-md transition-transform active:scale-90"
              >
                {getCurrencySymbol(displayCurrency)}
              </button>
              {showRateBadge && (
                <div
                  id="active-rate-badge"
                  data-testid="active-rate-badge"
                  className="text-[10px] font-extrabold text-amber-200 bg-white/10 border border-white/20 px-2 py-0.5 rounded-full whitespace-nowrap tabular-nums"
                >
                  {singleRateText}
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
            <div className="rounded-2xl p-2.5 sm:p-3.5 bg-emerald-500/20 border border-emerald-400/40 backdrop-blur-sm min-w-0">
              <div className="text-[10px] sm:text-xs font-bold uppercase tracking-wide text-emerald-200 flex items-center gap-1">
                <span>↑</span>
                <span className="whitespace-normal break-words leading-tight">{dict.incomes}</span>
              </div>
              <div
                data-testid="hero-income-amount"
                className="text-sm sm:text-base font-black tabular-nums text-emerald-300 mt-0.5 break-words leading-tight"
              >
                {totalIncomeUAH > 0
                  ? `+${formatMoney(totalIncomeUAH, lang, displayCurrency, rates, false)}`
                  : formatMoney(0, lang, displayCurrency, rates, false)}
              </div>
            </div>
            <div className="rounded-2xl p-2.5 sm:p-3.5 bg-rose-500/20 border border-rose-400/40 backdrop-blur-sm min-w-0">
              <div className="text-[10px] sm:text-xs font-bold uppercase tracking-wide text-rose-200 flex items-center gap-1">
                <span>↓</span>
                <span className="whitespace-normal break-words leading-tight">{dict.expenses}</span>
              </div>
              <div
                data-testid="hero-expense-amount"
                className="text-sm sm:text-base font-black tabular-nums text-rose-300 mt-0.5 break-words leading-tight"
              >
                {totalExpenseUAH > 0
                  ? `−${formatMoney(totalExpenseUAH, lang, displayCurrency, rates, false)}`
                  : formatMoney(0, lang, displayCurrency, rates, false)}
              </div>
            </div>
          </div>
        </div>

        {/* BACK FACE — Interactive 3D Creature Habitat */}
        <div
          ref={backFaceRef}
          id="hero-balance-back"
          data-testid="creature-card-back"
          data-creature-kind={activeSpec?.kind ?? ''}
          onPointerDown={handleBackPointerDown}
          onPointerMove={handleBackPointerMove}
          onPointerUp={handleBackPointerUp}
          onPointerCancel={handleBackPointerUp}
          className="flip-face flip-back overflow-hidden cursor-pointer touch-none"
        >
          <canvas
            ref={canvasRef}
            id="creature-canvas"
            data-testid="creature-canvas"
            className="w-full h-full block"
          />
          {speechText && (
            <div className="creature-speech" role="status">
              {speechText}
            </div>
          )}
        </div>
      </div>
    </section>
  );
});

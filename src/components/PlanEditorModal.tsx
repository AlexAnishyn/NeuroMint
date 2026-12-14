import React, { useEffect, useState } from 'react';
import { Calendar as CalendarIcon, Trash2, X } from 'lucide-react';
import { EXPENSE_CATEGORIES, getCategoryDisplayName, pickLang } from '../data/constants';
import type { CategoryLimit, CurrencyCode, LangCode, SavingsGoal } from '../types';
import { getCategoriesForType, type CategoryCustomizationState, type CustomCategoryDef } from '../utils/customCategories';
import { formatIsoDateFriendly } from './UnifiedDatePickerModal';

export type PlanEditorTarget =
  | { kind: 'limit'; existing?: CategoryLimit }
  | { kind: 'goal'; existing?: SavingsGoal }
  | null;

export interface PlanEditorModalProps {
  target: PlanEditorTarget;
  lang: LangCode;
  defaultCurrency: CurrencyCode;
  availableCurrencies: CurrencyCode[];
  customCategories?: CustomCategoryDef[];
  categoryPrefs?: CategoryCustomizationState;
  onPickDate: (currentIso: string, title: string, allowClear: boolean, cb: (iso: string) => void) => void;
  onSaveLimit: (limit: CategoryLimit) => void;
  onDeleteLimit: (id: string) => void;
  onSaveGoal: (goal: SavingsGoal) => boolean;
  onDeleteGoal: (id: string) => void;
  onClose: () => void;
}

export const PlanEditorModal = React.memo(function PlanEditorModal({
  target,
  lang,
  defaultCurrency,
  availableCurrencies,
  customCategories = [],
  categoryPrefs,
  onPickDate,
  onSaveLimit,
  onDeleteLimit,
  onSaveGoal,
  onDeleteGoal,
  onClose,
}: PlanEditorModalProps) {
  const [limCat, setLimCat] = useState(EXPENSE_CATEGORIES[0].id);
  const [limAmount, setLimAmount] = useState('');
  const [limCurr, setLimCurr] = useState<CurrencyCode>(defaultCurrency);
  const [limDeadline, setLimDeadline] = useState('');

  const [goalName, setGoalName] = useState('');
  const [goalTarget, setGoalTarget] = useState('');
  const [goalSaved, setGoalSaved] = useState('');
  const [goalCurr, setGoalCurr] = useState<CurrencyCode>(defaultCurrency);
  const [goalDeadline, setGoalDeadline] = useState('');

  useEffect(() => {
    if (!target) return;
    if (target.kind === 'limit') {
      const ex = target.existing;
      setLimCat(ex?.category || EXPENSE_CATEGORIES[0].id);
      setLimAmount(ex ? String(ex.amount) : '');
      setLimCurr(ex?.currency || defaultCurrency);
      setLimDeadline(ex?.deadline || '');
    } else {
      const ex = target.existing;
      setGoalName(ex?.name || '');
      setGoalTarget(ex ? String(ex.target) : '');
      setGoalSaved(ex ? String(ex.saved) : '0');
      setGoalCurr(ex?.currency || defaultCurrency);
      setGoalDeadline(ex?.deadline || '');
    }
  }, [target, defaultCurrency]);

  if (!target) return null;

  const isLimit = target.kind === 'limit';
  const existing = target.existing;
  const parsedTarget = parseFloat(goalTarget.replace(',', '.')) || 0;
  const parsedSaved = Math.max(0, parseFloat(goalSaved.replace(',', '.')) || 0);
  const exceedsTarget = !isLimit && parsedTarget > 0 && parsedSaved > parsedTarget + 0.005;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isLimit) {
      const amt = parseFloat(limAmount.replace(',', '.'));
      if (!amt || amt <= 0) return;
      onSaveLimit({
        id: existing?.id || `lim_${Date.now()}`,
        category: limCat,
        amount: amt,
        currency: limCurr,
        deadline: limDeadline || undefined,
      });
      onClose();
    } else {
      const tgt = parsedTarget;
      const svd = parsedSaved;
      if (!goalName.trim() || !tgt || tgt <= 0 || svd > tgt + 0.005) return;
      const exGoal = existing as SavingsGoal | undefined;
      const ok = onSaveGoal({
        id: exGoal?.id || `goal_${Date.now()}`,
        name: goalName.trim(),
        target: tgt,
        saved: svd,
        currency: goalCurr,
        deadline: goalDeadline,
        booked: 0,
      });
      if (ok) onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-[115] flex items-center justify-center p-3 bg-slate-950/72"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form onSubmit={handleSubmit} className="app-surface w-full max-w-sm max-h-[92vh] overflow-y-auto overscroll-contain p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-black text-base">
            {isLimit
              ? existing
                ? pickLang(lang, 'Edit Limit', 'Редактировать лимит', 'Редагувати ліміт')
                : pickLang(lang, 'New Limit', 'Новый лимит', 'Новий ліміт')
              : existing
                ? pickLang(lang, 'Edit Goal', 'Редактировать цель', 'Редагувати ціль')
                : pickLang(lang, 'New Goal', 'Новая цель', 'Нова ціль')}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label={pickLang(lang, 'Close', 'Закрыть', 'Закрити')}
            className="w-8 h-8 rounded-full app-subsurface flex items-center justify-center text-muted"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {isLimit ? (
          <>
            <div>
              <label className="block text-xs font-extrabold text-muted mb-1">
                {pickLang(lang, 'Category', 'Категория', 'Категорія')}
              </label>
              <select
                value={limCat}
                onChange={(e) => setLimCat(e.target.value)}
                className="app-input w-full px-3 py-2 text-xs font-extrabold"
              >
                {getCategoriesForType('expense', customCategories, categoryPrefs).filter((c) => c.id !== '🎯 Цели').map((c) => (
                  <option key={c.id} value={c.id}>
                    {getCategoryDisplayName(c.id, lang)}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="col-span-2">
                <label className="block text-xs font-extrabold text-muted mb-1">
                  {pickLang(lang, 'Monthly limit', 'Лимит в месяц', 'Ліміт на місяць')}
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  required
                  min="1"
                  step="any"
                  value={limAmount}
                  onChange={(e) => setLimAmount(e.target.value)}
                  placeholder="5000"
                  className="app-input w-full px-3 py-2 text-sm font-black tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-extrabold text-muted mb-1">
                  {pickLang(lang, 'Curr.', 'Валюта', 'Валюта')}
                </label>
                <select
                  value={limCurr}
                  onChange={(e) => setLimCurr(e.target.value as CurrencyCode)}
                  className="app-input w-full px-2 py-2 text-xs font-extrabold"
                >
                  {availableCurrencies.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-extrabold text-muted mb-1">
                {pickLang(lang, 'Valid until (optional)', 'Действует до (необязательно)', 'Діє до (необовʼязково)')}
              </label>
              <button
                type="button"
                onClick={() =>
                  onPickDate(
                    limDeadline,
                    pickLang(lang, 'Limit date', 'Дата лимита', 'Дата ліміту'),
                    true,
                    setLimDeadline
                  )
                }
                className="nm-date-trigger"
              >
                <span className="truncate">
                  {formatIsoDateFriendly(
                    limDeadline,
                    lang,
                    pickLang(lang, 'No end date', 'Без даты окончания', 'Без дати завершення')
                  )}
                </span>
                <CalendarIcon className="w-4 h-4 shrink-0 text-indigo-500" />
              </button>
            </div>
          </>
        ) : (
          <>
            <div>
              <label className="block text-xs font-extrabold text-muted mb-1">
                {pickLang(lang, 'Goal name', 'Название цели', 'Назва цілі')}
              </label>
              <input
                type="text"
                required
                value={goalName}
                onChange={(e) => setGoalName(e.target.value)}
                placeholder={pickLang(lang, 'e.g. Vacation', 'Например: Отпуск', 'Наприклад: Відпустка')}
                className="app-input w-full px-3 py-2 text-sm font-bold"
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="col-span-2">
                <label className="block text-xs font-extrabold text-muted mb-1">
                  {pickLang(lang, 'Target amount', 'Целевая сумма', 'Цільова сума')}
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  required
                  min="1"
                  step="any"
                  data-testid="goal-target-input"
                  value={goalTarget}
                  onChange={(e) => setGoalTarget(e.target.value)}
                  placeholder="50000"
                  className="app-input w-full px-3 py-2 text-sm font-black tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-extrabold text-muted mb-1">
                  {pickLang(lang, 'Curr.', 'Валюта', 'Валюта')}
                </label>
                <select
                  value={goalCurr}
                  onChange={(e) => setGoalCurr(e.target.value as CurrencyCode)}
                  className="app-input w-full px-2 py-2 text-xs font-extrabold"
                >
                  {availableCurrencies.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-extrabold text-muted mb-1">
                {pickLang(lang, 'Saved so far', 'Уже накоплено', 'Вже накопичено')}
              </label>
              <input
                type="number"
                inputMode="decimal"
                min="0"
                max={parsedTarget > 0 ? parsedTarget : undefined}
                step="any"
                data-testid="goal-saved-input"
                value={goalSaved}
                onChange={(e) => setGoalSaved(e.target.value)}
                className={`app-input w-full px-3 py-2 text-sm font-black tabular-nums ${
                  exceedsTarget ? '!border-rose-500 ring-1 ring-rose-500/40' : ''
                }`}
              />
              {exceedsTarget && (
                <p
                  data-testid="goal-exceeds-target-error"
                  className="mt-1.5 text-[11px] font-extrabold text-rose-600 dark:text-rose-400 break-words leading-snug"
                >
                  {pickLang(
                    lang,
                    'Saved amount cannot exceed the goal target',
                    'Сумма накопления не может превышать целевую сумму',
                    'Сума накопичення не може перевищувати цільову суму'
                  )}
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-extrabold text-muted mb-1">
                {pickLang(lang, 'Target date', 'Целевая дата', 'Цільова дата')}
              </label>
              <button
                type="button"
                data-testid="goal-deadline-trigger"
                onClick={() =>
                  onPickDate(
                    goalDeadline,
                    pickLang(lang, 'Goal target date', 'Целевая дата цели', 'Цільова дата цілі'),
                    true,
                    setGoalDeadline
                  )
                }
                className="nm-date-trigger"
              >
                <span className="truncate">
                  {formatIsoDateFriendly(
                    goalDeadline,
                    lang,
                    pickLang(lang, 'No deadline', 'Без срока', 'Без строку')
                  )}
                </span>
                <CalendarIcon className="w-4 h-4 shrink-0 text-indigo-500" />
              </button>
            </div>
          </>
        )}

        <div className="flex items-center gap-2 pt-1">
          {existing && (
            <button
              type="button"
              onClick={() => {
                if (isLimit) onDeleteLimit(existing.id);
                else onDeleteGoal(existing.id);
                onClose();
              }}
              aria-label={pickLang(lang, 'Delete', 'Удалить', 'Видалити')}
              className="w-10 h-10 rounded-xl bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0 hover:bg-rose-500/25"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
          <button
            type="submit"
            data-testid="plan-editor-submit"
            disabled={exceedsTarget}
            className="flex-1 py-2.5 px-4 rounded-xl text-xs font-black text-white bg-indigo-600 shadow-md hover:opacity-95 disabled:opacity-45 disabled:cursor-not-allowed"
          >
            {pickLang(lang, 'Save', 'Сохранить', 'Зберегти')}
          </button>
        </div>
      </form>
    </div>
  );
});

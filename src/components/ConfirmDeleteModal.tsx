import React, { useEffect } from 'react';
import { AlertTriangle, Trash2, X } from 'lucide-react';
import { pickLang } from '../data/constants';
import type { LangCode } from '../types';

export interface ConfirmDeleteModalProps {
  open: boolean;
  lang: LangCode;
  title?: string;
  message?: string;
  itemLabel?: string;
  itemDetail?: string;
  confirmLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDeleteModal({
  open,
  lang,
  title,
  message,
  itemLabel,
  itemDetail,
  confirmLabel,
  onConfirm,
  onCancel,
}: ConfirmDeleteModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCancel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onCancel]);

  if (!open) return null;

  const resolvedTitle =
    title ||
    pickLang(lang, 'Delete this record?', 'Удалить эту запись?', 'Видалити цей запис?');
  const resolvedMessage =
    message ||
    pickLang(
      lang,
      'Are you sure you want to delete it? This action cannot be undone.',
      'Вы уверены, что хотите удалить запись? Это действие нельзя отменить.',
      'Ви впевнені, що хочете видалити запис? Цю дію не можна скасувати.'
    );

  return (
    <div
      data-testid="confirm-delete-modal"
      className="fixed inset-0 z-[140] flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-[2px]"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="confirm-delete-title"
      aria-describedby="confirm-delete-desc"
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div className="app-surface w-full max-w-xs p-4 space-y-3.5 border border-rose-500/35 shadow-2xl">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </span>
            <h2
              id="confirm-delete-title"
              className="font-black text-sm sm:text-base leading-snug break-words"
            >
              {resolvedTitle}
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label={pickLang(lang, 'Close', 'Закрыть', 'Закрити')}
            className="w-7 h-7 rounded-full app-subsurface flex items-center justify-center text-muted shrink-0 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <p id="confirm-delete-desc" className="text-xs font-semibold text-muted leading-relaxed">
          {resolvedMessage}
        </p>

        {(itemLabel || itemDetail) && (
          <div
            data-testid="confirm-delete-preview"
            className="app-subsurface px-3 py-2 border border-rose-500/20 space-y-0.5"
          >
            {itemLabel && (
              <div className="text-xs font-black leading-snug break-words">{itemLabel}</div>
            )}
            {itemDetail && (
              <div className="text-[11px] font-bold text-muted tabular-nums">{itemDetail}</div>
            )}
          </div>
        )}

        <div className="grid grid-cols-2 gap-2 pt-0.5">
          <button
            type="button"
            data-testid="confirm-delete-cancel"
            onClick={onCancel}
            className="app-subsurface py-2.5 px-3 rounded-xl text-xs font-extrabold border border-slate-500/20 hover:opacity-90 cursor-pointer transition-opacity"
          >
            {pickLang(lang, 'Cancel', 'Отмена', 'Скасувати')}
          </button>
          <button
            type="button"
            data-testid="confirm-delete-confirm"
            onClick={onConfirm}
            className="py-2.5 px-3 rounded-xl text-xs font-black text-white bg-rose-600 hover:bg-rose-700 shadow-md inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5 shrink-0" />
            <span>
              {confirmLabel || pickLang(lang, 'Delete', 'Удалить', 'Видалити')}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}

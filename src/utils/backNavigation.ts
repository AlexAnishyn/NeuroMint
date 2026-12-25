import type { ActiveTab } from '../types';

export const DOUBLE_BACK_EXIT_WINDOW_MS = 2000;
const MAX_TAB_HISTORY = 24;

export function pushTabHistory(
  history: ActiveTab[],
  currentTab: ActiveTab,
  nextTab: ActiveTab
): ActiveTab[] {
  if (currentTab === nextTab) return history;
  const next = history[history.length - 1] === currentTab ? [...history] : [...history, currentTab];
  if (next.length > MAX_TAB_HISTORY) {
    return next.slice(next.length - MAX_TAB_HISTORY);
  }
  return next;
}

export function popTabHistory(history: ActiveTab[]): {
  prevTab: ActiveTab | null;
  nextHistory: ActiveTab[];
} {
  if (history.length === 0) {
    return { prevTab: null, nextHistory: [] };
  }
  const prevTab = history[history.length - 1];
  return {
    prevTab,
    nextHistory: history.slice(0, -1),
  };
}

export function evaluateDoubleBackExit(
  lastPressMs: number | null,
  nowMs: number,
  windowMs: number = DOUBLE_BACK_EXIT_WINDOW_MS
): { shouldExit: boolean; nextLastPressMs: number | null } {
  if (lastPressMs !== null && nowMs >= lastPressMs && nowMs - lastPressMs <= windowMs) {
    return { shouldExit: true, nextLastPressMs: null };
  }
  return { shouldExit: false, nextLastPressMs: nowMs };
}

export interface BackNavSnapshot {
  hasPendingDelete: boolean;
  hasDatePicker: boolean;
  hasFullscreenChart: boolean;
  hasFullscreenPicture?: boolean;
  hasOpenModal: boolean;
  hasActiveSelection: boolean;
  hasAnalyticsDrill: boolean;
  hasActiveSearch: boolean;
  tabHistoryLength: number;
}

export type BackNavAction =
  | 'close_confirm_delete'
  | 'close_date_picker'
  | 'close_fullscreen_chart'
  | 'close_fullscreen_picture'
  | 'close_modal'
  | 'cancel_selection'
  | 'exit_analytics_drill'
  | 'clear_search'
  | 'pop_tab'
  | 'root_exit_check';

export function resolveBackAction(state: BackNavSnapshot): BackNavAction {
  if (state.hasPendingDelete) return 'close_confirm_delete';
  if (state.hasDatePicker) return 'close_date_picker';
  if (state.hasFullscreenChart) return 'close_fullscreen_chart';
  if (state.hasFullscreenPicture) return 'close_fullscreen_picture';
  if (state.hasOpenModal) return 'close_modal';
  if (state.hasActiveSelection) return 'cancel_selection';
  if (state.hasAnalyticsDrill) return 'exit_analytics_drill';
  if (state.hasActiveSearch) return 'clear_search';
  if (state.tabHistoryLength > 0) return 'pop_tab';
  return 'root_exit_check';
}

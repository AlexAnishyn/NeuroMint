import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

class RootErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  override componentDidCatch(err: unknown) {
    console.error('NeuroMint root error:', err);
  }

  override render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#040d16] text-white flex flex-col items-center justify-center p-6 text-center gap-4">
          <div className="text-lg font-extrabold">NeuroMint</div>
          <p className="text-sm text-slate-300 max-w-xs">
            Произошёл сбой при запуске интерфейса. Нажмите кнопку ниже, чтобы перезагрузить приложение.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="px-5 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-bold cursor-pointer"
          >
            Перезагрузить
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

createRoot(document.getElementById('root')!).render(
  <RootErrorBoundary>
    <App />
  </RootErrorBoundary>
);

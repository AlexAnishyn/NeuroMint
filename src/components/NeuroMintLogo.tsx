import React from 'react';

export interface NeuroMintLogoProps {
  className?: string;
}

export function NeuroMintLogo({ className = 'w-5 h-5 shrink-0' }: NeuroMintLogoProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="nml-bg" cx="50%" cy="46%" r="58%">
          <stop offset="0%" stopColor="#0c3242" />
          <stop offset="60%" stopColor="#061926" />
          <stop offset="100%" stopColor="#030b14" />
        </radialGradient>
        <linearGradient id="nml-gold" x1="14" y1="8" x2="54" y2="56" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fff6d6" />
          <stop offset="42%" stopColor="#f2cf82" />
          <stop offset="78%" stopColor="#c9933b" />
          <stop offset="100%" stopColor="#875a1a" />
        </linearGradient>
        <linearGradient id="nml-mint" x1="10" y1="10" x2="38" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#7ef9e6" />
          <stop offset="52%" stopColor="#2dd4bf" />
          <stop offset="100%" stopColor="#0f766e" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="15" fill="url(#nml-bg)" />
      <rect x="1.5" y="1.5" width="61" height="61" rx="13.5" stroke="url(#nml-gold)" strokeOpacity="0.45" strokeWidth="1.25" />
      <path
        d="M29.5 12 C23.5 12 19 15.6 18.4 20.6 C13.8 22.2 10.8 26.6 11 31.6 C11.2 36.4 14 40.4 18.4 42 C19.4 47.4 24 52 29.5 52.4"
        stroke="url(#nml-mint)"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <path
        d="M34.5 12 C40.5 12 45 15.6 45.6 20.6 C50.2 22.2 53.2 26.6 53 31.6 C52.8 36.4 50 40.4 45.6 42 C44.6 47.4 40 52 34.5 52.4"
        stroke="url(#nml-gold)"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <path
        d="M21 43.5 V21.5 L32 37.5 L43 21.5 V43.5"
        stroke="url(#nml-gold)"
        strokeWidth="4.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M21 43.5 V22.2 L32 37.5"
        stroke="url(#nml-mint)"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

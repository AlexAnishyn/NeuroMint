import React from 'react';

export const APP_LOGO_IMAGE_URL = '/assets/neuromint-logo.png';

export interface NeuroMintLogoProps {
  className?: string;
}

export function NeuroMintLogo({ className = 'w-8 h-8 shrink-0' }: NeuroMintLogoProps) {
  return (
    <img
      src={APP_LOGO_IMAGE_URL}
      alt=""
      aria-hidden="true"
      draggable={false}
      referrerPolicy="no-referrer"
      className={`inline-block object-contain shrink-0 select-none ${className}`}
    />
  );
}

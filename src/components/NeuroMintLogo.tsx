import React from 'react';

interface NeuroMintLogoProps {
  className?: string;
}

const ATTACHED_LOGO_URL = '/assets/neuromint-logo-attached.png';

export const NeuroMintLogo = React.memo(function NeuroMintLogo({
  className = 'w-10 h-10',
}: NeuroMintLogoProps) {
  return (
    <img
      src={ATTACHED_LOGO_URL}
      alt="NeuroMint"
      decoding="async"
      draggable={false}
      className={`${className} object-contain shrink-0 select-none pointer-events-none brightness-[1.06] contrast-[1.06] saturate-[1.15]`}
    />
  );
});

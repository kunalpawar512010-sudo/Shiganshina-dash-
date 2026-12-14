import React from 'react';

export const WingedCrestLogo: React.FC<{ className?: string }> = ({ className = 'w-12 h-12' }) => (
  <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
    <path
      d="M32 4 L56 14 V34 C56 47 45 56 32 60 C19 56 8 47 8 34 V14 Z"
      fill="#1b2620"
      stroke="#d4a34a"
      strokeWidth="2.5"
    />
    <path
      d="M32 10 L49 18 V33 C49 43 41 50 32 54 C23 50 15 43 15 33 V18 Z"
      fill="#131917"
    />
    {/* Left & Right Wings */}
    <path
      d="M31 44 C22 40 16 32 14 21 C20 23 25 27 29 33 C27 27 27 21 30 15 C31 24 31 34 31 44 Z"
      fill="#eef2f6"
      stroke="#0f1412"
      strokeWidth="1.2"
    />
    <path
      d="M33 44 C42 40 48 32 50 21 C44 23 39 27 35 33 C37 27 37 21 34 15 C33 24 33 34 33 44 Z"
      fill="#38a3d1"
      stroke="#0f1412"
      strokeWidth="1.2"
    />
  </svg>
);

export const CoinIcon: React.FC<{ className?: string }> = ({ className = 'w-6 h-6' }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <circle cx="12" cy="12" r="10" fill="#e6a825" stroke="#18120c" strokeWidth="1.8" />
    <circle cx="12" cy="12" r="7" fill="#ffd966" stroke="#9e6d10" strokeWidth="1.2" />
    <path d="M12 7 L14.5 12 L12 17 L9.5 12 Z" fill="#fff4c4" />
  </svg>
);

export const OdmIcon: React.FC<{ className?: string }> = ({ className = 'w-6 h-6' }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <circle cx="12" cy="12" r="10" fill="#11242b" stroke="#38e8ff" strokeWidth="1.8" />
    <rect x="7" y="6" width="3.5" height="10" rx="1" fill="#d8e3ec" stroke="#0c1519" strokeWidth="1" />
    <rect x="13.5" y="6" width="3.5" height="10" rx="1" fill="#d8e3ec" stroke="#0c1519" strokeWidth="1" />
    <path d="M6 17 H18" stroke="#38e8ff" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

export const TitanIcon: React.FC<{ className?: string }> = ({ className = 'w-6 h-6' }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <circle cx="12" cy="12" r="10" fill="#1b2b18" stroke="#6dff8e" strokeWidth="1.8" />
    <path
      d="M13.5 4 L7 13 H12 L10.5 20 L17 11 H12 Z"
      fill="#ffc947"
      stroke="#142012"
      strokeWidth="1.1"
      strokeLinejoin="round"
    />
  </svg>
);

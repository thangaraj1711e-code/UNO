import React from 'react';

const COLOR_STYLES = {
  red: {
    bg: 'from-rose-500 via-red-600 to-red-700',
    border: 'border-rose-300/80',
  },
  yellow: {
    bg: 'from-amber-300 via-yellow-400 to-amber-500',
    border: 'border-yellow-100/90',
  },
  green: {
    bg: 'from-emerald-400 via-green-500 to-emerald-700',
    border: 'border-emerald-200/80',
  },
  blue: {
    bg: 'from-sky-400 via-blue-600 to-indigo-700',
    border: 'border-sky-200/80',
  },
  wild: {
    bg: 'from-slate-800 via-slate-900 to-black',
    border: 'border-slate-300/80',
  },
};

const SIZE_CLASSES = {
  xs: 'w-11 h-16 rounded-lg border-[2px]',
  sm: 'w-16 h-24 rounded-xl border-[2.5px]',
  md: 'w-20 h-28 sm:w-24 sm:h-36 rounded-2xl border-[3px]',
  lg: 'w-24 h-36 sm:w-28 sm:h-40 rounded-2xl border-[3.5px]',
};

function cornerLabel(value) {
  switch (value) {
    case 'skip':
      return '⊘';
    case 'reverse':
      return '⇄';
    case 'draw2':
      return '+2';
    case 'wild':
      return 'W';
    case 'wild4':
      return '+4';
    default:
      return value;
  }
}

function CenterSymbol({ value }) {
  if (value === 'skip') {
    return (
      <svg viewBox="0 0 64 64" className="w-9 h-9 sm:w-11 sm:h-11 drop-shadow-md">
        <circle cx="32" cy="32" r="21" fill="none" stroke="white" strokeWidth="7" />
        <line x1="17" y1="47" x2="47" y2="17" stroke="white" strokeWidth="7" strokeLinecap="round" />
      </svg>
    );
  }

  if (value === 'reverse') {
    return (
      <svg viewBox="0 0 64 64" className="w-9 h-9 sm:w-11 sm:h-11 drop-shadow-md">
        <path
          d="M16 25 L42 25 L35 16 M48 39 L22 39 L29 48"
          fill="none"
          stroke="white"
          strokeWidth="6.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (value === 'draw2') {
    return (
      <div className="relative flex items-center justify-center">
        <svg viewBox="0 0 64 64" className="w-10 h-10 sm:w-12 sm:h-12 drop-shadow-md">
          <rect x="14" y="18" width="22" height="30" rx="4" fill="white" opacity="0.92" transform="rotate(-10 25 33)" />
          <rect x="26" y="14" width="22" height="30" rx="4" fill="white" stroke="#0f172a" strokeWidth="2.5" transform="rotate(8 37 29)" />
        </svg>
      </div>
    );
  }

  if (value === 'wild') {
    return (
      <svg viewBox="0 0 64 64" className="w-10 h-10 sm:w-12 sm:h-12 drop-shadow-lg">
        <g transform="rotate(-18 32 32)">
          <path d="M32 8 A24 24 0 0 1 56 32 L32 32 Z" fill="#ef4444" />
          <path d="M56 32 A24 24 0 0 1 32 56 L32 32 Z" fill="#3b82f6" />
          <path d="M32 56 A24 24 0 0 1 8 32 L32 32 Z" fill="#22c55e" />
          <path d="M8 32 A24 24 0 0 1 32 8 L32 32 Z" fill="#facc15" />
          <circle cx="32" cy="32" r="24" fill="none" stroke="white" strokeWidth="3" />
        </g>
      </svg>
    );
  }

  if (value === 'wild4') {
    return (
      <svg viewBox="0 0 64 64" className="w-11 h-11 sm:w-12 sm:h-12 drop-shadow-lg">
        <rect x="10" y="20" width="17" height="24" rx="3" fill="#ef4444" stroke="white" strokeWidth="2" transform="rotate(-12 18 32)" />
        <rect x="20" y="14" width="17" height="24" rx="3" fill="#3b82f6" stroke="white" strokeWidth="2" transform="rotate(-4 28 26)" />
        <rect x="28" y="22" width="17" height="24" rx="3" fill="#facc15" stroke="white" strokeWidth="2" transform="rotate(6 36 34)" />
        <rect x="37" y="16" width="17" height="24" rx="3" fill="#22c55e" stroke="white" strokeWidth="2" transform="rotate(14 45 28)" />
      </svg>
    );
  }

  const needsUnderline = value === '6' || value === '9';

  return (
    <span
      className={`font-display font-bold text-3xl sm:text-4xl text-white drop-shadow-[0_3px_3px_rgba(0,0,0,0.65)] leading-none ${
        needsUnderline ? 'underline decoration-[3px] underline-offset-4' : ''
      }`}
    >
      {value}
    </span>
  );
}

export function Card({
  card,
  size = 'md',
  selected = false,
  playable = false,
  dimmed = false,
  onClick,
  className = '',
  style,
}) {
  if (!card) return null;
  const palette = COLOR_STYLES[card.color] || COLOR_STYLES.wild;
  const sizeCls = SIZE_CLASSES[size] || SIZE_CLASSES.md;
  const corner = cornerLabel(card.value);

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!onClick}
      style={style}
      aria-label={`${card.color} ${card.value}`}
      className={`relative select-none overflow-hidden bg-gradient-to-br ${palette.bg} ${palette.border} ${sizeCls}
        shadow-xl transition-all duration-200 ease-out flex items-center justify-center
        ${playable && !selected ? 'ring-2 ring-white/80 shadow-[0_0_18px_rgba(255,255,255,0.3)]' : ''}
        ${selected ? 'ring-4 ring-amber-300 shadow-[0_14px_30px_rgba(251,191,36,0.45)]' : ''}
        ${dimmed ? 'opacity-45 saturate-75' : 'opacity-100'}
        ${onClick ? 'cursor-pointer active:scale-95' : 'cursor-default'}
        ${className}`}
    >
      <div className="absolute inset-1.5 rounded-xl border border-white/25 pointer-events-none" />
      <div
        className="absolute w-[84%] h-[68%] rounded-[50%] bg-white/15 pointer-events-none"
        style={{ transform: 'rotate(-24deg)' }}
      />

      <span className="absolute top-1 left-1.5 font-display font-bold text-xs sm:text-sm text-white drop-shadow-[0_1.5px_1.5px_rgba(0,0,0,0.75)] leading-none">
        {corner}
      </span>

      <div className="relative z-10 flex items-center justify-center">
        <CenterSymbol value={card.value} />
      </div>

      <span className="absolute bottom-1 right-1.5 font-display font-bold text-xs sm:text-sm text-white drop-shadow-[0_1.5px_1.5px_rgba(0,0,0,0.75)] leading-none rotate-180">
        {corner}
      </span>
    </button>
  );
}

export function CardBack({ size = 'md', onClick, className = '', label }) {
  const sizeCls = SIZE_CLASSES[size] || SIZE_CLASSES.md;
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!onClick}
      aria-label={label || 'Draw Pile'}
      className={`relative select-none overflow-hidden bg-gradient-to-br from-slate-800 via-slate-900 to-black border-slate-200/85 ${sizeCls}
        shadow-2xl transition-all duration-200 flex items-center justify-center
        ${onClick ? 'cursor-pointer hover:brightness-110 active:scale-95' : 'cursor-default'}
        ${className}`}
    >
      <div className="absolute inset-1.5 rounded-xl border border-rose-500/40 pointer-events-none" />
      <div
        className="w-[82%] h-[66%] rounded-[50%] bg-gradient-to-br from-rose-600 to-red-700 flex items-center justify-center shadow-inner"
        style={{ transform: 'rotate(-24deg)' }}
      >
        <span
          className="font-display font-bold text-base sm:text-xl tracking-wider text-amber-300 drop-shadow-[0_2px_2px_rgba(0,0,0,0.85)]"
          style={{ transform: 'rotate(8deg)' }}
        >
          UNO
        </span>
      </div>
    </button>
  );
}

import React from 'react';

const WILD_COLORS = [
  { id: 'red', label: 'Red', bg: 'from-rose-500 to-red-600' },
  { id: 'blue', label: 'Blue', bg: 'from-sky-400 to-blue-600' },
  { id: 'yellow', label: 'Yellow', bg: 'from-amber-300 to-amber-500' },
  { id: 'green', label: 'Green', bg: 'from-emerald-400 to-green-600' },
];

export function ColorPickerModal({ isOpen, card, onSelectColor, onCancel }) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-5">
      <div className="w-full max-w-xs rounded-3xl bg-slate-900 border border-white/15 p-5 shadow-2xl flex flex-col items-center gap-4">
        <div className="text-center">
          <span className="text-[11px] uppercase tracking-widest text-amber-300 font-bold">
            {card?.value === 'wild4' ? 'Wild Draw +4' : 'Wild Card'}
          </span>
          <h2 className="font-display font-bold text-2xl text-white mt-0.5">
            Pick Next Color
          </h2>
        </div>

        <div className="grid grid-cols-2 gap-3 w-full">
          {WILD_COLORS.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => onSelectColor(c.id)}
              className={`h-24 rounded-2xl bg-gradient-to-br ${c.bg} border-2 border-white/75 shadow-lg flex flex-col items-center justify-center gap-1 active:scale-95 hover:brightness-110 transition`}
            >
              <span className="font-display font-bold text-lg text-white drop-shadow">
                {c.label}
              </span>
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={onCancel}
          className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-sm font-semibold transition"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}

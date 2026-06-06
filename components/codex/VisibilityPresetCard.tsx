import React from 'react';

interface VisibilityPresetCardProps {
  active: boolean;
  title: string;
  body: string;
  tone: 'global' | 'tracked' | 'hidden';
  onClick: () => void;
}

export const VisibilityPresetCard: React.FC<VisibilityPresetCardProps> = ({
  active,
  title,
  body,
  tone,
  onClick,
}) => {
  const toneStyles = {
    global: active ? 'border-amber-400 bg-amber-50 shadow-amber-100' : 'border-amber-200/70 bg-white hover:border-amber-300',
    tracked: active ? 'border-sky-400 bg-sky-50 shadow-sky-100' : 'border-sky-200/70 bg-white hover:border-sky-300',
    hidden: active ? 'border-stone-500 bg-stone-100 shadow-stone-200' : 'border-stone-200 bg-white hover:border-stone-400',
  } as const;

  const toneBadge = {
    global: 'bg-amber-100 text-amber-800',
    tracked: 'bg-sky-100 text-sky-800',
    hidden: 'bg-stone-200 text-stone-700',
  } as const;

  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full rounded-2xl border p-4 text-left transition-all shadow-sm ${toneStyles[tone]}`}
    >
      <div className="flex items-center justify-between gap-3">
        <p className="font-serif text-base font-bold text-stone-900">{title}</p>
        <span className={`rounded-full px-2 py-1 text-[10px] font-bold uppercase tracking-[0.22em] ${toneBadge[tone]}`}>{tone}</span>
      </div>
      <p className="mt-2 text-sm leading-6 text-stone-600">{body}</p>
    </button>
  );
};

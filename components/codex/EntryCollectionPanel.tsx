import React from 'react';
import { motion } from 'framer-motion';
import { Plus, Edit3 } from 'lucide-react';
import type { CodexEntry } from '../../types';
import Button from '../ui/Button';
import { useLanguage } from '../../LanguageContext';
import { aliasString, ruleKindLabel } from './helpers';

interface EntryCollectionPanelProps {
  title: string;
  subtitle: string;
  entries: CodexEntry[];
  addLabel: string;
  onAdd: () => void;
  onEdit: (entry: CodexEntry) => void;
  emptyTitle: string;
  emptyBody: string;
  accent?: 'stone' | 'amber' | 'sky' | 'violet';
}

export const EntryCollectionPanel: React.FC<EntryCollectionPanelProps> = ({
  title,
  subtitle,
  entries,
  addLabel,
  onAdd,
  onEdit,
  emptyTitle,
  emptyBody,
  accent = 'stone',
}) => {
  const { lang } = useLanguage();
  const accentStyles = {
    stone: { border: 'border-stone-200', soft: 'bg-stone-50', badge: 'bg-stone-100 text-stone-700' },
    amber: { border: 'border-amber-200', soft: 'bg-amber-50/70', badge: 'bg-amber-100 text-amber-800' },
    sky: { border: 'border-sky-200', soft: 'bg-sky-50/70', badge: 'bg-sky-100 text-sky-800' },
    violet: { border: 'border-violet-200', soft: 'bg-violet-50/70', badge: 'bg-violet-100 text-violet-800' },
  } as const;
  const tone = accentStyles[accent];

  return (
    <div className={`rounded-[26px] border ${tone.border} bg-white p-5 shadow-sm`}>
      <div className="flex flex-col gap-4 border-b border-stone-100 pb-4 md:flex-row md:items-start md:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="font-serif text-xl font-bold text-stone-900">{title}</h3>
            <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.2em] ${tone.badge}`}>{entries.length}</span>
          </div>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-stone-500">{subtitle}</p>
        </div>
        <Button variant="ghost" size="sm" onClick={onAdd}>
          <Plus className="mr-2 h-3.5 w-3.5" />
          {addLabel}
        </Button>
      </div>

      {entries.length === 0 ? (
        <div className={`mt-4 rounded-2xl border border-dashed ${tone.border} ${tone.soft} p-6 text-center`}>
          <p className="font-serif text-lg font-bold text-stone-900">{emptyTitle}</p>
          <p className="mt-2 text-sm leading-6 text-stone-500">{emptyBody}</p>
        </div>
      ) : (
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {entries.map((entry, index) => (
            <motion.button
              key={entry.id}
              type="button"
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: index * 0.04 }}
              onClick={() => onEdit(entry)}
              className={`group rounded-2xl border ${tone.border} bg-white p-5 text-left shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md`}
            >
              <div className="mb-3 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-serif text-lg font-bold text-stone-900">{entry.title}</p>
                  {entry.aliases.length > 0 && <p className="mt-1 text-xs text-stone-400">Aliases: {aliasString(entry.aliases)}</p>}
                </div>
                <Edit3 className="h-4 w-4 flex-shrink-0 text-stone-300 transition-colors group-hover:text-stone-700" />
              </div>
              <div className="mb-3 flex flex-wrap gap-2">
                {entry.ruleKind && <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.18em] ${tone.badge}`}>{ruleKindLabel(entry.ruleKind, lang)}</span>}
                <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-stone-600">{entry.aiVisibility}</span>
              </div>
              <p className="line-clamp-4 text-sm leading-7 text-stone-600">{entry.content}</p>
            </motion.button>
          ))}
        </div>
      )}
    </div>
  );
};

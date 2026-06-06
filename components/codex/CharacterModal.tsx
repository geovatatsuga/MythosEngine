import React, { useEffect, useState } from 'react';
import type { Character } from '../../types';
import { useLanguage } from '../../LanguageContext';
import Modal from '../ui/Modal';
import CharacterPortrait from '../ui/CharacterPortrait';
import Button from '../ui/Button';
import { VisibilityPresetCard } from './VisibilityPresetCard';
import { aliasString, splitAliases } from './helpers';

interface CharacterModalProps {
  character: Character | null;
  mentions: Array<{ label: string; excerpt: string; sourceType: string }>;
  onClose: () => void;
  onSave: (character: Character) => void;
}

export const CharacterModal: React.FC<CharacterModalProps> = ({
  character,
  mentions,
  onClose,
  onSave,
}) => {
  const { t, lang } = useLanguage();
  const [draft, setDraft] = useState<Character | null>(character);
  const [tab, setTab] = useState<'details' | 'mentions' | 'tracking'>('details');

  useEffect(() => setDraft(character), [character]);
  useEffect(() => setTab('details'), [character?.id]);

  if (!draft) return null;

  return (
    <Modal isOpen={!!draft} onClose={onClose} title={draft.name}>
      <div className="space-y-4">
        <div className="flex gap-2 border-b border-stone-200 pb-3">
          {[
            { id: 'details', label: lang === 'en' ? 'Details' : 'Detalhes' },
            { id: 'mentions', label: lang === 'en' ? 'Mentions' : 'Menções' },
            { id: 'tracking', label: 'Tracking' },
          ].map(item => (
            <button
              key={item.id}
              onClick={() => setTab(item.id as typeof tab)}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
                tab === item.id ? 'bg-stone-900 text-white' : 'bg-stone-100 text-stone-600'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {tab === 'details' && (
          <>
            <div className="grid gap-4 md:grid-cols-[180px_1fr]">
              <CharacterPortrait
                name={draft.name}
                imageUrl={draft.imageUrl}
                role={draft.role}
                faction={draft.faction}
                size={512}
                className="aspect-[4/5] w-full rounded-2xl border border-stone-200 object-cover"
              />
              <div className="grid gap-3 md:grid-cols-2">
                <input
                  className="rounded-xl border border-stone-300 px-3 py-2 md:col-span-2"
                  value={draft.name}
                  onChange={e => setDraft(prev => (prev ? { ...prev, name: e.target.value } : prev))}
                  placeholder={lang === 'en' ? 'Name' : 'Nome'}
                />
                <input
                  className="rounded-xl border border-stone-300 px-3 py-2 md:col-span-2"
                  value={aliasString(draft.aliases)}
                  onChange={e => setDraft(prev => (prev ? { ...prev, aliases: splitAliases(e.target.value) } : prev))}
                  placeholder="Aliases"
                />
                <select
                  className="rounded-xl border border-stone-300 px-3 py-2"
                  value={draft.role}
                  onChange={e => setDraft(prev => (prev ? { ...prev, role: e.target.value as Character['role'] } : prev))}
                >
                  <option value="Protagonista">{lang === 'en' ? 'Protagonist' : 'Protagonista'}</option>
                  <option value="Antagonista">{lang === 'en' ? 'Antagonist' : 'Antagonista'}</option>
                  <option value="Mentor">Mentor</option>
                  <option value="Coadjuvante">{lang === 'en' ? 'Support' : 'Coadjuvante'}</option>
                  <option value="Figurante">{lang === 'en' ? 'Extra' : 'Figurante'}</option>
                </select>
                <select
                  className="rounded-xl border border-stone-300 px-3 py-2"
                  value={draft.status}
                  onChange={e => setDraft(prev => (prev ? { ...prev, status: e.target.value as Character['status'] } : prev))}
                >
                  <option value="Vivo">{lang === 'en' ? 'Alive' : 'Vivo'}</option>
                  <option value="Morto">{lang === 'en' ? 'Dead' : 'Morto'}</option>
                  <option value="Desconhecido">{lang === 'en' ? 'Unknown' : 'Desconhecido'}</option>
                </select>
                <input
                  className="rounded-xl border border-stone-300 px-3 py-2"
                  value={draft.faction}
                  onChange={e => setDraft(prev => (prev ? { ...prev, faction: e.target.value } : prev))}
                  placeholder={lang === 'en' ? 'Faction' : 'Facção'}
                />
                <input
                  className="rounded-xl border border-stone-300 px-3 py-2"
                  type="number"
                  value={draft.age}
                  onChange={e => setDraft(prev => (prev ? { ...prev, age: Number(e.target.value) } : prev))}
                  placeholder={lang === 'en' ? 'Age' : 'Idade'}
                />
                <input
                  className="rounded-xl border border-stone-300 px-3 py-2"
                  value={draft.alignment}
                  onChange={e => setDraft(prev => (prev ? { ...prev, alignment: e.target.value } : prev))}
                  placeholder={lang === 'en' ? 'Alignment' : 'Alinhamento'}
                />
                <select
                  className="rounded-xl border border-stone-300 px-3 py-2 md:col-span-2"
                  value={draft.aiVisibility}
                  onChange={e => setDraft(prev => (prev ? { ...prev, aiVisibility: e.target.value as Character['aiVisibility'] } : prev))}
                >
                  <option value="global">{lang === 'en' ? 'Always include' : 'Sempre incluir'}</option>
                  <option value="tracked">{lang === 'en' ? 'Include when detected' : 'Incluir quando detectado'}</option>
                  <option value="hidden">{lang === 'en' ? 'Never include' : 'Nunca incluir'}</option>
                </select>
              </div>
            </div>
            <div className="grid gap-3 md:grid-cols-3">
              <VisibilityPresetCard
                active={draft.aiVisibility === 'global'}
                tone="global"
                title={lang === 'en' ? 'Always remember' : 'Sempre lembrar'}
                body={
                  lang === 'en'
                    ? 'Use for protagonist, key antagonists, or anyone whose state must stay active.'
                    : 'Use para protagonista, antagonistas-chave ou quem precisa permanecer vivo na memória do motor.'
                }
                onClick={() => setDraft(prev => (prev ? { ...prev, aiVisibility: 'global' } : prev))}
              />
              <VisibilityPresetCard
                active={draft.aiVisibility === 'tracked'}
                tone="tracked"
                title={lang === 'en' ? 'Recall on mention' : 'Lembrar ao citar'}
                body={
                  lang === 'en'
                    ? 'Good for supporting cast. The engine pulls them in when names or aliases appear.'
                    : 'Bom para elenco de apoio. O motor puxa esse personagem quando nomes ou aliases aparecem.'
                }
                onClick={() => setDraft(prev => (prev ? { ...prev, aiVisibility: 'tracked' } : prev))}
              />
              <VisibilityPresetCard
                active={draft.aiVisibility === 'hidden'}
                tone="hidden"
                title={lang === 'en' ? 'Private sheet' : 'Ficha privada'}
                body={
                  lang === 'en'
                    ? 'Keeps notes and draft intent without steering generation yet.'
                    : 'Mantém notas e intenções de rascunho sem empurrar a geração agora.'
                }
                onClick={() => setDraft(prev => (prev ? { ...prev, aiVisibility: 'hidden' } : prev))}
              />
            </div>
            <textarea
              className="h-32 w-full rounded-xl border border-stone-300 px-3 py-2 resize-none"
              value={draft.bio}
              onChange={e => setDraft(prev => (prev ? { ...prev, bio: e.target.value } : prev))}
              placeholder={lang === 'en' ? 'AI-facing bio' : 'Bio para IA'}
            />
            <textarea
              className="h-24 w-full rounded-xl border border-stone-300 px-3 py-2 resize-none"
              value={draft.ghost ?? ''}
              onChange={e => setDraft(prev => (prev ? { ...prev, ghost: e.target.value } : prev))}
              placeholder={lang === 'en' ? 'Ghost: the past decision that still haunts this character' : 'Ghost: a decisão do passado que ainda assombra este personagem'}
            />
            <textarea
              className="h-24 w-full rounded-xl border border-stone-300 px-3 py-2 resize-none"
              value={draft.coreLie ?? ''}
              onChange={e => setDraft(prev => (prev ? { ...prev, coreLie: e.target.value } : prev))}
              placeholder={lang === 'en' ? 'Core Lie: the false belief driving this character' : 'Core Lie: a crença falsa que dirige este personagem'}
            />
            <textarea
              className="h-24 w-full rounded-xl border border-stone-300 px-3 py-2 resize-none"
              value={draft.notesPrivate ?? ''}
              onChange={e => setDraft(prev => (prev ? { ...prev, notesPrivate: e.target.value } : prev))}
              placeholder={lang === 'en' ? 'Author notes' : 'Notas do autor'}
            />
          </>
        )}

        {tab === 'mentions' && (
          <div className="space-y-3">
            <div className="rounded-xl border border-stone-200 bg-stone-50 px-4 py-3 text-sm text-stone-500">
              {mentions.length} {lang === 'en' ? 'mentions detected across chapters, codex, and memory.' : 'menções detectadas entre capítulos, codex e memória.'}
            </div>
            {mentions.length === 0 ? (
              <div className="rounded-xl border border-dashed border-stone-300 p-6 text-center text-sm text-stone-400">
                {lang === 'en' ? 'No mentions yet for this character.' : 'Nenhuma menção encontrada ainda para este personagem.'}
              </div>
            ) : (
              mentions.map((mention, index) => (
                <div key={`${mention.label}-${index}`} className="rounded-xl border border-stone-200 bg-white p-4">
                  <div className="mb-2 flex items-center justify-between gap-3">
                    <p className="font-medium text-stone-900">{mention.label}</p>
                    <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[10px] uppercase tracking-[0.2em] text-stone-500">{mention.sourceType}</span>
                  </div>
                  <p className="text-sm leading-6 text-stone-600">{mention.excerpt}</p>
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'tracking' && (
          <div className="space-y-4">
            <div className="rounded-2xl border border-stone-200 bg-stone-50 p-4 text-sm leading-6 text-stone-600">
              {lang === 'en'
                ? 'Characters marked as tracked are found by name and aliases. Add exclusions for ambiguous surnames or titles that appear too often.'
                : 'Personagens marcados como rastreados são encontrados por nome e aliases. Adicione exclusões para sobrenomes ou títulos ambíguos que aparecem demais.'}
            </div>
            <label className="flex items-center gap-3 text-sm text-stone-700">
              <input
                type="checkbox"
                checked={draft.tracking?.trackByAlias ?? true}
                onChange={e =>
                  setDraft(prev =>
                    prev
                      ? {
                          ...prev,
                          tracking: {
                            trackByAlias: e.target.checked,
                            caseSensitive: prev.tracking?.caseSensitive ?? false,
                            exclusions: prev.tracking?.exclusions ?? [],
                          },
                        }
                      : prev
                  )
                }
              />
              {lang === 'en' ? 'Track this character by name and aliases.' : 'Rastrear este personagem por nome e aliases.'}
            </label>
            <label className="flex items-center gap-3 text-sm text-stone-700">
              <input
                type="checkbox"
                checked={draft.tracking?.caseSensitive ?? false}
                onChange={e =>
                  setDraft(prev =>
                    prev
                      ? {
                          ...prev,
                          tracking: {
                            trackByAlias: prev.tracking?.trackByAlias ?? true,
                            caseSensitive: e.target.checked,
                            exclusions: prev.tracking?.exclusions ?? [],
                          },
                        }
                      : prev
                  )
                }
              />
              {lang === 'en' ? 'Use case-sensitive matching.' : 'Usar correspondência sensível a maiúsculas/minúsculas.'}
            </label>
            <textarea
              className="h-24 w-full rounded-xl border border-stone-300 px-3 py-2 resize-none"
              value={aliasString(draft.tracking?.exclusions ?? [])}
              onChange={e =>
                setDraft(prev =>
                  prev
                    ? {
                        ...prev,
                        tracking: {
                          trackByAlias: prev.tracking?.trackByAlias ?? true,
                          caseSensitive: prev.tracking?.caseSensitive ?? false,
                          exclusions: splitAliases(e.target.value),
                        },
                      }
                    : prev
                )
              }
              placeholder={lang === 'en' ? 'Phrases to exclude, separated by commas' : 'Frases para excluir, separadas por vírgula'}
            />
          </div>
        )}

        <div className="flex justify-end gap-3">
          <Button variant="ghost" size="sm" onClick={onClose}>{t('common.cancel')}</Button>
          <Button size="sm" onClick={() => onSave(draft)}>{t('common.save')}</Button>
        </div>
      </div>
    </Modal>
  );
};

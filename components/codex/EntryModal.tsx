import React, { useEffect, useState } from 'react';
import type { RuleEntryKind, TimelineImpact, TimelineScope } from '../../types';
import { useLanguage } from '../../LanguageContext';
import Modal from '../ui/Modal';
import InlineHelp from '../ui/InlineHelp';
import Button from '../ui/Button';
import { VisibilityPresetCard } from './VisibilityPresetCard';
import { ruleKindLabel } from './helpers';

export type CodexBucket = 'timeline' | 'factions' | 'rules';
export type CodexEntryDraft = {
  title: string;
  aliases: string;
  content: string;
  notesPrivate: string;
  ruleKind: RuleEntryKind;
  aiVisibility: 'global' | 'tracked' | 'hidden';
  trackByAlias: boolean;
  caseSensitive: boolean;
  exclusions: string;
  truthCanon: string;
  truthBelief: string;
  truthMyth: string;
  truthNeedsReview: boolean;
  eventState: 'historical' | 'active_pressure' | 'latent' | 'resolved' | 'forecast';
  discoveryKind: 'past_occurrence' | 'present_discovery' | 'forecast';
  timelineImpact: TimelineImpact;
  timelineScope: TimelineScope;
  relatedEntities: string;
  anchorCharacters: string;
};

interface EntryModalProps {
  open: boolean;
  title: string;
  bucket: CodexBucket;
  value: CodexEntryDraft;
  mentions: Array<{ label: string; excerpt: string; sourceType: string }>;
  onClose: () => void;
  onSave: (value: CodexEntryDraft) => void;
}

export const EntryModal: React.FC<EntryModalProps> = ({
  open,
  title,
  bucket,
  value,
  mentions,
  onClose,
  onSave,
}) => {
  const { t, lang } = useLanguage();
  const [draft, setDraft] = useState<CodexEntryDraft>(value);
  const [tab, setTab] = useState<'details' | 'truth' | 'mentions' | 'tracking'>('details');

  useEffect(() => setDraft(value), [value]);
  useEffect(() => setTab('details'), [open, value.title]);

  return (
    <Modal isOpen={open} onClose={onClose} title={title}>
      <div className="space-y-4">
        <div className="flex gap-2 border-b border-stone-200 pb-3">
          {[
            { id: 'details', label: lang === 'en' ? 'Details' : 'Detalhes' },
            { id: 'truth', label: lang === 'en' ? 'Truth' : 'Verdade' },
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
          <div className="space-y-4">
            <input
              className="w-full rounded-xl border border-stone-300 px-3 py-2"
              value={draft.title}
              onChange={e => setDraft(prev => ({ ...prev, title: e.target.value }))}
              placeholder={lang === 'en' ? 'Title' : 'Título'}
            />
            <input
              className="w-full rounded-xl border border-stone-300 px-3 py-2"
              value={draft.aliases}
              onChange={e => setDraft(prev => ({ ...prev, aliases: e.target.value }))}
              placeholder="Aliases"
            />
            {bucket === 'rules' && (
              <>
                <div className="rounded-2xl border border-stone-200 bg-stone-50 p-4 text-sm leading-6 text-stone-600">
                  {lang === 'en'
                    ? 'Systems explain how the world operates, magic explains how power works, locations anchor space, and lore holds myths, beliefs, and cultural memory.'
                    : 'Sistemas explicam como o mundo opera, magia explica como o poder funciona, locais ancoram o espaço e lore guarda mitos, crenças e memória cultural.'}
                </div>
                <select
                  className="w-full rounded-xl border border-stone-300 px-3 py-2"
                  value={draft.ruleKind}
                  onChange={e => setDraft(prev => ({ ...prev, ruleKind: e.target.value as RuleEntryKind }))}
                >
                  <option value="system">{ruleKindLabel('system', lang)}</option>
                  <option value="magic">{ruleKindLabel('magic', lang)}</option>
                  <option value="location">{ruleKindLabel('location', lang)}</option>
                  <option value="lore">{ruleKindLabel('lore', lang)}</option>
                </select>
              </>
            )}
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-stone-500">
              <span>{lang === 'en' ? 'AI Visibility' : 'Visibilidade IA'}</span>
              <InlineHelp content={t('help.codex.aiVisibility')} />
            </div>
            <div className="grid gap-3 md:grid-cols-3">
              <VisibilityPresetCard
                active={draft.aiVisibility === 'global'}
                tone="global"
                title={lang === 'en' ? 'Global anchor' : 'Âncora global'}
                body={lang === 'en' ? 'Always enters context. Use for hard canon, core rules, or central factions.' : 'Sempre entra no contexto. Use para cânone duro, regras centrais ou facções-chave.'}
                onClick={() => setDraft(prev => ({ ...prev, aiVisibility: 'global' }))}
              />
              <VisibilityPresetCard
                active={draft.aiVisibility === 'tracked'}
                tone="tracked"
                title={lang === 'en' ? 'Tracked recall' : 'Memória rastreada'}
                body={lang === 'en' ? 'Enters when the tracker detects names, aliases, or related pressure in the scene.' : 'Entra quando o tracker detecta nomes, aliases ou pressão relacionada na cena.'}
                onClick={() => setDraft(prev => ({ ...prev, aiVisibility: 'tracked' }))}
              />
              <VisibilityPresetCard
                active={draft.aiVisibility === 'hidden'}
                tone="hidden"
                title={lang === 'en' ? 'Author-only' : 'Só autor'}
                body={lang === 'en' ? 'Stays in your archive, but is withheld from generation context.' : 'Fica no seu arquivo, mas não entra no contexto de geração.'}
                onClick={() => setDraft(prev => ({ ...prev, aiVisibility: 'hidden' }))}
              />
            </div>
            <select
              className="w-full rounded-xl border border-stone-300 px-3 py-2"
              value={draft.aiVisibility}
              onChange={e => setDraft(prev => ({ ...prev, aiVisibility: e.target.value as CodexEntryDraft['aiVisibility'] }))}
            >
              <option value="global">{lang === 'en' ? 'Always include' : 'Sempre incluir'}</option>
              <option value="tracked">{lang === 'en' ? 'Include when detected' : 'Incluir quando detectado'}</option>
              <option value="hidden">{lang === 'en' ? 'Never include' : 'Nunca incluir'}</option>
            </select>
            {bucket === 'timeline' && (
              <>
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-stone-500">
                  <span>{lang === 'en' ? 'Event State' : 'Estado do Evento'}</span>
                  <InlineHelp content={t('help.codex.timelineState')} />
                </div>
                <select
                  className="w-full rounded-xl border border-stone-300 px-3 py-2"
                  value={draft.eventState}
                  onChange={e => setDraft(prev => ({ ...prev, eventState: e.target.value as CodexEntryDraft['eventState'] }))}
                >
                  <option value="historical">{lang === 'en' ? 'Historical' : 'Histórico'}</option>
                  <option value="active_pressure">{lang === 'en' ? 'Active Pressure' : 'Pressão Ativa'}</option>
                  <option value="latent">{lang === 'en' ? 'Latent' : 'Latente'}</option>
                  <option value="resolved">{lang === 'en' ? 'Resolved' : 'Resolvido'}</option>
                  <option value="forecast">{lang === 'en' ? 'Forecast' : 'Previsão'}</option>
                </select>
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-stone-500">
                  <span>{lang === 'en' ? 'Discovery Kind' : 'Tipo de Descoberta'}</span>
                  <InlineHelp content={t('help.codex.discoveryKind')} />
                </div>
                <select
                  className="w-full rounded-xl border border-stone-300 px-3 py-2"
                  value={draft.discoveryKind}
                  onChange={e => setDraft(prev => ({ ...prev, discoveryKind: e.target.value as CodexEntryDraft['discoveryKind'] }))}
                >
                  <option value="past_occurrence">{lang === 'en' ? 'Past Occurrence' : 'Ocorrência Passada'}</option>
                  <option value="present_discovery">{lang === 'en' ? 'Present Discovery' : 'Descoberta no Presente'}</option>
                  <option value="forecast">{lang === 'en' ? 'Forecast' : 'Previsão'}</option>
                </select>
                <input
                  className="w-full rounded-xl border border-stone-300 px-3 py-2"
                  value={draft.relatedEntities}
                  onChange={e => setDraft(prev => ({ ...prev, relatedEntities: e.target.value }))}
                  placeholder={lang === 'en' ? 'Related entities (names/titles, comma separated)' : 'Entidades relacionadas (nomes/títulos, separados por vírgula)'}
                />
                <div className="grid gap-3 md:grid-cols-2">
                  <select
                    className="w-full rounded-xl border border-stone-300 px-3 py-2"
                    value={draft.timelineImpact}
                    onChange={e => setDraft(prev => ({ ...prev, timelineImpact: e.target.value as TimelineImpact }))}
                  >
                    <option value="low">{lang === 'en' ? 'Impact: low' : 'Impacto: baixo'}</option>
                    <option value="medium">{lang === 'en' ? 'Impact: medium' : 'Impacto: médio'}</option>
                    <option value="high">{lang === 'en' ? 'Impact: high' : 'Impacto: alto'}</option>
                    <option value="cataclysmic">{lang === 'en' ? 'Impact: cataclysmic' : 'Impacto: cataclísmico'}</option>
                  </select>
                  <select
                    className="w-full rounded-xl border border-stone-300 px-3 py-2"
                    value={draft.timelineScope}
                    onChange={e => setDraft(prev => ({ ...prev, timelineScope: e.target.value as TimelineScope }))}
                  >
                    <option value="personal">{lang === 'en' ? 'Scope: personal' : 'Escopo: pessoal'}</option>
                    <option value="local">{lang === 'en' ? 'Scope: local' : 'Escopo: local'}</option>
                    <option value="faction">{lang === 'en' ? 'Scope: faction' : 'Escopo: facção'}</option>
                    <option value="world">{lang === 'en' ? 'Scope: world' : 'Escopo: mundo'}</option>
                  </select>
                </div>
                <input
                  className="w-full rounded-xl border border-stone-300 px-3 py-2"
                  value={draft.anchorCharacters}
                  onChange={e => setDraft(prev => ({ ...prev, anchorCharacters: e.target.value }))}
                  placeholder={lang === 'en' ? 'Anchor characters (names, comma separated)' : 'Personagens âncora (nomes, separados por vírgula)'}
                />
              </>
            )}
            <textarea
              className="h-32 w-full rounded-xl border border-stone-300 px-3 py-2 resize-none"
              value={draft.content}
              onChange={e => setDraft(prev => ({ ...prev, content: e.target.value }))}
              placeholder={lang === 'en' ? 'AI-facing content' : 'Conteúdo para IA'}
            />
            <textarea
              className="h-24 w-full rounded-xl border border-stone-300 px-3 py-2 resize-none"
              value={draft.notesPrivate}
              onChange={e => setDraft(prev => ({ ...prev, notesPrivate: e.target.value }))}
              placeholder={lang === 'en' ? 'Author notes' : 'Notas do autor'}
            />
          </div>
        )}

        {tab === 'truth' && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-stone-500">
              <span>{lang === 'en' ? 'Truth Layers' : 'Camadas de Verdade'}</span>
              <InlineHelp content={t('help.codex.truth')} />
            </div>
            <div className="rounded-xl border border-stone-200 bg-stone-50 px-4 py-3 text-sm text-stone-500">
              {lang === 'en'
                ? 'Canon is the operative truth. Belief and Myth are optional layers for subjective memory and cultural narrative.'
                : 'Canon é a verdade operativa. Belief e Myth são camadas opcionais para memória subjetiva e narrativa cultural.'}
            </div>
            <textarea
              className="h-28 w-full rounded-xl border border-stone-300 px-3 py-2 resize-none"
              value={draft.truthCanon}
              onChange={e => setDraft(prev => ({ ...prev, truthCanon: e.target.value }))}
              placeholder={lang === 'en' ? 'CANON: what is objectively true' : 'CANON: o que é objetivamente verdadeiro'}
            />
            <textarea
              className="h-24 w-full rounded-xl border border-stone-300 px-3 py-2 resize-none"
              value={draft.truthBelief}
              onChange={e => setDraft(prev => ({ ...prev, truthBelief: e.target.value, truthNeedsReview: e.target.value.trim().length > 0 || prev.truthMyth.trim().length > 0 }))}
              placeholder={lang === 'en' ? 'BELIEF: what a character believes happened' : 'BELIEF: o que um personagem acredita que aconteceu'}
            />
            <textarea
              className="h-24 w-full rounded-xl border border-stone-300 px-3 py-2 resize-none"
              value={draft.truthMyth}
              onChange={e => setDraft(prev => ({ ...prev, truthMyth: e.target.value, truthNeedsReview: prev.truthBelief.trim().length > 0 || e.target.value.trim().length > 0 }))}
              placeholder={lang === 'en' ? 'MYTH: what the world, culture, or faction says happened' : 'MYTH: o que o mundo, a cultura ou a facção dizem que aconteceu'}
            />
            <label className="flex items-center gap-3 text-sm text-stone-700">
              <input type="checkbox" checked={draft.truthNeedsReview} onChange={e => setDraft(prev => ({ ...prev, truthNeedsReview: e.target.checked }))} />
              {lang === 'en' ? 'Mark this entry for truth-layer review' : 'Marcar esta entrada para revisão de camadas de verdade'}
            </label>
          </div>
        )}

        {tab === 'mentions' && (
          <div className="space-y-3">
            <div className="rounded-xl border border-stone-200 bg-stone-50 px-4 py-3 text-sm text-stone-500">
              {mentions.length} {lang === 'en' ? 'mentions detected across chapters, codex, and memory.' : 'menções detectadas entre capítulos, codex e memória.'}
            </div>
            {mentions.length === 0 ? (
              <div className="rounded-xl border border-dashed border-stone-300 p-6 text-center text-sm text-stone-400">
                {lang === 'en' ? 'No mentions yet for this entry.' : 'Nenhuma menção encontrada ainda para esta entrada.'}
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
              {lang === 'en' ? 'Tracked entries are found by name and aliases. Exclusions reduce false positives; case-sensitive mode is useful only for very specific spellings.' : 'Entradas rastreadas são encontradas por nome e aliases. Exclusões reduzem falsos positivos; modo sensível a maiúsculas só ajuda em grafias muito específicas.'}
            </div>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-stone-500">
              <span>Tracking</span>
              <InlineHelp content={t('help.codex.tracking')} />
            </div>
            <label className="flex items-center gap-3 text-sm text-stone-700">
              <input type="checkbox" checked={draft.trackByAlias} onChange={e => setDraft(prev => ({ ...prev, trackByAlias: e.target.checked }))} />
              {lang === 'en' ? 'Track this entry by name and aliases.' : 'Rastrear esta entrada por nome e aliases.'}
            </label>
            <label className="flex items-center gap-3 text-sm text-stone-700">
              <input type="checkbox" checked={draft.caseSensitive} onChange={e => setDraft(prev => ({ ...prev, caseSensitive: e.target.checked }))} />
              {lang === 'en' ? 'Use case-sensitive matching.' : 'Usar correspondência sensível a maiúsculas/minúsculas.'}
            </label>
            <textarea
              className="h-24 w-full rounded-xl border border-stone-300 px-3 py-2 resize-none"
              value={draft.exclusions}
              onChange={e => setDraft(prev => ({ ...prev, exclusions: e.target.value }))}
              placeholder={lang === 'en' ? 'Phrases to exclude, separated by commas' : 'Frases para excluir, separadas por vírgula'}
            />
          </div>
        )}

        <div className="flex justify-end gap-3">
          <Button variant="ghost" size="sm" onClick={onClose}>{t('common.cancel')}</Button>
          <Button size="sm" onClick={() => onSave(draft)} disabled={!draft.title.trim()}>{t('common.save')}</Button>
        </div>
      </div>
    </Modal>
  );
};

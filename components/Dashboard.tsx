import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles, Zap, Hammer, Loader2, Square } from 'lucide-react';
import type { Universe, View, GenerationStep, StoryProfile, LongformBlueprint } from '../types';
import Button from './ui/Button';
import Card from './ui/Card';
import GenerationRitualOverlay from './ui/GenerationRitualOverlay';
import InlineHelp from './ui/InlineHelp';
import { useLanguage } from '../LanguageContext';
import { useUniverse } from '../UniverseContext';

// Import subcomponents
import { ForgeProfilePanel } from './dashboard/ForgeProfilePanel';
import { ManualBuildForm } from './dashboard/ManualBuildForm';
import { ActiveUniversePanel } from './dashboard/ActiveUniversePanel';

interface DashboardProps {
  universe?: Universe | null;
  onBuildUniverseManual?: (name: string, description: string) => void;
  onDivineGenesis?: (profile: StoryProfile) => void;
  onAutoGen?: (profile: StoryProfile) => void;
  onConfirmAutoGen?: () => void;
  onCancelAutoGen?: () => void;
  onAbortAutoGen?: () => void;
  onGenerateCharacter?: () => void;
  onGenerateChapter?: () => void;
  setCurrentView?: (view: View) => void;
  onExport?: () => void;
  onImport?: (file: File) => void;
  isLoading?: boolean;
  genesisStep?: GenerationStep;
  autoGenProgress?: any;
  pendingLongformRun?: { universe: Universe; blueprint: LongformBlueprint } | null;
}

const DEFAULT_PROFILE: StoryProfile = {
  themes: [],
  archetypes: [],
};

const FORGE_PANEL_WIDTH_CLASS = 'w-full max-w-[860px]';

const LongformBlueprintPreview: React.FC<{
  blueprint: LongformBlueprint;
  onConfirm: () => void;
  onCancel: () => void;
  isLoading: boolean;
}> = ({ blueprint, onConfirm, onCancel, isLoading }) => {
  const { lang } = useLanguage();
  const formatFunctionLabel = (value: string) =>
    value
      .replace(/_/g, ' ')
      .replace(/\b\w/g, letter => letter.toUpperCase());

  return (
    <div className="fixed inset-0 z-50 bg-paper/90 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-3xl border border-stone-200 bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-stone-100 px-5 py-4 sm:px-6">
          <div>
            <p className="mb-1 text-[11px] font-mono uppercase tracking-[0.24em] text-nobel">
              {lang === 'pt' ? 'Mapa da obra' : 'Work blueprint'}
            </p>
            <h2 className="text-xl font-serif text-stone-dark sm:text-2xl">{blueprint.title}</h2>
            <p className="mt-1 max-w-3xl text-sm leading-6 text-stone-500">{blueprint.logline}</p>
          </div>
          <div className="shrink-0 rounded-2xl border border-stone-200 bg-stone-50 px-3 py-2 text-[11px] uppercase tracking-[0.22em] text-stone-400">
            <span>{blueprint.minChapters}-{blueprint.maxChapters}</span>
            <span className="ml-2">{lang === 'pt' ? 'capítulos' : 'chapters'}</span>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">
          <div className="grid gap-0 xl:grid-cols-[1.1fr_0.9fr]">
            <div className="space-y-5 border-b border-stone-100 p-5 sm:p-6 xl:border-b-0 xl:border-r">
              <div className="grid gap-3 lg:grid-cols-3">
                <Card className="border-stone-200 p-3.5">
                  <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.18em] text-stone-400">
                    {lang === 'pt' ? 'Promessa' : 'Promise'}
                  </p>
                  <p className="text-[13px] leading-5 text-stone-700">{blueprint.promise}</p>
                </Card>
                <Card className="border-stone-200 p-3.5">
                  <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.18em] text-stone-400">
                    {lang === 'pt' ? 'Conflito central' : 'Core conflict'}
                  </p>
                  <p className="text-[13px] leading-5 text-stone-700">{blueprint.conflictCore}</p>
                </Card>
                <Card className="border-stone-200 p-3.5">
                  <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.18em] text-stone-400">
                    {lang === 'pt' ? 'Foco do protagonista' : 'Protagonist focus'}
                  </p>
                  <p className="text-[13px] leading-5 text-stone-700">{blueprint.protagonistFocus}</p>
                </Card>
              </div>

              <div>
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="text-sm font-bold uppercase tracking-[0.2em] text-stone-500">
                    {lang === 'pt' ? 'Atos e marcos' : 'Acts and milestones'}
                  </h3>
                  <span className="text-xs text-stone-400">
                    {blueprint.targetChapters} {lang === 'pt' ? 'capítulos planejados' : 'planned chapters'}
                  </span>
                </div>
                <div className="grid gap-3 md:grid-cols-2">
                  {blueprint.acts.map(act => (
                    <div key={act.actIndex} className="rounded-2xl border border-stone-200 bg-stone-50/80 p-3.5">
                      <div className="mb-2 flex items-center justify-between gap-3">
                        <p className="text-sm font-semibold text-stone-800">{act.label}</p>
                        <span className="text-[10px] uppercase tracking-[0.18em] text-stone-400">
                          {act.chapterStart}-{act.chapterEnd}
                        </span>
                      </div>
                      <p className="mb-3 text-[13px] leading-5 text-stone-600">{act.purpose}</p>
                      <div className="rounded-xl border border-stone-200 bg-white px-3 py-2">
                        <p className="mb-1 text-[10px] uppercase tracking-[0.18em] text-stone-400">
                          {lang === 'pt' ? 'Marco do ato' : 'Act milestone'}
                        </p>
                        <p className="text-[13px] leading-5 text-stone-700">{act.milestone}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="space-y-4 bg-stone-50/70 p-5 sm:p-6">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-sm font-bold uppercase tracking-[0.2em] text-stone-500">
                  {lang === 'pt' ? 'Trajetória dos capítulos' : 'Chapter trajectory'}
                </h3>
                <span className="text-xs text-stone-400">
                  {blueprint.chapterMap.length} {lang === 'pt' ? 'etapas' : 'steps'}
                </span>
              </div>
              <div className="grid max-h-[46vh] gap-2 overflow-y-auto pr-1 sm:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2">
                {blueprint.chapterMap.map(entry => (
                  <div key={entry.chapterNumber} className="rounded-2xl border border-stone-200 bg-white px-3.5 py-3">
                    <div className="mb-1.5 flex items-center justify-between gap-3">
                      <span className="text-sm font-semibold text-stone-800">
                        {lang === 'pt' ? `Cap. ${entry.chapterNumber}` : `Ch. ${entry.chapterNumber}`}
                      </span>
                      <span className="text-[10px] uppercase tracking-[0.16em] text-stone-400">
                        {formatFunctionLabel(entry.function)}
                      </span>
                    </div>
                    <p className="text-[13px] leading-5 text-stone-600">{entry.goal}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-col-reverse gap-3 border-t border-stone-100 bg-white px-5 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <button
            onClick={onCancel}
            className="text-sm text-stone-500 hover:text-stone-800 transition-colors"
          >
            {lang === 'pt' ? 'Voltar e refazer direção' : 'Back and revise direction'}
          </button>
          <Button onClick={onConfirm} isLoading={isLoading} className="bg-stone-900 text-white hover:bg-black">
            <Sparkles className="w-4 h-4 mr-2" />
            {lang === 'pt' ? 'Começar esta obra' : 'Start this work'}
          </Button>
        </div>
      </div>
    </div>
  );
};

const GenesisProgress: React.FC<{ step: GenerationStep }> = ({ step }) => {
  const { t } = useLanguage();
  const steps = [
    { id: 'anchors',       label: t('genesis.step.anchors') },
    { id: 'characters',    label: t('genesis.step.characters') },
    { id: 'writing_intro', label: t('genesis.step.writing_intro') },
    { id: 'chronicler',    label: t('genesis.step.chronicler') },
  ];

  return (
    <div className="fixed inset-0 bg-paper/90 backdrop-blur-sm z-50 flex flex-col items-center justify-center p-8">
      <div className="max-w-md w-full space-y-6">
        <Sparkles className="w-12 h-12 text-nobel animate-spin-slow mx-auto" />
        <h2 className="text-2xl font-serif text-center text-stone-dark">{t('genesis.title')}</h2>
        <div className="space-y-4">
          {steps.map((s, idx) => {
            const isActive = s.id === step;
            const stepIndex = steps.findIndex(x => x.id === step);
            const myIndex = idx;
            let statusClass = "text-stone-300";
            let icon = <div className="w-4 h-4 rounded-full border border-stone-200" />;
            
            if (myIndex < stepIndex) {
              statusClass = "text-stone-500 line-through";
              icon = <div className="w-4 h-4 rounded-full bg-nobel" />;
            } else if (myIndex === stepIndex) {
              statusClass = "text-nobel font-bold";
              icon = <Loader2 className="w-4 h-4 animate-spin" />;
            }

            return (
              <div key={s.id} className={`flex items-center space-x-3 transition-all ${statusClass}`}>
                {icon}
                <span>{s.label}</span>
              </div>
            );
          })}
        </div>
        <p className="text-center text-xs text-stone-400 mt-8">{t('genesis.sub')}</p>
      </div>
    </div>
  );
};

export default function Dashboard(props: DashboardProps) {
  const { t, lang } = useLanguage();
  const context = useUniverse();

  // Resolve values from context or fall back to props
  const universe = props.universe !== undefined ? props.universe : context.universe;
  const isLoading = props.isLoading !== undefined ? props.isLoading : context.isLoading;
  const genesisStep = props.genesisStep !== undefined ? props.genesisStep : context.genesisStep;
  const autoGenProgress = props.autoGenProgress !== undefined ? props.autoGenProgress : context.autoGenProgress;
  const pendingLongformRun = props.pendingLongformRun !== undefined ? props.pendingLongformRun : context.pendingLongformRun;

  const onConfirmAutoGen = props.onConfirmAutoGen || context.handleConfirmAutoGen;
  const onCancelAutoGen = props.onCancelAutoGen || context.handleCancelAutoGen;
  const onAbortAutoGen = props.onAbortAutoGen || context.handleAbortAutoGen;
  const onDivineGenesis = props.onDivineGenesis || context.handleDivineGenesis;
  const onAutoGen = props.onAutoGen || context.handleAutoGenLongform;

  const [activePath, setActivePath] = useState<null | 'architect' | 'genesis' | 'autogen'>(null);
  const [profile, setProfile] = useState<StoryProfile>(() => ({ ...DEFAULT_PROFILE, lang: lang as 'pt' | 'en' }));

  // SHOW AUTOGEN PROGRESS OVERLAY
  if (autoGenProgress && autoGenProgress.phase !== 'done') {
    return <GenerationRitualOverlay progress={autoGenProgress} onAbort={() => onAbortAutoGen?.()} />;
  }

  // SHOW PROGRESS OVERLAY IF GENESIS IS RUNNING
  if (genesisStep !== 'idle' && genesisStep !== 'done') {
    return <GenesisProgress step={genesisStep} />;
  }

  const blueprintPreview = pendingLongformRun ? (
    <LongformBlueprintPreview
      blueprint={pendingLongformRun.blueprint}
      onConfirm={() => onConfirmAutoGen?.()}
      onCancel={() => onCancelAutoGen?.()}
      isLoading={isLoading}
    />
  ) : null;

  // State 1: Welcome — Choose Your Path
  if (!universe) {
    return (
      <div className="flex flex-col items-center justify-center min-h-full py-10 px-4">
        {/* Header */}
        <div className="text-center mb-10">
          <div className="w-14 h-14 bg-stone-100 rounded-full flex items-center justify-center mx-auto mb-5 border border-nobel/20">
            <Sparkles className="h-7 w-7 text-nobel" />
          </div>
          <h1 className="text-4xl font-serif font-bold text-stone-dark mb-2">Mythos Engine</h1>
          <p className="text-stone-500 text-sm max-w-sm mx-auto leading-relaxed">
            {t('dash.subtitle')}
          </p>
        </div>

        {/* Path Cards */}
        <div className={`grid grid-cols-1 md:grid-cols-3 gap-5 ${FORGE_PANEL_WIDTH_CLASS} mb-0`}>
          {[
            {
              id: 'architect' as const,
              icon: <Hammer className="w-8 h-8" />,
              title: t('dash.architect.title'),
              tagline: t('dash.architect.tagline'),
              desc: t('dash.architect.desc'),
              accentClass: 'border-stone-400 from-stone-50',
              iconClass: 'text-stone-600',
              activeClass: 'border-stone-700 shadow-md',
            },
            {
              id: 'genesis' as const,
              icon: <Zap className="w-8 h-8" />,
              title: t('dash.genesis.title'),
              tagline: t('dash.genesis.tagline'),
              desc: t('dash.genesis.desc'),
              accentClass: 'border-nobel/40 from-amber-50/40',
              iconClass: 'text-nobel',
              activeClass: 'border-nobel shadow-lg shadow-nobel/10',
              badge: 'AI',
            },
            {
              id: 'autogen' as const,
              icon: <Zap className="w-8 h-8" />,
              title: lang === 'pt' ? 'Obra Completa' : 'Complete Work',
              tagline: lang === 'pt' ? 'Blueprint + 15-20 capítulos' : 'Blueprint + 15-20 chapters',
              desc: lang === 'pt'
                  ? 'Transforma sua premissa em uma obra longa com blueprint, atos e progressão estrutural antes da escrita começar.'
                  : 'Turns your premise into a longform work with blueprint, acts, and structural progression before writing begins.',
              accentClass: 'border-stone-400 from-stone-50',
              iconClass: 'text-stone-600',
              activeClass: 'border-stone-700 shadow-md',
              badge: 'AUTO',
            },
          ].map(card => {
            const isActive = activePath === card.id;
            return (
              <button
                key={card.id}
                onClick={() => setActivePath(isActive ? null : card.id)}
                className={`
                  relative text-left p-6 rounded-2xl border-2 bg-gradient-to-br transition-all duration-300
                  ${card.accentClass}
                  ${isActive ? card.activeClass : 'hover:shadow-md hover:border-stone-300'}
                `}
              >
                {card.badge && (
                  <span className="absolute top-4 right-4 text-[10px] font-bold uppercase tracking-widest bg-nobel text-white px-2 py-0.5 rounded-full">
                    {card.badge}
                  </span>
                )}
                <div className={`mb-4 ${card.iconClass} ${isActive ? '' : 'opacity-70'}`}>
                  {card.icon}
                </div>
                <h3 className="font-serif text-xl font-bold text-stone-dark mb-0.5">{card.title}</h3>
                <div className={`mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-widest ${card.id === 'genesis' || card.id === 'autogen' ? 'text-nobel' : 'text-stone-400'}`}>
                  <span>{card.tagline}</span>
                  {card.id === 'genesis' && <InlineHelp content={t('help.dashboard.genesis')} />}
                  {card.id === 'autogen' && <InlineHelp content={t('help.dashboard.autogen')} />}
                </div>
                <p className="text-stone-500 text-sm leading-relaxed">{card.desc}</p>
              </button>
            );
          })}
        </div>

        {/* Expanded Panel */}
        <div className={`${FORGE_PANEL_WIDTH_CLASS} mt-5`}>
          <AnimatePresence mode="wait">
            {activePath === 'architect' && (
              <ManualBuildForm />
            )}

            {activePath === 'genesis' && (
              <motion.div
                key="genesis-panel"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 8 }}
                transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                className="flex justify-center"
              >
                <ForgeProfilePanel
                  profile={profile}
                  onChange={setProfile}
                  onGenerate={() => onDivineGenesis?.(profile)}
                  isLoading={isLoading}
                />
              </motion.div>
            )}

            {activePath === 'autogen' && (
              <motion.div
                key="autogen-panel"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 8 }}
                transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                className="flex justify-center"
              >
                <ForgeProfilePanel
                  profile={profile}
                  onChange={setProfile}
                  onGenerate={() => onAutoGen?.(profile)}
                  isLoading={isLoading}
                  ctaLabel={lang === 'pt' ? 'Gerar blueprint da obra' : 'Generate work blueprint'}
                  footerContent={
                    <div className="rounded-2xl border border-stone-200 bg-white px-4 py-3">
                      <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-stone-400 mb-1">
                        {lang === 'pt' ? 'Fluxo longform' : 'Longform flow'}
                      </p>
                      <p className="text-sm text-stone-600 leading-relaxed">
                        {lang === 'pt'
                          ? 'Você escolhe a alma da obra. Primeiro o engine monta o blueprint completo; quando você clicar em “Começar esta obra”, ele entra no modo de escrita e gera os capítulos.'
                          : 'You choose the soul of the work. The engine designs the full arc, splits the journey into acts, and only starts writing after your approval.'}
                      </p>
                    </div>
                  }
                />
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {blueprintPreview}
      </div>
    );
  }

  // State 3: Main Dashboard
  return (
    <>
      <ActiveUniversePanel />
      {blueprintPreview}
    </>
  );
}

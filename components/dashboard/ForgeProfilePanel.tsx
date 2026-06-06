import React from 'react';
import { motion } from 'framer-motion';
import { Sparkles, Shuffle, Globe, Check } from 'lucide-react';
import type { StoryProfile, StoryFormat, StoryTheme, LiteraryArchetype, NarrativePOV } from '../../types';
import Button from '../ui/Button';
import Tooltip from '../ui/Tooltip';
import InlineHelp from '../ui/InlineHelp';
import { useLanguage } from '../../LanguageContext';

const FORMAT_SPECS: { id: StoryFormat; words: string }[] = [
  { id: 'light_novel', words: 'Diálogos rápidos' },
  { id: 'web_novel',   words: 'Cliffhangers' },
  { id: 'novel',       words: 'Prosa densa' },
];

const THEME_SPECS: { id: StoryTheme }[] = [
  { id: 'redenção' },
  { id: 'poder_e_corrupção' },
  { id: 'amor_proibido' },
  { id: 'identidade' },
  { id: 'vingança' },
  { id: 'revolução' },
  { id: 'sobrevivência' },
  { id: 'traição' },
];

const ARCHETYPE_SPECS: { id: LiteraryArchetype }[] = [
  { id: 'tolkien' }, { id: 'dostoevski' }, { id: 'shakespeare' },
  { id: 'realismo_magico' }, { id: 'opera_espacial' }, { id: 'isekai' },
  { id: 'romance_gothico' }, { id: 'noir' },
];

const TONE_SPECS: { id: StoryProfile['tone'] }[] = [
  { id: 'Sombrio' }, { id: 'Épico' }, { id: 'Misterioso' },
  { id: 'Dramático' }, { id: 'Lírico' }, { id: 'Humorístico' },
];

const POV_SPECS: { id: NarrativePOV }[] = [
  { id: 'primeira_pessoa' },
  { id: 'terceiro_limitado' },
  { id: 'terceiro_onisciente' },
];

const FORGE_PANEL_WIDTH_CLASS = 'w-full max-w-[860px]';

const randomFrom = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];
const randomN = <T,>(arr: T[], min: number, max: number): T[] => {
  const shuffled = [...arr].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, min + Math.floor(Math.random() * (max - min + 1)));
};

const RANDOM_PREMISES_PT = [
  'Uma escola de magia escondida no Rio de Janeiro onde os alunos descobrem que os Orixás ainda interferem no mundo moderno.',
  'Um detetive imortal em Tóquio que investiga crimes cometidos por entidades do folclore japonês.',
  'Um império espacial decadente onde a magia e a tecnologia são a mesma coisa — e ambas estão falhando.',
  'Duas nações em guerra secreta dentro das ruínas de uma civilização submarina esquecida.',
  'Um jovem camponês descobre que os monstros que assombram sua aldeia são, na verdade, refugiados de outro mundo.',
  'Uma corte imperial onde cada aristocrata possui um espelho que mostra sua versão mais sombria.',
  'Um grupo de escritores que percebe que seus personagens estão escapando para o mundo real à noite.',
  'Uma irmandade de assassinos que só mata pessoas que pediram para morrer — e investigam por quê.',
  'Uma cidade flutuante mantida no ar pela vida de um único imortal que deseja morrer.',
  'Heróis de uma profecia que falham — e o que acontece com o mundo depois.',
];

const RANDOM_PREMISES_EN = [
  'A magic academy hidden in Rio de Janeiro where students discover the Orixás still interfere with the modern world.',
  'An immortal detective in Tokyo who investigates crimes committed by creatures from Japanese folklore.',
  'A decaying space empire where magic and technology are the same thing — and both are failing.',
  'Two nations at secret war within the ruins of a forgotten underwater civilization.',
  'A young peasant discovers the monsters haunting his village are actually refugees from another world.',
  'An imperial court where every aristocrat owns a mirror that shows their darkest version.',
  'A group of writers who realize their characters are escaping into the real world at night.',
  'A brotherhood of assassins who only kill people who asked to die — and investigate why.',
  'A floating city kept airborne by the life of a single immortal who wishes to die.',
  'Heroes of a prophecy who fail — and what happens to the world afterward.',
];

const PillToggle = <T extends string>({
  options, selected, onToggle, max, dark = false
}: {
  options: { id: T; label: string; emoji?: string; desc?: string }[];
  selected: T[];
  onToggle: (id: T) => void;
  max?: number;
  dark?: boolean;
}) => (
  <div className="flex flex-wrap gap-2">
    {options.map(opt => {
      const active = selected.includes(opt.id);
      const disabled = !active && max !== undefined && selected.length >= max;
      const btn = (
        <button
          onClick={() => !disabled && onToggle(opt.id)}
          disabled={disabled}
          className={`
            flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm border transition-all duration-200
            ${active
              ? 'bg-nobel border-nobel text-white shadow-md shadow-nobel/30'
              : dark
                ? 'border-stone-700 text-stone-400 hover:border-stone-500 hover:text-stone-200 disabled:opacity-30'
                : 'border-stone-300 text-stone-600 hover:border-stone-500 hover:text-stone-800 disabled:opacity-30'
            }
          `}
        >
          {opt.emoji && <span className="text-xs">{opt.emoji}</span>}
          <span>{opt.label}</span>
          {active && <Check className="w-3 h-3" />}
        </button>
      );
      return opt.desc ? (
        <Tooltip key={opt.id} content={opt.desc} position="top">
          {btn}
        </Tooltip>
      ) : (
        <React.Fragment key={opt.id}>{btn}</React.Fragment>
      );
    })}
  </div>
);

export const ForgeProfilePanel: React.FC<{
  profile: StoryProfile;
  onChange: (p: StoryProfile) => void;
  onGenerate: () => void;
  isLoading: boolean;
  footerContent?: React.ReactNode;
  ctaLabel?: string;
}> = ({ profile, onChange, onGenerate, isLoading, footerContent, ctaLabel }) => {
  const { t, lang } = useLanguage();

  const formats = FORMAT_SPECS.map(f => ({ ...f, label: t(`fmt.${f.id}.label`), sub: t(`fmt.${f.id}.sub`), tooltip: t(`fmt.${f.id}.tooltip`) }));
  const themes  = THEME_SPECS.map(th => ({ ...th, label: t(`theme.${th.id}`), desc: t(`theme.${th.id}.tooltip`) }));
  const archetypes = ARCHETYPE_SPECS.map(a => ({ ...a, label: t(`arch.${a.id}`), desc: t(`arch.${a.id}.tooltip`) }));
  const tones   = TONE_SPECS.map(tn => ({ ...tn, label: t(`tone.${tn.id}`), desc: t(`tone.${tn.id}.tooltip`) }));
  const povs    = POV_SPECS.map(p => ({ id: p.id, label: t(`pov.${p.id}.label`), desc: t(`pov.${p.id}.desc`), tooltip: t(`pov.${p.id}.tooltip`) }));

  const set = <K extends keyof StoryProfile>(key: K, val: StoryProfile[K]) =>
    onChange({ ...profile, [key]: val });

  const toggleTheme = (id: StoryTheme) => {
    const has = profile.themes.includes(id);
    set('themes', has ? profile.themes.filter(t => t !== id) : [...profile.themes, id]);
  };

  const toggleArchetype = (id: LiteraryArchetype) => {
    const has = profile.archetypes.includes(id);
    set('archetypes', has ? profile.archetypes.filter(a => a !== id) : [...profile.archetypes, id]);
  };

  const randomizeAll = () => {
    const premises = lang === 'pt' ? RANDOM_PREMISES_PT : RANDOM_PREMISES_EN;
    onChange({
      premise: randomFrom(premises),
      format: randomFrom(FORMAT_SPECS).id,
      tone: randomFrom(TONE_SPECS).id,
      themes: randomN(THEME_SPECS, 1, 3).map(x => x.id),
      archetypes: randomN(ARCHETYPE_SPECS, 1, 3).map(x => x.id),
      pov: randomFrom(POV_SPECS).id,
    });
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 16, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 8, scale: 0.98 }}
      transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
      className={`${FORGE_PANEL_WIDTH_CLASS} bg-white border border-stone-200 rounded-2xl shadow-xl`}
    >
      {/* Header */}
      <div className="bg-stone-900 px-6 py-4 flex items-center justify-between rounded-t-2xl">
        <div>
          <p className="text-xs font-mono uppercase tracking-widest text-nobel mb-0.5">{t('forge.title')}</p>
          <h3 className="text-white font-serif text-lg leading-tight">{t('forge.subtitle')}</h3>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={randomizeAll}
            title={t('forge.randomizeAll')}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-stone-600 text-stone-400 hover:border-nobel hover:text-nobel text-xs transition-all duration-200"
          >
            <Shuffle className="w-3 h-3" />
            <span className="hidden sm:inline">{t('forge.randomizeAll')}</span>
          </button>
          <Sparkles className="w-5 h-5 text-nobel" />
        </div>
      </div>

      <div className="p-6 space-y-6">

        {/* STORY LANGUAGE */}
        <div>
          <label className="text-xs font-bold uppercase tracking-widest text-stone-500 flex items-center gap-1.5 mb-3">
            <Globe className="w-3 h-3 text-nobel" />
            {t('forge.lang')}
          </label>
          <div className="flex gap-2">
            {(['pt', 'en'] as const).map(code => (
              <button
                key={code}
                onClick={() => set('lang', profile.lang === code ? undefined : code)}
                className={`px-4 py-2 rounded-lg border text-sm font-semibold transition-all duration-200 ${
                  profile.lang === code
                    ? 'border-nobel bg-amber-50 text-stone-900 shadow-sm'
                    : 'border-stone-200 text-stone-600 hover:border-stone-400'
                }`}
              >
                {t(`forge.lang.${code}`)}
              </button>
            ))}
          </div>
        </div>

        <div className="border-t border-stone-100" />

        {/* PREMISE */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="text-xs font-bold uppercase tracking-widest text-stone-500 flex items-center gap-1.5">
              <Sparkles className="w-3 h-3 text-nobel" />
              {t('forge.premise')}
              <InlineHelp content={t('help.dashboard.premise')} />
            </label>
            <button
              onClick={() => {
                const premises = lang === 'pt' ? RANDOM_PREMISES_PT : RANDOM_PREMISES_EN;
                set('premise', randomFrom(premises));
              }}
              className="flex items-center gap-1 text-[10px] text-stone-400 hover:text-nobel transition-colors"
            >
              <Shuffle className="w-3 h-3" />{t('forge.randomizePremise')}
            </button>
          </div>
          <textarea
            value={profile.premise ?? ''}
            onChange={e => set('premise', e.target.value)}
            placeholder={t('forge.premisePlaceholder')}
            rows={3}
            className="w-full px-3 py-2.5 rounded-lg border border-stone-200 hover:border-stone-400 focus:border-nobel focus:ring-1 focus:ring-nobel/30 outline-none resize-none text-sm text-stone-800 placeholder:text-stone-400 transition-colors"
          />
          <p className="text-[11px] text-stone-400 mt-1 font-serif italic">{t('forge.premiseHint')}</p>
        </div>

        <div className="border-t border-stone-100" />

        {/* FORMAT */}
        <div className="space-y-3">
          <div className="flex items-center justify-between mb-3">
            <label className="text-xs font-bold uppercase tracking-widest text-stone-500">{t('forge.format')}</label>
            <button onClick={() => set('format', randomFrom(FORMAT_SPECS).id)} className="flex items-center gap-1 text-[10px] text-stone-400 hover:text-stone-600 transition-colors">
              <Shuffle className="w-3 h-3" />{t('forge.randomizeSection')}
            </button>
          </div>
          {!profile.format && (
            <p className="text-[11px] text-stone-400 italic">{t('forge.anyRandom')}</p>
          )}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {formats.map(f => (
              <Tooltip key={f.id} content={f.tooltip} position="top">
                <button
                  onClick={() => set('format', profile.format === f.id ? undefined : f.id)}
                  className={`w-full h-full text-left px-4 py-3 rounded-xl border transition-all duration-200 ${
                    profile.format === f.id
                      ? 'border-nobel bg-amber-50 shadow-sm'
                      : 'border-stone-200 hover:border-stone-400'
                  }`}
                >
                  <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between mb-1.5">
                    <span className={`text-base font-semibold leading-none ${
                      profile.format === f.id ? 'text-stone-900' : 'text-stone-700'
                    }`}>{f.label}</span>
                    <span className="text-[11px] text-stone-400 font-mono tracking-wide sm:text-right">{f.words}</span>
                  </div>
                  <span className="text-sm text-stone-500 leading-snug block">{f.sub}</span>
                </button>
              </Tooltip>
            ))}
          </div>
        </div>

        {/* TONE */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <label className="text-xs font-bold uppercase tracking-widest text-stone-500">{t('forge.tone')}</label>
            <button onClick={() => set('tone', randomFrom(TONE_SPECS).id)} className="flex items-center gap-1 text-[10px] text-stone-400 hover:text-stone-600 transition-colors">
              <Shuffle className="w-3 h-3" />{t('forge.randomizeSection')}
            </button>
          </div>
          {!profile.tone && <p className="text-[11px] text-stone-400 italic mb-2">{t('forge.anyRandom')}</p>}
          <PillToggle
            options={tones}
            selected={profile.tone ? [profile.tone] : []}
            onToggle={(id) => set('tone', profile.tone === id ? undefined : id)}
            max={1}
          />
        </div>

        {/* THEMES */}
        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="text-xs font-bold uppercase tracking-widest text-stone-500">
              {t('forge.themes')} <span className="text-stone-400 font-normal normal-case">({t('forge.themesMax')})</span>
            </label>
            <button onClick={() => set('themes', randomN(THEME_SPECS, 1, 3).map(x => x.id))} className="flex items-center gap-1 text-[10px] text-stone-400 hover:text-stone-600 transition-colors">
              <Shuffle className="w-3 h-3" />{t('forge.randomizeSection')}
            </button>
          </div>
          <PillToggle
            options={themes}
            selected={profile.themes}
            onToggle={toggleTheme}
            max={3}
          />
        </div>

        {/* ARCHETYPES */}
        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="text-xs font-bold uppercase tracking-widest text-stone-500">
              {t('forge.archetypes')} <span className="text-stone-400 font-normal normal-case">({t('forge.archetypesMax')})</span>
            </label>
            <button onClick={() => set('archetypes', randomN(ARCHETYPE_SPECS, 1, 3).map(x => x.id))} className="flex items-center gap-1 text-[10px] text-stone-400 hover:text-stone-600 transition-colors">
              <Shuffle className="w-3 h-3" />{t('forge.randomizeSection')}
            </button>
          </div>
          <PillToggle
            options={archetypes}
            selected={profile.archetypes}
            onToggle={toggleArchetype}
            max={3}
          />
        </div>

        {/* POV */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <label className="text-xs font-bold uppercase tracking-widest text-stone-500">{t('forge.pov')}</label>
            <button onClick={() => set('pov', randomFrom(POV_SPECS).id)} className="flex items-center gap-1 text-[10px] text-stone-400 hover:text-stone-600 transition-colors">
              <Shuffle className="w-3 h-3" />{t('forge.randomizeSection')}
            </button>
          </div>
          {!profile.pov && <p className="text-[11px] text-stone-400 italic mb-2">{t('forge.anyRandom')}</p>}
          <div className="flex gap-2 flex-wrap">
            {povs.map(p => (
              <Tooltip key={p.id} content={p.tooltip} position="top">
                <button
                  onClick={() => set('pov', profile.pov === p.id ? undefined : p.id)}
                  className={`px-3 py-2 rounded-lg border text-left transition-all duration-200 ${
                    profile.pov === p.id ? 'border-nobel bg-amber-50' : 'border-stone-200 hover:border-stone-400'
                  }`}
                >
                  <div className={`text-sm font-semibold ${
                    profile.pov === p.id ? 'text-stone-900' : 'text-stone-700'
                  }`}>{p.label}</div>
                  <div className="text-[11px] text-stone-500">{p.desc}</div>
                </button>
              </Tooltip>
            ))}
          </div>
        </div>

      </div>

      {/* Footer */}
      <div className="px-6 py-4 bg-stone-50 border-t border-stone-100 rounded-b-2xl">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-col gap-2">
            <p className="text-xs text-stone-400 font-serif italic">
              {profile.themes.length === 0 && profile.archetypes.length === 0 && !profile.format && !profile.tone && !profile.pov
                ? t('forge.footerFree')
                : `${profile.themes.length} ${t('forge.themes').toLowerCase()} - ${profile.archetypes.length} ${t('forge.archetypes').toLowerCase()}`
              }
            </p>
            {footerContent}
          </div>
          <Button onClick={onGenerate} isLoading={isLoading} className="bg-stone-900 text-white hover:bg-black self-start md:self-auto">
            <Sparkles className="w-4 h-4 mr-2" />
            {ctaLabel ?? t('forge.cta')}
          </Button>
        </div>
      </div>
    </motion.div>
  );
};

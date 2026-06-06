import React from 'react';
import { Download, BookOpen, Users, FileText, Sparkles, Clock } from 'lucide-react';
import { useUniverse } from '../../UniverseContext';
import { useLanguage } from '../../LanguageContext';
import Button from '../ui/Button';
import Card from '../ui/Card';
import CharacterPortrait from '../ui/CharacterPortrait';

export const ActiveUniversePanel: React.FC = () => {
  const { t } = useLanguage();
  const {
    universe,
    isLoading,
    setCurrentView,
    handleGenerateChapter,
    handleGenerateSingleCharacter,
    handleExportUniverse,
  } = useUniverse();

  if (!universe) return null;

  const visualAssets = universe.assets?.visual ?? [];
  const chapters = universe.chapters ?? [];
  const characters = universe.characters ?? [];
  const codex = universe.codex ?? { factions: [], rules: [], timeline: [] };
  const latestImage = visualAssets[visualAssets.length - 1]?.url;
  const latestChapter = chapters[chapters.length - 1];
  const latestChapterTitle = typeof latestChapter?.title === 'string' && latestChapter.title.trim().length > 0
      ? latestChapter.title
      : 'Capítulo sem título';
  const latestChapterPreview = typeof latestChapter?.content === 'string' && latestChapter.content.trim().length > 0
      ? latestChapter.content.replace(/<[^>]*>?/gm, '')
      : (typeof latestChapter?.summary === 'string' && latestChapter.summary.trim().length > 0
          ? latestChapter.summary
          : t('dash3.blank'));
  const protagonist = characters.find(character => character.role === 'Protagonista') || characters[0] || null;
  const recentCharacters = [...characters].reverse().slice(0, 5);

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* 1. Epic Hero Banner with Animated Mini-Astrolabe */}
      <div className="relative w-full h-80 md:h-96 rounded-2xl overflow-hidden shadow-2xl group border border-stone-800">
        {latestImage ? (
          <img src={latestImage} alt="Universe" className="absolute inset-0 w-full h-full object-cover transition-transform duration-1000 group-hover:scale-105" />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-stone-900 to-stone-800" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#0a0a0a] via-[#0a0a0a]/60 to-transparent" />
        
        {/* Animated Mini-Astrolabe Background */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] opacity-10 pointer-events-none animate-[spin_60s_linear_infinite]">
          <svg viewBox="0 0 100 100" className="w-full h-full stroke-[#C5A059] fill-none" strokeWidth="0.2">
            <circle cx="50" cy="50" r="40" strokeDasharray="1 2" />
            <circle cx="50" cy="50" r="30" />
            <circle cx="50" cy="50" r="20" strokeDasharray="4 1" />
            <line x1="10" y1="50" x2="90" y2="50" />
            <line x1="50" y1="10" x2="50" y2="90" />
            <circle cx="50" cy="10" r="1" fill="#C5A059" />
            <circle cx="90" cy="50" r="1" fill="#C5A059" />
            <circle cx="50" cy="90" r="1" fill="#C5A059" />
            <circle cx="10" cy="50" r="1" fill="#C5A059" />
          </svg>
        </div>

        <div className="absolute bottom-0 left-0 p-8 md:p-12 w-full">
          <h1 className="text-5xl md:text-7xl font-serif font-bold text-white mb-4 drop-shadow-lg tracking-tight">{universe.name}</h1>
          <p className="text-stone-300 max-w-2xl text-lg md:text-xl drop-shadow-md font-serif italic">"{universe.description}"</p>
        </div>
        
        <button
          onClick={handleExportUniverse}
          className="absolute top-4 right-4 z-10 flex items-center gap-1.5 text-xs bg-black/40 hover:bg-black/60 text-white px-3 py-1.5 rounded-full backdrop-blur-sm transition-colors border border-white/10"
        >
          <Download className="w-3 h-3" /> {t('dash3.export')}
        </button>
      </div>

      {/* Bento Box Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-6 auto-rows-[180px]">
        
        {/* Card 1: The Chronicles (Latest Chapter) */}
        <Card className="col-span-1 md:col-span-2 lg:col-span-2 row-span-2 p-8 flex flex-col justify-between relative overflow-hidden group border-stone-200 hover:border-nobel/50 transition-colors bg-white">
          <div className="absolute top-0 right-0 w-48 h-48 bg-nobel/5 rounded-bl-full -z-10 transition-transform duration-700 group-hover:scale-125" />
          <div>
            <div className="flex items-center text-nobel mb-6">
              <BookOpen className="w-5 h-5 mr-2" />
              <h3 className="text-xs font-bold uppercase tracking-widest">{t('dash3.chronicles')}</h3>
            </div>
            {latestChapter ? (
              <>
                <h2 className="text-3xl font-serif font-bold text-stone-dark mb-4 group-hover:text-nobel transition-colors">{latestChapterTitle}</h2>
                <p className="text-stone-600 font-serif leading-relaxed line-clamp-4 text-lg">
                  {latestChapterPreview}
                </p>
              </>
            ) : (
              <div className="flex flex-col items-center justify-center h-full text-stone-400 mt-12">
                <FileText className="w-12 h-12 mb-4 opacity-50" />
                <p className="font-serif italic">{t('dash3.noChapters')}</p>
              </div>
            )}
          </div>
          <div className="mt-8 flex gap-4">
            <Button onClick={handleGenerateChapter} isLoading={isLoading} className="bg-stone-900 text-white hover:bg-stone-800 shadow-lg">
              <Sparkles className="w-4 h-4 mr-2" /> {t('dash3.draftChapter')}
            </Button>
            <Button variant="secondary" onClick={() => setCurrentView('chapters')}>
              {t('dash3.viewArchives')}
            </Button>
          </div>
        </Card>

        {/* Card 2: Protagonist Spotlight */}
        <Card className="col-span-1 md:col-span-1 lg:col-span-1 row-span-2 p-0 relative overflow-hidden group border-stone-200 cursor-pointer" onClick={() => setCurrentView('characters')}>
          {protagonist ? (
            <div className="h-full flex flex-col bg-gradient-to-b from-stone-950 via-stone-900 to-stone-950">
              <div className="relative flex-1 overflow-hidden">
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,#c5a05922_0%,transparent_60%)]" />
                <CharacterPortrait
                  name={protagonist.name}
                  imageUrl={protagonist.imageUrl}
                  role={protagonist.role}
                  faction={protagonist.faction}
                  size={768}
                  className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-stone-950 via-stone-950/15 to-transparent" />
                <div className="absolute top-4 left-4 inline-flex items-center gap-2 rounded-full bg-black/35 px-3 py-1.5 text-nobel backdrop-blur-sm border border-white/10">
                  <Sparkles className="w-3.5 h-3.5" />
                  <h3 className="text-[10px] font-bold uppercase tracking-widest">{protagonist.role}</h3>
                </div>
              </div>
              <div className="p-6 border-t border-white/5">
                <h2 className="text-2xl font-serif font-bold text-white mb-2">{protagonist.name}</h2>
                {protagonist.faction && (
                  <p className="text-nobel text-[11px] uppercase tracking-[0.24em] mb-3">{protagonist.faction}</p>
                )}
                <p className="text-stone-300 text-sm font-serif italic line-clamp-4 leading-relaxed">{protagonist.bio}</p>
              </div>
            </div>
          ) : (
            <div className="p-6 h-full flex flex-col items-center justify-center text-center bg-stone-50">
              <Users className="w-8 h-8 text-stone-300 mb-2" />
              <p className="text-stone-500 font-serif text-sm">{t('dash3.emptyPantheon')}</p>
            </div>
          )}
        </Card>

        {/* Card 3: The Pantheon (Characters mini) */}
        <Card className="col-span-1 md:col-span-1 lg:col-span-1 row-span-1 p-6 flex flex-col justify-between border-stone-200 hover:shadow-md transition-shadow cursor-pointer bg-white" onClick={() => setCurrentView('characters')}>
          <div className="flex justify-between items-start">
            <div className="flex items-center text-stone-500">
              <Users className="w-4 h-4 mr-2" />
              <h3 className="text-xs font-bold uppercase tracking-widest">{t('dash3.pantheon')}</h3>
            </div>
            <span className="text-3xl font-serif font-bold text-stone-dark">{characters.length}</span>
          </div>
          <div className="flex -space-x-3 overflow-hidden mt-4">
            {recentCharacters.map((char, i) => (
              <CharacterPortrait key={char.id} name={char.name} imageUrl={char.imageUrl} role={char.role} faction={char.faction} className="inline-block h-12 w-12 rounded-full ring-2 ring-white object-cover shadow-sm" style={{ zIndex: 10 - i }} />
            ))}
            {characters.length === 0 && <span className="text-xs text-stone-400 italic">{t('dash3.noEntities')}</span>}
          </div>
        </Card>

        {/* Card 4: Codex Stats */}
        <Card className="col-span-1 md:col-span-1 lg:col-span-1 row-span-1 p-6 flex flex-col justify-between border-stone-200 hover:shadow-md transition-shadow cursor-pointer bg-stone-50" onClick={() => setCurrentView('codex')}>
          <div className="flex justify-between items-start">
            <div className="flex items-center text-stone-500">
              <BookOpen className="w-4 h-4 mr-2" />
              <h3 className="text-xs font-bold uppercase tracking-widest">{t('dash3.codex')}</h3>
            </div>
            <span className="text-3xl font-serif font-bold text-stone-dark">{(codex.factions?.length ?? 0) + (codex.rules?.length ?? 0) + (codex.timeline?.length ?? 0)}</span>
          </div>
          <p className="text-sm text-stone-500 font-serif mt-2 leading-relaxed">{t('dash3.codexDesc')}</p>
        </Card>

        {/* Card 5: Recent Activity (Timeline) */}
        <Card className="col-span-1 md:col-span-3 lg:col-span-4 row-span-1 p-6 border-stone-200 overflow-hidden relative bg-white flex flex-col justify-center">
          <div className="flex items-center text-stone-500 mb-4">
            <Clock className="w-4 h-4 mr-2" />
            <h3 className="text-xs font-bold uppercase tracking-widest">{t('dash3.timeline')}</h3>
          </div>
          <div className="flex items-center gap-8 overflow-x-auto pb-2 scrollbar-hide">
            {latestChapter && (
              <div className="flex items-center gap-4 min-w-max group cursor-pointer" onClick={() => setCurrentView('chapters')}>
                <div className="w-10 h-10 rounded-full bg-stone-100 flex items-center justify-center border border-stone-200 group-hover:bg-nobel/10 group-hover:border-nobel/30 transition-colors">
                  <FileText className="w-5 h-5 text-stone-500 group-hover:text-nobel transition-colors" />
                </div>
                <div>
                  <p className="text-sm font-bold text-stone-800">{t('dash3.chapterWritten')}</p>
                  <p className="text-xs text-stone-500 font-serif italic">{latestChapterTitle}</p>
                </div>
              </div>
            )}
            {recentCharacters.slice(0, 3).map(char => (
              <div key={char.id} className="flex items-center gap-4 min-w-max group cursor-pointer" onClick={() => setCurrentView('characters')}>
                <CharacterPortrait name={char.name} imageUrl={char.imageUrl} role={char.role} faction={char.faction} className="w-10 h-10 rounded-full object-cover border border-stone-200 group-hover:border-nobel transition-colors" />
                <div>
                  <p className="text-sm font-bold text-stone-800">{t('dash3.entityForged')}</p>
                  <p className="text-xs text-stone-500 font-serif italic">{char.name}</p>
                </div>
              </div>
            ))}
            {chapters.length === 0 && characters.length === 0 && (
              <p className="text-sm text-stone-400 italic font-serif">{t('dash3.universeQuiet')}</p>
            )}
          </div>
        </Card>

      </div>
    </div>
  );
};

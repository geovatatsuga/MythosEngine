import React, { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react';
import type { View, Universe, ToastMessage, GenerationStep, StoryProfile, LongformBlueprint } from './types';
import {
  generateDivineGenesis,
  generateLongformGenesisBase,
  createNewUniverse,
  generateCharacter,
  generateImage,
  generateLongformBlueprint,
  runAutogenLongform,
  syncUniverseCanon,
} from './services/geminiService';
import type { AutogenProgress } from './services/geminiService';
import { createPortraitUrl } from './utils/portraits';
import { EMPTY_API_KEYS, clearApiKeys, hasAllApiKeys, loadApiKeys, saveApiKeys } from './utils/apiKeys';

export interface RuntimeIssue {
  source: 'render' | 'window' | 'promise' | 'agent-panel';
  message: string;
  stack?: string;
}

export interface PendingLongformRun {
  universe: Universe;
  blueprint: LongformBlueprint;
}

interface UniverseContextType {
  hasStarted: boolean;
  setHasStarted: (val: boolean) => void;
  apiModalOpen: boolean;
  setApiModalOpen: (val: boolean) => void;
  apiKeys: typeof EMPTY_API_KEYS;
  apiKeysReady: boolean;
  currentView: View;
  setCurrentView: (view: View) => void;
  universe: Universe | null;
  setUniverse: React.Dispatch<React.SetStateAction<Universe | null>>;
  isLoading: boolean;
  genesisStep: GenerationStep;
  toast: ToastMessage | null;
  setToast: (toast: ToastMessage | null) => void;
  showToast: (message: string, type?: 'success' | 'error') => void;
  autoGenProgress: AutogenProgress | null;
  pendingLongformRun: PendingLongformRun | null;
  runtimeIssue: RuntimeIssue | null;
  setRuntimeIssue: (issue: RuntimeIssue | null) => void;
  handleStartRequest: () => void;
  handleSaveApiKeys: (keys: typeof EMPTY_API_KEYS) => void;
  handleBuildUniverseManual: (name: string, description: string) => Promise<void>;
  handleDivineGenesis: (profile: StoryProfile) => Promise<void>;
  handleAutoGenLongform: (profile: StoryProfile) => Promise<void>;
  handleConfirmAutoGen: () => Promise<void>;
  handleCancelAutoGen: () => void;
  handleAbortAutoGen: () => void;
  handleGenerateSingleCharacter: () => Promise<void>;
  handleGenerateChapter: () => void;
  handleGenerateImage: (prompt: string) => Promise<void>;
  handleUpdateCharacterImage: (characterId: string, prompt: string) => Promise<void>;
  handleUpdateUniverse: (updatedUniverse: Universe) => void;
  handleUpdateUniverseSilent: (updatedUniverse: Universe) => void;
  handleExportUniverse: () => void;
  handleImportUniverse: (file: File) => void;
}

const UniverseContext = createContext<UniverseContextType | undefined>(undefined);

export const UniverseProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [hasStarted, setHasStarted] = useState(false);
  const [apiModalOpen, setApiModalOpen] = useState(false);
  const [apiKeys, setApiKeys] = useState(() => EMPTY_API_KEYS);
  const [currentView, setCurrentView] = useState<View>('dashboard');
  const [universe, setUniverse] = useState<Universe | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [genesisStep, setGenesisStep] = useState<GenerationStep>('idle');
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [autoGenProgress, setAutoGenProgress] = useState<AutogenProgress | null>(null);
  const [pendingLongformRun, setPendingLongformRun] = useState<PendingLongformRun | null>(null);
  const [runtimeIssue, setRuntimeIssue] = useState<RuntimeIssue | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const apiKeysReady = hasAllApiKeys(apiKeys);

  useEffect(() => {
    clearApiKeys();
    setApiKeys(EMPTY_API_KEYS);
  }, []);

  const showToast = useCallback((message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), type === 'error' ? 8000 : 3000);
  }, []);

  const handleStartRequest = useCallback(() => {
    if (!apiKeysReady) {
      setApiModalOpen(true);
      return;
    }
    setHasStarted(true);
  }, [apiKeysReady]);

  const handleSaveApiKeys = useCallback((keys: typeof EMPTY_API_KEYS) => {
    saveApiKeys(keys);
    setApiKeys(keys);
    setApiModalOpen(false);
    setHasStarted(true);
  }, []);

  const handleBuildUniverseManual = useCallback(async (name: string, description: string) => {
    setIsLoading(true);
    try {
      const newUniverse = await createNewUniverse({ name, description });
      setUniverse(syncUniverseCanon(newUniverse, 'light'));
      setCurrentView('dashboard');
      showToast('Universo iniciado! Agora adicione personagens.');
    } catch (error) {
      console.error(error);
      showToast('Erro ao criar universo.', 'error');
    } finally {
      setIsLoading(false);
    }
  }, [showToast]);

  const handleDivineGenesis = useCallback(async (profile: StoryProfile) => {
    setIsLoading(true);
    setGenesisStep('anchors');
    try {
      const storyLang = profile.lang ?? (localStorage.getItem('mythos-lang') as 'pt' | 'en') ?? 'pt';
      const newUniverse = await generateDivineGenesis(profile, (step: string) => setGenesisStep(step as GenerationStep), storyLang);
      setUniverse(syncUniverseCanon(newUniverse, 'light'));
      setCurrentView('dashboard');
      showToast('Genesis Completo: Universo criado com sucesso!');
    } catch (error) {
      console.error('[Genesis Error]', error);
      const msg = error instanceof Error ? error.message : 'Falha no Genesis Mode.';
      showToast(msg, 'error');
    } finally {
      setIsLoading(false);
      setGenesisStep('idle');
    }
  }, [showToast]);

  const handleAutoGenLongform = useCallback(async (profile: StoryProfile) => {
    setIsLoading(true);
    setGenesisStep('anchors');
    try {
      const storyLang = profile.lang ?? (localStorage.getItem('mythos-lang') as 'pt' | 'en') ?? 'pt';
      const newUniverse = await generateLongformGenesisBase(profile, (step: string) => setGenesisStep(step as GenerationStep), storyLang, 'economy');
      const preparedUniverse = syncUniverseCanon(newUniverse, 'light');
      const blueprint = await generateLongformBlueprint(preparedUniverse, 'economy');
      const stagedUniverse = {
        ...preparedUniverse,
        creationMode: 'autogen_longform' as const,
        longformBlueprint: blueprint,
      };
      setUniverse(stagedUniverse);
      setCurrentView('dashboard');
      setPendingLongformRun({ universe: stagedUniverse, blueprint });
      showToast(storyLang === 'pt' ? 'Blueprint da obra pronto para aprovação.' : 'Longform blueprint ready for approval.');
    } catch (error) {
      console.error(error);
      const msg = error instanceof Error ? error.message : 'Falha no AutoGen.';
      showToast(msg, 'error');
    } finally {
      setIsLoading(false);
      setGenesisStep('idle');
    }
  }, [showToast]);

  const handleConfirmAutoGen = useCallback(async () => {
    if (!pendingLongformRun) return;

    setIsLoading(true);
    const controller = new AbortController();
    abortControllerRef.current = controller;
    const preparedUniverse = pendingLongformRun.universe;
    const blueprint = pendingLongformRun.blueprint;
    try {
      const storyLang = preparedUniverse.lang ?? preparedUniverse.storyProfile?.lang ?? 'pt';
      const baseParams = {
        title: '',
        plotDirection: '',
        activeCharacterIds: preparedUniverse.characters.map(c => c.id),
        tone: (preparedUniverse.storyProfile?.tone ?? 'Épico') as any,
        focus: 'Ação' as const,
        lang: storyLang,
        qualityMode: 'economy' as const,
      };

      setPendingLongformRun(null);
      setCurrentView('dashboard');
      setAutoGenProgress({
        chaptersDone: 0,
        totalChapters: blueprint.targetChapters,
        phase: 'director',
        currentUniverse: preparedUniverse,
      });
      setUniverse(preparedUniverse);

      const finalUniverse = await runAutogenLongform(
        preparedUniverse,
        blueprint,
        baseParams,
        (p) => {
          setAutoGenProgress(p);
          setUniverse(syncUniverseCanon(p.currentUniverse, 'light'));
        },
        controller.signal,
      );

      setUniverse(syncUniverseCanon(finalUniverse, 'light'));
      setCurrentView('chapters');
      showToast(storyLang === 'pt'
        ? `Obra completa iniciada: ${finalUniverse.chapters.length} capítulos gerados.`
        : `Longform run complete: ${finalUniverse.chapters.length} chapters generated.`);
    } catch (error) {
      console.error(error);
      setPendingLongformRun({ universe: preparedUniverse, blueprint });
      const msg = error instanceof Error ? error.message : 'Falha no AutoGen.';
      showToast(msg, 'error');
    } finally {
      setIsLoading(false);
      setGenesisStep('idle');
      setAutoGenProgress(null);
      abortControllerRef.current = null;
    }
  }, [pendingLongformRun, showToast]);

  const handleCancelAutoGen = useCallback(() => {
    setPendingLongformRun(null);
  }, []);

  const handleAbortAutoGen = useCallback(() => {
    abortControllerRef.current?.abort();
  }, []);

  const handleGenerateSingleCharacter = useCallback(async () => {
    if (!universe) return;
    setIsLoading(true);
    try {
      const newCharacter = await generateCharacter(universe.name, universe.lang);
      setUniverse(prev => prev ? { ...prev, characters: [...prev.characters, newCharacter] } : null);
      showToast('Novo personagem adicionado!');
    } catch (error) {
      showToast('Erro ao gerar personagem.', 'error');
    } finally {
      setIsLoading(false);
    }
  }, [universe, showToast]);

  const handleGenerateChapter = useCallback(() => {
    setCurrentView('chapters');
  }, []);

  const handleGenerateImage = useCallback(async (prompt: string) => {
    if (!universe) return;
    setIsLoading(true);
    try {
      const newImage = await generateImage(prompt);
      setUniverse(prev => prev ? { ...prev, assets: { ...prev.assets, visual: [...prev.assets.visual, newImage] } } : null);
      showToast('Nova imagem gerada!');
    } catch (error) {
      showToast('Erro ao gerar imagem.', 'error');
    } finally {
      setIsLoading(false);
    }
  }, [universe, showToast]);

  const handleUpdateCharacterImage = useCallback(async (characterId: string, prompt: string) => {
    if (!universe) return;
    setIsLoading(true);
    try {
      setUniverse(prev => {
        if (!prev) return null;
        const character = prev.characters.find(c => c.id === characterId);
        if (!character) return prev;
        const portraitUrl = createPortraitUrl({
          name: character.name,
          role: character.role,
          faction: character.faction,
          seed: `${character.name}|${prompt}`,
          size: 768,
        });
        const newImage = {
          id: Math.random().toString(36).slice(2, 11),
          url: portraitUrl,
          prompt,
          type: 'character' as const,
          relatedTo: characterId,
        };
        const updatedCharacters = prev.characters.map(c =>
          c.id === characterId ? { ...c, imageUrl: portraitUrl } : c
        );
        return {
          ...prev,
          characters: updatedCharacters,
          assets: { ...prev.assets, visual: [...prev.assets.visual, newImage] }
        };
      });
      showToast('Imagem do personagem atualizada!');
    } catch (error) {
      showToast('Erro ao gerar imagem.', 'error');
    } finally {
      setIsLoading(false);
    }
  }, [universe, showToast]);

  const handleUpdateUniverse = useCallback((updatedUniverse: Universe) => {
    setUniverse(syncUniverseCanon(updatedUniverse, 'light'));
    showToast('Configurações salvas com sucesso!', 'success');
  }, [showToast]);

  const handleUpdateUniverseSilent = useCallback((updatedUniverse: Universe) => {
    setUniverse(syncUniverseCanon(updatedUniverse, 'light'));
  }, []);

  const handleExportUniverse = useCallback(() => {
    if (!universe) return;
    const blob = new Blob([JSON.stringify(universe, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${universe.name.replace(/\s+/g, '_')}_mythos.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('Universo exportado com sucesso!');
  }, [universe, showToast]);

  const handleImportUniverse = useCallback((file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const imported = JSON.parse(e.target?.result as string) as Universe;
        setUniverse(syncUniverseCanon(imported, 'light'));
        setCurrentView('dashboard');
        showToast('Universo importado com sucesso!');
      } catch {
        showToast('Arquivo inválido ou corrompido.', 'error');
      }
    };
    reader.readAsText(file);
  }, [showToast]);

  return (
    <UniverseContext.Provider
      value={{
        hasStarted,
        setHasStarted,
        apiModalOpen,
        setApiModalOpen,
        apiKeys,
        apiKeysReady,
        currentView,
        setCurrentView,
        universe,
        setUniverse,
        isLoading,
        genesisStep,
        toast,
        setToast,
        showToast,
        autoGenProgress,
        pendingLongformRun,
        runtimeIssue,
        setRuntimeIssue,
        handleStartRequest,
        handleSaveApiKeys,
        handleBuildUniverseManual,
        handleDivineGenesis,
        handleAutoGenLongform,
        handleConfirmAutoGen,
        handleCancelAutoGen,
        handleAbortAutoGen,
        handleGenerateSingleCharacter,
        handleGenerateChapter,
        handleGenerateImage,
        handleUpdateCharacterImage,
        handleUpdateUniverse,
        handleUpdateUniverseSilent,
        handleExportUniverse,
        handleImportUniverse,
      }}
    >
      {children}
    </UniverseContext.Provider>
  );
};

export const useUniverse = () => {
  const context = useContext(UniverseContext);
  if (context === undefined) {
    throw new Error('useUniverse must be used within a UniverseProvider');
  }
  return context;
};

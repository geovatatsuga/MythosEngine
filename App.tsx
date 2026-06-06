import React, { Suspense, lazy, useEffect, useCallback } from 'react';
import type { View, Universe, ToastMessage, GenerationStep, StoryProfile } from './types';
import { LanguageProvider } from './LanguageContext';
import Sidebar from './components/Sidebar';
import Toast from './components/ui/Toast';

import AgentThinkingPanel from './components/ui/AgentThinkingPanel';
import ApiKeyModal from './components/ui/ApiKeyModal';
import ErrorBoundary, { type BoundaryErrorDetails } from './components/ui/ErrorBoundary';
import { UniverseProvider, useUniverse, type RuntimeIssue } from './UniverseContext';

const LandingPage = lazy(() => import('./components/LandingPage'));
const Dashboard = lazy(() => import('./components/Dashboard'));
const CodexView = lazy(() => import('./components/CodexView'));
const ChaptersView = lazy(() => import('./components/ChaptersView'));
const AssetsView = lazy(() => import('./components/AssetsView'));
const AgentsView = lazy(() => import('./components/AgentsView'));

const loadingFallback = (
  <div className="flex min-h-[40vh] items-center justify-center">
    <div className="rounded-full border border-stone-300 bg-white px-4 py-2 text-sm text-stone-500 shadow-sm">
      Carregando interface...
    </div>
  </div>
);

function AppContent() {
  const {
    hasStarted,
    apiModalOpen,
    setApiModalOpen,
    apiKeys,
    apiKeysReady,
    currentView,
    setCurrentView,
    universe,
    isLoading,
    genesisStep,
    toast,
    setToast,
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
    handleUpdateUniverse,
    handleUpdateUniverseSilent,
    handleExportUniverse,
    handleImportUniverse,
  } = useUniverse();

  useEffect(() => {
    const handleWindowError = (event: ErrorEvent) => {
      const message = event.error instanceof Error
        ? event.error.message
        : event.message || 'Erro síncrono em tempo de execução';

      setRuntimeIssue({
        source: 'window',
        message,
        stack: event.error instanceof Error ? event.error.stack : undefined,
      });
    };

    const handleUnhandledRejection = (event: PromiseRejectionEvent) => {
      const reason = event.reason;
      const message = reason instanceof Error
        ? reason.message
        : typeof reason === 'string'
          ? reason
          : 'Promise rejeitada sem tratamento';

      setRuntimeIssue({
        source: 'promise',
        message,
        stack: reason instanceof Error ? reason.stack : undefined,
      });
    };

    window.addEventListener('error', handleWindowError);
    window.addEventListener('unhandledrejection', handleUnhandledRejection);

    return () => {
      window.removeEventListener('error', handleWindowError);
      window.removeEventListener('unhandledrejection', handleUnhandledRejection);
    };
  }, [setRuntimeIssue]);

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), type === 'error' ? 8000 : 3000);
  };

  const renderContent = () => {
    if (autoGenProgress && autoGenProgress.phase !== 'done') {
      return (
        <Dashboard
          universe={universe}
          onBuildUniverseManual={handleBuildUniverseManual}
          onDivineGenesis={handleDivineGenesis}
          onAutoGen={handleAutoGenLongform}
          onConfirmAutoGen={handleConfirmAutoGen}
          onCancelAutoGen={handleCancelAutoGen}
          onAbortAutoGen={handleAbortAutoGen}
          autoGenProgress={autoGenProgress}
          pendingLongformRun={pendingLongformRun}
          onImport={handleImportUniverse}
          isLoading={isLoading}
          genesisStep={genesisStep}
        />
      );
    }

    if (!universe) {
      return (
        <Dashboard
          universe={null}
          onBuildUniverseManual={handleBuildUniverseManual}
          onDivineGenesis={handleDivineGenesis}
          onAutoGen={handleAutoGenLongform}
          onConfirmAutoGen={handleConfirmAutoGen}
          onCancelAutoGen={handleCancelAutoGen}
          onAbortAutoGen={handleAbortAutoGen}
          autoGenProgress={autoGenProgress}
          pendingLongformRun={pendingLongformRun}
          onImport={handleImportUniverse}
          isLoading={isLoading}
          genesisStep={genesisStep}
        />
      );
    }

    switch (currentView) {
      case 'dashboard':
        return <Dashboard 
          universe={universe} 
          isLoading={isLoading} 
          onConfirmAutoGen={handleConfirmAutoGen}
          onCancelAutoGen={handleCancelAutoGen}
          pendingLongformRun={pendingLongformRun}
          onGenerateCharacter={handleGenerateSingleCharacter}
          onGenerateChapter={handleGenerateChapter}
          onExport={handleExportUniverse}
          setCurrentView={setCurrentView}
        />;
      case 'codex':
        return <CodexView universe={universe} onUpdateUniverse={handleUpdateUniverse} isLoading={isLoading} initialSection="overview" />;
      case 'characters':
        return <CodexView universe={universe} onUpdateUniverse={handleUpdateUniverse} isLoading={isLoading} initialSection="characters" />;
      case 'chapters':
        return <ChaptersView universe={universe} onGenerateChapter={handleGenerateChapter} onUpdateUniverse={handleUpdateUniverseSilent} isLoading={isLoading} />;
      case 'assets':
        return <AssetsView universe={universe} onGenerateImage={handleGenerateImage} isLoading={isLoading} />;
      case 'agents':
        return <AgentsView universe={universe} onUpdateUniverse={handleUpdateUniverse} />;
      default:
        return <Dashboard
          universe={universe}
          isLoading={isLoading}
          onConfirmAutoGen={handleConfirmAutoGen}
          onCancelAutoGen={handleCancelAutoGen}
          pendingLongformRun={pendingLongformRun}
          setCurrentView={setCurrentView}
        />;
    }
  };

  const handleBoundaryError = useCallback((details: BoundaryErrorDetails, source: RuntimeIssue['source']) => {
    setRuntimeIssue({
      source,
      message: details.error.message,
      stack: details.error.stack || details.componentStack,
    });
  }, [setRuntimeIssue]);

  const runtimeSourceLabel: Record<RuntimeIssue['source'], string> = {
    render: 'Erro de renderização',
    window: 'Erro de script',
    promise: 'Promise sem tratamento',
    'agent-panel': 'Painel de agentes',
  };

  return (
    <div className="flex h-screen bg-background text-text font-sans">
      <Sidebar
        currentView={currentView}
        setCurrentView={setCurrentView}
        universeExists={!!universe}
        locked={!!autoGenProgress && autoGenProgress.phase !== 'done' && autoGenProgress.phase !== 'aborted'}
      />
      <ErrorBoundary
        onError={(details) => handleBoundaryError(details, 'render')}
        fallback={(details) => (
          <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 bg-paper">
            <div className="mx-auto max-w-4xl rounded-2xl border border-red-200 bg-red-50 p-6 text-red-950 shadow-sm">
              <p className="text-xs font-bold uppercase tracking-[0.24em] text-red-500">Erro de renderização</p>
              <h1 className="mt-2 font-serif text-3xl font-bold">A interface quebrou, mas o erro agora está visível</h1>
              <p className="mt-3 text-sm text-red-900">{details.error.message}</p>
              {(details.error.stack || details.componentStack) && (
                <pre className="mt-4 max-h-[50vh] overflow-auto rounded-xl bg-white/80 p-4 text-xs whitespace-pre-wrap text-red-950">
                  {details.error.stack || details.componentStack}
                </pre>
              )}
            </div>
          </main>
        )}
      >
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 bg-paper">
          <Suspense fallback={loadingFallback}>
            {renderContent()}
          </Suspense>
        </main>
      </ErrorBoundary>
      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
      <ErrorBoundary
        onError={(details) => handleBoundaryError(details, 'agent-panel')}
        fallback={null}
      >
        <AgentThinkingPanel />
      </ErrorBoundary>
      {runtimeIssue && (
        <div className="fixed left-4 top-4 z-[60] max-w-xl rounded-2xl border border-red-200 bg-red-50/95 p-4 text-red-950 shadow-2xl backdrop-blur">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-[0.24em] text-red-500">
                {runtimeSourceLabel[runtimeIssue.source]}
              </p>
              <p className="mt-1 text-sm font-semibold">{runtimeIssue.message}</p>
            </div>
            <button
              onClick={() => setRuntimeIssue(null)}
              className="rounded-md border border-red-200 bg-white px-2 py-1 text-xs text-red-700 hover:bg-red-100"
            >
              Fechar
            </button>
          </div>
          {runtimeIssue.stack && (
            <pre className="mt-3 max-h-40 overflow-auto rounded-xl bg-white/80 p-3 text-xs whitespace-pre-wrap text-red-950">
              {runtimeIssue.stack}
            </pre>
          )}
        </div>
      )}
    </div>
  );
}

function AppShell() {
  const {
    hasStarted,
    apiModalOpen,
    setApiModalOpen,
    apiKeysReady,
    apiKeys,
    handleStartRequest,
    handleSaveApiKeys,
  } = useUniverse();

  return (
    <>
      {!hasStarted ? (
        <>
          <Suspense fallback={loadingFallback}>
            <LandingPage
              onStart={handleStartRequest}
              onConfigureApiKeys={() => setApiModalOpen(true)}
              hasApiKeys={apiKeysReady}
            />
          </Suspense>
          <ApiKeyModal
            isOpen={apiModalOpen}
            onClose={() => setApiModalOpen(false)}
            onSave={handleSaveApiKeys}
            initialKeys={apiKeys}
          />
        </>
      ) : (
        <AppContent />
      )}
    </>
  );
}

export default function App() {
  return (
    <LanguageProvider>
      <UniverseProvider>
        <AppShell />
      </UniverseProvider>
    </LanguageProvider>
  );
}

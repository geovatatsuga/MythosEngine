import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Hammer, Upload, ArrowRight } from 'lucide-react';
import { useUniverse } from '../../UniverseContext';
import { useLanguage } from '../../LanguageContext';
import Button from '../ui/Button';

export const ManualBuildForm: React.FC = () => {
  const { t, lang } = useLanguage();
  const {
    apiKeysReady,
    isLoading,
    handleBuildUniverseManual,
    handleImportUniverse,
  } = useUniverse();

  const [universeName, setUniverseName] = useState('');
  const [universeDesc, setUniverseDesc] = useState('');

  const canStartManual = universeName.trim().length > 0 && apiKeysReady;

  return (
    <motion.div
      key="architect-panel"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 8 }}
      transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
      className="bg-white border border-stone-200 rounded-2xl shadow-lg overflow-hidden w-full max-w-[860px]"
    >
      <div className="bg-stone-900 px-6 py-4 flex items-center gap-3">
        <Hammer className="w-5 h-5 text-stone-400" />
        <div>
          <p className="text-xs font-mono uppercase tracking-widest text-stone-400 mb-0.5">{t('dash.arch.panelTitle')}</p>
          <h3 className="text-white font-serif text-base leading-tight">{t('dash.arch.panelSub')}</h3>
        </div>
      </div>

      <div className="p-6 space-y-4">
        <div>
          <label className="block text-xs font-bold uppercase tracking-widest text-stone-500 mb-2">
            {t('dash.arch.nameLabel')} <span className="text-red-400">*</span>
          </label>
          <input
            type="text"
            value={universeName}
            onChange={e => setUniverseName(e.target.value)}
            placeholder={t('dash.arch.namePlaceholder')}
            className="w-full px-4 py-2.5 border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-stone-400/50 font-serif text-sm text-stone-800 bg-white"
          />
        </div>
        <div>
          <label className="block text-xs font-bold uppercase tracking-widest text-stone-500 mb-2">
            {t('dash.arch.descLabel')}
          </label>
          <textarea
            value={universeDesc}
            onChange={e => setUniverseDesc(e.target.value)}
            placeholder={t('dash.arch.descPlaceholder')}
            rows={3}
            className="w-full px-4 py-2.5 border border-stone-300 rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-stone-400/50 font-serif text-sm text-stone-800 leading-relaxed bg-white"
          />
        </div>
      </div>

      <div className="px-6 py-4 bg-stone-50 border-t border-stone-100 flex items-center gap-3">
        {!apiKeysReady && (
          <p className="text-xs text-amber-700 font-medium">
            {lang === 'pt'
              ? 'Salve ao menos uma API Key no navegador antes de iniciar o engine.'
              : 'This user must save API keys in the browser before starting the engine.'}
          </p>
        )}
        {/* Import */}
        <label className="cursor-pointer">
          <input
            type="file"
            accept=".json"
            className="hidden"
            onChange={e => {
              const file = e.target.files?.[0];
              if (file) handleImportUniverse(file);
              e.target.value = '';
            }}
          />
          <span className="flex items-center gap-1.5 text-xs text-stone-400 hover:text-stone-700 transition-colors border border-stone-200 rounded-md px-3 py-2 bg-white hover:bg-stone-50">
            <Upload className="w-3.5 h-3.5" />
            {t('dash.arch.import')}
          </span>
        </label>

        <Button
          onClick={() => handleBuildUniverseManual(universeName.trim(), universeDesc.trim())}
          disabled={!canStartManual}
          isLoading={isLoading}
          className="ml-auto bg-stone-900 text-white hover:bg-black"
        >
          {apiKeysReady ? t('dash.arch.cta') : (lang === 'pt' ? 'Salvar API Keys' : 'Save API Keys')}
          <ArrowRight className="w-4 h-4 ml-2" />
        </Button>
      </div>
    </motion.div>
  );
};


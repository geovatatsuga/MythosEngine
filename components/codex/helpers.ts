import type { RuleEntryKind, TimelineImpact, TimelineScope } from '../../types';

export const aliasString = (aliases?: string[]): string => (aliases ?? []).join(', ');

export const splitAliases = (value: string): string[] => 
  value.split(',').map(alias => alias.trim()).filter(Boolean);

export const ruleKindLabel = (kind: RuleEntryKind, lang: 'pt' | 'en'): string => {
  const labels = {
    pt: { system: 'Sistema', magic: 'Magia & Poder', location: 'Local', lore: 'Lore' },
    en: { system: 'System', magic: 'Magic & Power', location: 'Location', lore: 'Lore' },
  } as const;
  return labels[lang][kind];
};

export const timelineImpactLabel = (value: TimelineImpact, lang: 'pt' | 'en'): string => {
  const labels = {
    pt: { low: 'baixo', medium: 'médio', high: 'alto', cataclysmic: 'cataclísmico' },
    en: { low: 'low', medium: 'medium', high: 'high', cataclysmic: 'cataclysmic' },
  } as const;
  return labels[lang][value];
};

export const timelineScopeLabel = (value: TimelineScope, lang: 'pt' | 'en'): string => {
  const labels = {
    pt: { personal: 'pessoal', local: 'local', faction: 'facção', world: 'mundo' },
    en: { personal: 'personal', local: 'local', faction: 'faction', world: 'world' },
  } as const;
  return labels[lang][value];
};

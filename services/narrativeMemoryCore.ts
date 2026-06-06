import type {
  LoreGraphEdge,
  LoreGraphNode,
  LoreGraphSnapshot,
  NarrativeMemoryRecord,
  NarrativeQueryContext,
  NarrativeRerankWeights,
  RelevantMemory,
  Universe,
} from '../types';
import { AhoCorasick } from '../utils/ahoCorasick';

const DEFAULT_WEIGHTS: NarrativeRerankWeights = {
  semantic: 0.4,
  graph: 0.24,
  recency: 0.14,
  importance: 0.14,
  lexicalBoost: 0.08,
};

const clamp01 = (value: number): number => Math.max(0, Math.min(1, value));

const tokenize = (value: string): string[] =>
  value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter(token => token.length > 2);

const lexicalSimilarity = (query: string, candidate: string): number => {
  const queryTokens = new Set(tokenize(query));
  if (queryTokens.size === 0) return 0;
  const candidateTokens = new Set(tokenize(candidate));
  let hits = 0;
  for (const token of queryTokens) {
    if (candidateTokens.has(token)) hits += 1;
  }
  return clamp01(hits / queryTokens.size);
};

const cosineSimilarity = (a?: number[], b?: number[]): number => {
  if (!a?.length || !b?.length || a.length !== b.length) return 0;
  let dot = 0;
  let aMag = 0;
  let bMag = 0;
  for (let index = 0; index < a.length; index++) {
    dot += a[index] * b[index];
    aMag += a[index] * a[index];
    bMag += b[index] * b[index];
  }
  if (aMag === 0 || bMag === 0) return 0;
  return clamp01((dot / (Math.sqrt(aMag) * Math.sqrt(bMag)) + 1) / 2);
};

const normalizeWeights = (weights: NarrativeRerankWeights): NarrativeRerankWeights => {
  const total = Object.values(weights).reduce((sum, value) => sum + Math.max(0, value), 0) || 1;
  return {
    semantic: Math.max(0, weights.semantic) / total,
    graph: Math.max(0, weights.graph) / total,
    recency: Math.max(0, weights.recency) / total,
    importance: Math.max(0, weights.importance) / total,
    lexicalBoost: Math.max(0, weights.lexicalBoost) / total,
  };
};

const buildEntityTrie = (graph: LoreGraphSnapshot | undefined, records: NarrativeMemoryRecord[]): AhoCorasick => {
  const trie = new AhoCorasick(false);
  const seen = new Set<string>();

  for (const node of graph?.nodes ?? []) {
    for (const term of [node.label, ...node.aliases]) {
      const key = term.trim().toLowerCase();
      if (!key || seen.has(key)) continue;
      seen.add(key);
      trie.addPattern(term, node.id);
    }
  }

  for (const record of records) {
    for (const entityId of record.linkedEntities) {
      if (seen.has(entityId)) continue;
      seen.add(entityId);
      trie.addPattern(entityId, entityId);
    }
  }

  trie.build();
  return trie;
};

const collectAdjacentEntityIds = (graph: LoreGraphSnapshot | undefined, entityIds: string[]): Set<string> => {
  const adjacent = new Set(entityIds);
  if (!graph) return adjacent;
  for (const edge of graph.edges) {
    if (entityIds.includes(edge.fromId)) adjacent.add(edge.toId);
    if (entityIds.includes(edge.toId)) adjacent.add(edge.fromId);
  }
  return adjacent;
};

const scoreGraphDistance = (record: NarrativeMemoryRecord, prioritizedEntityIds: Set<string>): number => {
  if (record.linkedEntities.length === 0 || prioritizedEntityIds.size === 0) return 0;
  const directHits = record.linkedEntities.filter(id => prioritizedEntityIds.has(id)).length;
  return clamp01(directHits / Math.max(1, record.linkedEntities.length));
};

const scoreRecency = (recordChapter: number, currentChapter: number): number => {
  const distance = Math.max(0, currentChapter - recordChapter);
  return clamp01(1 / (1 + distance / 8));
};

const scoreContradictionRisk = (record: NarrativeMemoryRecord): number => {
  if (record.status === 'obsolete') return 1;
  if (record.status === 'candidate') return 0.55;
  if (record.status === 'inferred') return 0.32;
  return 0.08;
};

export const buildNarrativeQueryContext = (
  universe: Universe,
  options: Partial<NarrativeQueryContext> = {},
): NarrativeQueryContext => ({
  currentChapter: options.currentChapter ?? universe.chapters.length + 1,
  currentSceneId: options.currentSceneId,
  sceneText: options.sceneText,
  presentEntities: options.presentEntities ?? [],
  directorObjective: options.directorObjective ?? universe.narrativeMemory?.directorGuidance?.narrativePressure ?? '',
  narrativeTone: options.narrativeTone ?? universe.storyProfile?.tone,
  maxResults: options.maxResults,
});

export const retrieveNarrativeMemory = (
  universe: Universe,
  queryContext: NarrativeQueryContext,
  options?: {
    weights?: Partial<NarrativeRerankWeights>;
    queryEmbedding?: number[];
  },
): RelevantMemory[] => {
  const records = universe.narrativeMemory?.memoryRecords ?? [];
  if (records.length === 0) return [];

  const graph = universe.narrativeMemory?.loreGraph;
  const trie = buildEntityTrie(graph, records);
  const queryText = [
    queryContext.directorObjective,
    queryContext.narrativeTone,
    queryContext.sceneText,
    queryContext.presentEntities.join(' '),
  ].filter(Boolean).join('\n');
  const detectedEntities = Array.from(trie.search(queryText));
  const prioritizedEntityIds = collectAdjacentEntityIds(
    graph,
    Array.from(new Set([...queryContext.presentEntities, ...detectedEntities])),
  );
  const weights = normalizeWeights({ ...DEFAULT_WEIGHTS, ...options?.weights });

  return records
    .filter(record => record.status !== 'obsolete')
    .map(record => {
      const semanticScore = options?.queryEmbedding
        ? cosineSimilarity(options.queryEmbedding, record.embedding)
        : lexicalSimilarity(queryText, record.text);
      const graphScore = scoreGraphDistance(record, prioritizedEntityIds);
      const recencyScore = scoreRecency(record.sourceChapter, queryContext.currentChapter);
      const importanceScore = clamp01(record.importance);
      const lexicalBoost = record.linkedEntities.some(id => detectedEntities.includes(id)) ? 1 : 0;
      const finalScore =
        weights.semantic * semanticScore +
        weights.graph * graphScore +
        weights.recency * recencyScore +
        weights.importance * importanceScore +
        weights.lexicalBoost * lexicalBoost;

      const reasons = [
        semanticScore > 0 ? `semantic:${semanticScore.toFixed(2)}` : '',
        graphScore > 0 ? `graph:${graphScore.toFixed(2)}` : '',
        lexicalBoost > 0 ? 'lexical-fast-pass' : '',
        recencyScore > 0.7 ? 'recent' : '',
        importanceScore > 0.7 ? 'high-importance' : '',
      ].filter(Boolean);

      return {
        id: record.id,
        textSegment: record.text,
        sourceChapter: record.sourceChapter,
        sourceChapterId: record.sourceChapterId,
        sourceSceneId: record.sourceSceneId,
        linkedEntities: record.linkedEntities,
        semanticScore,
        graphScore,
        recencyScore,
        importanceScore,
        lexicalBoost,
        finalScore,
        status: record.status,
        confidence: record.confidence,
        recoveryReason: reasons.join(', ') || 'low-score fallback',
        contradictionRiskScore: scoreContradictionRisk(record),
        evidence: record.evidence,
      };
    })
    .sort((a, b) => b.finalScore - a.finalScore)
    .slice(0, queryContext.maxResults ?? 8);
};

export const formatRelevantMemoriesForPrompt = (memories: RelevantMemory[]): string => {
  if (memories.length === 0) return 'No long-range memories retrieved.';
  return memories.map(memory =>
    `- [score:${memory.finalScore.toFixed(2)} risk:${memory.contradictionRiskScore.toFixed(2)} ch:${memory.sourceChapter}] ${memory.textSegment}\n  reason: ${memory.recoveryReason}`
  ).join('\n');
};

const stableId = (prefix: string, value: string): string => {
  let hash = 0;
  for (let index = 0; index < value.length; index++) {
    hash = ((hash << 5) - hash + value.charCodeAt(index)) | 0;
  }
  return `${prefix}_${Math.abs(hash).toString(36)}`;
};

export const buildLoreGraphFromUniverse = (universe: Universe): LoreGraphSnapshot => {
  const nodes: LoreGraphNode[] = [
    ...universe.characters.map(character => ({
      id: character.id,
      kind: 'character' as const,
      label: character.name,
      aliases: character.aliases,
      status: 'canon' as const,
      importance: character.role === 'Protagonista' ? 1 : character.role === 'Antagonista' ? 0.85 : 0.55,
    })),
    ...universe.codex.factions.map(faction => ({
      id: faction.id,
      kind: 'faction' as const,
      label: faction.title,
      aliases: faction.aliases,
      status: 'canon' as const,
      importance: 0.75,
    })),
    ...universe.codex.rules.map(rule => ({
      id: rule.id,
      kind: 'rule' as const,
      label: rule.title,
      aliases: rule.aliases,
      status: 'canon' as const,
      importance: 0.6,
    })),
    ...universe.codex.timeline.map(event => ({
      id: event.id,
      kind: 'event' as const,
      label: event.title,
      aliases: event.aliases,
      status: 'canon' as const,
      importance: event.timelineImpact === 'cataclysmic' ? 1 : event.timelineImpact === 'high' ? 0.85 : 0.55,
    })),
  ];

  const factionByName = new Map(universe.codex.factions.map(faction => [faction.title.toLowerCase(), faction.id]));
  const edges: LoreGraphEdge[] = [];

  for (const character of universe.characters) {
    const factionId = factionByName.get(character.faction.toLowerCase());
    if (factionId) {
      edges.push({
        id: stableId('edge', `${character.id}:belongs_to:${factionId}`),
        fromId: character.id,
        toId: factionId,
        kind: 'belongs_to',
        weight: 1,
        status: 'canon',
      });
    }
  }

  for (const entry of [...universe.codex.timeline, ...universe.codex.rules, ...universe.codex.factions]) {
    for (const relatedId of entry.relatedEntityIds ?? []) {
      edges.push({
        id: stableId('edge', `${entry.id}:depends_on:${relatedId}`),
        fromId: entry.id,
        toId: relatedId,
        kind: 'depends_on',
        weight: 0.7,
        status: 'canon',
      });
    }
  }

  return { nodes, edges };
};

export const buildMemoryRecordsFromUniverse = (universe: Universe): NarrativeMemoryRecord[] => {
  const existing = universe.narrativeMemory?.memoryRecords ?? [];
  const existingIds = new Set(existing.map(record => record.id));
  const graph = universe.narrativeMemory?.loreGraph ?? buildLoreGraphFromUniverse(universe);
  const trie = buildEntityTrie(graph, existing);
  const now = new Date().toISOString();
  const records: NarrativeMemoryRecord[] = [...existing];

  const addRecord = (record: NarrativeMemoryRecord) => {
    if (existingIds.has(record.id)) return;
    existingIds.add(record.id);
    records.push(record);
  };

  universe.chapters.forEach((chapter, index) => {
    const sourceText = [chapter.title, chapter.summary, chapter.endHook, chapter.content.slice(0, 1200)].filter(Boolean).join('\n');
    addRecord({
      id: stableId('mem', `chapter:${chapter.id}`),
      kind: 'chapter_summary',
      text: chapter.summary || chapter.endHook || chapter.title,
      sourceChapter: index + 1,
      sourceChapterId: chapter.id,
      linkedEntities: Array.from(trie.search(sourceText)),
      importance: chapter.status === 'Aprovado' ? 0.75 : 0.55,
      status: 'canon',
      confidence: chapter.summary ? 0.88 : 0.62,
      createdAt: now,
      originAgent: 'system',
      evidence: {
        chapterId: chapter.id,
        excerpt: chapter.summary || chapter.endHook || chapter.title,
      },
    });
  });

  for (const entry of [...universe.codex.factions, ...universe.codex.rules, ...universe.codex.timeline]) {
    addRecord({
      id: stableId('mem', `codex:${entry.id}`),
      kind: entry.eventState ? 'event' : 'fact',
      text: `${entry.title}: ${entry.content}`,
      sourceChapter: 0,
      linkedEntities: Array.from(new Set([entry.id, ...(entry.relatedEntityIds ?? []), ...trie.search(entry.content)])),
      importance: entry.timelineImpact === 'cataclysmic' ? 1 : entry.timelineImpact === 'high' ? 0.85 : 0.65,
      status: entry.truth?.needsReview ? 'candidate' : 'canon',
      confidence: entry.truth?.needsReview ? 0.55 : 0.82,
      createdAt: now,
      originAgent: 'system',
      evidence: {
        excerpt: entry.content,
      },
    });
  }

  return records;
};

export const hydrateNarrativeMemoryCore = (universe: Universe): Universe => {
  const loreGraph = universe.narrativeMemory?.loreGraph?.nodes.length
    ? universe.narrativeMemory.loreGraph
    : buildLoreGraphFromUniverse(universe);
  const universeWithGraph = {
    ...universe,
    narrativeMemory: {
      ...universe.narrativeMemory ?? {
        lastChapterIndex: universe.chapters.length - 1,
        globalSummary: '',
        characterStates: [],
        openLoops: [],
        recentEvents: [],
        newCodexEntries: { factions: [], rules: [], timeline: [] },
      },
      loreGraph,
    },
  };
  return {
    ...universeWithGraph,
    narrativeMemory: {
      ...universeWithGraph.narrativeMemory,
      memoryRecords: buildMemoryRecordsFromUniverse(universeWithGraph),
    },
  };
};

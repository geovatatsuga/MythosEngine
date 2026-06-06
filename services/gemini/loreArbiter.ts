import type { Universe, Character, OpenLoop, CodexEntry, WorldEvent, WorldEventType } from '../../types';
import { applyFactionStateEngine } from '../factionStateEngine';
import { generateId, chatJson } from './llm';
import {
    ensureCodexEntryDefaults,
    normalizeTitle,
    inferTimelineEventState,
    inferTimelineDiscoveryKind,
    inferRuleEntryKind,
    inferTimelineImpact,
    inferTimelineScope,
    inferRelatedEntityIds,
    createTruthBundle,
    DEFAULT_AI_VISIBILITY,
    DEFAULT_TRACKING
} from './canon';

// ============================================================================
// LORE ARBITER SERVICE
// ============================================================================

export interface ChroniclerOutput {
    summary: string;
    characterUpdates?: Array<{
        characterId: string;
        name: string;
        status: 'Vivo' | 'Morto' | 'Desconhecido';
        location?: string;
        emotionalState?: string;
        lastAction?: string;
    }>;
    newOpenLoops?: Array<{ description: string }>;
    resolvedLoopIds?: string[];
    recentEvents?: string[];
    newCodex?: {
        factions: Array<{ title: string; content: string }>;
        rules: Array<{ title: string; content: string }>;
        timeline: Array<{ title: string; content: string }>;
    };
    auditFlags?: any;
}

const truncateText = (value: string | undefined, maxChars: number): string => {
    if (!value) return '';
    return value.length <= maxChars ? value : `${value.slice(0, Math.max(0, maxChars - 1)).trim()}...`;
};

const isSameOpenLoop = (a: string, b: string): boolean => {
    const cleanA = a.toLowerCase().trim().replace(/[^\w\s]/g, '');
    const cleanB = b.toLowerCase().trim().replace(/[^\w\s]/g, '');
    return cleanA === cleanB || cleanA.includes(cleanB) || cleanB.includes(cleanA);
};

const normalizeEventText = (text: string): string =>
    text
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^\p{L}\p{N}\s]/gu, ' ')
        .replace(/\s+/g, ' ')
        .trim();

const inferWorldEventType = (text: string): WorldEventType | null => {
    const normalized = normalizeEventText(text);
    if (/\b(lider|leader|morte|morreu|assassinado|assassinato|executado|executed)\b/i.test(normalized)) return 'faction_leader_lost';
    if (/\b(segredo|secret|exposto|revelado|reveal|exposed|denuncia)\b/i.test(normalized)) return 'secret_exposed';
    if (/\b(territorio perdido|lost territory|perde territorio|recuo|retreat|expulso)\b/i.test(normalized)) return 'territory_loss';
    if (/\b(conquistou|tomou territorio|territory gain|captured|ocupou)\b/i.test(normalized)) return 'territory_gain';
    if (/\b(recursos perdidos|resource loss|saqueado|roubado|escassez|scarcity)\b/i.test(normalized)) return 'faction_resource_loss';
    if (/\b(recursos|suprimentos|supply|resource gain|financiamento|funding)\b/i.test(normalized)) return 'faction_resource_gain';
    if (/\b(vitoria|victory|triunfo|venceu|ganhou)\b/i.test(normalized)) return 'public_victory';
    if (/\b(derrota|defeat|falhou|fracasso|humilhado)\b/i.test(normalized)) return 'public_defeat';
    if (/\b(alianca|alliance|pacto|tratado|truce)\b/i.test(normalized)) return 'alliance_shift';
    return null;
};

const deriveWorldEventsFromChronicler = (
    universe: Universe,
    output: ChroniclerOutput,
    chapterIndex: number,
): WorldEvent[] => {
    const eventTexts = [
        ...(output.recentEvents ?? []),
        ...((output.newCodex?.timeline ?? []).map(entry => `${entry.title}. ${entry.content}`)),
    ].map(item => item.trim()).filter(Boolean);
    const events: WorldEvent[] = [];

    for (const text of eventTexts) {
        const type = inferWorldEventType(text);
        if (!type) continue;
        const relatedIds = inferRelatedEntityIds(universe, text);
        const relatedFaction = universe.codex.factions.find(faction => relatedIds.includes(faction.id));
        if (!relatedFaction) continue;
        events.push({
            id: generateId(),
            type,
            intensity: type === 'faction_leader_lost' || type === 'secret_exposed' ? 7 : 5,
            targetId: relatedFaction.id,
            chapter: chapterIndex + 1,
            textEvidence: truncateText(text, 260),
            confidence: 0.58,
            status: 'inferred',
            createdAt: new Date().toISOString(),
            originAgent: 'lector-chronicler',
        });
    }

    return events;
};

export const compressNarrativeMemory = async (
    prevGlobalSummary: string,
    newChapterSummary: string,
    lang: string
): Promise<string> => {
    if (!prevGlobalSummary.trim()) {
        return newChapterSummary;
    }

    const systemPrompt = `You are a Narrative Director. Your job is to merge a global story summary with the summary of the latest chapter. Create a single, cohesive global summary of the entire story. Keep it extremely concise, under 300 words. Focus strictly on main plot events, core conflicts, and the protagonist's actions. Maintain the story's language and tone.`;

    try {
        const result = await chatJson<{ globalSummary: string }>({
            system: systemPrompt,
            user: `Language constraint: ${lang === 'pt' ? 'Portuguese' : 'English'}

            Previous Global Summary:
            ${prevGlobalSummary}

            Latest Chapter Summary:
            ${newChapterSummary}

            Return ONLY a valid JSON object:
            {
              "globalSummary": "The new consolidated global summary"
            }`,
            fallback: { globalSummary: `${prevGlobalSummary}\n${newChapterSummary}` },
            label: 'Chronicler · Memory Compression',
        });
        return result.globalSummary || `${prevGlobalSummary}\n${newChapterSummary}`;
    } catch (error) {
        console.error('Failed to compress narrative memory, falling back:', error);
        return `${prevGlobalSummary}\n${newChapterSummary}`;
    }
};

export const applyChroniclerSideEffects = async (
    universe: Universe,
    output: ChroniclerOutput,
    chapterIndex: number,
    chapterId: string,
): Promise<Universe> => {
    const normalizedOutput: ChroniclerOutput = (() => {
        const existingTimeline = output.newCodex?.timeline ?? [];
        if (existingTimeline.length > 0) return output;
        const summary = output.summary?.trim() || '';
        const recentEvents = (output.recentEvents || []).map(event => event.trim()).filter(Boolean);
        if (!summary && recentEvents.length === 0) return output;

        const titleSeed = recentEvents[0] || summary.split(/[.!?]/)[0] || `Capítulo ${chapterIndex + 1}`;
        const timelineTitle = truncateText(`Capítulo ${chapterIndex + 1} — ${titleSeed}`, 90);
        const timelineContent = truncateText([summary, ...recentEvents.slice(0, 3)].filter(Boolean).join(' '), 260);
        if (!timelineContent) return output;

        return {
            ...output,
            newCodex: {
                factions: output.newCodex?.factions ?? [],
                rules: output.newCodex?.rules ?? [],
                timeline: [{ title: timelineTitle, content: timelineContent }],
            },
        };
    })();

    const updatedUniverse: Universe = {
        ...universe,
        codex: {
            overview: universe.codex.overview,
            factions: [...universe.codex.factions],
            rules: [...universe.codex.rules],
            timeline: [...universe.codex.timeline],
        },
    };

    // Perform memory compression recursively
    const prevSummary = universe.narrativeMemory?.globalSummary ?? '';
    const consolidatedSummary = await compressNarrativeMemory(
        prevSummary,
        normalizedOutput.summary ?? '',
        universe.lang ?? 'pt'
    );

    // Merge consolidated summary into output
    const mergedOutput = { ...normalizedOutput, summary: consolidatedSummary };

    applyChroniclerOutput(updatedUniverse, mergedOutput, chapterId);
    updateNarrativeMemoryFromChronicler(updatedUniverse, mergedOutput, chapterIndex);

    const worldEvents = deriveWorldEventsFromChronicler(updatedUniverse, mergedOutput, chapterIndex);
    const worldSimulatedUniverse = worldEvents.length > 0
        ? applyFactionStateEngine(updatedUniverse, worldEvents)
        : updatedUniverse;

    const mentionedByName = new Set((mergedOutput.characterUpdates || []).map(cu => normalizeTitle(cu.name)));
    const currentCharacters = worldSimulatedUniverse.characters.map(character => {
        if (!mentionedByName.has(normalizeTitle(character.name)) || character.chapters.includes(chapterId)) {
            return character;
        }
        return {
            ...character,
            chapters: [...character.chapters, chapterId],
        };
    });

    const existingNames = new Set(currentCharacters.map(c => normalizeTitle(c.name)));
    const newChars: Character[] = [];
    for (const cu of mergedOutput.characterUpdates || []) {
        const normalizedName = normalizeTitle(cu.name);
        const isNew = !cu.characterId || cu.characterId === 'id' || cu.characterId === 'unknown' || cu.characterId.startsWith('NEW_');
        if (isNew && cu.name && !existingNames.has(normalizedName)) {
            const newId = generateId();
            newChars.push({
                id: newId,
                name: cu.name,
                aliases: [],
                imageUrl: '',
                role: 'Figurante',
                faction: '',
                status: (cu.status as Character['status']) || 'Vivo',
                age: 0,
                alignment: 'Unknown',
                bio: `${cu.lastAction || ''} ${cu.emotionalState ? `— ${cu.emotionalState}` : ''}`.trim() || `Discovered in Chapter ${chapterIndex + 1}.`,
                notesPrivate: '',
                aiVisibility: DEFAULT_AI_VISIBILITY,
                tracking: { ...DEFAULT_TRACKING },
                relationships: [],
                chapters: [chapterId],
            });
            existingNames.add(normalizedName);
        }
    }

    return {
        ...worldSimulatedUniverse,
        characters: [...currentCharacters, ...newChars],
    };
};

const applyChroniclerOutput = (universe: Universe, output: ChroniclerOutput, chapterId?: string): void => {
    const codex = output.newCodex;
    if (!codex) return;

    // Deduplicate by normalized title across the entire codex, not just within one bucket.
    const knownTitles = new Set([
        ...universe.codex.factions.map(f => normalizeTitle(f.title)),
        ...universe.codex.rules.map(r => normalizeTitle(r.title)),
        ...universe.codex.timeline.map(t => normalizeTitle(t.title)),
    ]);

    const takeIfUnknown = <T extends { title: string }>(entries: T[]): T[] => {
        const accepted: T[] = [];
        for (const entry of entries || []) {
            const normalized = normalizeTitle(entry.title);
            if (!normalized || knownTitles.has(normalized)) {
                continue;
            }
            accepted.push(entry);
            knownTitles.add(normalized);
        }
        return accepted;
    };

    const newFactions = takeIfUnknown(codex.factions || []);
    const newRules = takeIfUnknown(codex.rules || []);
    const newTimeline = takeIfUnknown(codex.timeline || []);

    if (newFactions.length) universe.codex.factions.push(...newFactions.map(f => ensureCodexEntryDefaults({
        id: generateId(),
        ...f,
        aliases: [],
        aiVisibility: DEFAULT_AI_VISIBILITY,
        relatedEntityIds: inferRelatedEntityIds(universe, `${f.title} ${f.content}`),
        truth: createTruthBundle(`faction:${normalizeTitle(f.title)}`, f.content, chapterId, truncateText(f.content, 180)),
    })));
    if (newRules.length) universe.codex.rules.push(...newRules.map(r => ensureCodexEntryDefaults({
        id: generateId(),
        ...r,
        aliases: [],
        aiVisibility: DEFAULT_AI_VISIBILITY,
        ruleKind: inferRuleEntryKind(r.title, r.content),
        relatedEntityIds: inferRelatedEntityIds(universe, `${r.title} ${r.content}`),
        truth: createTruthBundle(`rule:${normalizeTitle(r.title)}`, r.content, chapterId, truncateText(r.content, 180)),
    })));
    if (newTimeline.length) universe.codex.timeline.push(...newTimeline.map(t => ensureCodexEntryDefaults({
        id: generateId(),
        ...t,
        aliases: [],
        aiVisibility: DEFAULT_AI_VISIBILITY,
        eventState: inferTimelineEventState(t.title, t.content),
        discoveryKind: inferTimelineDiscoveryKind(t.title, t.content),
        timelineImpact: inferTimelineImpact(t.title, t.content),
        timelineScope: inferTimelineScope(t.title, t.content),
        relatedEntityIds: inferRelatedEntityIds(universe, `${t.title} ${t.content}`),
        truth: createTruthBundle(`timeline:${normalizeTitle(t.title)}`, t.content, chapterId, truncateText(t.content, 180)),
    })));
};

const updateNarrativeMemoryFromChronicler = (
    universe: Universe,
    output: ChroniclerOutput,
    chapterIndex: number,
): void => {
    const prev = universe.narrativeMemory;

    // Character states — merge: new updates overwrite existing by characterId
    const prevStates = prev?.characterStates || [];
    const stateMap = new Map(prevStates.map(s => [s.characterId, s]));
    for (const upd of output.characterUpdates || []) {
        stateMap.set(upd.characterId, upd);
    }

    // Open loops — merge: add new, mark resolved
    const prevLoops = prev?.openLoops || [];
    const resolvedSet = new Set(output.resolvedLoopIds || []);
    const mergedLoops: OpenLoop[] = prevLoops.map(l =>
        resolvedSet.has(l.id) ? { ...l, resolved: chapterIndex } : l
    );
    for (const nl of output.newOpenLoops || []) {
        const alreadyTracked = mergedLoops.some(loop => isSameOpenLoop(loop.description, nl.description));
        if (!alreadyTracked) {
            mergedLoops.push({ id: generateId(), description: nl.description, introduced: chapterIndex });
        }
    }

    // Recent events — keep last 5
    const prevRecent = prev?.recentEvents || [];
    const allRecent = [...prevRecent, ...(output.recentEvents || [])];
    const recentEvents = allRecent.slice(-5);

    // Global summary — replace with the latest
    const globalSummary = output.summary || prev?.globalSummary || '';

    // Accumulate global banned words — merge new overuse into the arc plan's list (cap at 30)
    universe.narrativeMemory = {
        ...prev,
        lastChapterIndex: chapterIndex,
        globalSummary,
        characterStates: Array.from(stateMap.values()),
        openLoops: mergedLoops,
        recentEvents,
        newCodexEntries: output.newCodex || { factions: [], rules: [], timeline: [] },
        lastAuditFlags: output.auditFlags ?? prev?.lastAuditFlags,
        lexicalCooldownGuidance: prev?.lexicalCooldownGuidance,
        lieStates: prev?.lieStates,
        lexicalCooldown: prev?.lexicalCooldown,  // preserved — Director manages expiry each chapter
        stylePatternCooldown: prev?.stylePatternCooldown,
        directorGuidance: prev?.directorGuidance,  // preserved — Director updates it each chapter
    };
};

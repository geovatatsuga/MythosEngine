import { z } from 'zod';
import { createPortraitUrl } from '../../utils/portraits';
import { loadApiKeys } from '../../utils/apiKeys';
import { DEFAULT_AGENTS } from '../../constants';
import type {
  ArbiterIssue,
  Chapter,
  ChapterGenerationParams,
  Character,
  CharacterLieState,
  CharacterState,
  CodexEntry,
  DirectorGuidance,
  GenerationQualityMode,
  LongformBlueprint,
  LongformProgressState,
  NarrativeMemory,
  OpenLoop,
  OpeningStyle,
  StoryProfile,
  Universe,
  WeaverPlan,
} from '../../types';
import {
  DEFAULT_AI_VISIBILITY,
  DEFAULT_TRACKING,
  buildTrackedTerms,
  collectCharacterMentions,
  collectCodexEntryMentions,
  containsTrackedTerm,
  createLayeredTruthBundle,
  createTruthBundle,
  ensureCodexEntryDefaults,
  ensureUniverseDefaults,
  inferRelatedEntityIds,
  inferRuleEntryKind,
  inferTimelineDiscoveryKind,
  inferTimelineEventState,
  inferTimelineImpact,
  inferTimelineScope,
  markTruthForReview,
  markUniverseDirty,
  normalizeAliasList,
  syncUniverseCanon,
  type MentionHit,
} from './canon';
import {
  WEAVER_PLAN_STAGGER_MS,
  CEREBRAS_WEAVER_MODEL,
  buildProfileContext,
  chat,
  chatJson,
  cleanLanguageLeakage,
  detectImageryOveruse,
  emitAgentOutput,
  generateId,
  getPreferredHighCapabilityProvider,
  inferEndingPattern,
  inferOpeningPattern,
  isEconomyMode,
  langMandate,
  langMandateVerbose,
  getBlueprintChapterMeta,
  getRecentChapterEndings,
  getRecentChapterStarts,
  truncateText,
  wait,
} from './llm';
import {
  ZChroniclerOutput,
  ZDirectorGuidance,
  ZSurgicalLectorOutput,
  ZChroniclerLectorOutput,
  ZWeaverPlan,
  DEFAULT_CHRONICLER_LECTOR_FALLBACK
} from './schemas';
import { applyChroniclerSideEffects } from './loreArbiter';
import { getCharacterPrompt } from './prompts';
import {
  buildBardMemoryHints,
  buildCharacterContext,
  buildCompactCharacterList,
  buildMemoryContext,
  buildStoryContext,
  buildUniverseContext,
  countContrastiveNegationPatterns,
  deriveContextEntityIds,
  getAgentPrompt,
  pickOpeningStyle,
  stripLLMPrefixes,
  truncateRepetitionLoops,
} from './context';

interface ChroniclerOutput {
    summary: string;
    characterUpdates: CharacterState[];
    newOpenLoops: Array<{ description: string }>;
    resolvedLoopIds: string[];
    recentEvents: string[];
    newCodex: {
        factions: Array<{ title: string; content: string }>;
        rules: Array<{ title: string; content: string }>;
        timeline: Array<{ title: string; content: string }>;
    };
    auditFlags?: {
        wordOveruse?: string[];
        sceneObjectiveCheck?: string;
        passiveProtagonist?: string;
        rhetoricalPatternOveruse?: string;
        rhetoricalPatternCount?: number;
        imageryOveruse?: string[];
        openingSimilarityToRecentChapters?: 'low' | 'medium' | 'high';
        endingSimilarityToRecentChapters?: 'low' | 'medium' | 'high';
        mustRewrite?: boolean;
    };
}

/**
 * Sanitize raw Chronicler JSON:
 * 1. Strip empty objects from all arrays.
 * 2. Remap rogue codex keys (locations, threats, places) → rules.
 * 3. Ensure required arrays exist.
 */
const sanitizeChroniclerOutput = (raw: any): ChroniclerOutput => {
    const isValidEntry = (e: any) => e && typeof e === 'object' && e.title && e.content;
    const isValidChar = (e: any) => e && typeof e === 'object' && (e.characterId || e.name);
    const isValidLoop = (e: any) => e && typeof e === 'object' && e.description;

    const parseEntry = (e: any) => {
        if (!e) return null;
        if (typeof e === 'string') return { title: e, content: `Nova entrada identificada: ${e}` };
        if (typeof e === 'object' && e.title && e.content) return e;
        if (typeof e === 'object' && e.nome) return { title: e.nome, content: e.descricao || e.description || e.name || '' };
        if (typeof e === 'object' && e.name) return { title: e.name, content: e.description || e.descricao || '' };
        return null;
    };

    // Rogue codex keys that should map to rules
    const rogueRuleKeys = ['locations', 'threats', 'places', 'locais', 'ameacas', 'locações', 'settings', 'setting', 'codexEntries', 'entries', 'institutions', 'instituicoes', 'instituições', 'organizations', 'organizacoes', 'organizações'];

    const rawCodex: Record<string, any> = raw?.newCodex || {};
    const extraRules: Array<{ title: string; content: string }> = [];
    for (const key of rogueRuleKeys) {
        const arr = rawCodex[key];
        if (Array.isArray(arr)) {
            const parsed = arr.map(parseEntry).filter(isValidEntry);
            extraRules.push(...parsed);
        }
    }

    // Normalize factions: strings like "Liga dos Revolucionários" → {title, content}
    const normalizeFaction = (f: any) => {
        if (!f) return null;
        if (typeof f === 'string' && f.trim()) return { title: f.trim(), content: `Facção mencionada na narrativa.` };
        return parseEntry(f);
    };

    return {
        summary: raw?.summary || '',
        characterUpdates: (raw?.characterUpdates || []).filter(isValidChar),
        newOpenLoops: (raw?.newOpenLoops || []).filter(isValidLoop),
        resolvedLoopIds: Array.isArray(raw?.resolvedLoopIds) ? raw.resolvedLoopIds.filter((id: any) => typeof id === 'string' && id.length > 0) : [],
        recentEvents: Array.isArray(raw?.recentEvents) ? raw.recentEvents.filter((e: any) => typeof e === 'string') : [],
        newCodex: {
            factions: [...(rawCodex.factions || []).map(normalizeFaction).filter(isValidEntry)],
            rules: [...(rawCodex.rules || []).map(parseEntry).filter(isValidEntry), ...extraRules],
            timeline: [...(rawCodex.timeline || []).map(parseEntry).filter(isValidEntry)],
        },
        auditFlags: (raw?.auditFlags && typeof raw.auditFlags === 'object' && !Array.isArray(raw.auditFlags))
            ? raw.auditFlags
            : undefined,
    };
};

interface ThreePassResult {
    chapter: Chapter;
    chroniclerOutput: ChroniclerOutput | null;
}

type ChapterRuntimePhase = 'weaver' | 'bard' | 'chronicler';

interface SurgicalLectorOutput {
    replacements: Array<{ find: string; replaceWith: string }>;
    wordOveruse: string[];
    passiveProtagonist: 'sim' | 'não';
    sceneObjectiveCheck: 'ok' | 'complicado' | 'falhou';
    rhetoricalPatternOveruse?: string;
    rhetoricalPatternCount?: number;
    imageryOveruse?: string[];
    openingSimilarityToRecentChapters?: 'low' | 'medium' | 'high';
    endingSimilarityToRecentChapters?: 'low' | 'medium' | 'high';
    severity?: 'low' | 'medium' | 'high';
    mustRewrite?: boolean;
}

const getDynamicFallbackPlan = (
    protagonistName: string,
    shortObjective: string,
    settingName: string,
    primaryFaction: string,
    opposingFaction: string,
    chapterNum: number,
    lang: 'pt' | 'en'
) => {
    const isEn = lang === 'en';
    const index = (chapterNum - 1) % 3;

    if (isEn) {
        const templates = [
            {
                chapterTitle: `Chapter ${chapterNum}: Clues in the Mist`,
                scenes: [
                    { beat: `${protagonistName} finds an unusual clue related to ${shortObjective} in ${settingName}.`, characters: [protagonistName], tension: 'rising' },
                    { beat: `${protagonistName} investigates the area and discovers that ${primaryFaction} is trying to cover it up.`, characters: [protagonistName], tension: 'rising' },
                    { beat: `A mysterious informant warns ${protagonistName} of an imminent ambush.`, characters: [protagonistName], tension: 'peak' },
                    { beat: `${protagonistName} deciphers the clue but attracts unwanted attention from ${opposingFaction}.`, characters: [protagonistName], tension: 'peak' },
                    { beat: `The discovery leaves ${protagonistName} with more questions than answers for the next chapter.`, characters: [protagonistName], tension: 'rising' },
                ],
                chapterSummary: `${protagonistName} investigates a strange lead concerning ${shortObjective} in ${settingName}, discovering efforts by ${primaryFaction} to keep it hidden, and encounters a warning that escalates the conflict.`,
                endHook: `With ${opposingFaction} closing in, ${protagonistName} must decode the final part of the secret before time runs out.`,
            },
            {
                chapterTitle: `Chapter ${chapterNum}: The Narrow Path`,
                scenes: [
                    { beat: `${protagonistName} is forced to flee a patrol of ${primaryFaction} through ${settingName}.`, characters: [protagonistName], tension: 'rising' },
                    { beat: `During the escape, ${protagonistName} recovers crucial information linked to ${shortObjective}.`, characters: [protagonistName], tension: 'rising' },
                    { beat: `The danger rises when a representative of ${opposingFaction} blocks the only exit.`, characters: [protagonistName], tension: 'peak' },
                    { beat: `${protagonistName} makes a risky choice to escape, sacrificing an important resource.`, characters: [protagonistName], tension: 'peak' },
                    { beat: `The escape leaves ${protagonistName} injured and in a vulnerable position for the next chapter.`, characters: [protagonistName], tension: 'rising' },
                ],
                chapterSummary: `${protagonistName} flees a pursuit by ${primaryFaction} in ${settingName}, barely salvaging info on ${shortObjective} but losing key support in the process.`,
                endHook: `Injured and cornered, ${protagonistName} must find shelter before ${primaryFaction} sweeps the district.`,
            },
            {
                chapterTitle: `Chapter ${chapterNum}: Obvious Contradiction`,
                scenes: [
                    { beat: `${protagonistName} confronts a member of ${primaryFaction} in ${settingName} seeking answers about ${shortObjective}.`, characters: [protagonistName], tension: 'rising' },
                    { beat: `${protagonistName} exposes an obvious contradiction in the stance of ${primaryFaction}.`, characters: [protagonistName], tension: 'rising' },
                    { beat: `${opposingFaction} intervenes in the confrontation, escalating public tension.`, characters: [protagonistName], tension: 'peak' },
                    { beat: `${protagonistName} uses the distraction to turn the situation to their advantage.`, characters: [protagonistName], tension: 'peak' },
                    { beat: `The confrontation ends inconclusively, forcing ${protagonistName} to retreat in haste.`, characters: [protagonistName], tension: 'rising' },
                ],
                chapterSummary: `${protagonistName} attempts to corner ${primaryFaction} with proof of their contradiction, but the arrival of ${opposingFaction} turns the square into a dangerous confrontation.`,
                endHook: `The public split between ${primaryFaction} and ${opposingFaction} leaves ${protagonistName} with a temporary advantage, but also a target on their back.`,
            }
        ];
        return templates[index];
    } else {
        const templates = [
            {
                chapterTitle: `Capítulo ${chapterNum}: Rastros na Bruma`,
                scenes: [
                    { beat: `${protagonistName} encontra uma pista incomum relacionada a ${shortObjective} em ${settingName}.`, characters: [protagonistName], tension: 'rising' },
                    { beat: `${protagonistName} investiga o local e descobre que ${primaryFaction} está tentando ocultar o ocorrido.`, characters: [protagonistName], tension: 'rising' },
                    { beat: `Um informante misterioso avisa ${protagonistName} sobre uma emboscada iminente.`, characters: [protagonistName], tension: 'peak' },
                    { beat: `${protagonistName} consegue decifrar a pista, mas acaba atraindo a atenção indesejada de ${opposingFaction}.`, characters: [protagonistName], tension: 'peak' },
                    { beat: `A descoberta deixa ${protagonistName} com mais perguntas do que respostas para o próximo capítulo.`, characters: [protagonistName], tension: 'rising' },
                ],
                chapterSummary: `${protagonistName} investiga um rastro misterioso ligado a ${shortObjective} em ${settingName}, revelando que ${primaryFaction} tenta suprimir a verdade, enquanto uma ameaça de emboscada força decisões rápidas.`,
                endHook: `Com ${opposingFaction} rondando os arredores, ${protagonistName} precisa agir antes que o silêncio seja imposto à força.`,
            },
            {
                chapterTitle: `Capítulo ${chapterNum}: O Caminho Estreito`,
                scenes: [
                    { beat: `${protagonistName} é forçado a fugir de um patrulhamento de ${primaryFaction} através de ${settingName}.`, characters: [protagonistName], tension: 'rising' },
                    { beat: `Durante a fuga, ${protagonistName} recupera uma informação crucial ligada a ${shortObjective}.`, characters: [protagonistName], tension: 'rising' },
                    { beat: `O perigo aumenta quando um representante de ${opposingFaction} bloqueia a única saída.`, characters: [protagonistName], tension: 'peak' },
                    { beat: `${protagonistName} faz uma escolha arriscada para escapar, sacrificando um recurso importante.`, characters: [protagonistName], tension: 'peak' },
                    { beat: `A fuga deixa ${protagonistName} em uma posição vulnerável para o próximo capítulo.`, characters: [protagonistName], tension: 'rising' },
                ],
                chapterSummary: `${protagonistName} foge de uma patrulha ostensiva de ${primaryFaction} em ${settingName}, recuperando dados sobre ${shortObjective} sob fogo cruzado de ${opposingFaction}.`,
                endHook: `Sem recursos e isolado, ${protagonistName} precisa encontrar abrigo antes que a maré suba.`,
            },
            {
                chapterTitle: `Capítulo ${chapterNum}: Contradição Aberta`,
                scenes: [
                    { beat: `${protagonistName} confronta um membro de ${primaryFaction} em ${settingName} buscando respostas sobre ${shortObjective}.`, characters: [protagonistName], tension: 'rising' },
                    { beat: `${protagonistName} expõe uma contradição óbvia na postura de ${primaryFaction}.`, characters: [protagonistName], tension: 'rising' },
                    { beat: `${opposingFaction} intervém no confronto, escalando a tensão pública.`, characters: [protagonistName], tension: 'peak' },
                    { beat: `${protagonistName} usa a distração para virar o jogo a seu favor.`, characters: [protagonistName], tension: 'peak' },
                    { beat: `O confronto termina de forma inconclusiva, forçando ${protagonistName} a recuar com pressa.`, characters: [protagonistName], tension: 'rising' },
                ],
                chapterSummary: `${protagonistName} confronta ${primaryFaction} buscando ligar suas ações a ${shortObjective}, mas a súbita intromissão de ${opposingFaction} transforma a conversa em um impasse público.`,
                endHook: `A fenda entre ${primaryFaction} e ${opposingFaction} deu a ${protagonistName} um momento para respirar, mas a cidade agora vigia seus passos mais de perto.`,
            }
        ];
        return templates[index];
    }
};

export const generateChapterThreePass = async (
    universe: Universe,
    params: ChapterGenerationParams,
    onPhaseChange?: (phase: ChapterRuntimePhase) => void,
): Promise<ThreePassResult> => {
    const compactMode = isEconomyMode(params.qualityMode);
    const memoryCtx = buildMemoryContext(universe, params.chapterIndex, compactMode);
    const relatedEntityIds = deriveContextEntityIds(universe, params.activeCharacterIds);
    const worldContext = buildUniverseContext(universe, compactMode ? { compact: true, maxFactions: 2, maxRules: 4, maxTimeline: 3, relatedEntityIds } : { relatedEntityIds });
    const characterContext = buildCharacterContext(universe, params.activeCharacterIds, compactMode);
    const profileCtx = buildProfileContext(universe.storyProfile, compactMode);
    const langMandateText = langMandate(params.lang ?? universe.lang ?? 'pt');

    // ── Pass 1: Weaver (planner) — skipped for genesis (fixed plot), runs for normal chapters ──
    let plan: {
        chapterTitle?: string;
        scenes?: Array<{ beat: string; characters: string[]; tension: string }>;
        chapterSummary?: string;
        endHook?: string;
    };

    if (params.skipWeaver && params.prebuiltPlan) {
        plan = params.prebuiltPlan;
        emitAgentOutput({ agent: 'weaver', label: 'Weaver · Planner', status: 'done', summary: `${plan.chapterTitle} (${plan.scenes?.length ?? 0} cenas fixas)`, detail: JSON.stringify(plan, null, 2) });
    } else {
        onPhaseChange?.('weaver');
        emitAgentOutput({ agent: 'weaver', label: 'Weaver · Planner', status: 'thinking' });
        const weaverPrompt = getAgentPrompt(universe, 'weaver', compactMode);
        const weaverLangLine = params.lang === 'en' ? 'Write ALL text in English only.' : 'Escreva TODO o texto em PORTUGUÊS BRASILEIRO. Beats, títulos, tudo em português. Proibido usar inglês.';

        // Derive plotDirection from open loops when AutoGen passes empty strings
        const derivedPlotDirection = params.plotDirection?.trim()
            ? params.plotDirection
            : (() => {
                const openLoops = universe.narrativeMemory?.openLoops?.filter(l => l.resolved === undefined) ?? [];
                if (openLoops.length > 0) {
                    return `[AUTO] Escalate these unresolved threads: ${openLoops.slice(0, 3).map(l => l.description).join(' / ')}. Pick the most urgent, push it forward, and introduce a new complication.`;
                }
                return `[AUTO] Continue from where the story left off. Escalate the central conflict. The chapter must meaningfully advance the plot — no repetition of previous arcs.`;
        })();
        const derivedTitle = params.title?.trim() || '';
        const protagonistName = universe.characters[0]?.name || (params.lang === 'en' ? 'the protagonist' : 'a protagonista');
        const chapterObjective = params.milestoneFocus || derivedPlotDirection;
        const shortObjective = truncateText(chapterObjective.replace(/^(Mostre|Force|Torne|Exponha|Empurre|Revelar|Aumente|Destrua)\s+/i, ''), 180);
        const primaryFaction = universe.codex.factions[0]?.title || 'a facção dominante';
        const opposingFaction = universe.codex.factions[1]?.title || 'a facção rival';
        const settingName = universe.codex.rules.find(rule => rule.title === 'Initial Setting')?.content || universe.name;
        const fallbackTitle = derivedTitle || (params.lang === 'en' ? `Chapter ${(params.chapterIndex ?? 0) + 1}` : `Capítulo ${(params.chapterIndex ?? 0) + 1}`);
        const chapterNum = (params.chapterIndex ?? 0) + 1;
        const fallbackPlan = getDynamicFallbackPlan(
            protagonistName,
            shortObjective,
            settingName,
            primaryFaction,
            opposingFaction,
            chapterNum,
            params.lang ?? universe.lang ?? 'pt'
        );
        const densityInstruction = params.density === 'arc'
            ? `DENSITY MODE: ARC (time-skip).
- Plan 1 scene only. It is a summary of a passage of time (days, weeks, or travel).
- The single beat must describe: what changed, where the protagonist ended up, and one emotional consequence.
- The Bard will write this as a compact arc prose, NOT a full dramatized scene.`
            : params.density === 'scene'
            ? `DENSITY MODE: SCENE (micro-focus).
- Plan 1 to 3 scenes only. High detail, single location or single confrontation.
- Each beat is an intimate, high-stakes moment. No overarching plot moves.`
            : `DENSITY MODE: CHAPTER (default).
- You MUST plan EXACTLY 5 to 7 scenes. Never fewer than 5. This is non-negotiable.
- If you return fewer than 5 scenes, your output is invalid and will be rejected.`;
        const longformWeaverMeta = params.longformMode
            ? `
LONGFORM STRUCTURE:
- This chapter belongs to ACT ${params.actIndex ?? '?'} of a longform work.
- Structural function: ${params.chapterFunction ?? 'complication'}
- Milestone pressure: ${params.milestoneFocus || 'advance the work toward its next irreversible turn'}
- By the end of the chapter, something must clearly change in the protagonist, conflict, or world state.`
            : '';

    plan = await chatJson<{
        chapterTitle?: string;
        scenes?: Array<{ beat: string; characters: string[]; tension: string }>;
        chapterSummary?: string;
        endHook?: string;
    }>({
        system: `${weaverPrompt}

${weaverLangLine}

You are planning the structure of a single chapter.
${longformWeaverMeta}
CRITICAL CONTINUITY RULES:
- The chapter MUST directly continue from where the previous chapter ended.
- If there is a cliffhanger or open plot thread, it MUST be addressed or actively developed.
- The POV character must remain consistent with the established protagonist unless the plot explicitly requires a change.
- Do NOT reset to a new status quo — the previous chapter's consequences carry forward.
- Do NOT plan a beat that repeats an action from the previous chapter (e.g., "character runs", "character escapes" again).

SCENE COUNT — MANDATORY:
${densityInstruction}

STATE-CHANGE RULE (Every scene must advance the plot):
- Each scene MUST end with a PHYSICAL STATE CHANGE: new location, item gained/lost, injury, new ally/enemy, information discovered.
- If the characters are in the same place, same condition, with the same knowledge at the end of a scene as at the beginning, the scene is INVALID — rewrite it.
- FORBIDDEN: scenes where characters only "discuss what to do" or "reflect on events". Characters must ACT while they talk.
- Use THEREFORE/BUT causality: each beat connects to the next via consequence or complication. Never coincidence.
- FORBIDDEN BEAT SHAPES: "show routine", "memory of the ghost", "obstacle exposes the lie", "inciting incident erupts", "irreversible decision" as abstract labels.
- Instead, beats must name the concrete event itself: object, attack, revelation, pursuit, exchange, wound, intrusion, theft, argument, omen, discovery.
- Every beat must feel unique to THIS world and THIS chapter. If the beat could fit any fantasy story, it is too generic.
- Across the full plan, vary beat temperature: not every scene should peak. Mix pressure, investigation, movement, reversal, and fallout.

Output a structured plan — do NOT write prose.
CONCISION MANDATE: Each "beat" must be ONE specific sentence (10-25 words) naming WHO does WHAT WHERE. Not vague labels.`,
        user: `
        ${langMandateText}
        ${profileCtx}
        ${worldContext}
        ${memoryCtx}
        ${(() => {
            const dir = universe.narrativeMemory?.directorGuidance;
            if (!dir) return '';
            return `
=== DIRECTOR GUIDANCE (GM mandates — honour the pressure, not the prescription) ===
Narrative Pressure: ${dir.narrativePressure}
Thematic Constraint: ${dir.thematicConstraint}
Character Focus: ${dir.characterFocus}
Faction Pressure: ${dir.factionPressure}
Loop Priority: ${dir.loopPriority}
===`;
        })()}

        === ASSIGNMENT ===
        Title/Idea: "${derivedTitle}"
        Plot Direction: "${derivedPlotDirection}"
        Tone: ${params.tone}
        Focus: ${params.focus}

        ACTIVE CHARACTERS:
        ${buildCompactCharacterList(universe)}

        Return only valid JSON:
        {
          "chapterTitle": "Title for this chapter",
          "scenes": [
            { "beat": "What happens", "characters": ["Character Name"], "tension": "rising/peak/falling" }
          ],
          "chapterSummary": "One paragraph summary of the whole chapter",
          "endHook": "The cliffhanger or question that pulls the reader to the next chapter"
        }
        `,
        fallback: fallbackPlan,
        schema: ZWeaverPlan,
        temperature: 0.5,
        label: 'Weaver · Planner',
        maxTokens: compactMode ? 1800 : 2000,
        provider: getPreferredHighCapabilityProvider(),
    });

        // Sanitize chapter title — strip garbled Unicode control chars
        plan.chapterTitle = typeof plan.chapterTitle === 'string'
            ? plan.chapterTitle.replace(/[\x00-\x1F\x7F-\x9F]/g, '').trim()
            : '';
        plan.chapterSummary = typeof plan.chapterSummary === 'string' ? plan.chapterSummary.trim() : '';
        plan.endHook = typeof plan.endHook === 'string' ? plan.endHook.trim() : '';
        // Sanitize all beat strings — strip control chars that corrupt text (e.g. \u0018 → "Cap82culo")
        plan.scenes = Array.isArray(plan.scenes)
            ? plan.scenes
                .filter(s => s && typeof s.beat === 'string' && s.beat.trim().length > 0)
                .map(s => ({
                    beat: s.beat.replace(/[\x00-\x1F\x7F-\x9F]/g, '').trim(),
                    characters: Array.isArray(s.characters) ? s.characters.filter((name): name is string => typeof name === 'string' && name.trim().length > 0) : [],
                    tension: typeof s.tension === 'string' && s.tension.trim().length > 0 ? s.tension.trim() : 'rising',
                }))
            : [];

        // Enforce maximum 7 scenes — trim overflow that tends to compress Bard pacing.
        if (plan.scenes.length > 7 && params.density !== 'scene' && params.density !== 'arc') {
            plan.scenes = plan.scenes.slice(0, 7);
        }

        // Enforce minimum 5 scenes — only in full chapter mode
        if (plan.scenes.length < 5 && params.density !== 'scene' && params.density !== 'arc') {
            const existing = plan.scenes;
            const protagonist = universe.characters[0]?.name || 'Protagonista';
            const fillers = params.lang === 'en' ? [
                { beat: `${protagonist} faces an unexpected obstacle that forces a change of plan.`, characters: [protagonist], tension: 'rising' },
                { beat: `A new character or threat appears, complicating the situation.`, characters: [protagonist], tension: 'peak' },
                { beat: `${protagonist} makes a desperate move that changes their physical position or resources.`, characters: [protagonist], tension: 'rising' },
                { beat: `The consequences of the previous action create an immediate new problem.`, characters: [protagonist], tension: 'peak' },
                { beat: `${protagonist} is forced into a decision that commits them to a new path.`, characters: [protagonist], tension: 'peak' },
            ] : [
                { beat: `${protagonist} enfrenta um obstáculo inesperado que force uma mudança de plano.`, characters: [protagonist], tension: 'rising' },
                { beat: `Um novo personagem ou ameaça surge, complicando a situação.`, characters: [protagonist], tension: 'peak' },
                { beat: `${protagonist} faz um movimento desesperado que altera sua posição ou recursos.`, characters: [protagonist], tension: 'rising' },
                { beat: `As consequências da ação anterior criam um novo problema imediato.`, characters: [protagonist], tension: 'peak' },
                { beat: `${protagonist} é forçado a uma decisão que o compromete com um novo caminho.`, characters: [protagonist], tension: 'peak' },
            ];
            while (existing.length < 5) {
                existing.push(fillers[existing.length % fillers.length]);
            }
            plan.scenes = existing;
        }

        if (!plan.chapterTitle) {
            const chapterNum = (params.chapterIndex ?? 0) + 1;
            plan.chapterTitle = params.lang === 'en' ? `Chapter ${chapterNum}` : `Capítulo ${chapterNum}`;
        }
        if (!plan.chapterSummary) {
            plan.chapterSummary = plan.scenes.length > 0
                ? `${plan.scenes.map(scene => scene.beat).slice(0, 3).join(' ')} O capítulo termina com uma consequência nova que empurra a história adiante.`
                : fallbackPlan.chapterSummary;
        }
        if (!plan.endHook) {
            plan.endHook = plan.scenes.length > 0
                ? plan.scenes[plan.scenes.length - 1].beat
                : fallbackPlan.endHook;
        }
        emitAgentOutput({ agent: 'weaver', label: 'Weaver · Planner', status: 'done', summary: `${plan.chapterTitle} (${plan.scenes?.length ?? 0} cenas)`, detail: JSON.stringify(plan, null, 2) });
    } // end else (weaver LLM call)

    // ── Pass 2: Bard (writer) — temp 0.88, FREE prose (no JSON) ──
    onPhaseChange?.('bard');
    emitAgentOutput({ agent: 'bard', label: 'Bard · Escrita', status: 'thinking' });
    const bardPrompt = getAgentPrompt(universe, 'bard', compactMode);
    const opening = pickOpeningStyle(universe);

    const scenesPlan = plan.scenes && plan.scenes.length > 0
        ? plan.scenes.map((s, i) => {
            const tension = typeof s.tension === 'string' && s.tension.length > 0 ? s.tension[0] : 'r';
            const characters = Array.isArray(s.characters) ? s.characters.join('/') : '';
            return `B${i + 1}[${tension}]: ${s.beat} · ${characters}`;
        }).join('\n')
        : `- ${params.plotDirection || ''}`;

    // ── Arc mode: time-skip prose, compact, no full dramatization ──
    // Arc prose bypasses the full Bard pipeline and Lector — runs Chronicler directly.
    let arcModeProse: string | null = null;
    if (params.density === 'arc') {
        const arcLang = params.lang === 'en'
            ? 'Write in English only.'
            : 'Escreva em PORTUGUÊS BRASILEIRO apenas.';
        const arcUser = `${arcLang}
${buildBardMemoryHints(universe, params.chapterIndex, true)}

ARC PASSAGE — TIME SKIP
Beats to compress: ${scenesPlan}
Chapter summary: ${plan.chapterSummary || params.plotDirection}

Write a single flowing arc passage (180–350 words). Rules:
- Show the passage of time and distance through physical details and brief images, not scene dramatization.
- Include one moment of emotional consequence for the protagonist.
- End with the protagonist arriving at or facing the next situation — a clear landing point.
- No dialogue unless absolutely essential. No scene headers. Pure prose.
- FORBIDDEN: starting with the protagonist's name as subject of the first sentence.`;

        arcModeProse = await chat({
            system: bardPrompt,
            user: arcUser,
            json: false,
            temperature: 0.8,
            maxTokens: compactMode ? 900 : 1400,
            label: 'Bard · Arc',
            provider: getPreferredHighCapabilityProvider(),
        });
        arcModeProse = stripLLMPrefixes(arcModeProse);
        arcModeProse = cleanLanguageLeakage(arcModeProse, params.lang ?? universe.lang ?? 'pt');
        emitAgentOutput({ agent: 'bard', label: 'Bard · Escrita', status: 'done', summary: `Arc: ${arcModeProse.length} chars`, detail: arcModeProse.slice(0, 200) + '…' });
    }

    const pov = universe.storyProfile?.pov;
    const povInstruction = pov === 'primeira_pessoa'
        ? `\n=== POINT OF VIEW — MANDATORY ===\nWrite in FIRST PERSON (eu/I) throughout. Every sentence is filtered through the protagonist's "I". Use "eu vi", "eu senti" — but then immediately replace perception filters: instead of "Eu ouvi os gritos" → "Os gritos chegaram antes de eu entender de onde vinham." Never use "ele/ela" for the protagonist.\n`
        : pov === 'terceiro_onisciente'
        ? `\n=== POINT OF VIEW — MANDATORY ===\nWrite in THIRD PERSON OMNISCIENT. The narrator can access any character's thoughts, including side characters. Use this to build dramatic irony — let the reader know things the protagonist doesn't.\n`
        : `\n=== POINT OF VIEW — MANDATORY ===\nWrite in THIRD PERSON LIMITED. Follow one character's perspective at a time. Access their thoughts but not others'. Use "ele/ela pensou", deep interior reaction, physical sensation — all filtered through one POV character per scene.\n`;

    // ── Bard: chapter-sensitive opening rules ──
    const chapterNum = (params.chapterIndex ?? universe.chapters.length) + 1;
    const protagonist = universe.characters[0];
    const protagonistFullName = protagonist?.name || 'the protagonist';
    const protagonistFirstName = protagonistFullName.split(' ')[0];
    const protagonistFaction = protagonist?.faction ? `the ${protagonist.faction}` : '';
    const protagonistRole = protagonist?.bio?.match(/(\w+ spy|\w+ warrior|\w+ rebel|\w+ mage|\w+ knight|\w+ hunter|\w+ ranger|\w+ thief|\w+ assassin)/i)?.[0] || protagonist?.role || 'the protagonist';
    const knownLocations = universe.codex.rules.map(r => r.title).slice(0, 6).join(', ');

    const groundingMandate = chapterNum === 1
        ? `=== OPENING MANDATE ===
- Anchor the reader immediately: protagonist + specific named location + physical action in the first sentence.
- The protagonist must be the grammatical subject of the first sentence.
- FORBIDDEN openings: abstract reflections, philosophical statements, time metaphors, city-first descriptions.
- Every scene must name at least one location. Vague spaces ("the darkness", "somewhere") are forbidden.
- Named characters, places, and factions MUST appear by name in the prose.`
        : `=== OPENING MANDATE (CONTINUATION — Chapter ${chapterNum}) ===
- CRITICAL: Story is already in progress. Do NOT re-introduce protagonist or world.
- FORBIDDEN first sentence patterns (any = automatic failure):
  • "${protagonistFullName} [movement verb] through [place]" — this exact pattern opened EVERY previous chapter. BREAK IT.
  • Any sentence starting with "${protagonistFullName}" followed by a movement verb (ran, sprinted, walked, swam, pushed, moved).
  • Describing the city, ocean, or setting as if the reader sees it for the first time.
  • Any sentence that could logically open Chapter 1.
- REQUIRED: Begin with PRONOUN ("He"/"She"), short name "${protagonistFirstName}", a raw PHYSICAL SENSATION, a piece of dialogue, or an object/sound.
- Continue from the EXACT MOMENT in the narrative memory. No time jumps, no resets.
${knownLocations ? `- ESTABLISHED LOCATIONS (familiar — describe from fresh angles, don't re-introduce): ${knownLocations}` : ''}`;

    const nameVariationMandate = chapterNum === 1
        ? `
=== NAME VARIATION — NON-NEGOTIABLE ===
- Full name "${protagonistFullName}" may appear AT MOST TWICE in this entire chapter.
- After the first mention, rotate: "${protagonistFirstName}" (short form), a role descriptor (their function in the scene — "o engenheiro", "o fugitivo", "o arquiteto"), pronouns, or implied subject (omit it: "Caminhou" instead of "Ele caminhou").
- NEVER start two consecutive paragraphs with the same name or reference form.`
        : `
=== NAME VARIATION — NON-NEGOTIABLE ===
- Full name "${protagonistFullName}" may appear AT MOST TWICE in this entire chapter.
- Rotate naturally: "${protagonistFirstName}" (short), role descriptor (what they ARE in this moment — "o engenheiro", "o exilado", "o arquiteto"), "${protagonistFaction}" (faction), pronouns, implied subject.
- NEVER start two consecutive paragraphs with the same name or reference form.
- Apply the same rule to all recurring characters — no back-to-back identical references.`;

    // Build sceneObjectiveCheck + passiveProtagonist escalation injection
    const lastAuditCheck = universe.narrativeMemory?.lastAuditFlags?.sceneObjectiveCheck;
    const lastAuditPassive = universe.narrativeMemory?.lastAuditFlags?.passiveProtagonist;
    const stagnationWarning = (lastAuditCheck === 'complicado' || lastAuditCheck === 'falhou')
        ? `\n⚠️ PREVIOUS CHAPTER STAGNATED (sceneObjectiveCheck: ${lastAuditCheck}). CORRECTIVE MANDATE: Every single paragraph must show the protagonist moving, grabbing, deciding, fighting, escaping, or confronting something. Passive observation, standing still, or "waiting to see what happens" is FORBIDDEN. If a paragraph does not advance the protagonist's physical or emotional position, DELETE IT and write one that does.\n`
        : (lastAuditPassive === 'sim')
        ? `\n⚠️ PASSIVE PROTAGONIST DETECTED IN PREVIOUS CHAPTER. CORRECTIVE MANDATE: The protagonist MUST be the grammatical subject of every action sentence. Other characters may act, but the protagonist must ACT in response — not observe, not follow, not wait. Every paragraph must end with the protagonist having done something physical or made a decision. Observational sentences like "eu vi", "eu senti que ele foi" are FORBIDDEN unless immediately followed by a protagonist action.\n`
        : '';
    const sceneCount = Math.max(plan.scenes?.length || 5, 1);
    const targetMinChars = compactMode
        ? Math.min(5600, Math.max(3200, sceneCount * 560))
        : Math.min(7600, Math.max(4200, sceneCount * 700));
    const hardMinChars = params.longformMode
        ? 4200
        : Math.min(targetMinChars, compactMode ? 3200 : 4200);
    const bardRetryDelayMs = Number(process.env.BARD_RETRY_DELAY_MS || 1200);

    const protagonistName = universe.characters[0]?.name || 'the protagonist';
    const bardPassiveNote = lastAuditPassive === 'sim'
        ? `\n=== ACTIVE PROTAGONIST MANDATE ===\n- POV ANCHOR: "${protagonistName}" is the grammatical subject of every action. Other characters act — but ${protagonistName} RESPONDS with a physical action.\n- FORBIDDEN: paragraphs where ${protagonistName} only watches, follows, or waits without acting.\n- Every paragraph must end with ${protagonistName} having done something or decided something.\n`
        : '';
    const recentStarts = getRecentChapterStarts(universe);
    const recentEndings = getRecentChapterEndings(universe);
    const directorStyle = universe.narrativeMemory?.directorGuidance;
    const densityInstruction = directorStyle?.densityTarget === 'lean'
        ? 'PROSE DENSITY TARGET: LEAN. Cut ornament aggressively. Favor direct physical progression, cleaner syntax, and fewer metaphoric layers.'
        : directorStyle?.densityTarget === 'lush'
        ? 'PROSE DENSITY TARGET: LUSH. Rich texture is allowed, but vary sentence shape and avoid repeating the same rhetoric or image family.'
        : 'PROSE DENSITY TARGET: BALANCED. Alternate clean forward motion with selected moments of richer language.';
    const directorStyleMandate = `
=== STYLE VARIATION MANDATE ===
- This chapter must sound different from the previous two in opening shape, dominant image family, and ending mechanism.
- Recent opening lines to avoid echoing:
${recentStarts.length ? recentStarts.map(line => `  • ${truncateText(line, 140)}`).join('\n') : '  • none'}
- Recent ending lines to avoid echoing:
${recentEndings.length ? recentEndings.map(line => `  • ${truncateText(line, 140)}`).join('\n') : '  • none'}
- ${directorStyle?.openingConstraint || 'Do not default to a dense sensory opening.'}
- ${directorStyle?.closingConstraint || 'Do not default to a rhetorical identity question at the end.'}
- Rhetorical bans: ${(directorStyle?.rhetoricalBans?.join(', ')) || 'avoid corrective negation and abstract sentence self-correction'}
- Imagery on cooldown: ${(directorStyle?.imageryCooldown?.join(', ')) || 'none'}
- ${densityInstruction}
`;

    const bardInput = `
${langMandateText}
${profileCtx}
${worldContext}
${characterContext}
${buildBardMemoryHints(universe, params.chapterIndex, compactMode)}
${stagnationWarning}${bardPassiveNote}
${params.longformMode ? `=== LONGFORM STRUCTURE ===
This is chapter ${(params.chapterIndex ?? universe.chapters.length) + 1} of ${params.targetChapterCount ?? universe.longformBlueprint?.targetChapters ?? 18}.
Act: ${params.actIndex ?? universe.longformProgress?.currentAct ?? '?'}
Chapter function: ${params.chapterFunction ?? universe.longformProgress?.currentFunction ?? 'complication'}
Required change by the end: ${params.milestoneFocus || 'advance the work toward its next irreversible turn'}
The chapter must feel like a structural step inside a larger novel, not an isolated episode.
` : ''}
=== CHAPTER PLAN (from the Weaver - follow this structure) ===
Title: ${plan.chapterTitle || params.title}
Narrative beats to cover (in order):
${scenesPlan}
End Hook: ${plan.endHook || 'Leave the reader wanting more.'}
Summary: ${plan.chapterSummary || params.plotDirection}

=== OPENING STYLE (mandatory for the first paragraph) ===
${opening.instruction}
${povInstruction}

${groundingMandate}
${nameVariationMandate}
${directorStyleMandate}

=== CONTINUITY — FORBIDDEN REPEATS ===
- Do NOT reuse any sensory prop or imagery from the PREVIOUS chapter. If luminescent fish, a wall, a smell, or a texture appeared last time — find something else.
- Locations already introduced are familiar to the characters — no one "discovers" a place they've already been.
- If a relationship is established, interactions must reflect that history — never reset to strangers.

=== OVERUSED EXPRESSIONS — ROTATE, NEVER REPEAT ===
- These are worn-out phrases. You may use one if truly unavoidable — but NEVER repeat the same expression (or anything semantically identical) twice in this chapter. When tempted, find a CONCRETE INVOLUNTARY PHYSICAL REACTION instead.
- WORN (EN): "shattering glass", "feral smile", "this would change everything", "little did I/he know", "a testament to", "a symphony of", "the weight of destiny", "time seemed to stop", "the air was thick with", "a shiver ran down my/his spine", "the words hung in the air", "a spark of recognition", "for now", "and with that"
- WORN (PT): "sentiu um arrepio na espinha", "o coração disparou", "olhos penetrantes", "sentiu um calafrio", "o silêncio era ensurdecedor", "o ar estava pesado", "o tempo pareceu parar", "as palavras pairaram no ar", "um nó na garganta", "estava com o coração na boca", "a respiração presa na garganta", "mãos sudorentas", "olhos marejaram"
- REPETITION RULE: any non-trivial word (not articles, prepositions) that appears 5+ times in the chapter is a failure. Vary deliberately.
- ALTERNATIVE: "o coração disparou" → what does the body actually do? Jaw locks. Weight shifts forward. Breath stalls high in the chest. Be specific.

=== SHOW, DON'T TELL — MANDATORY ===
- FORBIDDEN: naming emotions directly. "Estava nervoso", "sentiu medo", "ficou aliviado", "ela estava furiosa" — these are TELLING. Show the physical manifestation.
- TECHNIQUE: find the body part or involuntary reaction that betrays the emotion.
  • Nervous → "As mãos foram para a bancada antes de ele perceber que precisava de apoio."
  • Fear → "O estômago subiu — ele já conhecia aquele cheiro."
  • Relief → "O ombro cedeu. O sorriso veio depois, torto."
  • Rage → "Ela não respondeu. Dobrou o papel uma vez, duas vezes, até ele não ter mais forma."
- ADVERBS: cut -mente adverbs wherever a stronger verb exists. "Correu rapidamente" → "disparou". "Disse calmamente" → show the calm in the body.
- Rule: if you write an abstract emotion word, follow it with its physical anchor in the same sentence or cut it.

=== SENTENCE RHYTHM — MANDATORY ===
- Alternate short and long sentences. NEVER three sentences of similar length in a row.
- SHORT (3–8 words): impact, revelation, the beat right after action. Punch.
- LONG (15–35 words, subordinate clauses): environment, interiority, consequence. Immersion.
- Example: "A porta cedeu. O cheiro de enxofre que veio com ela era antigo demais para ser descuido — alguém havia preparado aquela sala antes de ${protagonistFirstName} sequer saber que viria."
- Action sequences: bias short. Reflective or environmental passages: bias long. Never monotone.
- TEMPERATURE RULE: not every sentence should sound monumental. Most sentences should carry story clearly; only a few should try to be unforgettable.
- After any high-intensity image or gothic line, ground the next beat in plain physical reality: movement, object, breath, wound, sound, distance, weight.
- If three consecutive sentences all sound aphoristic, solemn, or "trailer-like", rewrite them into cleaner narrative prose.

=== SENSORY PALETTE — BEYOND VISION ===
- Each scene MUST use at least 2 senses that are NOT vision. Vision is the default — it is not enough alone.
- SMELL: machine oil, old paper, rain on stone, burnt metal, cold air, dust, sweat, ink.
- SOUND: the specific click of a mechanism, footsteps on different surfaces, the rhythm of breathing, paper tearing, pipes contracting.
- TOUCH: texture of materials, temperature changes, gravity of held objects, fabric or metal against skin, pulse in a fingertip.
- TASTE: metallic dry-mouth before a decision, dust in the throat, cold air on the tongue.
- RULE: do NOT open a scene by describing what the character sees. Lead with one non-visual sensation first.

=== LITERARY CRAFT — USE WHEN IT EMERGES NATURALLY ===
- These are tools, not obligations. Force none of them.
- METAPHOR (direct, no 'como'): "A mente de ${protagonistFirstName} era uma engrenagem que recusava parar."
- PERSONIFICATION (give agency to objects): "A luz da vela lutava contra a escuridão."
- ANAPHORA (repeated opening for rhythm — MAX ONCE per chapter): "Era preciso coragem. Era preciso lógica. Era preciso silêncio."
- RULE: if a device calls attention to itself, it has already failed. Good craft is invisible.

=== RHETORICAL CRUTCH BAN — MANDATORY ===
- Do NOT lean on contrastive-negation sentence molds as a default literary tic.
- FORBIDDEN high-frequency patterns: "não X, mas Y", "não era..., mas...", "não por..., mas por...", "em vez disso", "not X, but Y", "it wasn't..., it was...".
- You may use one isolated contrastive sentence if absolutely necessary, but repeated use in the same chapter is a failure.
- When you want contrast, do it through sequence and consequence:
  • action followed by reaction
  • image followed by image
  • expectation broken by a concrete event
- Bad: "Ele sorriu, não por alegria, mas por hábito."
- Better: "O canto da boca subiu por reflexo. Os olhos ficaram imóveis."
- ALSO FORBIDDEN: chains of negation used to simulate profundity, such as "não humana. não animal.", "não era linguagem. era ritual.", "não por medo. por certeza."
- Default to affirmative syntax. Name what is there before naming what it is not.

=== FILTERING & HESITATION BAN — MANDATORY ===
- Remove narrative filters unless the act of perception itself is the event.
- FORBIDDEN as habitual framing: "ele sentiu", "ele sabia", "ele percebeu", "ele notou", "ele viu", "ele ouviu", "ele pensou", "ele observou", "ela sentiu", "ela sabia", and equivalent English forms.
- Bad: "Ele sentiu o peso da decisão." Better: "A decisão pesou nos ombros."
- Bad: "Ele sabia que o inimigo estava lá." Better: "O inimigo o esperava na penumbra."
- The reader should touch the scene directly, not through explanatory wrappers.

=== SIMILE / 'PARECIA' CONTROL — MANDATORY ===
- Do NOT use "parecia", "como se", "as if", or "seemed" as default atmosphere generators.
- One isolated use in a long chapter is acceptable; repeated use is a failure.
- Prefer concrete assertion over hedged image.
- Bad: "o metal se contorceu como se respirasse." Better: "o metal se contorceu, respirando sob a pressão."
- Bad: "a estrutura parecia viva." Better: "a estrutura pulsava sob as placas."

=== WEAK EMPHASIS WORDS — COOLDOWN ===
- Avoid leaning on "mas", "não", "apenas", "só", "ainda", "quase" as sentence crutches for false intensity.
- If contrast is needed, create it through action and consequence, not connective glue.
- If minimalism is needed, cut the sentence rather than inserting "apenas".

=== LENGTH MANDATE & MICRO-PACING ===
- Write ALL ${plan.scenes?.length || 5} beats fully — do not summarize or skip any.
- TARGET LENGTH: at least ${targetMinChars} characters unless every beat has already been fully dramatized.
- MINIMUM LENGTH: 4 paragraphs per beat. 
- For each beat: first establish the environment (1 paragraph), then show physical/emotional reactions (1 paragraph), then proceed with action or dialogue.
- Every beat must include at least one concrete physical action initiated by the protagonist or current POV character.
- If there are 6 or 7 beats, the chapter MUST feel long on the page. A short scene sketch is invalid.
- MAXIMUM: 8000 characters. Limit is just a safety, write extensively.
- Once you deliver the end hook, STOP. Do not add trailing reflections or echoes.
- FORBIDDEN: rushing through scenes. If a beat says "they fight and escape", describe the sensory details of the fight and the exhaustion of the escape. Never summarize physical action.

=== INSTRUCTIONS ===
Write the FULL chapter as polished, flowing prose.
CRITICAL FORMATTING RULES — NEVER BREAK THESE:
- Do NOT write section headers like "Cena 1", "Scene 1", "Part 1", or any numbered/labeled section.
- Do NOT add any meta-commentary, labels, or structural markers of any kind.
- The narrative beats above are internal guideposts only — weave them invisibly into continuous prose.
- Use blank lines or "---" only for time/location transitions; never to label scenes.
- Do NOT wrap in JSON. Write pure prose from start to finish.
Use Deep POV: show thoughts, sensations, reactions — never list actions.
STYLE: ${params.tone}. FOCUS: ${params.focus}.
    `;

    const longformBardInput = `
${langMandateText}
${buildBardMemoryHints(universe, params.chapterIndex, true)}

=== CONTEXTO ESSENCIAL ===
Obra: ${universe.name}
Premissa: ${universe.codex.overview}
Protagonista: ${protagonistName}
Local/forças principais:
${worldContext}

=== CAPÍTULO LONGFORM ===
Capítulo ${(params.chapterIndex ?? universe.chapters.length) + 1} de ${params.targetChapterCount ?? universe.longformBlueprint?.targetChapters ?? 18}
Ato: ${params.actIndex ?? universe.longformProgress?.currentAct ?? '?'}
Função estrutural: ${params.chapterFunction ?? universe.longformProgress?.currentFunction ?? 'complication'}
Mudança obrigatória: ${params.milestoneFocus || plan.chapterSummary || params.plotDirection || 'avance a história com uma consequência irreversível'}

Título: ${plan.chapterTitle || params.title || `Capítulo ${(params.chapterIndex ?? universe.chapters.length) + 1}`}
Beats obrigatórios, em ordem:
${scenesPlan}
Gancho final: ${plan.endHook || 'termine com uma consequência concreta em movimento'}

=== REGRAS DE SAÍDA ===
- Escreva prosa narrativa contínua em português brasileiro.
- Não use JSON, tópicos, rótulos de cena, explicações ou comentários.
- Cubra todos os beats na ordem.
- Comece com ação, diálogo ou consequência concreta, não com resumo.
- Yara/protagonista precisa agir fisicamente em todo bloco importante.
- Tamanho alvo: 2500 a 4500 caracteres. Melhor um capítulo completo e claro do que vazio ou truncado.
- Evite repetir palavras em cooldown: ${[...(directorStyle?.wordsToSetOnCooldown ?? []), ...(directorStyle?.imageryCooldown ?? [])].join(', ') || 'nenhuma'}.
`;

    const cleanBardOutput = (value: unknown): string =>
        truncateRepetitionLoops(
            cleanLanguageLeakage(
                stripLLMPrefixes(value),
                params.lang ?? universe.lang ?? 'pt',
            ),
        ).trim();

    const buildLocalChapterFallback = (): string => {
        const location = universe.codex.rules.find(rule => rule.title === 'Initial Setting')?.content
            || universe.codex.overview
            || universe.name;
        const protagonistName = universe.characters[0]?.name || 'O protagonista';
        const sceneParagraphs = (plan.scenes || []).map((scene, index) => {
            const consequence = index === (plan.scenes?.length ?? 1) - 1
                ? plan.endHook || 'A consequência ficou em movimento antes que alguém pudesse nomeá-la.'
                : 'A escolha abriu uma consequência imediata e empurrou a próxima ação para mais perto.';
            return `${scene.beat} Em ${location}, ${protagonistName} age antes que a pressão feche todas as saídas. ${consequence}`;
        });
        return (sceneParagraphs.length > 0
            ? sceneParagraphs.join('\n\n')
            : `${protagonistName} enfrenta ${plan.chapterSummary || params.plotDirection || 'a próxima ruptura da história'} em ${location}. A cena muda sua posição no conflito e deixa uma ameaça concreta em movimento.`
        ).trim();
    };

    const runBard = async (
        label: string,
        user: string,
        provider: 'groq' | 'gemini' | 'cerebras' | 'openrouter' | 'auto',
        temperature: number,
    ): Promise<string> => {
        try {
            const cleaned = cleanBardOutput(await chat({
                system: params.longformMode
                    ? `Você é o Bard. Escreva somente prosa narrativa contínua em português brasileiro. Não use JSON, markdown, títulos de cena, tópicos, preâmbulo ou comentário. Cubra os beats dados em ordem, com ação física e consequência concreta.`
                    : bardPrompt,
                user,
                json: false,
                temperature,
                maxTokens: compactMode ? 4400 : 5200,
                label,
                provider,
            }));
            if (!cleaned) {
                emitAgentOutput({
                    agent: 'bard',
                    label,
                    status: 'error',
                    summary: `Provedor ${provider} retornou prosa vazia`,
                });
            }
            return cleaned;
        } catch (error) {
            console.warn(`[MythosEngine] ${label} failed.`, error instanceof Error ? error.message : error);
            emitAgentOutput({
                agent: 'bard',
                label,
                status: 'error',
                summary: `Falha no provedor ${provider}`,
                detail: error instanceof Error ? error.message : String(error),
            });
            return '';
        }
    };
    const expandShortChapter = async (
        current: string,
        userInput: string,
        provider: 'groq' | 'gemini' | 'cerebras' | 'openrouter' | 'auto',
        attempt: number,
    ): Promise<string> => {
        const coverageChecklist = (plan.scenes ?? [])
            .map((scene, index) => `${index + 1}. ${scene.beat}`)
            .join('\n');

        return runBard(
            `${attempt === 1 ? 'Bard Expand' : 'Bard Expand Retry'} ${provider}`,
            `${userInput}

=== REVISION REQUIRED: CHAPTER TOO SHORT ===
The current chapter has ${current.length} characters. Minimum acceptable length is ${hardMinChars}; target is ${targetMinChars}.
Rewrite the FULL chapter from the beginning. Do not append notes. Do not summarize.

Coverage checklist:
${coverageChecklist || scenesPlan}

Expansion rules:
- Keep the same plot events and end hook.
- Every planned beat needs a real mini-scene: setup, conflict, physical action, consequence.
- Add missing transitions, dialogue pressure, physical stakes, and irreversible consequences.
- Return the complete rewritten chapter only.

CURRENT SHORT CHAPTER:
${current}`,
            provider,
            attempt === 1 ? 0.82 : 0.74,
        );
    };
    const keys = loadApiKeys();
    const preferred = keys?.preferredProvider ?? 'auto';
    const bardPrimaryProvider: 'groq' | 'gemini' | 'cerebras' | 'openrouter' | 'auto' =
        preferred === 'auto' ? getPreferredHighCapabilityProvider() : preferred;

    const availableProviders: Array<'groq' | 'gemini' | 'cerebras' | 'openrouter' | 'auto'> = [];
    if (keys?.cerebras?.trim()) availableProviders.push('cerebras');
    if (keys?.gemini?.trim()) availableProviders.push('gemini');
    if (keys?.openrouter?.trim()) availableProviders.push('openrouter');
    if (keys?.groq?.trim()) availableProviders.push('groq');
    availableProviders.push('auto');

    const bardRetryProviders = availableProviders.filter(p => p !== bardPrimaryProvider);


    let prose = arcModeProse ?? '';
    if (!arcModeProse) {
    const effectiveBardInput = params.longformMode ? longformBardInput : bardInput;
    prose = await runBard('Bard · Escrita', effectiveBardInput, bardPrimaryProvider, 0.78);

    // Guard: retry if too short for the current scene count.
    if (!params.longformMode && prose.length < targetMinChars) {
        let expansionProse = await runBard(
            compactMode ? 'Bard · Retry' : 'Bard · Expand',
            `${effectiveBardInput}

CRITICAL REVISION TASK: Expand the chapter below so it fully dramatizes every planned beat. Keep the same events, but add missing environment, physical action, transitions, and consequences until the text reaches at least ${targetMinChars} characters. Return the FULL rewritten chapter, not just the added part.\n\nCURRENT CHAPTER:\n${prose}`,
            bardPrimaryProvider,
            0.82,
        );
        if (expansionProse.length > prose.length) {
            prose = expansionProse;
        }
    }

    if (prose.length < 240) {
        for (const provider of bardRetryProviders) {
            const retryProse = await runBard(`Bard · Empty Retry · ${provider}`, effectiveBardInput, provider, 0.72);
            if (retryProse.length >= 240) {
                prose = retryProse;
                break;
            }
        }
    }

    if (prose.length < 240) {
        prose = buildLocalChapterFallback();
        emitAgentOutput({
            agent: 'bard',
            label: 'Bard · Local Fallback',
            status: 'done',
            summary: `${prose.length} caracteres gerados localmente após resposta vazia`,
            detail: prose.slice(0, 240) + '…',
        });
    }
    if (prose.length < hardMinChars) {
        const gateExpansion = await expandShortChapter(prose, effectiveBardInput, bardPrimaryProvider, 2);
        if (gateExpansion.length >= Math.max(prose.length + 700, hardMinChars)) {
            prose = gateExpansion;
        }
    }
    if (prose.length < hardMinChars && bardRetryDelayMs > 0) {
        await wait(bardRetryDelayMs);
    }
    if (prose.length < hardMinChars) {
        for (const provider of bardRetryProviders) {
            const retryProse = await runBard(`Bard Short Retry ${provider}`, effectiveBardInput, provider, 0.74);
            if (retryProse.length >= hardMinChars) {
                prose = retryProse;
                break;
            }

            const expandedRetry = await expandShortChapter(retryProse || prose, effectiveBardInput, provider, 3);
            if (expandedRetry.length >= hardMinChars) {
                prose = expandedRetry;
                break;
            }

            if (bardRetryDelayMs > 0) {
                await wait(bardRetryDelayMs);
            }
        }
    }
    if (prose.length < hardMinChars) {
        emitAgentOutput({
            agent: 'bard',
            label: 'Bard Quality Gate',
            status: 'error',
            summary: `Capitulo curto: ${prose.length}/${hardMinChars} caracteres`,
            detail: 'O texto foi mantido para nao perder a geracao, mas o Bard nao atingiu o tamanho minimo mesmo apos expansao/retry.',
        });
    }
    } // end if (!arcModeProse)

    if (!arcModeProse) {
    emitAgentOutput({ agent: 'bard', label: 'Bard · Escrita', status: 'done', summary: `${prose.length} caracteres escritos`, detail: prose.slice(0, 200) + '…' });
    }

    // ── Pass 3: Lector Cirúrgico — JSON diffs + audit flags, sem rewrite completo ──
    // Runs always (cheap: ~400 output tokens vs 4000 for full rewrite).

    const normalizeLectorText = (text: string): string => {
        const pairs: Array<[string, string]> = [
            ['â€”', '—'], ['â€“', '–'], ['Ã§', 'ç'], ['Ã£', 'ã'], ['Ãµ', 'õ'],
            ['Ã¡', 'á'], ['Ã©', 'é'], ['Ã­', 'í'], ['Ã³', 'ó'], ['Ãº', 'ú'],
            ['Ãª', 'ê'], ['Ã¢', 'â'], ['Ã´', 'ô'], ['CapÃ­tulo', 'Capítulo'],
            ['CongregaÃ§Ã£o', 'Congregação'], ['SilÃªncio', 'Silêncio'],
            ['BibliotecÃ¡ria', 'Bibliotecária'], ['LÃ­der', 'Líder'],
            ['nÃ£o', 'não'], ['vocÃª', 'você'], ['tambÃ©m', 'também'],
            ['mÃ¡gic', 'mágic'],
        ];
        let fixed = text.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F-\x9F]/g, '');
        for (const [find, replaceWith] of pairs) fixed = fixed.split(find).join(replaceWith);
        return fixed;
    };

    const applyLectorReplacements = (text: string, reps: SurgicalLectorOutput['replacements']): { text: string; applied: number } => {
        let result = text;
        let applied = 0;
        for (const { find, replaceWith } of reps) {
            if (!find || !replaceWith || find === replaceWith) continue;
            // Attempt 1: exact match (first occurrence only)
            const idx = result.indexOf(find);
            if (idx !== -1) {
                result = result.slice(0, idx) + replaceWith + result.slice(idx + find.length);
                applied++;
                continue;
            }
            // Attempt 2: flexible whitespace — build regex allowing \s+ between words
            try {
                const escaped = find.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                const flexible = escaped.replace(/\\? +/g, '\\s+');
                const regex = new RegExp(flexible);
                if (regex.test(result)) {
                    result = result.replace(regex, replaceWith);
                    applied++;
                }
            } catch {
                // regex compile failed — skip this replacement safely
            }
        }
        return { text: normalizeLectorText(result), applied };
    };

    const prevWordOveruse = universe.narrativeMemory?.lastAuditFlags?.wordOveruse ?? [];

    // Arc mode: skip Lector — prose is already compact, no surgical pass needed
    let lectorAudit: SurgicalLectorOutput | null = null;
    let chroniclerOutput: ChroniclerOutput | null = null;
    let finalProse = normalizeLectorText(prose);
    const previousOpenings = getRecentChapterStarts(universe, 2);
    const previousEndings = getRecentChapterEndings(universe, 2);

    const existingCharacterRoster = universe.characters.length > 0
        ? universe.characters.map(c => `- ${c.name} => ${c.id}`).join('\n')
        : 'none';
    const existingFactionTitles = universe.codex.factions.map(f => f.title).join(' | ');
    const existingRuleTitles = universe.codex.rules.map(r => r.title).join(' | ');
    const existingTimelineTitles = universe.codex.timeline.map(t => t.title).join(' | ');
    const existingOpenLoopsText = universe.narrativeMemory?.openLoops
        ?.filter(l => l.resolved === undefined)
        .map(l => `[ID:${l.id}] ${l.description}`)
        .join('\n  ') || 'none yet';

    if (!arcModeProse) {
        emitAgentOutput({ agent: 'lector', label: 'Lector-Chronicler · Auditor-Extrator', status: 'thinking' });

        const proseSample = prose.length > 6000 ? prose.slice(0, 6000) + '\n[…truncated for audit…]' : prose;

        const systemPrompt = `You are a precision literary auditor and story fact extractor.
Your job is to read the chapter prose and return both style audit flags (Lector) and extracted narrative facts (Chronicler) in a single JSON payload.

STYLE AUDIT RULES (Lector):
- Return MAX 24 replacements. Each "find" must be an EXACT verbatim phrase from the text (10-100 chars).
- Never request or imply a full rewrite. Correct style through local patches only.
- Only flag issues that are CLEARLY present: word overuse (same non-article word 4+ times), POV drift, passive protagonist.
- Detect rhetorical crutches: repeated contrastive-negation molds such as "não X, mas Y", "não era..., mas...", "em vez disso".
- Detect repeated opening behavior: dense atmospheric first paragraphs, protagonist-name-plus-motion openings.
- Detect repeated ending behavior: rhetorical identity questions.
- Detect imagery-family saturation (bone/stone/metal/humidity/abyss/pulsing).
- Detect narrative filtering and hedged atmosphere: "ele sentiu", "ele sabia", "ele percebeu", "ele viu", "parecia", "como se".
- Your replacements must REDUCE inflation and simplify.
- "mustRewrite": true means "needs another surgical polish pass"; it does NOT mean "send back to Bard".
- "sceneObjectiveCheck": "ok" if the protagonist actively drives each scene, "complicado" if they are passive in 1-2 scenes, "falhou" if passive throughout.

FACT EXTRACTION RULES (Chronicler):
- Extract facts that EXPLICITLY appear in the text. Do NOT infer or fabricate.
- Reuse existing character IDs where names match.
- For new characters not in the roster, set characterId to "NEW_[name]" (e.g. "NEW_Gideon"). Never use "id" or "unknown".
- Only create codex entries for STABLE world facts (factions, locations, institutions, lasting rules, lasting historical events). Do NOT extract temporary offers, emotions, or one-scene actions.
- Resolve open loops by listing their IDs in resolvedLoopIds if answered/obsolete.
- Only add to newOpenLoops if a BRAND NEW unresolved question appears. Do NOT duplicate existing loops.`;

        const result = await chatJson<any>({
            system: systemPrompt,
            user: `${langMandateText}
PROTAGONIST: ${protagonistName}
POV: ${pov === 'primeira_pessoa' ? 'first-person (eu/I)' : pov === 'terceiro_onisciente' ? 'third-person omniscient' : 'third-person limited'}
PREVIOUSLY OVERUSED WORDS (flag if repeated again): ${prevWordOveruse.join(', ') || 'none'}
RECENT OPENINGS TO COMPARE AGAINST:
${previousOpenings.map(line => `- ${truncateText(line, 140)}`).join('\n') || '- none'}
RECENT ENDINGS TO COMPARE AGAINST:
${previousEndings.map(line => `- ${truncateText(line, 140)}`).join('\n') || '- none'}

EXISTING CHARACTER ROSTER (reuse these exact IDs when the name matches):
${existingCharacterRoster}

ALREADY IN CODEX — do NOT re-extract these (they are known):
  Factions: ${existingFactionTitles || 'none'}
  Rules/Locations: ${existingRuleTitles || 'none'}
  Timeline: ${existingTimelineTitles || 'none'}

EXISTING OPEN LOOPS (already tracked — do NOT duplicate into newOpenLoops):
  ${existingOpenLoopsText}

CHAPTER TEXT:
${proseSample}

Return ONLY valid JSON matching this exact schema:
{
  "replacements": [
    { "find": "exact verbatim phrase from text", "replaceWith": "corrected phrase" }
  ],
  "wordOveruse": ["word1", "word2"],
  "passiveProtagonist": "sim" | "não",
  "sceneObjectiveCheck": "ok" | "complicado" | "falhou",
  "rhetoricalPatternOveruse": "short warning message if contrastive-negation rhetoric is overused",
  "rhetoricalPatternCount": 0,
  "imageryOveruse": ["family1"],
  "openingSimilarityToRecentChapters": "low" | "medium" | "high",
  "endingSimilarityToRecentChapters": "low" | "medium" | "high",
  "severity": "low" | "medium" | "high",
  "mustRewrite": false,

  "summary": "Concise one-paragraph chapter summary naming protagonist, location, and what happened",
  "characterUpdates": [
    { "characterId": "existing_id_or_NEW_Name", "name": "Name", "status": "Vivo", "location": "Where they are now", "emotionalState": "How they feel", "lastAction": "What they just did" }
  ],
  "newOpenLoops": [
    { "description": "An unresolved question or plot thread introduced in this chapter" }
  ],
  "resolvedLoopIds": [],
  "recentEvents": ["Key event 1", "Key event 2"],
  "newCodex": {
    "factions": [{ "title": "Name", "content": "Description" }],
    "rules": [{ "title": "Name or Location", "content": "Description" }],
    "timeline": [{ "title": "Event name", "content": "What happened and when" }]
  }
}`,
            fallback: DEFAULT_CHRONICLER_LECTOR_FALLBACK,
            temperature: 0.2,
            maxTokens: compactMode ? 2800 : 3600,
            label: 'Lector-Chronicler · Auditor-Extrator',
            provider: getPreferredHighCapabilityProvider(),
            schema: ZChroniclerLectorOutput,
        });

        lectorAudit = {
            replacements: result.replacements,
            wordOveruse: result.wordOveruse,
            passiveProtagonist: (result.passiveProtagonist === 'nÃ£o' || result.passiveProtagonist === 'não') ? 'não' : result.passiveProtagonist,
            sceneObjectiveCheck: result.sceneObjectiveCheck,
            rhetoricalPatternOveruse: result.rhetoricalPatternOveruse,
            rhetoricalPatternCount: result.rhetoricalPatternCount,
            imageryOveruse: result.imageryOveruse,
            openingSimilarityToRecentChapters: result.openingSimilarityToRecentChapters,
            endingSimilarityToRecentChapters: result.endingSimilarityToRecentChapters,
            severity: result.severity,
            mustRewrite: result.mustRewrite,
        };

        chroniclerOutput = {
            summary: result.summary,
            characterUpdates: result.characterUpdates,
            newOpenLoops: result.newOpenLoops,
            resolvedLoopIds: result.resolvedLoopIds,
            recentEvents: result.recentEvents,
            newCodex: result.newCodex,
        };

        const rhetoricalAudit = countContrastiveNegationPatterns(proseSample);
        lectorAudit.rhetoricalPatternCount = Math.max(lectorAudit.rhetoricalPatternCount ?? 0, rhetoricalAudit.count);
        lectorAudit.rhetoricalPatternOveruse = lectorAudit.rhetoricalPatternOveruse || rhetoricalAudit.message || '';
        lectorAudit.imageryOveruse = Array.from(new Set([...(lectorAudit.imageryOveruse ?? []), ...detectImageryOveruse(proseSample)]));

        const inferredOpeningPattern = inferOpeningPattern(proseSample, protagonistName);
        const inferredEndingPattern = inferEndingPattern(proseSample);
        const openingSimilarity = inferredOpeningPattern && previousOpenings.length > 0
            ? 'high'
            : (lectorAudit.openingSimilarityToRecentChapters ?? 'low');
        const endingSimilarity = inferredEndingPattern && previousEndings.length > 0
            ? 'high'
            : (lectorAudit.endingSimilarityToRecentChapters ?? 'low');
        lectorAudit.openingSimilarityToRecentChapters = openingSimilarity;
        lectorAudit.endingSimilarityToRecentChapters = endingSimilarity;
        lectorAudit.mustRewrite = Boolean(
            lectorAudit.mustRewrite
            || (lectorAudit.rhetoricalPatternCount ?? 0) >= 3
            || (lectorAudit.imageryOveruse?.length ?? 0) >= 2
            || openingSimilarity === 'high'
            || endingSimilarity === 'high'
        );

        // Apply surgical replacements to the full prose
        finalProse = applyLectorReplacements(finalProse, lectorAudit.replacements ?? []).text;
        // Safety: if result shrank dramatically, fall back to original
        if (finalProse.length < prose.length * 0.92) finalProse = normalizeLectorText(prose);

        // Shadow Chronicler Fallback if extraction failed
        if (!chroniclerOutput?.summary) {
            emitAgentOutput({ agent: 'chronicler', label: 'Shadow Chronicler · Fallback', status: 'thinking' });
            try {
                const shadowText = await chat({
                    system: 'You are a story fact extractor. Read the text and produce a plain factual summary in 2-3 sentences: who appeared, where, and what happened.',
                    user: `${langMandateText}\n\nCHAPTER TEXT:\n${finalProse.slice(0, 3000)}`,
                    json: false,
                    temperature: 0.2,
                    maxTokens: 400,
                    label: 'Shadow Chronicler',
                    provider: getPreferredHighCapabilityProvider(),
                });
                const protagonist = universe.characters[0];
                chroniclerOutput = {
                    summary: shadowText.trim() || 'Capítulo processado (modo fallback).',
                    characterUpdates: protagonist
                        ? [{ characterId: protagonist.id, name: protagonist.name, status: 'Vivo' as const }]
                        : [],
                    newOpenLoops: [],
                    resolvedLoopIds: [],
                    recentEvents: [shadowText.slice(0, 120).trim()],
                    newCodex: { factions: [], rules: [], timeline: [] },
                };
                emitAgentOutput({ agent: 'chronicler', label: 'Shadow Chronicler · Fallback', status: 'done', summary: 'Fallback text extracted' });
            } catch {
                emitAgentOutput({ agent: 'chronicler', label: 'Shadow Chronicler · Fallback', status: 'error', summary: 'All providers failed' });
            }
        }

        const lectorSummary = [
            `${lectorAudit.replacements?.length ?? 0} correções`,
            lectorAudit.passiveProtagonist === 'sim' ? '⚠ protagonista passivo' : null,
            lectorAudit.sceneObjectiveCheck !== 'ok' ? `cenas: ${lectorAudit.sceneObjectiveCheck}` : null,
            lectorAudit.wordOveruse?.length ? `overuse: ${lectorAudit.wordOveruse.join(', ')}` : null,
            lectorAudit.imageryOveruse?.length ? `imagética: ${lectorAudit.imageryOveruse.join(', ')}` : null,
            lectorAudit.openingSimilarityToRecentChapters === 'high' ? 'abertura repetida' : null,
            lectorAudit.endingSimilarityToRecentChapters === 'high' ? 'fecho repetido' : null,
            lectorAudit.rhetoricalPatternCount && lectorAudit.rhetoricalPatternCount >= 3 ? `retórica IA: ${lectorAudit.rhetoricalPatternCount}` : null,
        ].filter(Boolean).join(' · ');

        emitAgentOutput({
            agent: 'lector',
            label: 'Lector-Chronicler · Auditor-Extrator',
            status: 'done',
            summary: lectorSummary || 'sem problemas detectados',
            detail: JSON.stringify(result, null, 2),
        });
    } else {
        // Arc mode: skip Lector, run Shadow Chronicler
        emitAgentOutput({ agent: 'chronicler', label: 'Shadow Chronicler · Arc Extraction', status: 'thinking' });
        try {
            const shadowText = await chat({
                system: 'You are a story fact extractor. Read the text and produce a plain factual summary in 2-3 sentences: who appeared, where, and what happened.',
                user: `${langMandateText}\n\nCHAPTER TEXT:\n${finalProse.slice(0, 3000)}`,
                json: false,
                temperature: 0.2,
                maxTokens: 400,
                label: 'Shadow Chronicler',
                provider: getPreferredHighCapabilityProvider(),
            });
            const protagonist = universe.characters[0];
            chroniclerOutput = {
                summary: shadowText.trim() || 'Capítulo processado (modo fallback).',
                characterUpdates: protagonist
                    ? [{ characterId: protagonist.id, name: protagonist.name, status: 'Vivo' as const }]
                    : [],
                newOpenLoops: [],
                resolvedLoopIds: [],
                recentEvents: [shadowText.slice(0, 120).trim()],
                newCodex: { factions: [], rules: [], timeline: [] },
            };
            emitAgentOutput({ agent: 'chronicler', label: 'Shadow Chronicler · Arc Extraction', status: 'done', summary: 'Arc text extracted' });
        } catch {
            emitAgentOutput({ agent: 'chronicler', label: 'Shadow Chronicler · Arc Extraction', status: 'error', summary: 'Arc extraction failed' });
        }
    }

    const safeChronicler = canonicalizeChroniclerOutput(universe, sanitizeChroniclerOutput(chroniclerOutput ?? {}));

    if (safeChronicler && lectorAudit) {
        const mergedWordOveruse = Array.from(new Set([
            ...(lectorAudit.wordOveruse ?? []),
            ...(safeChronicler.auditFlags?.wordOveruse ?? []),
        ])).slice(0, 8);

        const worstPassive = (lectorAudit.passiveProtagonist === 'sim' || safeChronicler.auditFlags?.passiveProtagonist === 'sim')
            ? 'sim' : 'não';

        const worseSco = (() => {
            const scores = { 'ok': 0, 'complicado': 1, 'falhou': 2 };
            const lSco = lectorAudit.sceneObjectiveCheck ?? 'ok';
            const cSco = (safeChronicler.auditFlags?.sceneObjectiveCheck as string) ?? 'ok';
            return (scores[lSco as keyof typeof scores] ?? 0) >= (scores[cSco as keyof typeof scores] ?? 0) ? lSco : cSco;
        })();

        safeChronicler.auditFlags = {
            wordOveruse: mergedWordOveruse.length > 0 ? mergedWordOveruse : undefined,
            passiveProtagonist: worstPassive,
            sceneObjectiveCheck: worseSco,
            rhetoricalPatternOveruse: lectorAudit.rhetoricalPatternOveruse || safeChronicler.auditFlags?.rhetoricalPatternOveruse,
            rhetoricalPatternCount: Math.max(lectorAudit.rhetoricalPatternCount ?? 0, safeChronicler.auditFlags?.rhetoricalPatternCount ?? 0),
            imageryOveruse: Array.from(new Set([...(lectorAudit.imageryOveruse ?? []), ...(safeChronicler.auditFlags?.imageryOveruse ?? [])])),
            openingSimilarityToRecentChapters: lectorAudit.openingSimilarityToRecentChapters || safeChronicler.auditFlags?.openingSimilarityToRecentChapters,
            endingSimilarityToRecentChapters: lectorAudit.endingSimilarityToRecentChapters || safeChronicler.auditFlags?.endingSimilarityToRecentChapters,
            mustRewrite: lectorAudit.mustRewrite || safeChronicler.auditFlags?.mustRewrite,
        };
    }

    const chapter: Chapter = {
        id: generateId(),
        title: plan.chapterTitle || params.title,
        status: 'Rascunho',
        summary: safeChronicler?.summary || plan.chapterSummary || 'Resumo não disponível.',
        content: finalProse,
        endHook: plan.endHook,
        openingStyle: opening.style,
    };

    return { chapter, chroniclerOutput: safeChronicler };
};

// ═══════════════════════════════════════════════════════════════════════════
// Public wrapper — used by ChaptersView
// ═══════════════════════════════════════════════════════════════════════════

export const generateChapterWithAgents = async (
    universe: Universe,
    params: ChapterGenerationParams,
    onPhaseChange?: (phase: ChapterRuntimePhase) => void,
): Promise<{ chapter: Chapter; updatedUniverse: Universe }> => {
    const preparedUniverse = params.directorPrepared
        ? universe
        : await prepareUniverseForManualDirection(universe, params.qualityMode);
    const { chapter, chroniclerOutput } = await generateChapterThreePass(
        preparedUniverse,
        {
            ...params,
            directorPrepared: true,
        },
        onPhaseChange,
    );

    // Build a new universe object — no direct React state mutation
    const idx = params.chapterIndex ?? preparedUniverse.chapters.length;
    const updatedChapters = [
        ...preparedUniverse.chapters.slice(0, idx),
        chapter,
        ...preparedUniverse.chapters.slice(idx),
    ];
    let updatedUniverse: Universe = { ...preparedUniverse, chapters: updatedChapters };

    if (chroniclerOutput) {
        updatedUniverse = await applyChroniclerSideEffects(updatedUniverse, chroniclerOutput, idx, chapter.id);
    }

    return { chapter, updatedUniverse };
};

// ═══════════════════════════════════════════════════════════════════════════
// DIRECTOR — per-chapter narrative health check, guides the Weaver
// ═══════════════════════════════════════════════════════════════════════════

export const generateDirectorGuidance = async (
    universe: Universe,
    compactMode: boolean,
): Promise<DirectorGuidance> => {
    emitAgentOutput({ agent: 'director', label: 'Director · Análise', status: 'thinking' });
    const directorPrompt = getAgentPrompt(universe, 'director', compactMode);
    const effectiveLang = universe.lang ?? 'pt';
    const langMandateText = langMandate(effectiveLang);
    const mem = universe.narrativeMemory;
    const protagonist = universe.characters[0];
    const protagonistLie = protagonist?.coreLie?.trim() || '';
    const prevLieState = mem?.lieStates?.find(state => state.characterId === protagonist?.id);

    const openLoops = mem?.openLoops.filter(l => l.resolved === undefined) ?? [];
    const recentEvents = mem?.recentEvents ?? [];
    const factions = universe.codex.factions.map(f => f.title).join(', ') || 'none';
    const activeTimelinePressure = universe.codex.timeline.filter(entry => entry.eventState === 'active_pressure').slice(0, 4);
    const longformBlueprint = universe.longformBlueprint;
    const longformProgress = universe.longformProgress;
    const structuralMeta = longformBlueprint && longformProgress
        ? `LONGFORM STRUCTURE:
- Chapter ${longformProgress.currentChapter} of ${longformBlueprint.targetChapters}
- Act ${longformProgress.currentAct}
- Expected function: ${longformProgress.currentFunction || 'n/a'}
- Current milestone: ${longformProgress.currentMilestone || 'n/a'}
- Completed milestones: ${longformProgress.completedMilestones.join(' | ') || 'none'}`
        : '';
    // Words already on cooldown — pass them so Director can avoid re-adding them
    const currentChIdx = universe.chapters.length;
    const activeCooldownWords = Object.entries(mem?.lexicalCooldown ?? {})
        .filter(([, expiry]) => expiry > currentChIdx)
        .map(([word]) => word);
    const activeStylePatterns = Object.entries(mem?.stylePatternCooldown ?? {})
        .filter(([, expiry]) => expiry > currentChIdx)
        .map(([pattern]) => pattern);
    const newOveruse = mem?.lastAuditFlags?.wordOveruse ?? [];
    const imageryOveruse = mem?.lastAuditFlags?.imageryOveruse ?? [];

    const defaultPressures = [
        'Raise the stakes on the central tension with a concrete, irreversible consequence',
        'Introduce a betrayal of trust or a broken alliance that limits choices',
        'Pace the narrative around a ticking clock or an escalating threat in the environment'
    ];
    const defaultThemes = [
        'The central conflict must bear down on every scene — no relief without cost',
        'Every decision must reveal the protagonist\'s core contradiction',
        'The cost of loyalty must be visibly weighed against the cost of survival'
    ];
    const fallbackChNum = universe.chapters.length;
    const fallbackNarrativePressure = activeTimelinePressure[0]
        ? `Active timeline pressure: ${activeTimelinePressure[0].title} must dictate the rhythm and urgency of the next chapter`
        : openLoops.length > 5
        ? `Pressure cooker: ${openLoops.length} unresolved loops — at least one must crack this chapter`
        : defaultPressures[fallbackChNum % defaultPressures.length];
    const fallbackThematicConstraint = defaultThemes[fallbackChNum % defaultThemes.length];

    const fallback: DirectorGuidance = {
        openLoopCount: openLoops.length,
        loopPriority: openLoops[0]?.description
            ? `${openLoops[0].description} — resolve within 2 cycles`
            : 'No open loops — introduce a new mystery organically',
        factionPressure: 'Balance faction presence — ensure all factions have recent narrative activity',
        characterFocus: mem?.lastAuditFlags?.passiveProtagonist === 'sim'
            ? 'CRITICAL: protagonist was passive last chapter — must initiate a decisive physical action this chapter'
            : 'Protagonist agency is healthy — deepen their internal contradiction',
        thematicConstraint: fallbackThematicConstraint,
        narrativePressure: fallbackNarrativePressure,
        wordsToSetOnCooldown: newOveruse,
        cooldownSubstitutions: newOveruse.slice(0, 5).map(word => ({
            term: word,
            note: `Do not use "${word}". Replace it with sensory description, metaphor, or consequence.`,
        })),
        rhetoricalBans: [
            'nao_x_mas_y',
            'nao_era_x_era_y',
            ...(mem?.lastAuditFlags?.openingSimilarityToRecentChapters === 'high' ? ['opening_nome_movimento', 'opening_sensorial_densa'] : []),
            ...(mem?.lastAuditFlags?.endingSimilarityToRecentChapters === 'high' ? ['ending_pergunta_identitaria'] : []),
        ],
        imageryCooldown: imageryOveruse,
        openingConstraint: mem?.lastAuditFlags?.openingSimilarityToRecentChapters === 'high'
            ? 'Do not open with dense atmospheric sensation or protagonist-name-plus-motion. Start with interruption, action, dialogue, or blunt consequence.'
            : 'Avoid defaulting to smell+taste+texture+architecture in the first paragraph.',
        closingConstraint: mem?.lastAuditFlags?.endingSimilarityToRecentChapters === 'high'
            ? 'Do not close with a rhetorical identity question. End on image, action, revelation, or irreversible choice.'
            : 'Avoid generic rhetorical hooks; vary the ending mechanism.',
        densityTarget: mem?.lastAuditFlags?.rhetoricalPatternCount && mem.lastAuditFlags.rhetoricalPatternCount >= 4 ? 'lean' : 'balanced',
        contradictionSummary: protagonist?.coreLie ? `Track contradictions against the protagonist lie: ${protagonist.coreLie}` : 'No protagonist lie registered.',
        liePressureSource: 'escalation',
        protagonistLieStability: mem?.lieStates?.find(state => state.characterId === protagonist?.id)?.lieStability ?? 10,
        ruptureRequired: (mem?.lieStates?.find(state => state.characterId === protagonist?.id)?.lieStability ?? 10) <= 3,
    };

    const guidance = await chatJson<DirectorGuidance>({
        system: directorPrompt,
        user: `${langMandateText}

UNIVERSE: "${universe.name}" — ${universe.codex.overview}
FACTIONS: ${factions}
PROTAGONIST: ${protagonist?.name || 'Unknown'} — ${protagonist?.bio?.slice(0, 150) || 'no bio'}
PROTAGONIST CORE LIE: ${protagonistLie || 'none recorded'}
PREVIOUS LIE STABILITY: ${prevLieState?.lieStability ?? 10}/10
PREVIOUS LIE PRESSURE: ${prevLieState?.pressureSources.join(', ') || 'none'}
PREVIOUS CONTRADICTIONS: ${prevLieState?.contradictions.slice(-3).join(' | ') || 'none'}
CHAPTERS WRITTEN SO FAR: ${universe.chapters.length}

NARRATIVE MEMORY STATE:
Global Summary: ${mem?.globalSummary?.slice(0, 300) || 'No summary yet'}
Recent Events: ${recentEvents.slice(-3).map(e => `- ${e}`).join('\n') || '- none'}
Open Loops (${openLoops.length} total): ${openLoops.slice(0, 5).map(l => `- [Ch.${l.introduced + 1}] ${l.description}`).join('\n') || '- none'}
Previous Audit Flags:
  - Passive protagonist: ${mem?.lastAuditFlags?.passiveProtagonist || 'não'}
  - Scene check: ${mem?.lastAuditFlags?.sceneObjectiveCheck || 'ok'}
  - Overused words last chapter: ${newOveruse.join(', ') || 'none'}
  - Overused imagery families last chapter: ${imageryOveruse.join(', ') || 'none'}
  - Currently on cooldown: ${activeCooldownWords.join(', ') || 'none'}
  - Style patterns currently on cooldown: ${activeStylePatterns.join(', ') || 'none'}
  - Contrastive-negation crutch count: ${mem?.lastAuditFlags?.rhetoricalPatternCount ?? 0}
  - Contrastive-negation warning: ${mem?.lastAuditFlags?.rhetoricalPatternOveruse || 'none'}
  - Opening similarity to recent chapters: ${mem?.lastAuditFlags?.openingSimilarityToRecentChapters || 'low'}
  - Ending similarity to recent chapters: ${mem?.lastAuditFlags?.endingSimilarityToRecentChapters || 'low'}

Active Timeline Pressures:
${activeTimelinePressure.map(entry => `- ${entry.title}: ${entry.content}`).join('\n') || '- none'}

${structuralMeta}

Return ONLY valid JSON:
{
  "openLoopCount": ${openLoops.length},
  "loopPriority": "The most urgent open loop + how many chapters until it must resolve (e.g. 'The poison source — resolve within 2 cycles')",
  "factionPressure": "Which faction needs more narrative attention and why",
  "characterFocus": "What the protagonist must actively confront or decide — a character action, not an emotion",
  "thematicConstraint": "One sentence: what thematic cost or question must press against every scene this chapter",
  "narrativePressure": "The GM-level tension to inject — a pressure on the world, not a prescribed action (e.g. 'Someone is about to betray trust')",
  "rhetoricalBans": ["nao_x_mas_y", "nao_era_x_era_y"],
  "imageryCooldown": ${JSON.stringify(imageryOveruse.slice(0, 8))},
  "openingConstraint": "One sentence banning repeated opening behavior",
  "closingConstraint": "One sentence banning repeated ending behavior",
  "densityTarget": "lean | balanced | lush",
  "cooldownSubstitutions": [{ "term": "mirror", "note": "Do not name it directly; use sensory description, metaphor, action, or consequence instead." }],
  "contradictionSummary": "What fresh evidence or event now attacks the protagonist core lie",
  "liePressureSource": "betrayal | guilt | factual proof | failure | revelation | escalation",
  "protagonistLieStability": 7,
  "ruptureRequired": false,
  "wordsToSetOnCooldown": ${JSON.stringify(newOveruse.slice(0, 10))}
}`,
        fallback,
        schema: ZDirectorGuidance as z.ZodType<DirectorGuidance>,
        temperature: 0.4,
        maxTokens: compactMode ? 1400 : 1800,
        label: 'Director · Análise',
        provider: getPreferredHighCapabilityProvider(),
    });

    // Ensure wordsToSetOnCooldown is populated — at minimum carry over new overuse
    if (!guidance.wordsToSetOnCooldown || guidance.wordsToSetOnCooldown.length === 0) {
        guidance.wordsToSetOnCooldown = newOveruse;
    }


    emitAgentOutput({
        agent: 'director',
        label: 'Director · Análise',
        status: 'done',
        summary: guidance.narrativePressure?.slice(0, 100) || 'Guidance issued',
        detail: JSON.stringify(guidance, null, 2),
    });

    return guidance;
};

export const applyDirectorGuidance = (
    universe: Universe,
    directorGuidance: DirectorGuidance,
): Universe => {
    const chapterIdxNow = universe.chapters.length;
    const prevCooldown = universe.narrativeMemory?.lexicalCooldown ?? {};
    const prevCooldownGuidance = universe.narrativeMemory?.lexicalCooldownGuidance ?? {};
    const prevStylePatternCooldown = universe.narrativeMemory?.stylePatternCooldown ?? {};
    const updatedCooldown: Record<string, number> = {};
    const updatedCooldownGuidance: Record<string, string> = {};
    const updatedStylePatternCooldown: Record<string, number> = {};

    for (const [word, expiry] of Object.entries(prevCooldown)) {
        if (expiry > chapterIdxNow) {
            updatedCooldown[word] = expiry;
            if (prevCooldownGuidance[word]) updatedCooldownGuidance[word] = prevCooldownGuidance[word];
        }
    }
    for (const [pattern, expiry] of Object.entries(prevStylePatternCooldown)) {
        if (expiry > chapterIdxNow) {
            updatedStylePatternCooldown[pattern] = expiry;
        }
    }

    for (const word of directorGuidance.wordsToSetOnCooldown ?? []) {
        updatedCooldown[word.toLowerCase()] = chapterIdxNow + 2;
    }
    for (const image of directorGuidance.imageryCooldown ?? []) {
        updatedCooldown[image.toLowerCase()] = chapterIdxNow + 2;
        if (!updatedCooldownGuidance[image.toLowerCase()]) {
            updatedCooldownGuidance[image.toLowerCase()] = `Avoid centering the prose around "${image}" again so soon. Change the image family and dramatize through another concrete texture or action.`;
        }
    }
    for (const substitution of directorGuidance.cooldownSubstitutions ?? []) {
        if (!substitution.term?.trim()) continue;
        updatedCooldownGuidance[substitution.term.toLowerCase()] = substitution.note;
    }
    for (const pattern of directorGuidance.rhetoricalBans ?? []) {
        updatedStylePatternCooldown[pattern] = chapterIdxNow + 2;
    }

    const protagonist = universe.characters[0];
    const prevLieStates = universe.narrativeMemory?.lieStates ?? [];
    const nextLieStates = [...prevLieStates];
    if (protagonist?.coreLie?.trim()) {
        const idx = nextLieStates.findIndex(state => state.characterId === protagonist.id);
        const baseState = idx >= 0
            ? nextLieStates[idx]
            : {
                characterId: protagonist.id,
                name: protagonist.name,
                coreLie: protagonist.coreLie,
                lieStability: 10,
                pressureSources: [],
                contradictions: [],
                ruptureRequired: false,
                lastUpdatedChapter: Math.max(0, chapterIdxNow - 1),
            };
        const contradictionSummary = directorGuidance.contradictionSummary?.trim();
        const contradictions = contradictionSummary && contradictionSummary !== 'No protagonist lie registered.'
            ? Array.from(new Set([...baseState.contradictions, contradictionSummary])).slice(-6)
            : baseState.contradictions;
        const pressureSource = directorGuidance.liePressureSource?.trim();
        const pressureSources = pressureSource
            ? Array.from(new Set([...baseState.pressureSources, pressureSource])).slice(-6)
            : baseState.pressureSources;
        const nextState: CharacterLieState = {
            ...baseState,
            name: protagonist.name,
            coreLie: protagonist.coreLie,
            lieStability: Math.max(1, Math.min(10, directorGuidance.protagonistLieStability ?? baseState.lieStability)),
            pressureSources,
            contradictions,
            ruptureRequired: directorGuidance.ruptureRequired ?? baseState.ruptureRequired,
            lastUpdatedChapter: chapterIdxNow,
        };
        if (idx >= 0) nextLieStates[idx] = nextState;
        else nextLieStates.push(nextState);
    }

    return {
        ...universe,
        narrativeMemory: {
            ...universe.narrativeMemory ?? {
                lastChapterIndex: 0,
                globalSummary: '',
                characterStates: [],
                openLoops: [],
                recentEvents: [],
                newCodexEntries: { factions: [], rules: [], timeline: [] },
            },
            directorGuidance,
            lexicalCooldown: updatedCooldown,
            lexicalCooldownGuidance: updatedCooldownGuidance,
            stylePatternCooldown: updatedStylePatternCooldown,
            lieStates: nextLieStates,
        } as NarrativeMemory,
    };
};

const prepareUniverseForManualDirection = async (
    universe: Universe,
    qualityMode?: GenerationQualityMode,
): Promise<Universe> => {
    const syncedUniverse = (universe.syncMeta?.dirtyScopes?.length ?? 0) > 0
        ? syncUniverseCanon(universe, 'light')
        : ensureUniverseDefaults(universe);
    const compactMode = isEconomyMode(qualityMode);
    const directorGuidance = await generateDirectorGuidance(syncedUniverse, compactMode);
    return applyDirectorGuidance(syncedUniverse, directorGuidance);
};

// ═══════════════════════════════════════════════════════════════════════════
// AUTOGEN — Sequential chapter arc loop
// ═══════════════════════════════════════════════════════════════════════════

interface AutogenProgress {
    chaptersDone: number;
    totalChapters: number;
    phase: 'director' | 'weaver' | 'bard' | 'chronicler' | 'done' | 'aborted';
    currentUniverse: Universe;
}

const applyLongformProgress = (
    universe: Universe,
    blueprint: LongformBlueprint,
    chapterNumber: number,
): Universe => {
    const chapterMeta = getBlueprintChapterMeta(blueprint, chapterNumber);
    const completedMilestones = blueprint.milestones
        .filter(item => item.chapter < chapterNumber)
        .map(item => item.label);
    const nextProgress: LongformProgressState = {
        currentChapter: chapterNumber,
        currentAct: chapterMeta?.actIndex ?? 1,
        currentFunction: chapterMeta?.function,
        currentMilestone: chapterMeta?.milestone,
        completedMilestones,
    };
    return {
        ...universe,
        creationMode: 'autogen_longform',
        longformBlueprint: blueprint,
        longformProgress: nextProgress,
    };
};


const normalizeTitle = (s: unknown) => (typeof s === 'string' ? s : '')
    .toLowerCase()
    .trim()
    .replace(/^(the|a|an|o|a|os|as)\s+/i, '')
    .replace(/[^\w\s]/g, '')
    .replace(/\s+/g, ' ');

const normalizeLoopDescription = (s: unknown) => (typeof s === 'string' ? s : '')
    .toLowerCase()
    .trim()
    .replace(/^(what|who|why|how|when|onde|quem|o que|por que|como|quando)\s+/i, '')
    .replace(/[^\w\s]/g, '')
    .replace(/\s+/g, ' ');

const isSameOpenLoop = (left: string, right: string): boolean => {
    const normLeft = normalizeLoopDescription(left);
    const normRight = normalizeLoopDescription(right);
    if (!normLeft || !normRight) {
        return false;
    }
    return normLeft === normRight || normLeft.includes(normRight) || normRight.includes(normLeft);
};

const canonicalizeCharacterIdToken = (characterId?: string): string => {
    const trimmed = characterId?.trim() || '';
    if (!trimmed || trimmed === 'id' || trimmed === 'unknown' || trimmed.startsWith('NEW_')) {
        return trimmed;
    }
    if (trimmed.includes(':')) {
        return trimmed.split(':')[0].trim();
    }
    return trimmed;
};

const canonicalizeChroniclerOutput = (universe: Universe, output: ChroniclerOutput): ChroniclerOutput => {
    const rosterByName = new Map<string, Character>();
    for (const character of universe.characters) {
        rosterByName.set(normalizeTitle(character.name), character);
        for (const alias of character.aliases ?? []) {
            rosterByName.set(normalizeTitle(alias), character);
        }
    }
    const protagonist = universe.characters[0];
    const dedupedStates = new Map<string, CharacterState>();

    for (const update of output.characterUpdates || []) {
        const rawName = update.name?.trim() || '';
        const normalizedName = normalizeTitle(rawName);
        const isNarratorPronoun = normalizedName === 'eu' || normalizedName === 'i';
        const matchedCharacter = isNarratorPronoun && protagonist
            ? protagonist
            : rosterByName.get(normalizedName);

        let characterId = canonicalizeCharacterIdToken(update.characterId);
        if (matchedCharacter) {
            characterId = matchedCharacter.id;
        } else if (!characterId || characterId === 'id' || characterId === 'unknown') {
            characterId = rawName ? `NEW_${rawName}` : '';
        }

        const canonicalName = matchedCharacter?.name || rawName;
        if (!characterId || !canonicalName) {
            continue;
        }

        const canonicalState: CharacterState = {
            ...update,
            characterId,
            name: canonicalName,
        };
        dedupedStates.set(characterId, canonicalState);
    }

    return {
        ...output,
        characterUpdates: Array.from(dedupedStates.values()),
    };
};

// applyChroniclerSideEffects, applyChroniclerOutput, and updateNarrativeMemoryFromChronicler
// have been refactored and moved to services/gemini/loreArbiter.ts.

/**
 * Exported for App.tsx \u2014 identity function kept for API compat.
 * The real memory update happens inside generateChapterWithAgents.
 */
export const updateNarrativeMemory = (universe: Universe): Universe => universe;

// ═══════════════════════════════════════════════════════════════════════════
// Remaining public API
// ═══════════════════════════════════════════════════════════════════════════

export const generateCharacter = async (universeName: string, lang?: 'pt' | 'en'): Promise<Character> => {
    const langMandateText = langMandate(lang ?? 'pt');
    const data = await chatJson<Partial<Character>>({
        user: `${langMandateText}\n${getCharacterPrompt(universeName)}`,
        fallback: {},
    });

    const fallbackName = data.name || 'Unknown Hero';

    return {
        id: generateId(),
        name: fallbackName,
        aliases: [],
        imageUrl: createPortraitUrl({
            name: fallbackName,
            role: String(data.role || 'Coadjuvante'),
            faction: (data.faction || '').trim(),
            seed: `${fallbackName}|${data.bio || ''}`,
            size: 768,
        }),
        role: (data.role as Character['role']) || 'Coadjuvante',
        faction: (data.faction || '').trim(),
        status: 'Vivo',
        age: data.age || 25,
        alignment: data.alignment || 'Neutro',
        bio: data.bio || 'Uma figura misteriosa.',
        notesPrivate: '',
        aiVisibility: DEFAULT_AI_VISIBILITY,
        tracking: { ...DEFAULT_TRACKING },
        relationships: [],
        chapters: [],
    };
};

export const suggestNextChapterPlot = async (universe: Universe, chapterIndex?: number): Promise<{ title: string, plot: string, activeCharacters: string[] }> => {
    const preparedUniverse = await prepareUniverseForManualDirection(universe);
    const memoryCtx = buildMemoryContext(preparedUniverse, chapterIndex);
    const worldContext = buildUniverseContext(preparedUniverse, { relatedEntityIds: preparedUniverse.characters.map(character => character.id), maxTimeline: 4 });
    const weaverPrompt = getAgentPrompt(preparedUniverse, 'weaver');
    const langMandateText = langMandate(preparedUniverse.lang ?? 'pt');
    const profileCtx = buildProfileContext(preparedUniverse.storyProfile);

    const result = await chatJson<{
        title?: string;
        plot?: string;
        suggestedCharacterIds?: string[];
    }>({
        system: `
        ${weaverPrompt}

        Your task is to devise the plan for the next chapter.
        Do not write the chapter content. Write only the title and the plot summary.
        Analyze the narrative memory to ensure causality.
        If the previous chapter ended on a cliffhanger, resolve it or complicate it.
        If it is a new story, suggest an inciting incident.
        Pay attention to open plot threads — address or complicate at least one.
        `,
        user: `
        ${langMandateText}
        ${profileCtx}
        ${worldContext}
        ${memoryCtx}

        === DIRECTOR GUIDANCE ===
        Narrative Pressure: ${preparedUniverse.narrativeMemory?.directorGuidance?.narrativePressure || 'Keep escalation coherent and avoid rush.'}
        Character Focus: ${preparedUniverse.narrativeMemory?.directorGuidance?.characterFocus || 'Keep the protagonist active.'}
        Loop Priority: ${preparedUniverse.narrativeMemory?.directorGuidance?.loopPriority || 'Advance the most urgent unresolved thread.'}
        Thematic Constraint: ${preparedUniverse.narrativeMemory?.directorGuidance?.thematicConstraint || 'Let consequence and theme press into each scene.'}

        ACTIVE CHARACTERS:
        ${buildCompactCharacterList(preparedUniverse)}

        Return only valid JSON with this exact shape:
        {
          "title": "Chapter title",
          "plot": "What happens in the next chapter",
          "suggestedCharacterIds": ["id1", "id2"]
        }
        `,
        fallback: {},
        temperature: 0.5,
        label: 'Weaver · Sugestão',
    });

    return {
        title: result.title || 'New Chapter',
        plot: result.plot || 'The story continues...',
        activeCharacters: result.suggestedCharacterIds || []
    };
};

// ═══════════════════════════════════════════════════════════════════════════
// BVSR — Generate 3 divergent Weaver plans in parallel for user selection
// ═══════════════════════════════════════════════════════════════════════════

export const generateWeaverPlans = async (
    universe: Universe,
    params: ChapterGenerationParams,
): Promise<WeaverPlan[]> => {
    const preparedUniverse = await prepareUniverseForManualDirection(universe, params.qualityMode);
    const memoryCtx = buildMemoryContext(preparedUniverse, params.chapterIndex);
    const worldContext = buildUniverseContext(preparedUniverse, { relatedEntityIds: deriveContextEntityIds(preparedUniverse, params.activeCharacterIds), maxTimeline: 4 });
    const profileCtx = buildProfileContext(preparedUniverse.storyProfile);
    const langMandateText = langMandate(params.lang ?? preparedUniverse.lang ?? 'pt');
    const weaverPrompt = getAgentPrompt(preparedUniverse, 'weaver');

    const systemPrompt = `${weaverPrompt}

You are planning the structure of a single chapter.
CRITICAL CONTINUITY RULES:
- The chapter MUST directly continue from where the previous chapter ended.
- If there is a cliffhanger or open plot thread, it MUST be addressed or actively developed.
- The POV character must remain consistent with the established protagonist unless the plot explicitly requires a change.
- Do NOT reset to a new status quo — the previous chapter's consequences carry forward.
The FORMAT_SPEC in the profile tells you how many scenes fit in a chapter.
Output a structured plan — do NOT write prose.
CONCISION MANDATE: Each "beat" field must be ONE sentence, maximum 20 words. No elaboration.
COMPLETENESS MANDATE:
- You MUST fill chapterTitle, scenes, chapterSummary, and endHook.
- chapterSummary must be a full paragraph with at least 2 complete sentences.
- endHook must be a full sentence that creates immediate forward pull.
- scenes must contain at least 5 beats.
- Never leave summary or hook blank.`;

    const userPrompt = `
        ${langMandateText}
        ${profileCtx}
        ${worldContext}
        ${memoryCtx}

        === DIRECTOR GUIDANCE ===
        Narrative Pressure: ${preparedUniverse.narrativeMemory?.directorGuidance?.narrativePressure || 'Keep escalation coherent and avoid rush.'}
        Character Focus: ${preparedUniverse.narrativeMemory?.directorGuidance?.characterFocus || 'Keep the protagonist active.'}
        Faction Pressure: ${preparedUniverse.narrativeMemory?.directorGuidance?.factionPressure || 'Keep the world politically alive.'}
        Loop Priority: ${preparedUniverse.narrativeMemory?.directorGuidance?.loopPriority || 'Advance the most urgent unresolved thread.'}
        Thematic Constraint: ${preparedUniverse.narrativeMemory?.directorGuidance?.thematicConstraint || 'Let consequence and theme press into each scene.'}

        === ASSIGNMENT ===
        Title/Idea: "${params.title}"
        Plot Direction: "${params.plotDirection}"
        Tone: ${params.tone}
        Focus: ${params.focus}

        ACTIVE CHARACTERS:
        ${buildCompactCharacterList(preparedUniverse)}

        Return only valid JSON:
        {
          "chapterTitle": "Title for this chapter",
          "scenes": [
            { "beat": "What happens", "characters": ["Character Name"], "tension": "rising/peak/falling" }
          ],
          "chapterSummary": "One paragraph summary of the whole chapter",
          "endHook": "The cliffhanger or question that pulls the reader to the next chapter"
        }
        All 4 fields are mandatory. If you are unsure, infer the missing parts from the chapter logic instead of leaving them empty.
        `;

    const normalizePlan = (plan: Partial<WeaverPlan> | null | undefined, fallbackLabel: string): WeaverPlan => {
        const safeScenes = Array.isArray(plan?.scenes)
            ? plan!.scenes
                .filter(scene => scene && typeof scene.beat === 'string' && scene.beat.trim().length > 0)
                .map(scene => ({
                    beat: scene.beat.trim(),
                    characters: Array.isArray(scene.characters) ? scene.characters.filter(Boolean) : [],
                    tension: typeof scene.tension === 'string' && scene.tension.trim().length > 0 ? scene.tension.trim() : 'rising',
                }))
            : [];

        const inferredSummary = safeScenes.length > 0
            ? safeScenes.map(scene => scene.beat).slice(0, 3).join(' ')
            : params.plotDirection.trim();
        const inferredHook = safeScenes.length > 0
            ? safeScenes[safeScenes.length - 1].beat
            : params.plotDirection.trim();

        return {
            chapterTitle: plan?.chapterTitle?.trim() || params.title.trim() || fallbackLabel,
            scenes: safeScenes,
            chapterSummary: plan?.chapterSummary?.trim() || inferredSummary || (params.lang === 'en' ? 'The chapter develops the chosen conflict and pushes the protagonist into a harder next move.' : 'O capítulo desenvolve o conflito escolhido e empurra o protagonista para um próximo movimento mais difícil.'),
            endHook: plan?.endHook?.trim() || inferredHook || (params.lang === 'en' ? 'The chapter ends with a new threat already in motion.' : 'O capítulo termina com uma nova ameaça já em movimento.'),
        };
    };

    const needsRepair = (plan: WeaverPlan) =>
        !plan.chapterTitle.trim() ||
        plan.scenes.length < 3 ||
        plan.chapterSummary.trim().length < 60 ||
        plan.endHook.trim().length < 24;

    const keys = loadApiKeys();
    const preferred = keys?.preferredProvider ?? 'auto';
    const weaverPlannerProvider = preferred === 'auto'
        ? (keys?.cerebras?.trim() ? 'cerebras' as const : 'auto' as const)
        : preferred;
    const weaverPlannerModel = weaverPlannerProvider === 'cerebras' ? CEREBRAS_WEAVER_MODEL : undefined;

    const repairPlan = async (plan: WeaverPlan, fallbackLabel: string): Promise<WeaverPlan> => {
        const repaired = await chatJson<WeaverPlan>({
            system: `${systemPrompt}

You are repairing an incomplete chapter plan.
Keep the same premise, but fill any missing or weak fields so the plan becomes fully usable.
Return valid JSON only.`,
            user: `${userPrompt}

INCOMPLETE PLAN TO REPAIR:
${JSON.stringify(plan, null, 2)}

Repair it now. Keep the same title direction, but make the summary and hook complete and ensure there are at least 5 useful beats.`,
            fallback: plan,
            model: weaverPlannerModel,
            temperature: 0.35,
            label: `${fallbackLabel} · Repair`,
            maxTokens: 4000,
            provider: weaverPlannerProvider,
        });

        return normalizePlan(repaired, fallbackLabel);
    };

    // Three calls with increasing temperature to force creative divergence
    const configs = [
        { temperature: 0.45, label: 'Weaver · Plano A' },
        { temperature: 0.65, label: 'Weaver · Plano B' },
        { temperature: 0.82, label: 'Weaver · Plano C' },
    ];

    emitAgentOutput({ agent: 'weaver', label: 'Weaver · BVSR (3 planos)', status: 'thinking' });
    const normalized: WeaverPlan[] = [];
    for (let index = 0; index < configs.length; index++) {
        const { temperature, label } = configs[index];
        const fallbackLabel = label.split(' ?? ')[1] || `Plan ${index + 1}`;
        const result = await chatJson<WeaverPlan>({
            system: systemPrompt,
            user: userPrompt,
            fallback: { chapterTitle: fallbackLabel, scenes: [], chapterSummary: '', endHook: '' },
            model: weaverPlannerModel,
            temperature,
            label,
            maxTokens: 4000,
            provider: weaverPlannerProvider,
        });
        const plan = normalizePlan(result, fallbackLabel);
        normalized.push(needsRepair(plan) ? await repairPlan(plan, fallbackLabel) : plan);

        if (index < configs.length - 1 && WEAVER_PLAN_STAGGER_MS > 0) {
            await wait(WEAVER_PLAN_STAGGER_MS);
        }
    }

    emitAgentOutput({ agent: 'weaver', label: 'Weaver · BVSR (3 planos)', status: 'done', summary: `${normalized.filter(p => p?.chapterTitle).length} planos gerados` });

    return normalized.filter((p): p is WeaverPlan => Boolean(p?.chapterTitle));
};

/** @deprecated — absorbed by Pass 3 automatic extraction. Kept for backward compat. */
export const extractLoreFromChapter = async (chapter: Chapter, universe: Universe): Promise<{ newRules: CodexEntry[], newFactions: CodexEntry[] }> => {
    const context = buildUniverseContext(universe);
    const chroniclerPrompt = getAgentPrompt(universe, 'chronicler');
    const langMandateText = langMandate(universe.lang ?? 'pt');

    const data = await chatJson<{
        newRules?: Array<{ title: string; content: string }>;
        newFactions?: Array<{ title: string; content: string }>;
    }>({
        system: chroniclerPrompt,
        user: `
        ${langMandateText}
        EXISTING CODEX:
        ${context}

        NEW CHAPTER:
        ${chapter.content}

        Return only valid JSON with this exact shape:
        {
          "newRules": [{ "title": "Name of rule/magic/location", "content": "Description" }],
          "newFactions": [{ "title": "Name of group", "content": "Description" }]
        }
        If nothing new is found, return empty arrays.
        `,
        fallback: {},
    });

    return {
        newRules: (data.newRules || []).map((r) => ({ id: generateId(), aliases: [], aiVisibility: DEFAULT_AI_VISIBILITY, ...r })),
        newFactions: (data.newFactions || []).map((f) => ({ id: generateId(), aliases: [], aiVisibility: DEFAULT_AI_VISIBILITY, ...f }))
    };
};

export const reviewChapterWithArbiter = async (chapter: Chapter, universe: Universe): Promise<ArbiterIssue[]> => {
    const codexContext = buildUniverseContext(universe);
    const arbiterPrompt = getAgentPrompt(universe, 'arbiter');

    // Build character roster with alive/dead status
    const characterRoster = universe.characters.length > 0
        ? universe.characters.map(c =>
            `- ${c.name} [${c.status}] | Role: ${c.role} | Faction: ${c.faction}`
          ).join('\n')
        : 'No characters registered.';

    // Build character memory states if available
    const mem = universe.narrativeMemory;
    const memoryBlock = mem
        ? `NARRATIVE MEMORY — Character States:
${mem.characterStates.map(cs =>
    `- ${cs.name} [${cs.status}]${cs.location ? ` @ ${cs.location}` : ''}${cs.emotionalState ? ` | mood: ${cs.emotionalState}` : ''}${cs.lastAction ? ` | last action: ${cs.lastAction}` : ''}`
).join('\n')}

OPEN PLOT LOOPS (unresolved threads):
${mem.openLoops.filter(l => !l.resolved).map(l => `- [introduced Ch.${l.introduced + 1}] ${l.description}`).join('\n') || 'None.'}

RECENT EVENTS:
${mem.recentEvents.join('\n') || 'None.'}`
        : 'No narrative memory recorded yet.';

    // Build story history
    const chapterIdx = universe.chapters.findIndex(c => c.id === chapter.id);
    const startIdx = Math.max(0, chapterIdx - 3);
    const prevChapters = chapterIdx > 0
        ? universe.chapters.slice(startIdx, chapterIdx).map((c, i) =>
            `Chapter ${startIdx + i + 1} [${c.title}]: ${c.summary}${c.endHook ? ` | Ends on: ${c.endHook}` : ''}`
          ).join('\n')
        : 'This is the first chapter.';

    const data = await chatJson<{ issues?: ArbiterIssue[] }>({
        system: arbiterPrompt,
        user: `
=== WORLD CODEX ===
${codexContext}

=== CHARACTER ROSTER (with alive/dead status) ===
${characterRoster}

=== STORY HISTORY (previous chapters) ===
${prevChapters}

=== NARRATIVE MEMORY ===
${memoryBlock}

=== CHAPTER TO REVIEW: "${chapter.title}" ===
${chapter.content}

Return ONLY valid JSON with this exact shape — no prose outside the JSON:
{
  "issues": [
    {
      "severity": "critical" | "major" | "minor",
      "type": "continuity" | "pacing" | "character" | "magic_rule" | "timeline" | "logic",
      "description": "Clear explanation of the problem and what specifically in the text caused it.",
      "suggestion": "Specific actionable fix to resolve this issue in the rewrite."
    }
  ]
}
If no real issues are found, return { "issues": [] }.`,
        fallback: {},
        label: 'Arbiter · Revisão',
    });

    return (data.issues || []).filter(
        (i): i is ArbiterIssue =>
            typeof i === 'object' && i !== null &&
            typeof i.description === 'string' && i.description.trim().length > 0
    );
};

export const rewriteChapterBySuggestions = async (
    chapter: Chapter,
    issues: ArbiterIssue[],
    universe: Universe
): Promise<string> => {
    const worldCtx = buildUniverseContext(universe);
    const memCtx = buildMemoryContext(universe, universe.chapters.findIndex(c => c.id === chapter.id));
    const bardPrompt = getAgentPrompt(universe, 'bard');

    const issueList = issues.map((issue, i) =>
        `${i + 1}. [${issue.severity.toUpperCase()} / ${issue.type}] ${issue.description}\n   FIX: ${issue.suggestion}`
    ).join('\n\n');

    const prose = await chat({
        system: bardPrompt,
        user: `You are rewriting an existing chapter to fix specific narrative issues identified by the Arbiter.
Preserve the story events, characters, and chapter title. Rewrite the full chapter prose — do not summarize.

=== WORLD CONTEXT ===
${worldCtx}

=== NARRATIVE MEMORY ===
${memCtx}

=== ISSUES TO FIX (apply ALL of them) ===
${issueList}

=== ORIGINAL CHAPTER: "${chapter.title}" ===
${chapter.content}

Write the full rewritten chapter below. Output continuous prose only — no headers, no numbered sections, no preamble, no closing remarks.`,
        label: 'Bard · Reescrita',
        provider: getPreferredHighCapabilityProvider(),
    }).catch(() => chapter.content);

    return stripLLMPrefixes(prose);
};

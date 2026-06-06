import { createPortraitUrl } from '../../utils/portraits';
import type { ChapterGenerationParams, Character, GenerationQualityMode, StoryProfile, Universe, UniverseIdea, VisualAsset } from '../../types';
import { DEFAULT_TRACKING, createLayeredTruthBundle, ensureCodexEntryDefaults, ensureSyncMeta, ensureUniverseDefaults, normalizeAliasList, normalizeTitle } from './canon';
import { buildImagePlaceholder, getAgentPrompt, pickBackground, pickFactionArchetypes } from './context';
import { generateChapterThreePass } from './chapterPipeline';
import { applyChroniclerSideEffects } from './loreArbiter';
import { buildProfileContext, chatJson, emitAgentOutput, generateId, isEconomyMode, langMandate } from './llm';
import {
    getCreateNewUniverseFallback,
    getArchitectFallback,
    getSoulforgerFallback,
    getUniverseIdeaPrompt,
    getCreateNewUniversePrompt,
    getArchitectUserPrompt,
    getSoulforgerUserPrompt
} from './prompts';

export const generateUniverseIdea = async (profile?: StoryProfile, lang?: 'pt' | 'en'): Promise<UniverseIdea> => {
    const fallback = { name: 'The Default Realm', description: 'A fallback world generated offline.' };
    const profileCtx = buildProfileContext(profile);
    const effectiveLang = lang ?? profile?.lang ?? 'pt';
    const langMandateText = langMandate(effectiveLang);

    emitAgentOutput({ agent: 'architect', label: 'Gênesis · Ideia do Universo', status: 'thinking' });
    const data = await chatJson<UniverseIdea>({
        user: `${langMandateText}\n${profileCtx}\n${getUniverseIdeaPrompt(profileCtx)}`,
        fallback,
        label: 'Gênesis · Ideia do Universo',
        maxTokens: 120,
    });
    emitAgentOutput({ agent: 'architect', label: 'Gênesis · Ideia do Universo', status: 'done', summary: data.name || fallback.name, detail: data.description || fallback.description });

    return {
        name: data.name || fallback.name,
        description: data.description || fallback.description,
        profile: profile ? { ...profile, lang: effectiveLang } : { themes: [], archetypes: [], lang: effectiveLang },
    };
};

export const createNewUniverse = async (idea: UniverseIdea): Promise<Universe> => {
    const newUniverse: Universe = {
        id: generateId(),
        name: idea.name,
        subtitle: '',
        description: idea.description,
        lastGenerated: new Date().toISOString(),
        codex: {
            overview: `Bem-vindo a ${idea.name}. ${idea.description}`,
            timeline: [],
            factions: [],
            rules: [],
        },
        characters: [],
        chapters: [],
        assets: { visual: [], sound: [] },
        storyProfile: idea.profile,
        notesPrivate: '',
        syncMeta: ensureSyncMeta(),
    };

    const profileCtx = buildProfileContext(idea.profile);
    const hasPremiseCNU = !!(idea.profile?.premise?.trim());
    const factionSeedCNU = !hasPremiseCNU ? pickFactionArchetypes(2).map(h => `- ${h}`).join('\n') : '';
    const effectiveLang = idea.profile?.lang ?? 'pt';
    const fallbackCNU = getCreateNewUniverseFallback(effectiveLang);

    const data = await chatJson<{
        factions?: Array<{ title: string; content: string; belief?: string; myth?: string }>;
        rules?: Array<{ title: string; content: string; belief?: string; myth?: string }>;
    }>({
        user: getCreateNewUniversePrompt(profileCtx, idea.name, idea.description, factionSeedCNU),
        fallback: fallbackCNU,
        label: 'Architect · Facções & Regras',
        maxTokens: 400,
    });

    if (data.factions) newUniverse.codex.factions = data.factions.map((f) => ensureCodexEntryDefaults({
        id: generateId(),
        title: f.title,
        content: f.content,
        aliases: [],
        aiVisibility: 'tracked',
        truth: createLayeredTruthBundle(`faction:${normalizeTitle(f.title)}`, f.content, { belief: f.belief, myth: f.myth }),
    }));
    if (data.rules) newUniverse.codex.rules = data.rules.map((r) => ensureCodexEntryDefaults({
        id: generateId(),
        title: r.title,
        content: r.content,
        aliases: [],
        aiVisibility: 'tracked',
        truth: createLayeredTruthBundle(`rule:${normalizeTitle(r.title)}`, r.content, { belief: r.belief, myth: r.myth }),
    }));

    return ensureUniverseDefaults(newUniverse);
};

// ═══════════════════════════════════════════════════════════════════════════
// GENESIS — Minimal Canon: anchors → protagonist → chapter 1 → Chronicler
// ═══════════════════════════════════════════════════════════════════════════

export const generateFullUniverseGenesis = async (
    idea: UniverseIdea,
    onProgress: (step: string) => void,
    qualityMode: GenerationQualityMode = 'balanced'
) => {
    const compactMode = isEconomyMode(qualityMode);
    const profileCtx = buildProfileContext(idea.profile, compactMode);
    const effectiveLang = idea.profile?.lang ?? 'pt';
    const langMandateText = langMandate(effectiveLang);
    const hasPremise = !!(idea.profile?.premise?.trim());
    const factionSeed = !hasPremise ? pickFactionArchetypes(compactMode ? 2 : 3).map(h => `- ${h}`).join('\n') : '';
    const bgSeed = !hasPremise ? pickBackground() : '';
    const premiseLock = hasPremise
        ? '\nPREMISE LOCK — NON-NEGOTIABLE: ALL world structure, factions, title, setting, conflict, and protagonist MUST derive directly from the user premise. Literary influences and tone are STYLE parameters — they shape HOW the premise is told, not WHAT is invented.\n'
        : '';
    let uni: Universe = {
        id: generateId(),
        name: idea.name,
        description: idea.description,
        lastGenerated: new Date().toISOString(),
        lang: effectiveLang,
        codex: { overview: idea.description, timeline: [], factions: [], rules: [] },
        characters: [],
        chapters: [],
        assets: { visual: [], sound: [] },
        agentConfigs: {},
        storyProfile: idea.profile,
    };

    // ── Step 1: Universe Idea + Minimal Anchors — single merged Architect call ──
    onProgress('anchors');
    const isGenesisFromProfile = !idea.name;
    const stepLabel = isGenesisFromProfile ? 'Architect · Universo & Âncoras' : 'Architect · Âncoras';
    emitAgentOutput({ agent: 'architect', label: stepLabel, status: 'thinking' });
    const architectPrompt = getAgentPrompt(uni, 'architect', compactMode);
    const fallbackAnchors = getArchitectFallback(effectiveLang, idea.name, idea.description);

    const anchorData = await chatJson<{
        name?: string;
        description?: string;
        overview?: string;
        setting?: string;
        settingBelief?: string;
        settingMyth?: string;
        conflict?: string;
        conflictBelief?: string;
        conflictMyth?: string;
        factions?: Array<{ title: string; content: string; belief?: string; myth?: string }>;
    }>({
        system: architectPrompt,
        user: `${langMandateText}\n${getArchitectUserPrompt(effectiveLang, profileCtx, premiseLock, factionSeed, isGenesisFromProfile, idea.name, idea.description)}`,
        fallback: fallbackAnchors,
        temperature: 0.5,
        label: stepLabel,
        maxTokens: 8192,
    });

    if (isGenesisFromProfile && anchorData.name) {
        uni.name = anchorData.name;
        uni.description = anchorData.description || uni.name;
    }

    emitAgentOutput({ agent: 'architect', label: stepLabel, status: 'done', summary: anchorData.overview?.slice(0, 120) || (anchorData.name ?? 'Âncoras criadas'), detail: JSON.stringify(anchorData, null, 2) });

    uni.codex.overview = anchorData.overview || uni.codex.overview;
    uni.codex.factions = (anchorData.factions || []).map(x => ensureCodexEntryDefaults({
        id: generateId(),
        title: x.title,
        content: x.content,
        aliases: [],
        aiVisibility: 'tracked',
        truth: createLayeredTruthBundle(`faction:${normalizeTitle(x.title)}`, x.content, { belief: x.belief, myth: x.myth }),
    }));

    if (anchorData.setting) {
        uni.codex.rules.push(ensureCodexEntryDefaults({
            id: generateId(),
            title: 'Initial Setting',
            content: anchorData.setting,
            aliases: ['Abertura', 'Cenario inicial'],
            aiVisibility: 'global',
            truth: createLayeredTruthBundle('rule:initial-setting', anchorData.setting, { belief: anchorData.settingBelief, myth: anchorData.settingMyth }),
        }));
    }
    if (anchorData.conflict) {
        uni.codex.rules.push(ensureCodexEntryDefaults({
            id: generateId(),
            title: 'Central Conflict',
            content: anchorData.conflict,
            aliases: ['Conflito central'],
            aiVisibility: 'global',
            truth: createLayeredTruthBundle('rule:central-conflict', anchorData.conflict, { belief: anchorData.conflictBelief, myth: anchorData.conflictMyth }),
        }));
    }

    // ── Step 2: Protagonist seed (one Soulforger call) ──
    onProgress('characters');
    emitAgentOutput({ agent: 'soulforger', label: 'Soulforger · Protagonista', status: 'thinking' });
    const soulforgerPrompt = getAgentPrompt(uni, 'soulforger', compactMode);
    const factionsList = uni.codex.factions.map(f => f.title).join(', ');
    const fallbackProtagonist = getSoulforgerFallback(effectiveLang);

    const protData = await chatJson<{
        name?: string;
        aliases?: string[];
        role?: Character['role'];
        faction?: string;
        bio?: string;
        age?: number;
        alignment?: string;
        ghost?: string;
        lie?: string;
    }>({
        system: soulforgerPrompt,
        user: `${langMandateText}\n${getSoulforgerUserPrompt(effectiveLang, profileCtx, uni.name, uni.codex.overview, factionsList, bgSeed)}`,
        fallback: fallbackProtagonist,
        temperature: 0.5,
        label: 'Soulforger · Protagonista',
        maxTokens: compactMode ? 1400 : 1800,
    });

    emitAgentOutput({ agent: 'soulforger', label: 'Soulforger · Protagonista', status: 'done', summary: protData.name || '⚠️ Protagonista criado sem nome — veja detail', detail: JSON.stringify(protData, null, 2) });

    const protName = protData.name || (effectiveLang === 'en' ? 'Unknown Hero' : 'Herói Desconhecido');
    const protagonist: Character = {
        id: generateId(),
        name: protName,
        aliases: normalizeAliasList(protData.aliases),
        role: protData.role || 'Protagonista',
        faction: (protData.faction || '').trim(),
        age: protData.age || 25,
        alignment: protData.alignment || 'N/A',
        bio: protData.bio || (effectiveLang === 'en' ? 'A mysterious figure.' : 'Uma figura misteriosa.'),
        ghost: protData.ghost,
        coreLie: protData.lie,
        status: 'Vivo',
        notesPrivate: '',
        aiVisibility: 'global',
        tracking: { ...DEFAULT_TRACKING },
        relationships: [],
        chapters: [],
        imageUrl: createPortraitUrl({
            name: protName,
            role: protData.role || 'Protagonista',
            faction: (protData.faction || '').trim(),
            seed: `${protName}|${protData.bio || ''}`,
            size: 768,
        }),
    };
    uni.characters.push(protagonist);

    // ── Step 3: Chapter 1 via three-pass pipeline (Weaver bypassed — fixed genesis plot) ──
    onProgress('writing_intro');
    const rawSetting = anchorData.setting || uni.name;
    const setting = rawSetting.split(/[,\-—]/)[0].trim();
    const genesisScenes = effectiveLang === 'en' ? [
        { beat: `${protagonist.name} works through a concrete task at ${setting} when a detail in the environment proves one of their protections has been disturbed.`, characters: [protagonist.name], tension: 'rising' },
        { beat: `${protagonist.name} tests the disturbance with their own body or tools, and the contact forces a live physical echo of the Ghost without slipping into flashback summary.`, characters: [protagonist.name], tension: 'rising' },
        { beat: `A messenger, witness, customer, or intruder arrives carrying evidence that turns the world conflict into a personal threat for ${protagonist.name}.`, characters: [protagonist.name], tension: 'rising' },
        { beat: `${protagonist.name} extracts or recognizes one hard fact that reveals the threat was aimed at them specifically, not at random.`, characters: [protagonist.name], tension: 'peak' },
        { beat: `${protagonist.name} chooses an immediate course of action that burns a bridge, marks an enemy, or exposes them to retaliation.`, characters: [protagonist.name], tension: 'peak' },
    ] : [
        { beat: `${protagonist.name} trabalha em uma tarefa concreta em ${setting} quando um detalhe do ambiente prova que uma de suas proteções foi violada.`, characters: [protagonist.name], tension: 'rising' },
        { beat: `${protagonist.name} testa a violação com o próprio corpo ou com suas ferramentas, e o contato força um eco físico do Ghost sem cair em flashback resumido.`, characters: [protagonist.name], tension: 'rising' },
        { beat: `Um mensageiro, testemunha, cliente ou intruso chega carregando uma evidência que transforma o conflito do mundo em ameaça pessoal para ${protagonist.name}.`, characters: [protagonist.name], tension: 'rising' },
        { beat: `${protagonist.name} extrai ou reconhece um fato duro que revela que a ameaça foi armada especificamente para atingi-lo, e não ao acaso.`, characters: [protagonist.name], tension: 'peak' },
        { beat: `${protagonist.name} escolhe uma ação imediata que queima uma ponte, marca um inimigo ou o expõe a represália direta.`, characters: [protagonist.name], tension: 'peak' },
    ];

    const chapterTitle = effectiveLang === 'en' ? 'The Beginning' : 'O Começo';
    const chapterParams: ChapterGenerationParams = {
        title: chapterTitle,
        plotDirection: effectiveLang === 'en'
            ? `Open with a concrete task at ${setting}, let the Ghost (${protData.ghost || 'hidden pain'}) break through physical contact, then turn the world conflict into a targeted personal threat. End with a retaliatory choice.`
            : `Abra com uma tarefa concreta em ${setting}, deixe o Ghost (${protData.ghost || 'dor oculta'}) romper por contato físico, depois transforme o conflito do mundo em uma ameaça pessoal direcionada. Termine com uma escolha de retaliação.`,
        activeCharacterIds: [protagonist.id],
        tone: idea.profile?.tone ?? 'Dramático',
        focus: 'Introspecção',
        lang: effectiveLang,
        qualityMode,
        skipWeaver: true,
        prebuiltPlan: {
            chapterTitle,
            scenes: genesisScenes,
            chapterSummary: effectiveLang === 'en'
                ? `${protagonist.name} is introduced in their daily world at ${setting}. Their Ghost surfaces through action. The inciting incident strikes. They make a first irreversible choice.`
                : `${protagonist.name} é apresentado em seu mundo cotidiano em ${setting}. O Ghost emerge por meio de ação. O incidente incitante irrompe. A primeira escolha irreversível é tomada.`,
            endHook: effectiveLang === 'en'
                ? `${protagonist.name} has crossed a threshold from which there is no return — the real story begins.`
                : `${protagonist.name} cruzou um limiar sem retorno — a história real começa.`,
        },
    };
    const { chapter, chroniclerOutput } = await generateChapterThreePass(uni, chapterParams);
    chapter.title = (effectiveLang === 'en' ? 'Chapter 1: ' : 'Capítulo 1: ') + chapter.title;
    uni.chapters.push(chapter);

    // ── Step 4: Chronicler applies extracted facts to the universe codex ──
    onProgress('chronicler');
    if (chroniclerOutput) {
        uni = await applyChroniclerSideEffects(uni, chroniclerOutput, 0, chapter.id);
    }

    onProgress('done');
    return ensureUniverseDefaults(uni);
};

export const generateLongformGenesisBase = async (
    profile: StoryProfile,
    onProgress: (step: string) => void,
    lang?: 'pt' | 'en',
    qualityMode: GenerationQualityMode = 'economy'
): Promise<Universe> => {
    const profileWithLang = lang ? { ...profile, lang } : profile;
    const effectiveLang = lang ?? (profile as StoryProfile & { lang?: string }).lang ?? 'pt';
    const skeletonIdea: UniverseIdea = { name: '', description: '', profile: { ...profileWithLang, lang: effectiveLang as 'pt' | 'en' } };
    const compactMode = isEconomyMode(qualityMode);
    const profileCtx = buildProfileContext(skeletonIdea.profile, compactMode);
    const langMandateText = langMandate(effectiveLang);
    const hasPremise = !!(skeletonIdea.profile?.premise?.trim());
    const factionSeed = !hasPremise ? pickFactionArchetypes(compactMode ? 2 : 3).map(h => `- ${h}`).join('\n') : '';
    const bgSeed = !hasPremise ? pickBackground() : '';
    const premiseLock = hasPremise
        ? '\nPREMISE LOCK — NON-NEGOTIABLE: ALL world structure, factions, title, setting, conflict, and protagonist MUST derive directly from the user premise. Literary influences and tone are STYLE parameters — they shape HOW the premise is told, not WHAT is invented.\n'
        : '';

    let uni: Universe = {
        id: generateId(),
        name: '',
        description: '',
        lastGenerated: new Date().toISOString(),
        lang: effectiveLang,
        codex: { overview: '', timeline: [], factions: [], rules: [] },
        characters: [],
        chapters: [],
        assets: { visual: [], sound: [] },
        agentConfigs: {},
        storyProfile: skeletonIdea.profile,
    };

    onProgress('anchors');
    const stepLabel = 'Architect · Universo e Ancoras';
    emitAgentOutput({ agent: 'architect', label: stepLabel, status: 'thinking' });
    const architectPrompt = getAgentPrompt(uni, 'architect', compactMode);
    const fallbackAnchors = getArchitectFallback(effectiveLang, skeletonIdea.name, skeletonIdea.description);

    const anchorData = await chatJson<{
        name?: string;
        description?: string;
        overview?: string;
        setting?: string;
        settingBelief?: string;
        settingMyth?: string;
        conflict?: string;
        conflictBelief?: string;
        conflictMyth?: string;
        factions?: Array<{ title: string; content: string; belief?: string; myth?: string }>;
    }>({
        system: architectPrompt,
        user: `${langMandateText}\n${getArchitectUserPrompt(effectiveLang, profileCtx, premiseLock, factionSeed, true, skeletonIdea.name, skeletonIdea.description)}`,
        fallback: fallbackAnchors,
        temperature: 0.5,
        label: stepLabel,
        maxTokens: 8192,
    });

    if (anchorData.name) {
        uni.name = anchorData.name;
        uni.description = anchorData.description || anchorData.name;
    }

    emitAgentOutput({ agent: 'architect', label: stepLabel, status: 'done', summary: anchorData.overview?.slice(0, 120) || (anchorData.name ?? 'Ancoras criadas'), detail: JSON.stringify(anchorData, null, 2) });

    uni.codex.overview = anchorData.overview || uni.description;
    uni.codex.factions = (anchorData.factions || []).map(x => ensureCodexEntryDefaults({
        id: generateId(),
        title: x.title,
        content: x.content,
        aliases: [],
        aiVisibility: 'tracked',
        truth: createLayeredTruthBundle(`faction:${normalizeTitle(x.title)}`, x.content, { belief: x.belief, myth: x.myth }),
    }));

    if (anchorData.setting) {
        uni.codex.rules.push(ensureCodexEntryDefaults({
            id: generateId(),
            title: 'Initial Setting',
            content: anchorData.setting,
            aliases: ['Abertura', 'Cenario inicial'],
            aiVisibility: 'global',
            truth: createLayeredTruthBundle('rule:initial-setting', anchorData.setting, { belief: anchorData.settingBelief, myth: anchorData.settingMyth }),
        }));
    }
    if (anchorData.conflict) {
        uni.codex.rules.push(ensureCodexEntryDefaults({
            id: generateId(),
            title: 'Central Conflict',
            content: anchorData.conflict,
            aliases: ['Conflito central'],
            aiVisibility: 'global',
            truth: createLayeredTruthBundle('rule:central-conflict', anchorData.conflict, { belief: anchorData.conflictBelief, myth: anchorData.conflictMyth }),
        }));
    }

    onProgress('characters');
    emitAgentOutput({ agent: 'soulforger', label: 'Soulforger · Protagonista', status: 'thinking' });
    const soulforgerPrompt = getAgentPrompt(uni, 'soulforger', compactMode);
    const factionsList = uni.codex.factions.map(f => f.title).join(', ');
    const fallbackProtagonist = getSoulforgerFallback(effectiveLang);

    const protData = await chatJson<{
        name?: string;
        aliases?: string[];
        role?: Character['role'];
        faction?: string;
        bio?: string;
        age?: number;
        alignment?: string;
        ghost?: string;
        lie?: string;
    }>({
        system: soulforgerPrompt,
        user: `${langMandateText}\n${getSoulforgerUserPrompt(effectiveLang, profileCtx, uni.name, uni.codex.overview, factionsList, bgSeed)}`,
        fallback: fallbackProtagonist,
        temperature: 0.5,
        label: 'Soulforger · Protagonista',
        maxTokens: 8192,
    });

    emitAgentOutput({ agent: 'soulforger', label: 'Soulforger · Protagonista', status: 'done', summary: protData.name || 'Protagonista criado sem nome — veja detail', detail: JSON.stringify(protData, null, 2) });

    const protName = protData.name || (effectiveLang === 'en' ? 'Unknown Hero' : 'Herói Desconhecido');
    uni.characters.push({
        id: generateId(),
        name: protName,
        aliases: normalizeAliasList(protData.aliases),
        role: protData.role || 'Protagonista',
        faction: (protData.faction || '').trim(),
        age: protData.age || 25,
        alignment: protData.alignment || 'N/A',
        bio: protData.bio || (effectiveLang === 'en' ? 'A mysterious figure.' : 'Uma figura misteriosa.'),
        ghost: protData.ghost,
        coreLie: protData.lie,
        status: 'Vivo',
        notesPrivate: '',
        aiVisibility: 'global',
        tracking: { ...DEFAULT_TRACKING },
        relationships: [],
        chapters: [],
        imageUrl: createPortraitUrl({
            name: protName,
            role: protData.role || 'Protagonista',
            faction: (protData.faction || '').trim(),
            seed: `${protName}|${protData.bio || ''}`,
            size: 768,
        }),
    });

    return ensureUniverseDefaults(uni);
};

export const generateDivineGenesis = async (
    profile: StoryProfile,
    onProgress: (step: string) => void,
    lang?: 'pt' | 'en',
    qualityMode: GenerationQualityMode = 'balanced'
): Promise<Universe> => {
    const profileWithLang = lang ? { ...profile, lang } : profile;
    const effectiveLang = lang ?? (profile as StoryProfile & { lang?: string }).lang ?? 'pt';
    const skeletonIdea: UniverseIdea = { name: '', description: '', profile: { ...profileWithLang, lang: effectiveLang as 'pt' | 'en' } };
    return generateFullUniverseGenesis(skeletonIdea, onProgress, qualityMode);
};

export const generateImage = async (prompt: string): Promise<VisualAsset> => {
    return {
        id: generateId(),
        url: buildImagePlaceholder(prompt, 'Mythos Engine Placeholder'),
        prompt,
        type: 'concept',
        relatedTo: 'General',
    };
};

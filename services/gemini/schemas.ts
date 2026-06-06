import { z } from 'zod';
import type { DirectorGuidance, Character, WeaverPlan } from '../../types';

// ============================================================================
// ZOD SCHEMAS FOR LLM AGENT VALIDATION
// ============================================================================

export const ZDirectorGuidance = z.object({
    openLoopCount:          z.number().int().min(0),
    loopPriority:           z.string().min(1),
    factionPressure:        z.string().min(1),
    characterFocus:         z.string().min(1),
    thematicConstraint:     z.string().min(1),
    narrativePressure:      z.string().min(1),
    wordsToSetOnCooldown:   z.array(z.string()).default([]),
    cooldownSubstitutions:  z.array(z.object({ term: z.string(), note: z.string() })).default([]),
    rhetoricalBans:         z.array(z.string()).default([]),
    imageryCooldown:        z.array(z.string()).default([]),
    openingConstraint:      z.string().default(''),
    closingConstraint:      z.string().default(''),
    densityTarget:          z.enum(['lean', 'balanced', 'lush']).default('balanced'),
    contradictionSummary:   z.string().default(''),
    liePressureSource:      z.string().default(''),
    protagonistLieStability:z.number().min(1).max(10).default(10),
    ruptureRequired:        z.boolean().default(false),
});

export const ZLongformBlueprint = z.object({
    title: z.string().min(1),
    logline: z.string().min(1),
    promise: z.string().min(1),
    conflictCore: z.string().min(1),
    protagonistFocus: z.string().min(1),
    targetChapters: z.number().int().min(15).max(20),
    minChapters: z.number().int().min(15).max(20),
    maxChapters: z.number().int().min(15).max(20),
    acts: z.array(z.object({
        actIndex: z.number().int().min(1).max(4),
        label: z.string().min(1),
        purpose: z.string().min(1),
        chapterStart: z.number().int().min(1),
        chapterEnd: z.number().int().min(1),
        milestone: z.string().min(1),
    })).length(4),
    milestones: z.array(z.object({
        chapter: z.number().int().min(1),
        label: z.string().min(1),
        objective: z.string().min(1),
    })).min(4),
    chapterMap: z.array(z.object({
        chapterNumber: z.number().int().min(1),
        actIndex: z.number().int().min(1).max(4),
        function: z.enum(['setup', 'inciting_break', 'lock_in', 'complication', 'reversal', 'midpoint', 'descent', 'collapse', 'pre_climax', 'climax', 'aftermath']),
        goal: z.string().min(1),
        milestone: z.string().optional(),
    })).min(15).max(20),
});

export const ZLongformBlueprintCore = z.object({
    title: z.string().min(1),
    logline: z.string().min(1),
    promise: z.string().min(1),
    conflictCore: z.string().min(1),
    protagonistFocus: z.string().min(1),
});

export const ZLongformBlueprintActsPass = z.object({
    acts: z.array(z.object({
        actIndex: z.number().int().min(1).max(4),
        label: z.string().min(1),
        purpose: z.string().min(1),
        milestone: z.string().min(1),
    })).length(4),
    milestones: z.array(z.object({
        chapter: z.number().int().min(1),
        label: z.string().min(1),
        objective: z.string().min(1),
    })).length(4),
});

export const ZLongformBlueprintChapterPass = z.object({
    chapters: z.array(z.object({
        chapterNumber: z.number().int().min(1),
        actIndex: z.number().int().min(1).max(4),
        function: z.enum(['setup', 'inciting_break', 'lock_in', 'complication', 'reversal', 'midpoint', 'descent', 'collapse', 'pre_climax', 'climax', 'aftermath']),
        goal: z.string().min(1),
        milestone: z.string().optional(),
    })),
});

export const ZWeaverPlan = z.object({
    chapterTitle:   z.string(),
    chapterSummary: z.string(),
    endHook:        z.string(),
    scenes: z.array(z.object({
        beat:       z.string(),
        characters: z.array(z.string()),
        tension:    z.string(),
    })),
}) as unknown as z.ZodType<WeaverPlan>;

export const ZSurgicalLectorOutput = z.object({
    replacements: z.array(z.object({
        find:        z.string(),
        replaceWith: z.string(),
    })).default([]),
    wordOveruse:          z.array(z.string()).default([]),
    passiveProtagonist:   z.enum(['sim', 'não']).default('não'),
    sceneObjectiveCheck:  z.enum(['ok', 'complicado', 'falhou']).default('ok'),
    rhetoricalPatternOveruse: z.string().default(''),
    rhetoricalPatternCount: z.number().int().min(0).default(0),
    imageryOveruse: z.array(z.string()).default([]),
    openingSimilarityToRecentChapters: z.enum(['low', 'medium', 'high']).default('low'),
    endingSimilarityToRecentChapters: z.enum(['low', 'medium', 'high']).default('low'),
    severity: z.enum(['low', 'medium', 'high']).default('low'),
    mustRewrite: z.boolean().default(false),
});

export const ZChroniclerOutput = z.object({
    summary:         z.string().min(1),
    characterUpdates: z.array(z.object({
        characterId:    z.string(),
        name:           z.string(),
        status:         z.enum(['Vivo', 'Morto', 'Desconhecido']),
        location:       z.string().optional(),
        emotionalState: z.string().optional(),
        lastAction:     z.string().optional(),
    })).default([]),
    newOpenLoops:     z.array(z.object({ description: z.string() })).default([]),
    resolvedLoopIds:  z.array(z.string()).default([]),
    recentEvents:     z.array(z.string()).default([]),
    newCodex: z.object({
        factions: z.array(z.object({ title: z.string(), content: z.string() })).default([]),
        rules:    z.array(z.object({ title: z.string(), content: z.string() })).default([]),
        timeline: z.array(z.object({ title: z.string(), content: z.string() })).default([]),
    }).default({ factions: [], rules: [], timeline: [] }),
    auditFlags: z.object({
        wordOveruse:          z.array(z.string()).optional(),
        sceneObjectiveCheck:  z.string().optional(),
        passiveProtagonist:   z.string().optional(),
        rhetoricalPatternOveruse: z.string().optional(),
        rhetoricalPatternCount: z.number().optional(),
        imageryOveruse: z.array(z.string()).optional(),
        openingSimilarityToRecentChapters: z.enum(['low', 'medium', 'high']).optional(),
        endingSimilarityToRecentChapters: z.enum(['low', 'medium', 'high']).optional(),
        mustRewrite: z.boolean().optional(),
    }).optional(),
});

export const ZChroniclerLectorOutput = z.object({
    // Lector fields
    replacements: z.array(z.object({
        find:        z.string(),
        replaceWith: z.string(),
    })).default([]),
    wordOveruse:          z.array(z.string()).default([]),
    passiveProtagonist:   z.enum(['sim', 'não']).default('não'),
    sceneObjectiveCheck:  z.enum(['ok', 'complicado', 'falhou']).default('ok'),
    rhetoricalPatternOveruse: z.string().default(''),
    rhetoricalPatternCount: z.number().int().min(0).default(0),
    imageryOveruse: z.array(z.string()).default([]),
    openingSimilarityToRecentChapters: z.enum(['low', 'medium', 'high']).default('low'),
    endingSimilarityToRecentChapters: z.enum(['low', 'medium', 'high']).default('low'),
    severity: z.enum(['low', 'medium', 'high']).default('low'),
    mustRewrite: z.boolean().default(false),

    // Chronicler fields
    summary:         z.string().min(1),
    characterUpdates: z.array(z.object({
        characterId:    z.string(),
        name:           z.string(),
        status:         z.enum(['Vivo', 'Morto', 'Desconhecido']),
        location:       z.string().optional(),
        emotionalState: z.string().optional(),
        lastAction:     z.string().optional(),
    })).default([]),
    newOpenLoops:     z.array(z.object({ description: z.string() })).default([]),
    resolvedLoopIds:  z.array(z.string()).default([]),
    recentEvents:     z.array(z.string()).default([]),
    newCodex: z.object({
        factions: z.array(z.object({ title: z.string(), content: z.string() })).default([]),
        rules:    z.array(z.object({ title: z.string(), content: z.string() })).default([]),
        timeline: z.array(z.object({ title: z.string(), content: z.string() })).default([]),
    }).default({ factions: [], rules: [], timeline: [] }),
});

// ============================================================================
// STATIC SCHEMA DEFAULT FALLBACKS
// ============================================================================

export const DEFAULT_WEAVER_PLAN_FALLBACK = {
    chapterTitle: 'O Rumo do Destino',
    chapterSummary: 'O enredo avança sob novas revelações e tensões crescentes.',
    endHook: 'Uma nova sombra se projeta sobre o amanhã.',
    scenes: [],
};

export const DEFAULT_SURGICAL_LECTOR_FALLBACK = {
    replacements: [],
    wordOveruse: [],
    passiveProtagonist: 'não',
    sceneObjectiveCheck: 'ok',
    rhetoricalPatternOveruse: '',
    rhetoricalPatternCount: 0,
    imageryOveruse: [],
    openingSimilarityToRecentChapters: 'low',
    endingSimilarityToRecentChapters: 'low',
    severity: 'low',
    mustRewrite: false,
    summary: '',
};

export const DEFAULT_CHRONICLER_FALLBACK = {
    summary: 'Resumo não pôde ser gerado devido a um erro técnico.',
    characterUpdates: [],
    newOpenLoops: [],
    resolvedLoopIds: [],
    recentEvents: [],
    newCodex: {
        factions: [],
        rules: [],
        timeline: [],
    },
};

export const DEFAULT_CHRONICLER_LECTOR_FALLBACK = {
    replacements: [],
    wordOveruse: [],
    passiveProtagonist: 'não',
    sceneObjectiveCheck: 'ok',
    rhetoricalPatternOveruse: '',
    rhetoricalPatternCount: 0,
    imageryOveruse: [],
    openingSimilarityToRecentChapters: 'low',
    endingSimilarityToRecentChapters: 'low',
    severity: 'low',
    mustRewrite: false,
    summary: 'Análise concluída com fallback de segurança.',
    characterUpdates: [],
    newOpenLoops: [],
    resolvedLoopIds: [],
    recentEvents: [],
    newCodex: {
        factions: [],
        rules: [],
        timeline: [],
    },
};

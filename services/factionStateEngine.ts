import type {
  CodexEntry,
  EnvironmentalPressure,
  EvidenceSpan,
  FactionState,
  Universe,
  WorldEvent,
} from '../types';

const clampMetric = (value: number): number => Math.max(0, Math.min(100, Math.round(value)));

const generateId = (prefix: string): string =>
  `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;

const normalizeIntensity = (intensity: number): number => Math.max(1, Math.min(10, intensity || 1));

const createDefaultFactionState = (entry: CodexEntry): FactionState => ({
  factionId: entry.id,
  name: entry.title,
  power: 50,
  resources: 50,
  influence: 50,
  territory: 50,
  stability: 50,
  secrecyExposure: 0,
  hostility: {},
  activeObjectives: [],
});

export const ensureFactionStates = (universe: Universe): FactionState[] => {
  const existing = new Map((universe.narrativeMemory?.factionStates ?? []).map(state => [state.factionId, state]));
  return universe.codex.factions.map(faction => existing.get(faction.id) ?? createDefaultFactionState(faction));
};

const applyDelta = (state: FactionState, deltas: Partial<Record<keyof FactionState, number>>): FactionState => ({
  ...state,
  power: clampMetric(state.power + (deltas.power ?? 0)),
  resources: clampMetric(state.resources + (deltas.resources ?? 0)),
  influence: clampMetric(state.influence + (deltas.influence ?? 0)),
  territory: clampMetric(state.territory + (deltas.territory ?? 0)),
  stability: clampMetric(state.stability + (deltas.stability ?? 0)),
  secrecyExposure: clampMetric(state.secrecyExposure + (deltas.secrecyExposure ?? 0)),
});

const urgencyFromState = (state: FactionState, event: WorldEvent): EnvironmentalPressure['urgency'] => {
  if (event.intensity >= 9 || state.stability <= 15 || state.secrecyExposure >= 85) return 'critical';
  if (event.intensity >= 7 || state.stability <= 30 || state.resources <= 25) return 'high';
  if (event.intensity >= 4 || state.stability <= 45) return 'medium';
  return 'low';
};

const eventEvidence = (event: WorldEvent): EvidenceSpan => ({
  excerpt: event.textEvidence,
});

const buildPressure = (state: FactionState, event: WorldEvent): EnvironmentalPressure | null => {
  const urgency = urgencyFromState(state, event);
  const evidence = eventEvidence(event);
  const common = {
    pressureId: generateId('pressure'),
    involvedFactionIds: [state.factionId, event.sourceId].filter(Boolean) as string[],
    urgency,
    evidence,
    confidence: event.confidence,
    status: event.status,
    createdAt: new Date().toISOString(),
  };

  switch (event.type) {
    case 'faction_leader_lost':
      return {
        ...common,
        consequences: [
          `${state.name} loses internal stability after leadership disruption.`,
          'Rival factions may test borders, resources, or legitimacy.',
        ],
        metaNarrativeSuggestion: `Press ${state.name} with a succession dispute or emergency council scene.`,
      };
    case 'faction_resource_loss':
      return {
        ...common,
        consequences: [
          `${state.name} has fewer resources for enforcement and patronage.`,
          'Members may defect, bargain, or become more violent under scarcity.',
        ],
        metaNarrativeSuggestion: `Make scarcity visible through rationing, desperate bargains, or harsher recruitment by ${state.name}.`,
      };
    case 'territory_loss':
      return {
        ...common,
        consequences: [
          `${state.name} loses territorial leverage.`,
          'Border disputes and retaliatory operations become more likely.',
        ],
        metaNarrativeSuggestion: `Use the lost territory as a concrete scene constraint for the next chapter.`,
      };
    case 'secret_exposed':
      return {
        ...common,
        consequences: [
          `${state.name} faces reputational and operational exposure.`,
          'Cover-up attempts can create new allies, victims, or witnesses.',
        ],
        metaNarrativeSuggestion: `Force ${state.name} to either suppress evidence or sacrifice someone to preserve legitimacy.`,
      };
    case 'public_defeat':
      return {
        ...common,
        consequences: [
          `${state.name} loses influence after a visible defeat.`,
          'Opponents gain confidence and neutral groups may shift alignment.',
        ],
        metaNarrativeSuggestion: `Let the Director turn the defeat into a political aftershock instead of a private setback.`,
      };
    case 'public_victory':
      return {
        ...common,
        consequences: [
          `${state.name} gains influence and morale.`,
          'Their opponents are pressured to answer before momentum hardens.',
        ],
        metaNarrativeSuggestion: `Show ${state.name} converting victory into demands, propaganda, or territorial pressure.`,
      };
    default:
      if (urgency === 'low') return null;
      return {
        ...common,
        consequences: [`${state.name} is destabilized by a recent event.`],
        metaNarrativeSuggestion: `Reflect the new pressure on ${state.name} through a visible consequence in the next plan.`,
      };
  }
};

const applyEventToState = (state: FactionState, event: WorldEvent): FactionState => {
  const amount = normalizeIntensity(event.intensity);
  let next = state;

  switch (event.type) {
    case 'faction_leader_lost':
      next = applyDelta(state, { stability: -amount * 5, influence: -amount * 2, power: -amount });
      break;
    case 'faction_resource_gain':
      next = applyDelta(state, { resources: amount * 4, power: amount * 2 });
      break;
    case 'faction_resource_loss':
      next = applyDelta(state, { resources: -amount * 4, stability: -amount * 2 });
      break;
    case 'territory_gain':
      next = applyDelta(state, { territory: amount * 4, influence: amount * 2, resources: amount });
      break;
    case 'territory_loss':
      next = applyDelta(state, { territory: -amount * 4, influence: -amount * 2, stability: -amount });
      break;
    case 'secret_exposed':
      next = applyDelta(state, { secrecyExposure: amount * 7, influence: -amount * 2, stability: -amount * 2 });
      break;
    case 'public_victory':
      next = applyDelta(state, { influence: amount * 3, stability: amount, power: amount });
      break;
    case 'public_defeat':
      next = applyDelta(state, { influence: -amount * 3, stability: -amount * 2, power: -amount });
      break;
    case 'alliance_shift':
    case 'custom':
    default:
      next = applyDelta(state, { stability: -amount });
      break;
  }

  const hostility = { ...next.hostility };
  if (event.sourceId && event.sourceId !== state.factionId) {
    hostility[event.sourceId] = clampMetric((hostility[event.sourceId] ?? 0) + amount * 5);
  }

  return {
    ...next,
    hostility,
    lastUpdatedChapter: event.chapter,
  };
};

export const applyWorldEvents = (
  universe: Universe,
  events: WorldEvent[],
): {
  factionStates: FactionState[];
  environmentalPressures: EnvironmentalPressure[];
} => {
  const statesById = new Map(ensureFactionStates(universe).map(state => [state.factionId, state]));
  const pressures: EnvironmentalPressure[] = [];

  for (const event of events.filter(item => item.confidence >= 0.45 && item.status !== 'obsolete')) {
    const current = statesById.get(event.targetId);
    if (!current) continue;

    const next = applyEventToState(current, event);
    statesById.set(event.targetId, next);

    const pressure = buildPressure(next, event);
    if (pressure) pressures.push(pressure);
  }

  return {
    factionStates: Array.from(statesById.values()),
    environmentalPressures: pressures,
  };
};

export const applyFactionStateEngine = (universe: Universe, events: WorldEvent[]): Universe => {
  const result = applyWorldEvents(universe, events);
  return {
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
      factionStates: result.factionStates,
      worldEvents: [...(universe.narrativeMemory?.worldEvents ?? []), ...events],
      environmentalPressures: [
        ...(universe.narrativeMemory?.environmentalPressures ?? []),
        ...result.environmentalPressures,
      ],
    },
  };
};

export const formatEnvironmentalPressuresForDirector = (pressures: EnvironmentalPressure[]): string => {
  if (pressures.length === 0) return 'No faction pressure emitted.';
  return pressures.map(pressure =>
    `- [${pressure.urgency}] ${pressure.metaNarrativeSuggestion}\n  consequences: ${pressure.consequences.join(' / ')}`
  ).join('\n');
};

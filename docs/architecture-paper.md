# Mythos Engine: arquitetura multiagente para geracao narrativa com memoria em camadas

## Resumo

Mythos Engine e uma aplicacao narrativa multiagente que tenta resolver um problema comum em geracao literaria com LLMs: um unico prompt consegue produzir texto bom em uma sessao curta, mas perde coerencia, consequencia e continuidade quando a obra cresce. A arquitetura atual divide a escrita em agentes especializados, construtores de contexto, memoria narrativa persistente, validacao estruturada por schemas e uma primeira camada de Graph-RAG hibrido associada a um simulador de estado de faccoes.

Este documento descreve a arquitetura real do sistema, a ordem dos agentes, os contratos de prompt, a montagem de contexto, a memoria deslizante, o Graph-RAG, o simulador de mundo e os pontos ainda fracos. O foco nao e vender o produto, mas registrar como a maquina pensa, onde ela acerta, onde ela falha e quais proximos passos tornam o sistema mais confiavel.

## Assets visuais

Os diagramas abaixo acompanham este paper e tambem estao disponiveis em `docs/assets/architecture/`.

![System overview](assets/architecture/01-system-overview.svg)

![Agent prompt flow](assets/architecture/02-agent-prompt-flow.svg)

![Context and memory stack](assets/architecture/03-context-memory-stack.svg)

![Hybrid Graph-RAG retrieval](assets/architecture/04-graph-rag-retrieval.svg)

![Faction state engine](assets/architecture/05-faction-state-engine.svg)

![Bard quality gates](assets/architecture/06-quality-gates.svg)

## 1. Problema

Gerar uma historia longa com qualidade exige mais do que chamar um modelo poderoso. Um prompt direto em um chat pode produzir uma cena melhor do que um pipeline multiagente quando o pipeline:

- fragmenta demais a tarefa;
- pressiona o escritor com regras demais;
- usa modelos diferentes sem controle de qualidade;
- aceita respostas curtas ou incompletas;
- perde fatos antigos por limite de contexto;
- nao transforma eventos do texto em estado persistente.

O Mythos Engine tenta contornar isso separando responsabilidades. A ideia central e que nenhum agente deve carregar sozinho o peso da obra inteira. O Director decide pressao narrativa, o Weaver cria estrutura causal, o Bard escreve prosa, o Lector audita estilo e continuidade imediata, e o Chronicler transforma a cena escrita em memoria e lore.

## 2. Visao geral do sistema

O sistema e um app React + Vite. O estado canonico do universo fica em `Universe`, definido em `types.ts`, e e manipulado principalmente por `UniverseContext.tsx`. A camada narrativa vive em `services/gemini/`.

Principais modulos:

- `services/gemini/chapterPipeline.ts`: orquestra geracao de capitulo.
- `services/gemini/context.ts`: monta contexto para agentes.
- `services/gemini/llm.ts`: roteia chamadas para provedores/modelos, repara JSON e aplica fallbacks.
- `services/gemini/schemas.ts`: define contratos Zod para respostas estruturadas.
- `services/gemini/loreArbiter.ts`: aplica efeitos do Chronicler no universo.
- `services/gemini/canon.ts`: normaliza codex, aliases, visibilidade e sincronizacao canonica.
- `services/narrativeMemoryCore.ts`: implementa Graph-RAG hibrido minimo.
- `services/factionStateEngine.ts`: implementa simulador deterministico de faccoes.
- `utils/ahoCorasick.ts`: faz deteccao eficiente de entidades por multiplos termos.

## 3. Fluxo principal de capitulo

O fluxo principal parte de `generateChapterWithAgents`, que prepara o universo, chama `generateChapterThreePass` e depois aplica efeitos do Chronicler.

```mermaid
sequenceDiagram
    participant UI as ChaptersView / UI
    participant Pipeline as chapterPipeline
    participant Director as Director
    participant Weaver as Weaver
    participant Bard as Bard
    participant Lector as Lector
    participant Chronicler as Chronicler
    participant Memory as Narrative Memory
    participant World as Faction State Engine

    UI->>Pipeline: generateChapterWithAgents(universe, params)
    Pipeline->>Director: prepareUniverseForManualDirection()
    Director-->>Pipeline: DirectorGuidance JSON
    Pipeline->>Memory: buildMemoryContext + Graph-RAG
    Pipeline->>Weaver: prompt estruturado
    Weaver-->>Pipeline: WeaverPlan JSON
    Pipeline->>Bard: prompt de prosa + plano + contexto
    Bard-->>Pipeline: capitulo em prosa
    Pipeline->>Lector: auditoria/revisao cirurgica
    Lector-->>Pipeline: replacements + auditFlags
    Pipeline->>Chronicler: extracao de fatos
    Chronicler-->>Pipeline: ChroniclerOutput JSON
    Pipeline->>Memory: applyChroniclerSideEffects()
    Memory->>World: eventos inferidos de faccao
    World-->>Memory: factionStates + environmentalPressures
```

Na pratica, existem mais detalhes: modo `arc`, modo `longform`, fallback local, expansao quando o Bard gera pouco texto, cooldown lexical, reparo de JSON e validacao Zod. Mas o eixo principal e esse.

## 4. Agentes e responsabilidades

### 4.1 Director

O Director roda antes da escrita do capitulo, em `generateDirectorGuidance`. Ele nao escreve prosa. Ele observa:

- memoria narrativa;
- eventos recentes;
- loops abertos;
- faccoes;
- pressao de timeline;
- flags da auditoria anterior;
- estado da mentira central do protagonista;
- progresso de longform, quando existe.

Ele retorna um `DirectorGuidance` estruturado:

```ts
interface DirectorGuidance {
  openLoopCount: number;
  loopPriority: string;
  factionPressure: string;
  characterFocus: string;
  thematicConstraint: string;
  narrativePressure: string;
  wordsToSetOnCooldown: string[];
  rhetoricalBans?: string[];
  imageryCooldown?: string[];
  openingConstraint?: string;
  closingConstraint?: string;
  densityTarget?: 'lean' | 'balanced' | 'lush';
  contradictionSummary?: string;
  liePressureSource?: string;
  protagonistLieStability?: number;
  ruptureRequired?: boolean;
}
```

Esse contrato e validado por `ZDirectorGuidance`. A saida do Director e aplicada a `narrativeMemory.directorGuidance`, alem de atualizar cooldowns de palavras, imagens e padroes retoricos.

### 4.2 Weaver

O Weaver recebe contexto de mundo, memoria, personagens ativos e guidance do Director. Ele retorna um `WeaverPlan`:

```ts
interface WeaverPlan {
  chapterTitle: string;
  scenes: Array<{ beat: string; characters: string[]; tension: string }>;
  chapterSummary: string;
  endHook: string;
}
```

O papel dele e transformar direcao abstrata em beats causais. O prompt exige que cada beat tenha ator, acao, obstaculo e consequencia. O pipeline tambem normaliza ou complementa planos muito pequenos para evitar que o Bard receba uma estrutura vazia.

### 4.3 Bard

O Bard recebe:

- contexto de perfil literario;
- contexto de universo;
- contexto de personagens;
- hints de memoria;
- plano do Weaver;
- constraints de abertura, POV e estilo;
- cooldowns e metas de tamanho.

Ele e o unico agente que deveria produzir prosa narrativa continua. A arquitetura atual inclui uma quality gate de tamanho: se o Bard gera texto muito curto, o pipeline pede uma reescrita expandida, tenta esperar entre retries e tenta outros provedores antes de aceitar o resultado.

Um ponto importante: qualidade literaria nao melhora automaticamente com mais agentes. O Bard precisa receber um prompt que de liberdade de voz e cena. Um excesso de proibicoes transforma o modelo em executor defensivo, nao escritor. Por isso a arquitetura vem migrando de "lista de proibicoes" para "norte literario": risco, consequencia, desejo, voz e especificidade.

### 4.4 Lector

O Lector faz revisao cirurgica. Ele nao deve reescrever tudo por padrao. Ele retorna:

- substituicoes pequenas;
- palavras sobreusadas;
- flag de protagonista passivo;
- checagem de objetivo de cena;
- padroes retoricos repetidos;
- familias de imagem saturadas;
- similaridade de abertura/final com capitulos recentes.

Essa auditoria alimenta o Director do proximo ciclo.

### 4.5 Chronicler

O Chronicler transforma capitulo escrito em memoria persistente. Ele retorna:

- resumo;
- atualizacoes de personagens;
- novos loops abertos;
- loops resolvidos;
- eventos recentes;
- entradas de codex;
- flags de auditoria.

`loreArbiter.ts` aplica esses efeitos. Ele tambem comprime memoria global e tenta derivar eventos de mundo relacionados a faccoes para o `Faction State Engine`.

## 5. Montagem de contexto

O sistema nao passa o universo inteiro cru para todos os agentes. Ele constroi blocos diferentes para cada necessidade.

### 5.1 Contexto de universo

`buildUniverseContext` monta:

- descricao do universo;
- overview do codex;
- faccoes chave;
- regras/magia/lore;
- timeline.

Em modo compacto, ele limita itens e prioriza:

- entradas globais;
- timeline com `active_pressure`;
- entradas relacionadas a entidades presentes.

### 5.2 Contexto de personagens

`buildCharacterContext` usa dois modos:

- sem memoria: envia bio completa para introducao;
- com memoria: envia estado atual de personagens, local, humor e ultima acao.

Isso evita repetir biografias inteiras em capitulos avancados.

### 5.3 Memoria de historia

O sistema tem dois mecanismos:

1. Sliding window: `buildStoryContext` pega no maximo tres capitulos anteriores.
2. Layered memory: `buildMemoryContext` usa `narrativeMemory`, resumo global, eventos recentes, estados de personagem, loops abertos, lie state, Graph-RAG e pressoes ambientais.

A janela deslizante evita estouro de contexto, mas sozinha perde pistas antigas. Por isso o sistema adiciona Graph-RAG.

## 6. Graph-RAG hibrido

O `Narrative Memory Core` implementa uma primeira versao de Graph-RAG sem depender ainda de um vector database externo.

### 6.1 Estruturas

Tipos principais:

```ts
type FactStatus = 'canon' | 'inferred' | 'candidate' | 'obsolete';

interface NarrativeMemoryRecord {
  id: string;
  kind: NarrativeMemoryKind;
  text: string;
  sourceChapter: number;
  linkedEntities: string[];
  importance: number;
  status: FactStatus;
  confidence: number;
  originAgent: 'bard' | 'director' | 'lector-chronicler' | 'arbiter' | 'system' | 'user';
  evidence?: EvidenceSpan;
  embedding?: number[];
}

interface RelevantMemory {
  textSegment: string;
  semanticScore: number;
  graphScore: number;
  recencyScore: number;
  importanceScore: number;
  lexicalBoost: number;
  finalScore: number;
  recoveryReason: string;
  contradictionRiskScore: number;
}
```

### 6.2 Recuperacao

`retrieveNarrativeMemory` combina:

- busca lexical por entidades com Aho-Corasick;
- relacoes do `LoreGraphSnapshot`;
- similaridade lexical simples ou embedding, se houver;
- recencia;
- importancia narrativa;
- status do fato;
- risco de contradicao.

Score conceitual:

```txt
finalScore =
  semanticWeight * semanticScore +
  graphWeight * graphScore +
  recencyWeight * recencyScore +
  importanceWeight * importanceScore +
  lexicalBoostWeight * lexicalBoost
```

O ponto importante e auditabilidade: cada memoria recuperada traz motivo, origem, score e risco. Isso evita transformar o RAG em uma caixa preta.

### 6.3 Hidratacao

`hydrateNarrativeMemoryCore` cria:

- grafo de personagens, faccoes, regras e eventos;
- relacoes personagem -> faccao;
- registros de memoria derivados de capitulos e codex.

Isso e chamado durante `syncUniverseCanon`, entao universos antigos conseguem ganhar memoria longa sem migracao manual pesada.

## 7. Simulador de estado de mundo

O `Faction State Engine` e a primeira versao do Pilar III. Ele ainda nao e um simulador global completo. Ele simula faccoes.

### 7.1 Estado

Cada faccao pode carregar:

```ts
interface FactionState {
  factionId: string;
  name: string;
  power: number;
  resources: number;
  influence: number;
  territory: number;
  stability: number;
  secrecyExposure: number;
  hostility: Record<string, number>;
  activeObjectives: string[];
  lastUpdatedChapter?: number;
}
```

### 7.2 Eventos

O Chronicler produz eventos textuais. Hoje o sistema infere `WorldEvent` com heuristicas conservadoras. O ideal futuro e o Chronicler retornar `WorldEvent[]` estruturado diretamente.

Tipos de evento atuais incluem:

- perda de lider;
- ganho/perda de recurso;
- ganho/perda de territorio;
- segredo exposto;
- mudanca de alianca;
- vitoria/derrota publica.

### 7.3 Pressao ambiental

O Director nao recebe o estado bruto inteiro. Ele recebe `EnvironmentalPressure`:

```ts
interface EnvironmentalPressure {
  involvedFactionIds: string[];
  urgency: 'low' | 'medium' | 'high' | 'critical';
  consequences: string[];
  metaNarrativeSuggestion: string;
  evidence: EvidenceSpan;
  confidence: number;
  status: FactStatus;
}
```

Esse design e intencional. LLMs tendem a lidar melhor com tensoes narrativas resumidas do que com matrizes numericas. O simulador calcula, mas o Director interpreta pressoes.

## 8. Contratos de prompt

O Mythos Engine mistura prompts livres e prompts estruturados.

### 8.1 JSON estruturado

Usado por:

- Director;
- Weaver;
- Lector;
- Chronicler;
- blueprint longform.

Esses agentes usam `chatJson`, schemas Zod e fallback. Isso reduz quebra de pipeline quando um modelo responde com JSON malformado.

### 8.2 Prosa livre

Usada pelo Bard. O Bard nao deve responder JSON, markdown, labels de cena ou comentario. Ele escreve narrativa continua.

O prompt do Bard e montado a partir de:

```txt
language mandate
profile context
world context
character context
bard memory hints
longform metadata
weaver plan
opening style
POV instruction
continuity constraints
style guidance
length and pacing mandate
```

## 9. Resiliencia de modelo

`llm.ts` roteia chamadas entre provedores:

- OpenRouter;
- Cerebras;
- Gemini;
- Groq;
- auto/fallback.

Para OpenRouter, a arquitetura atual separa:

- modelo do Bard (`OPENROUTER_BARD_MODEL`);
- modelo estrutural (`OPENROUTER_STRUCTURE_MODEL`);
- fallback gratuito (`OPENROUTER_FREE_FALLBACK_MODEL`).

Isso importa porque escrita literaria longa e JSON estruturado sao tarefas diferentes. Um roteador/modelo bom para schema pode ser ruim para prosa, e vice-versa.

## 10. Controle de qualidade

O pipeline atual usa varias barreiras:

- Zod para respostas estruturadas;
- fallback de plano se o Weaver falha;
- limpeza de prefixos do Bard;
- limpeza de vazamento de idioma;
- deteccao de repeticao degenerativa;
- expansao quando o capitulo sai curto;
- retry entre provedores;
- Lector para flags de estilo e continuidade;
- Chronicler para memoria persistente.

Uma mudanca recente importante foi nao aceitar capitulos muito curtos como sucesso silencioso. Se o Bard gera uma sketch de 2k caracteres, o sistema tenta reescrever/expandir antes de concluir.

## 11. Limites atuais

O sistema ainda nao e uma solucao fechada.

Principais limites:

- Graph-RAG ainda nao usa vector database real por padrao.
- `WorldEvent` ainda e inferido por heuristica textual, nao por contrato estruturado do Chronicler.
- O prompt do Bard ainda pode ficar grande demais em modo completo.
- Agentes demais podem piorar a escrita se cada agente adiciona restricoes em vez de reduzir ruido.
- A UI ainda nao mostra claramente `factionStates`, `worldEvents` e `environmentalPressures`.
- Falta suite de testes unitarios para reranking, expansao curta e simulador.
- A qualidade depende muito do modelo escolhido para o Bard.

## 12. Direcao recomendada

### 12.1 Geracao por beat

Se capitulos continuarem curtos, a melhor evolucao e gerar por beat:

```txt
WeaverPlan
  -> Bard escreve beat 1
  -> Bard escreve beat 2 usando final do beat 1
  -> Bard escreve beat N
  -> Lector costura transicoes
  -> Chronicler audita capitulo inteiro
```

Isso reduz encerramento precoce e da controle real de tamanho.

### 12.2 Chronicler estruturado para mundo

Adicionar ao schema:

```ts
worldEvents: WorldEvent[]
```

Assim o simulador para de depender de heuristica.

### 12.3 Vector DB local

Adicionar armazenamento vetorial local atras do contrato `retrieveNarrativeMemory`, sem acoplar o resto do app ao fornecedor. O contrato ja existe; a implementacao pode trocar storage depois.

### 12.4 Prompt do Bard mais curto

O Bard deve receber menos proibicoes e mais objetivos literarios:

- desejo da cena;
- risco;
- obstaculo;
- custo;
- mudanca irreversivel;
- voz do POV.

O Lector deve carregar parte das proibicoes, nao o Bard.

## 13. Conclusao

Mythos Engine nao e apenas um encadeamento de agentes. Ele e uma tentativa de transformar escrita longa em um ciclo de planejamento, execucao, auditoria, memoria e consequencia. A arquitetura funciona melhor quando cada agente reduz incerteza para o proximo, e pior quando cada agente adiciona rigidez.

O ponto central e este: modelos poderosos nao substituem arquitetura, mas arquitetura ruim tambem pode sufocar modelos poderosos. A versao atual caminha para um meio-termo: Director e Weaver estruturam, Bard escreve com liberdade controlada, Lector audita, Chronicler transforma texto em estado, Graph-RAG recupera passado e o simulador injeta consequencia futura.

O proximo salto de qualidade nao deve ser "mais agentes". Deve ser melhor contrato entre agentes, menos ruido no prompt do Bard, eventos estruturados para o simulador e geracao por beat quando o objetivo for capitulo longo.

<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
</div>

# Mythos Engine

Repositório principal e backup operacional do Mythos Engine. Uma aplicação React + Vite de alta fidelidade para geração narrativa, simulação literária e worldbuilding colaborativo com múltiplos agentes de IA.

---

## 🚀 Como Rodar Localmente

**Pré-requisitos:** Node.js 20+

1. **Instale as dependências:**
   ```bash
   npm install
   ```
2. **Inicie o servidor de desenvolvimento:**
   ```bash
   npm run dev
   ```
3. **Configure as chaves de API:**
   Abra a Landing Page e clique em configurar as chaves de API no navegador. As chaves são usadas só na sessão atual do navegador.

---

## 📦 Deploy no Vercel

* **Framework Preset:** `Vite`
* **Build Command:** `npm run build`
* **Output Directory:** `dist`

> [!NOTE]
> Para deploy e desenvolvimento local, use o arquivo [.env.example](./.env.example) como base para criar seu `.env` fora do Git. No Vercel, você pode cadastrar as mesmas variáveis no painel do projeto.

---

## 🏛️ Arquitetura do Sistema e Mapa de Módulos

Esta seção descreve onde cada responsabilidade e componente residem no projeto, servindo como guia de referência para desenvolvedores e agentes de IA.

```mermaid
graph TD
    App[App.tsx / AppShell] --> Provider[UniverseContext.tsx]
    Provider --> View[Views / Router]
    View --> Landing[LandingPage & components/landing/]
    View --> Dash[Dashboard & components/dashboard/]
    View --> Codex[CodexView & components/codex/]
    
    Provider --> GeminiFacade[services/geminiService.ts]
    GeminiFacade --> GeminiWorkflows[services/gemini/workflows.ts]
    
    subgraph Gemini Pipeline Layer
        GeminiWorkflows --> Genesis[genesis.ts]
        GeminiWorkflows --> Pipeline[chapterPipeline.ts]
        GeminiWorkflows --> Longform[longform.ts]
        
        Genesis & Pipeline & Longform --> Prompts[prompts.ts]
        Genesis & Pipeline & Longform --> Schemas[schemas.ts]
        Genesis & Pipeline & Longform --> LLM[llm.ts]
        
        Pipeline --> LoreArbiter[loreArbiter.ts]
        LoreArbiter --> Canon[canon.ts]
        Canon --> AhoCorasick[utils/ahoCorasick.ts]
    end
```

### 1. Provedor de Estado Global
* **[UniverseContext.tsx](file:///c:/Users/jeova/OneDrive/Desktop/mythos-engine-main/UniverseContext.tsx)**:
  * Centraliza todo o estado da aplicação (universo ativo, carregamento, progresso do AutoGen, passo do Genesis).
  * Encapsula handlers assíncronos (`handleDivineGenesis`, `handleBuildUniverseManual`, `handleConfirmAutoGen`, export/import de universos) para eliminar prop-drilling no root da aplicação.

### 2. Utilitários Fundamentais
* **[utils/ahoCorasick.ts](file:///c:/Users/jeova/OneDrive/Desktop/mythos-engine-main/utils/ahoCorasick.ts)**:
  * Implementação de alta performance do algoritmo Aho-Corasick para buscas multi-keyword lineares ($O(N)$).
  * Inclui validação de bordas Unicode de letras e números para emulação rigorosa de limites de palavras (`\b`).

---

### 3. Camada do Motor Gemini (`services/gemini/`)

Centraliza os orquestradores de prompts, chamadas estruturadas LLM e mutações canônicas de lore:

* **[services/geminiService.ts](file:///c:/Users/jeova/OneDrive/Desktop/mythos-engine-main/services/geminiService.ts)**:
  * Fachada principal da API exposta para o front-end. Re-exporta fluxos de trabalho modulares.
* **[services/gemini/prompts.ts](file:///c:/Users/jeova/OneDrive/Desktop/mythos-engine-main/services/gemini/prompts.ts)**:
  * **[NOVO]** Armazena todas as instruções do sistema, construtores de templates criativos e textos de localização de prompts em português/inglês.
* **[services/gemini/schemas.ts](file:///c:/Users/jeova/OneDrive/Desktop/mythos-engine-main/services/gemini/schemas.ts)**:
  * **[NOVO]** Concentra todos os esquemas de validação do Zod (ex: `ZDirectorGuidance`, `ZWeaverPlan`, `ZChroniclerOutput`) e os seus respectivos templates de fallback de dados.
* **[services/gemini/loreArbiter.ts](file:///c:/Users/jeova/OneDrive/Desktop/mythos-engine-main/services/gemini/loreArbiter.ts)**:
  * Encapsula modificações de lore e side-effects de narrativa de forma transacional. Agora gerencia a **compressão de memória narrativa** consolidando recursivamente resumos anteriores com novas saídas do Chronicler.
* **[services/gemini/llm.ts](file:///c:/Users/jeova/OneDrive/Desktop/mythos-engine-main/services/gemini/llm.ts)**:
  * Gerenciador de conexão com modelos e tratamento de falhas. Contém rotinas de resiliência com **exponential backoff (3 tentativas)**, parser/reparador de JSON defeituoso e construtores de blueprints de obras longas.
* **[services/gemini/canon.ts](file:///c:/Users/jeova/OneDrive/Desktop/mythos-engine-main/services/gemini/canon.ts)**:
  * Gerencia a normalização canônica de codex, remoção de duplicatas de alias, rastreamento de termos ativos (utilizando o parser Aho-Corasick) e validação de consistência.
* **[services/gemini/context.ts](file:///c:/Users/jeova/OneDrive/Desktop/mythos-engine-main/services/gemini/context.ts)**:
  * Constrói e injeta o bloco contextual visualizado por cada agente. Agora implementa **Memória Deslizante (Sliding Window)** limitando a contextualização a no máximo 3 capítulos prévios.
* **[services/gemini/genesis.ts](file:///c:/Users/jeova/OneDrive/Desktop/mythos-engine-main/services/gemini/genesis.ts)**:
  * Orquestra os passos de inicialização de um universo: geração de ideias base, alavancagem de âncoras (agente *Architect*) e concepção de protagonistas (agente *Soulforger*).
* **[services/gemini/chapterPipeline.ts](file:///c:/Users/jeova/OneDrive/Desktop/mythos-engine-main/services/gemini/chapterPipeline.ts)**:
  * Pipeline granular de capítulos. Orquestra sequencialmente os agentes especialistas: *Director* (direcionamento), *Weaver* (planejamento), *Bard* (escrita de prosa), *Lector* (revisão estilística) e *Chronicler* (extração de novos fatos).
* **[services/gemini/longform.ts](file:///c:/Users/jeova/OneDrive/Desktop/mythos-engine-main/services/gemini/longform.ts)**:
  * Responsável pela geração automática de obras longas estruturadas (loop de AutoGen de 15-20 capítulos, geração e validação de blueprints e gerenciamento de loop).

---

### 4. Camada de Componentes de Apresentação (`components/`)

Os componentes de tela foram modularizados para garantir legibilidade e simplificação de arquivos complexos:

* **[components/landing/](file:///c:/Users/jeova/OneDrive/Desktop/mythos-engine-main/components/landing/)** (Landing Page Modular):
  * `CosmicParticles.tsx`: Gerenciamento do canvas interativo de partículas físicas do background.
  * `PhaseIllustrations.tsx`: Desenhos SVG animados dos manuscritos correspondentes às fases da obra.
  * `FeaturesGrid.tsx`: Grid descritivo de funcionalidades.
  * `HowItWorks.tsx`: Fluxograma descritivo da esteira de geração.
* **[components/dashboard/](file:///c:/Users/jeova/OneDrive/Desktop/mythos-engine-main/components/dashboard/)** (Dashboard Modular):
  * `ForgeProfilePanel.tsx`: Painel de inputs para customização de premissa, formatos, temas e POV literários.
  * `ManualBuildForm.tsx`: Painel para criação manual de universos rápidos (nome e descrição) e upload de arquivos.
  * `ActiveUniversePanel.tsx`: Disposição Bento-Grid para o universo ativo (estatísticas, spotlight de protagonista, cronologia recente).
* **[components/codex/](file:///c:/Users/jeova/OneDrive/Desktop/mythos-engine-main/components/codex/)** (Codex View Modular):
  * `helpers.ts`: Conversões, separações e categorizações textuais de lore.
  * `VisibilityPresetCard.tsx`: Cartão configurador de exposição de segredos.
  * `EntryCollectionPanel.tsx`: Listagem categorizada de magias, leis físicas e facções.
  * `EntryModal.tsx` / `CharacterModal.tsx`: Fichas completas de edição avançada de entidades e personagens do panteão.
  * `LoreGraph.tsx`: Grafo interativo físico da constelação de lore e conexões.

---

## 🔄 Fluxos de Execução Típicos

### A. Criação de Universo (Modo Manual)
```
[AppContent] ➔ [ManualBuildForm] ➔ [UniverseContext: handleBuildUniverseManual] ➔ [services/geminiService: createNewUniverse] ➔ [services/gemini/canon: syncUniverseCanon]
```

### B. Divine Genesis (Inicialização AI Rápida)
```
[AppContent] ➔ [ForgeProfilePanel] ➔ [UniverseContext: handleDivineGenesis] ➔ [services/gemini/genesis: generateDivineGenesis]
  ├── Architect Agent: Constrói premissas e âncoras de lore
  └── Soulforger Agent: Constrói personagens e protagonist
```

### C. Escrita de Capítulo Granular
```
[ChaptersView] ➔ [UniverseContext: handleGenerateChapter] ➔ [services/gemini/chapterPipeline: generateChapterWithAgents]
  ├── Director: Modela guias narrativos e tópicos
  ├── Weaver: Planeja ritmo, personagens ativos e subplots
  ├── Bard: Escreve a prosa textual crua
  ├── Lector: Revisa, enriquece a escrita e corrige furos
  └── Chronicler: Extrai novos termos e atualiza o LoreArbiter transacional
```

---

## 🛠️ Diagnóstico Rápido e Depuração

* **Falha logo após o Architect:** verifique [services/gemini/genesis.ts](file:///c:/Users/jeova/OneDrive/Desktop/mythos-engine-main/services/gemini/genesis.ts) e [services/gemini/canon.ts](file:///c:/Users/jeova/OneDrive/Desktop/mythos-engine-main/services/gemini/canon.ts).
* **Falha na geração de protagonista ou quebra de tipo:** verifique o construtor de prompts no [services/gemini/prompts.ts](file:///c:/Users/jeova/OneDrive/Desktop/mythos-engine-main/services/gemini/prompts.ts).
* **Esquemas JSON falhando na decodificação:** verifique os esquemas e valores de fallback correspondentes no [services/gemini/schemas.ts](file:///c:/Users/jeova/OneDrive/Desktop/mythos-engine-main/services/gemini/schemas.ts).
* **Codex atualizando inconsistente:** confira se os efeitos colaterais de persistência em [services/gemini/loreArbiter.ts](file:///c:/Users/jeova/OneDrive/Desktop/mythos-engine-main/services/gemini/loreArbiter.ts) estão mapeando corretamente os objetos alterados.

---

## 📝 Diretrizes de Desenvolvimento (Notas para AI)

* **Preserve a Estética:** Nunca altere as variáveis estéticas do Tailwind CSS nem remova os tokens de animação da interface, a menos que explicitamente solicitado pelo usuário.
* **Resiliência LLM:** Qualquer chamada estruturada nova deve usar obrigatoriamente a função `chatJson` definida em `llm.ts` para herdar o loop automático de repetições com exponential backoff e reparo sintático.
* **Buscas de Termos:** Use sempre o algoritmo carregado no módulo `ahoCorasick.ts` em vez de gerar novas regex repetidas dinamicamente durante varreduras de texto de capítulos.

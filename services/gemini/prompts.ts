import type { UniverseIdea, StoryProfile, Character } from '../../types';

// ============================================================================
// GENESIS FALLBACK STRUCTURES
// ============================================================================

export const getCreateNewUniverseFallback = (lang: 'pt' | 'en') => {
    return lang === 'en' ? {
        factions: [
            {
                title: "The Iron Vanguard",
                content: "Controls the supply of raw metals. Needs to extract mineral resources from the lower levels. Conflicts with the Rust Union over mining rights.",
                belief: "They believe they are the only order keeping the city from descending into absolute chaos.",
                myth: "Folklore says their founder forged the first iron walls to hold back the acid seas."
            },
            {
                title: "The Rust Union",
                content: "Controls the smelting facilities. Needs to process and purify raw iron. Conflicts with the Iron Vanguard for worker safety and profit sharing.",
                belief: "They believe they are the true engine of the colony, exploited by the elites.",
                myth: "A rumor that the union hides a secret archive containing plans for an escape vessel."
            }
        ],
        rules: [
            {
                title: "The Rust Tax",
                content: "Every citizen must pay a portion of their metal scrap to the city guards, keeping the poor disarmed.",
                belief: "The commoners believe the tax is used to fund elite luxuries rather than maintenance.",
                myth: "The government proclaims the tax is essential to prevent structural rot of the lower levels."
            },
            {
                title: "The Oxygen Mandate",
                content: "Breathing clean air in the lower levels is heavily taxed, forcing laborers to use synthetic filters.",
                belief: "Workers believe the air is intentionally poisoned to sell more filter replacements.",
                myth: "A legend that a pristine sanctuary with free oxygen exists somewhere in the abandoned levels."
            }
        ]
    } : {
        factions: [
            {
                title: "A Vanguarda de Ferro",
                content: "Controla o fornecimento de metais brutos. Precisa extrair recursos minerais dos níveis inferiores. Conflita com a União da Ferrugem pelos direitos de mineração.",
                belief: "Acreditam ser a única força de ordem que impede a colônia de cair no caos absoluto.",
                myth: "O folclore diz que seu fundador forjou as primeiras muralhas de ferro para conter os mares ácidos."
            },
            {
                title: "A União da Ferrugem",
                content: "Controla as instalações de fundição. Precisa processar e purificar o ferro bruto. Conflita com a Vanguarda de Ferro por segurança trabalhista e divisão de lucros.",
                belief: "Acreditam ser o verdadeiro motor da colônia, explorados pelas elites do topo.",
                myth: "Um boato de que a união esconde um arquivo secreto com planos para uma nave de fuga."
            }
        ],
        rules: [
            {
                title: "O Imposto da Ferrugem",
                content: "Cada cidadão deve pagar uma parte de suas sucatas de metal aos guardas da cidade, mantendo os pobres desarmados.",
                belief: "Os plebeus acreditam que o imposto serve para financiar luxos da elite em vez de manutenção.",
                myth: "O governo proclama que a taxa é essencial para evitar o apodrecimento estrutural dos níveis inferiores."
            },
            {
                title: "O Mandato do Oxigênio",
                content: "Respirar ar limpo nos distritos inferiores é pesadamente taxado, forçando os trabalhadores a comprar filtros sintéticos.",
                belief: "Os trabalhadores acreditam que o ar é envenenado de propósito para vender mais filtros de reposição.",
                myth: "Uma lenda de que existe um santuário intocado com oxigênio livre em algum lugar dos níveis abandonados."
            }
        ]
    };
};

export const getArchitectFallback = (lang: 'pt' | 'en', ideaName?: string, ideaDescription?: string) => {
    return lang === 'en' ? {
        name: ideaName || "The Ink That Bleeds",
        description: ideaDescription || "A gothic city built on the ruins of a magical consensus, where ink dictates reality and blood pays the price.",
        overview: "A damp, dark metropolis under a perpetual grey sky. While the elite write laws with shimmering gold ink, the underbelly bleeds black ink from ancient, forbidden runic tattoos, fighting a silent war for the soul of the city.",
        setting: "The Inkwell Spires, a decaying gothic tower in the lower districts, covered in black soot and isolated by heavy acid rain.",
        settingBelief: "The locals believe the Spires are haunted by the ghosts of failed scribes, avoiding it after twilight.",
        settingMyth: "A myth that the Spires were built on the bones of the first writer, who gave up his voice to give the city life.",
        conflict: "A young scribe is found dead in the scriptorium, their blood forming ancient, forbidden runes on the floor, proving that the pact of gold has been broken.",
        conflictBelief: "The scribes believe it is a simple theft of sacred ink, not realizing it is the first sign of an impending divine war.",
        conflictMyth: "The myth of the Ink Debt, stating that every hundred years, the city must spill writer's blood to prevent the ink from drying up.",
        factions: [
            {
                title: "The Golden Scriptorium",
                content: "Controls the distribution of magical gold ink in the city. Needs to maintain absolute law and order to prevent the ink from becoming volatile. Conflicts with 'The Inkless Choir' over control of the ancient wells.",
                belief: "They believe they are the only shield protecting the city from total reality collapse.",
                myth: "They say the Grand Scribe wrote the sky itself into existence to keep the dark outer gods away."
            },
            {
                title: "The Inkless Choir",
                content: "Controls illegal tattoo rituals in the slums. Needs to harvest residue Axé from the city walls to fuel their spells. Conflicts with 'The Golden Scriptorium' for freedom to write their own destinies.",
                belief: "They view the Scriptorium as tyrants who hoarded magic to keep the poor in permanent servitude.",
                myth: "A rumor that the true ink lies beneath the skin of the city, waiting to be freed by a revolutionary's touch."
            }
        ]
    } : {
        name: ideaName || "Onde o Asfalto Arde",
        description: ideaDescription || "Segredos antigos pulsam sob o concreto do Rio. Jovens despertam poderes proibidos enquanto divindades esquecidas exigem sacrifícios em uma cidade prestes a colapsar.",
        overview: "O calor úmido do Rio esconde uma arquitetura mágica em ruínas. Enquanto a modernidade avança, o sangue derramado no passado alimenta os Orixás adormecidos, e a linha entre o sagrado e o profano se dissolve em violência.",
        setting: "O Solar do Muro, uma mansão decadente no morro de Santa Teresa, coberta por hera e isolada pelo trânsito caótico lá embaixo.",
        settingBelief: "Os moradores vizinhos acreditam que o Solar é apenas um ponto de tráfico abandonado e assombrado por vítimas da violência urbana, evitando o local ao entardecer.",
        settingMyth: "A lenda de que Santa Teresa é o ponto exato onde o céu toca a terra, permitindo que os deuses desçam para dançar durante o carnaval, invisíveis aos mortais.",
        conflict: "Um aluno desaparece durante uma tempestade de verão, e seu sangue é encontrado formando runas antigas no chão da biblioteca, sinalizando que o pacto de silêncio com os Orixás foi quebrado.",
        conflictBelief: "Os alunos acreditam inicialmente que o desaparecimento é obra de um assassino humano ou uma maldição isolada, sem perceber a teia política divina ao redor.",
        conflictMyth: "O mito do 'Dívida de Ferro', que diz que o sangue deve fluir periodicamente para que o ferro não enferruje e a cidade não pare, justificando sacrifícios como manutenção urbana.",
        factions: [
            {
                title: "O Cenáculo de Santa Teresa",
                content: "Controla o fluxo de Axé estagnado na escola. Precisa manter o 'Silêncio Geológico' para impedir que a cidade afunde no mar espiritual. Conflita com 'O Coro da Tempestade' pelo controle das linhas de energia da cidade.",
                belief: "Acreditam ser os guardiões da sanidade humana contra a loucura divina, sustentando o peso dos deuses para que a humanidade possa viver em ignorância segura.",
                myth: "Dizem que o fundador da escola esculpiu as montanhas do Rio com as próprias mãos para prender os deuses sob a pedra."
            },
            {
                title: "O Coro da Tempestade",
                content: "Controla os rituais de invocação nas favelas. Precisa de 'Ecos de Dor' intensos para despertar os Orixás e usar sua força para derrubar o Cenáculo. Conflita com 'O Cenáculo de Santa Teresa' pela soberania sobre o Rio.",
                belief: "Veem os Orixás como libertadores revolucionários que trarão igualdade pela força, destruindo as estruturas de poder que oprimem o povo.",
                myth: "A lenda urbana de que quando o Cristo Redentor fechar os olhos, a tempestade purificará a cidade e os deuses caminharão entre os mortais."
            }
        ]
    };
};

export const getSoulforgerFallback = (lang: 'pt' | 'en') => {
    return lang === 'en' ? {
        name: "Silas Vane",
        aliases: ["The Ink-Stained", "Vane"],
        role: "Protagonista" as Character['role'],
        faction: "The Inkless Choir",
        bio: "A young tattooist from the lower districts who survives by writing illegal, minor spells on the skin of outlaws. Haunted by a past mistake, he seeks to survive the coming storm.",
        age: 24,
        alignment: "Chaotic Good",
        ghost: "He once tattooed a binding spell on his younger brother that backfired, leaving his brother's arm paralyzed and marked by the Golden Scriptorium.",
        lie: "He believes that if he just keeps his head down and doesn't write any major spells, the Scriptorium will leave him and his brother alone."
    } : {
        name: "Mateus Silva",
        aliases: ["Teo", "O Pintor"],
        role: "Protagonista" as Character['role'],
        faction: "O Coro da Tempestade",
        bio: "Um jovem artista de Santa Teresa que sobrevive pintando murais nas favelas, escondendo runas de proteção em sua arte. Assombrado por uma decisão do passado, ele tenta evitar o confronto direto.",
        age: 23,
        alignment: "Neutro Bom",
        ghost: "Ele entregou a localização de um ritual secreto do Coro para a polícia na esperança de proteger sua irmã, resultando na prisão violenta de seus amigos.",
        lie: "Ele acredita que pode salvar sua irmã e pagar sua dívida com os deuses sem precisar derramar sangue ou fazer parte de nenhuma facção."
    };
};

// ============================================================================
// PROMPT TEMPLATE BUILDERS
// ============================================================================

export const getUniverseIdeaPrompt = (profileCtx: string) => {
    return `
    Generate a unique, high-concept fictional universe idea that perfectly suits the Story Profile above.
    The name and description must feel native to the chosen format and literary influences.
    TITLE RULES — "name" is the TITLE OF THE LITERARY WORK (book/light novel/serial), not a planet or place name.
    Choose whatever title structure best fits the work — single evocative words, phrases, questions, poetic fragments, verb-led titles are all valid.
    Examples of fitting structures (not obligatory): "Shadows of the Dead", "Ashes", "The Architect of Chaos", "Cold Blood", "Who Keeps the Fire"
    FORBIDDEN: a single invented proper noun used as a world/planet name ("Valdur", "Aetheria", "Eldoria"), "The Kingdom of X", "The World of Y".
    Return only valid JSON with this exact shape:
    {"name":"Literary work title","description":"Evocative description in about 30 words that captures the tone and themes"}
    `;
};

export const getCreateNewUniversePrompt = (profileCtx: string, ideaName: string, ideaDescription: string, factionSeedCNU: string) => {
    return `
    ${profileCtx}
    Based on this world idea: "${ideaName}: ${ideaDescription}", generate 2 factions and 2 world rules that fit the Story Profile.
    ${factionSeedCNU ? `FACTION STRUCTURE SEED (use these power structures — invent your own proper names, do NOT use these descriptions verbatim):\n${factionSeedCNU}` : 'PREMISE LOCK: Factions and rules MUST derive from the user premise above. Literary influences shape style, not content.'}
    Return only valid JSON with this exact shape:
    {
      "factions": [{ "title": "Faction name (invented proper noun, not genre label)", "content": "What the faction controls + what it structurally needs + who it structurally conflicts with (competing needs for the same resource — not moral opposition)", "belief": "Optional: what insiders or victims believe about this faction", "myth": "Optional: what the city, culture, or rivals say about this faction" }],
      "rules": [{ "title": "Rule name", "content": "The rule + its primary social cost: who suffers from it, who exploits it, what injustice it creates or normalizes", "belief": "Optional: what people incorrectly or emotionally believe about this rule", "myth": "Optional: the folklore, propaganda, or public version of this rule" }]
    }
    `;
};

export const getArchitectUserPrompt = (
    lang: 'pt' | 'en',
    profileCtx: string,
    premiseLock: string,
    factionSeed: string,
    isGenesisFromProfile: boolean,
    ideaName?: string,
    ideaDescription?: string
) => {
    if (isGenesisFromProfile) {
        return lang === 'en' ? `
        ${profileCtx}
        ${premiseLock}
        You are creating a new fictional universe from scratch.
        Invent a unique, high-concept universe idea that perfectly suits the Story Profile, then immediately define its minimal anchors.
        Do NOT over-specify — the world will emerge from the prose.
        TITLE RULES — "name" is the TITLE OF THE LITERARY WORK (book/light novel/serial), not a planet or place name.
        Choose whatever title structure best fits the work — single evocative words, phrases, questions, poetic fragments, verb-led titles are all valid.
        Examples of fitting structures (not obligatory): "Shadows of the Dead", "Ashes", "The Architect of Chaos", "Cold Blood", "Who Keeps the Fire"
        FORBIDDEN: a single invented proper noun used as a world/planet name ("Valdur", "Aetheria", "Eldoria"), "The Kingdom of X", "The World of Y".
        Return only valid JSON:
        {
          "name": "Literary work title",
          "description": "Evocative 25-30 word description capturing tone and themes",
          "overview": "One paragraph setting atmosphere and central tension",
          "setting": "Specific location where Chapter 1 takes place",
          "conflict": "The inciting tension or threat driving the opening",
          "factions": [{ "title": "Faction name (invented proper noun, not a genre label)", "content": "What the faction controls + what it structurally needs + who it structurally conflicts with (competing needs, not moral opposition)", "belief": "Optional: what insiders or nearby characters believe about this faction", "myth": "Optional: the city's rumor, propaganda, or sacred story about this faction" }],
          "settingBelief": "Optional: what locals believe or fear about the opening location",
          "settingMyth": "Optional: the folklore or public narrative surrounding the opening location",
          "conflictBelief": "Optional: how characters misread or emotionally frame the opening conflict",
          "conflictMyth": "Optional: the official, ritual, or cultural version of the opening conflict"
        }
        ${factionSeed ? `FACTION STRUCTURE SEED (use these power structures — invent proper names, do NOT copy verbatim):\n${factionSeed}\n        Generate 2-3 factions in structural tension. Avoid protagonist’s side vs antagonist’s side framing.` : 'Generate 2-3 factions that emerge from the user premise. Factions must compete for the specific resources or power the premise makes relevant.'}
        ` : `
        ${profileCtx}
        ${premiseLock}
        Você está criando um universo ficcional do zero.
        Invente uma ideia de universo única e de alto conceito que se encaixe perfeitamente no Perfil da História, e então defina suas âncoras mínimas.
        NÃO especifique demais — o mundo emergirá da prosa.
        REGRAS DO TÍTULO — "name" é o TÍTULO DA OBRA LITERÁRIA (livro/light novel/serial), não o nome de um planeta ou lugar.
        Escolha a estrutura de título que melhor encaixar na obra — palavras únicas evocativas, frases, perguntas, fragmentos poéticos, títulos com verbo, tudo é válido.
        Exemplos de boas estruturas (não obrigatórias): "As Sombras da Morte", "Cinzas", "O Arquiteto do Caos", "Sangue Frio", "Quem Guarda o Fogo"
        PROIBIDO: um único substantivo próprio inventado como nome de mundo/planeta ("Valdur", "Aetheria", "Eldoria"), "O Reino de X", "O Mundo de Y".
        Retorne apenas JSON válido:
        {
          "name": "Título da obra literária",
          "description": "Descrição evocativa de 25-30 palavras capturando tom e temas",
          "overview": "Um parágrafo definindo atmosfera e tensão central",
          "setting": "Local específico onde o Capítulo 1 acontece",
          "conflict": "A tensão incitante ou ameaça que impulsiona a abertura",
          "factions": [{ "title": "Nome da facção (substantivo próprio inventado, não rótulo de gênero)", "content": "O que a facção controla + o que ela estruturalmente precisa + com quem conflita (necessidades concorrentes, não oposição moral)", "belief": "Opcional: o que membros ou vítimas acreditam sobre esta facção", "myth": "Opcional: o rumor, propaganda ou narrativa sagrada sobre esta facção" }],
          "settingBelief": "Opcional: o que os locais acreditam ou temem sobre o cenário inicial",
          "settingMyth": "Opcional: o folclore ou narrativa pública sobre o cenário inicial",
          "conflictBelief": "Opcional: como os personagens interpretam errado ou emocionalmente o conflito inicial",
          "conflictMyth": "Opcional: a versão oficial, ritual ou cultural do conflito inicial"
        }
        ${factionSeed ? `FACTION STRUCTURE SEED (use estas estruturas de poder — invente nomes próprios, NÃO copie verbatim):\n${factionSeed}\n        Gere 2-3 facções em tensão estrutural.` : 'Gere 2-3 facções que emergem da premissa do usuário. As facções devem competir pelos recursos específicos relevantes à premissa.'}
        `;
    } else {
        return lang === 'en' ? `
        ${profileCtx}
        ${premiseLock}
        For the universe idea: "${ideaName} - ${ideaDescription}", generate MINIMAL ANCHORS only.
        These are the bare essentials the Bard needs to write Chapter 1.
        Do NOT over-specify — the world will emerge from the prose.
        Return only valid JSON:
        {
          "overview": "One paragraph that sets the atmosphere and central tension",
          "setting": "The specific location where Chapter 1 will take place",
          "conflict": "The inciting tension or threat that drives the opening",
          "factions": [{ "title": "Faction name (invented proper noun, not a genre label)", "content": "What the faction controls + what it structurally needs + who it structurally conflicts with (competing needs, not moral opposition)", "belief": "Optional: what insiders or nearby characters believe about this faction", "myth": "Optional: the city's rumor, propaganda, or sacred story about this faction" }],
          "settingBelief": "Optional: what locals believe or fear about the opening location",
          "settingMyth": "Optional: the folklore or public narrative surrounding the opening location",
          "conflictBelief": "Optional: how characters misread or emotionally frame the opening conflict",
          "conflictMyth": "Optional: the official, ritual, or cultural version of the opening conflict"
        }
        ${factionSeed ? `FACTION STRUCTURE SEED (use these power structures — invent proper names, do NOT copy verbatim):\n${factionSeed}\n        Generate 2-3 factions in structural tension. Avoid protagonist’s side vs antagonist’s side framing.` : 'Generate 2-3 factions that emerge from the user premise. Factions must compete for the specific resources or power the premise makes relevant.'}
        ` : `
        ${profileCtx}
        ${premiseLock}
        Para a ideia de universo: "${ideaName} - ${ideaDescription}", gere apenas ÂNCORAS MÍNIMAS.
        São o essencial que o Bardo precisa para escrever o Capítulo 1.
        NÃO especifique demais — o mundo emergirá da prosa.
        Retorne apenas JSON válido:
        {
          "overview": "Um parágrafo que define a atmosfera e a tensão central",
          "setting": "O local específico onde o Capítulo 1 acontecerá",
          "conflict": "A tensão incitante ou ameaça que impulsiona a abertura",
          "factions": [{ "title": "Nome da facção (substantivo próprio inventado, não rótulo de gênero)", "content": "O que a facção controla + o que ela estruturalmente precisa + com quem conflita (necessidades concorrentes, não oposição moral)", "belief": "Opcional: o que membros ou vítimas acreditam sobre esta facção", "myth": "Opcional: o rumor, propaganda ou narrativa sagrada sobre esta facção" }],
          "settingBelief": "Opcional: o que os locais acreditam ou temem sobre o cenário inicial",
          "settingMyth": "Opcional: o folclore ou narrativa pública sobre o cenário inicial",
          "conflictBelief": "Opcional: como os personagens interpretam errado ou emocionalmente o conflito inicial",
          "conflictMyth": "Opcional: a versão oficial, ritual ou cultural do conflito inicial"
        }
        ${factionSeed ? `FACTION STRUCTURE SEED (use estas estruturas de poder — invente nomes próprios, NÃO copie verbatim):\n${factionSeed}\n        Gere 2-3 facções em tensão estrutural.` : 'Gere 2-3 facções que emergem da premissa do usuário. As facções devem competir pelos recursos específicos relevantes à premissa.'}
        `;
    }
};

export const getSoulforgerUserPrompt = (
    lang: 'pt' | 'en',
    profileCtx: string,
    universeName: string,
    overview: string,
    factionsList: string,
    bgSeed: string
) => {
    return lang === 'en' ? `
    ${profileCtx}
    Universe: "${universeName}" — ${overview}
    Factions: ${factionsList}

    Create ONE protagonist. Include their Ghost (past trauma) and Lie (misconception about the world).
    ${bgSeed ? `BACKGROUND SEED (use this social position as starting point — invent all names and details):\n    ${bgSeed}` : "Derive the protagonist's background and social position directly from the user premise and the world factions above."}
    Return only valid JSON:
    {
      "name": "Name",
      "aliases": ["Nickname or in-world title"],
      "role": "Protagonista",
      "faction": "Faction name",
      "bio": "2-sentence biography including Ghost and Lie",
      "age": 30,
      "alignment": "Alignment",
      "ghost": "A specific past DECISION the character made that caused harm — not something that happened to them passively",
      "lie": "A specific falsifiable belief that creates friction with trustworthy characters in this story"
    }
    ` : `
    ${profileCtx}
    Universo: "${universeName}" — ${overview}
    Facções: ${factionsList}

    Crie UM protagonista. Inclua o Ghost (trauma do passado) e a Lie (visão equivocada do mundo).
    ${bgSeed ? `BACKGROUND SEED (use esta posição social como ponto de partida — invente todos os nomes e detalhes):\n    ${bgSeed}` : 'Derive o background e posição social do protagonista diretamente da premissa do usuário e das facções do mundo acima.'}
    Retorne apenas JSON válido:
    {
      "name": "Nome",
      "aliases": ["Apelido ou titulo usado no mundo"],
      "role": "Protagonista",
      "faction": "Nome da facção",
      "bio": "Biografia de 2 frases incluindo Ghost e Lie",
      "age": 30,
      "alignment": "Alinhamento",
      "ghost": "Uma DECISÃO específica do passado que o personagem tomou e causou dano — não algo que aconteceu com ele passivamente",
      "lie": "Uma crença específica e falsificável que cria conflito com personagens dignos de confiança nesta história"
    }
    `;
};

export const getCharacterPrompt = (universeName: string) => {
    return `
    Create a secondary character that lives in "${universeName}".
    Return only valid JSON with this shape:
    {
      "name": "Name",
      "aliases": ["Nickname"],
      "role": "Antagonista | Coadjuvante | Mentor",
      "faction": "Faction name",
      "bio": "2-sentence biography",
      "age": 30,
      "alignment": "Alignment",
      "ghost": "Past decision causing guilt",
      "lie": "Core misconception about the world"
    }
    `;
};

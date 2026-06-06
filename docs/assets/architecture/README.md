# Architecture Visual Assets

These SVGs support `docs/architecture-paper.md`.

## Assets

![System overview](01-system-overview.svg)

![Agent prompt flow](02-agent-prompt-flow.svg)

![Context and memory stack](03-context-memory-stack.svg)

![Hybrid Graph-RAG retrieval](04-graph-rag-retrieval.svg)

![Faction state engine](05-faction-state-engine.svg)

![Bard quality gates](06-quality-gates.svg)

## Intended Use

- `01-system-overview.svg`: high-level architecture.
- `02-agent-prompt-flow.svg`: prompt/order handoff between agents.
- `03-context-memory-stack.svg`: how context is packed before generation.
- `04-graph-rag-retrieval.svg`: retrieval and reranking logic.
- `05-faction-state-engine.svg`: world event to faction pressure loop.
- `06-quality-gates.svg`: short-output retry and quality gate strategy.

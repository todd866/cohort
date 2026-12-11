# Trace an answer through a system diagram

E077 §2.3, conceptual AI system architecture. Reading: Chip Huyen, *AI Engineering: Building Applications with Foundation Models* (O’Reilly, 2024 excerpt), ch. 10, architectural components and pipeline orchestration, excerpt PDF pp. 1–25.

A system diagram identifies what each component accepts and emits. A cached answer can take a different route from a newly computed answer. Write the unit on each arrow so you can inspect the boundary.

**Worked example.** In a cache of station names, a hit returns the cached value immediately. A miss can reach a lookup service and then a formatter. Receiving a request does not by itself imply a lookup ran.

**Make an artifact.** Sketch a route from a curator’s question to a labeled archive shelf. Include retrieval, a model, an output check and a human fallback. Write one example input and output for each edge. Mark the edge where a supporting evidence identifier can disappear.

From the repository root, run the following in a terminal with Python 3.12 or newer. The checker shows the trace first, then saves your observation, reasoning and help used privately in this topic’s ignored `.attempts/` folder before giving feedback. Each retry writes a new entry. The numerical check covers the observation; the design decision is yours.

```sh
cd subjects/artificial-intelligence/intro-to-ai-engineering/02-life-cycle-and-architecture/2.3-system-components
python ../../check_trace.py
```

<details><summary>First hint</summary>

Trace one cache hit and one miss separately.

</details>

<details><summary>Second hint, after trying again</summary>

Put a mark only on components that actually receive the request.

</details>

**Teach back.** Which trace field would distinguish a retrieval failure from an output-format failure? Later close your notes and run `python ../../check_trace.py --variation` for a different trace. For an independent check use a fresh fixture without hints or AI.

Scenario, worked example, prompts, hints and fixture by OpenAI Codex, 2026-12-09. The learner owns their design, observed reasoning and explanation.

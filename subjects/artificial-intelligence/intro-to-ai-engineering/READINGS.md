# Reading Chip Huyen alongside E077

Three authorized excerpts of Chip Huyen’s *AI Engineering: Building Applications with Foundation Models*, O’Reilly (2024 copyright in the supplied copies), were inspected on 2026-12-09. Page numbers here are **one-based PDF pages within each chapter excerpt**. These original practice prompts use a fictional sound-labeling service. The mapping gives reading context for E077's sections and makes no claim that other chapters are assigned. [Publisher’s book page](https://www.oreilly.com/library/view/ai-engineering/9781098166298/).

## Chapter 1 · Building applications with foundation models

| Excerpt pages | Read for | Original practice |
| --- | --- | --- |
| 1–15 | Language models, foundation models and AI engineering | Sketch an interface from a stored model to a field worker's sound-label display. Label one model concern and one application concern. |
| 16–28 | Use cases from coding and writing to education, aggregation and automation | Pick two plausible uses for an acoustic label. Specify the next human action for each. |
| 28–34 | Evaluating a use case, setting expectations, milestones and maintenance | Choose a smallest useful pilot, a fallback and a measurable maintenance trigger. |
| 35–48 | Stack layers and engineering roles | Draw one boundary per layer and trace the information a developer needs to debug a wrong label. |

**Try a check.** Follow [§1.2](01-defining-ai-engineering/1.2-development-fundamentals/README.md), commit to an acceptance criterion for the interface and check the trace. **Delayed change:** The field team must work offline. Which stage of your design changes first?

## Chapter 2 · Understanding foundation models

| Excerpt pages | Read for | Original practice |
| --- | --- | --- |
| 1–9 | Training data, language and domain coverage | Draw a 2×2 table of quiet/noisy and indoor/outdoor recordings. Which evaluation would be weakest if one cell were absent? |
| 10–29 | Architecture, model size, scaling and hyperparameters | List three changes to an experiment: change input length, change model, change decoding settings. Mark which differences a comparison could attribute to a single change. |
| 30–39 | Supervised and preference post-training | Contrast what evidence comes from a human-provided output and from a human choosing between two outputs on the same recording. |
| 40–52 | Sampling strategy, test-time compute and structured output | Predict what might vary if only the sampling settings change. Define a machine-checkable label format and a distinct check for whether that label is correct. |

**Try a check.** Use [§2.1](02-life-cycle-and-architecture/2.1-life-cycle/README.md) to mark examples already inspected while choosing a setting. **Delayed change:** A rare microphone type enters the evaluation pool. Explain what you can and cannot attribute to a model update.

## Chapter 10 · AI engineering architecture and user feedback

| Excerpt pages | Read for | Original practice |
| --- | --- | --- |
| 1–16 | Context assembly, guardrails, routing, caching and agent patterns | Trace a cache hit and an uncached result to the same display. Mark where the retrieved evidence can expire. |
| 17–25 | Monitoring, observability and pipeline orchestration | Working backward from a late label, specify two timestamps that distinguish waiting for lookup from waiting for model compute. |
| 26–41 | Extracting and designing feedback | Sketch one way for a field worker to correct a label and identify the event an operator should receive. |
| 42–46 | Feedback limitations and synthesis | Explain what a missing correction means when a worker has no network. Design one measurement that would make the silence less ambiguous. |

**Try a check.** Run the original traces in [§2.3](02-life-cycle-and-architecture/2.3-system-components/README.md) and [§4.2](04-human-and-societal-dimensions/4.2-feedback-and-oversight/README.md). **Delayed change:** A reviewer can flag but cannot reverse an output. Redraw the last two handoffs.

Original activity design and chapter mapping by OpenAI Codex, 2026-12-09. Huyen authored the source book. Your worked diagrams, decisions and synthesis are your own.

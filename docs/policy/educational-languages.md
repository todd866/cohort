# Choosing a tool for a lesson

Pick one runnable starting point from the topic and say why it helps answer the question. Write a prediction before computing. A second language earns its place by teaching a different skill. A proof, diagram or teach-back can finish a paper lesson.

| Subject | Start with | Complement |
| --- | --- | --- |
| Foundational mathematics | Mental math and paper | Python to check a committed answer |
| Calculus, differential equations and numerical analysis | Julia after a hand prediction | Python/SymPy for symbolic checks |
| Linear algebra | Julia | Python/PyTorch |
| Discrete mathematics | Paper and Lean 4 | Python for enumeration and algorithms |
| Mathematical proofs, logic and set theory | Lean 4 for formalization | Paper for the argument and proof strategy |
| Probability | Julia | Python |
| Statistics | Julia or R | SQL for querying and aggregating observations |
| Machine learning | Python/PyTorch | Julia |
| Data engineering | SQL | Python |
| Algorithms | Python or Rust | C++ |
| Computer architecture | C or C++ | Rust and CUDA |
| Computational neuroscience | Julia | Rust and Python |
| Educational visualization | Python/Manim | Julia/Makie |

Use the course-required language for C#/.NET projects. The existing C952 Python-authored CUDA kernel is an exercise-specific exception. Teach array indexing and check a correct CPU baseline before launching the kernel. Measure that baseline before interpreting a performance difference. Start probability and neuron dynamics in Python when it is the only runnable implementation.

Keep implementations under the same topic. Give the working directory, starter, test command and expected state of an unfinished exercise. Record the actual help received separately from learner authorship. Flashcards and practice exams live in the learner’s private Knowt folders. Ebbifold provides original labs and independent skill checks.

The repository owner supplied the subject defaults. OpenAI Codex organized the policy on 2026-12-09.

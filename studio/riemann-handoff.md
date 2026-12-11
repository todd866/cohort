# From a private Riemann experiment to a narrated demonstration

The [interactive lab](../subjects/mathematics/calculus-ii/02-integration/2.1-riemann-sums/README.md) and the Manim preview use the square function on [0, 1], left endpoints and 4, 8 and 16 rectangles. Record your own paper prediction and explain one selected rectangle before watching a render. The [lesson data](../subjects/mathematics/calculus-ii/02-integration/2.1-riemann-sums/lesson.json) supplies the scene's interval, partition counts and exact reference.

1. In the desktop lab, inspect one rectangle before and after doubling the count. Save the SVG and your own observation privately.
2. Complete the [studio setup](README.md). From `studio/`, run the following command in PowerShell to render a silent preview and create its provenance manifest.

   ```powershell
   .venv/Scripts/python -m ebbifold_studio.render ebbifold_studio/scenes/demo_riemann.py DemoRiemann -ql --input ../subjects/mathematics/calculus-ii/02-integration/2.1-riemann-sums/lesson.json
   ```

3. Replay the clip. Compare the first rectangle count, selected sample coordinates and final count with the desktop experiment. Keep the resulting manifest next to the private render.
4. Record your own explanation of one prediction, one changed quantity and a limitation. After listening, transcribe what you actually said into timed captions. Check every caption against the frame and your spoken words.
5. After human review, export the clip with captions, the cited lesson and its source locator, and the repository revision and manifest needed to reproduce it. Record permission before sharing. Until then keep files in the ignored studio renders directory.

The scene scaffold, original example and reproducibility checks are agent contributions. Interpretation, narration, caption review and release approval belong to the learner. [Animation work #35](https://github.com/rmems/ebbifold/issues/35) · [Narration #36](https://github.com/rmems/ebbifold/issues/36) · [Export #37](https://github.com/rmems/ebbifold/issues/37).

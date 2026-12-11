"""Demonstration scene: Riemann rectangles converging under a parabola.

Synthetic content for pipeline verification — production scenes are written
or adapted by the learner. LaTeX-free by design so the render pipeline is
verifiable without a TeX installation; production scenes use MathTex once
MiKTeX is installed (see the studio README prerequisites).
"""
import json
from pathlib import Path

from manim import Create, FadeIn, Scene, Text, Write, DOWN, UP

from ebbifold_studio.components import rectangle_bars, styled_axes


class DemoRiemann(Scene):
    def construct(self):
        title = Text("Riemann sums: rectangles under x^2").scale(0.6)
        title.to_edge(UP)
        self.play(Write(title), run_time=0.5)
        topic = Path(__file__).resolve().parents[3] / (
            "subjects/mathematics/calculus-ii/02-integration/2.1-riemann-sums/lesson.json"
        )
        lesson = json.loads(topic.read_text(encoding="utf-8"))
        square = next(case for case in lesson["datasets"] if case["function"] == "x²")
        start, end = square["interval"]
        counts = lesson["media_partitions"]
        axes = styled_axes([start, end + 0.1, 0.25], [0, end**2 + 0.1, 0.25])
        curve = axes.plot(lambda x: x * x, x_range=[start, end], color="#4fc3f7")
        self.play(FadeIn(axes), run_time=0.8)
        self.play(Create(curve), run_time=1.0)
        for n in counts:
            width = (end - start) / n
            # The rectangle index counts bars. Scaling and shifting it gives a sample coordinate.
            lefts = [start + i * width for i in range(n)]
            heights = [x * x for x in lefts]
            bars = rectangle_bars(axes, lefts, heights, [width] * n)
            self.play(Create(bars), run_time=0.9)
            self.wait(0.4)
            if n != counts[-1]:
                self.play(bars.animate.set_opacity(0.0), run_time=0.4)
                self.remove(bars)
        label = Text(f"Exact area on [{start}, {end}]: {square['exact_area']}").scale(0.6)
        label.next_to(title, DOWN)
        self.play(Write(label), run_time=0.8)
        self.wait(0.5)

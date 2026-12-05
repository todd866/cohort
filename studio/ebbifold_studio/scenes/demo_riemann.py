"""Demonstration scene: Riemann rectangles converging under a parabola.

Synthetic content for pipeline verification — production scenes are written
or adapted by the learner. LaTeX-free by design so the render pipeline is
verifiable without a TeX installation; production scenes use MathTex once
MiKTeX is installed (see the studio README prerequisites).
"""
from manim import Create, FadeIn, Scene, Text, Write, DOWN, UP

from ebbifold_studio.components import rectangle_bars, styled_axes


class DemoRiemann(Scene):
    def construct(self):
        title = Text("Riemann sums: rectangles under x^2").scale(0.6)
        title.to_edge(UP)
        self.play(Write(title), run_time=0.5)
        axes = styled_axes([0, 2.2, 0.5], [0, 4.5, 1])
        curve = axes.plot(lambda x: x * x, color="#4fc3f7")
        self.play(FadeIn(axes), run_time=0.8)
        self.play(Create(curve), run_time=1.0)
        for n in (2, 4, 8):
            width = 2.0 / n
            lefts = [i * width for i in range(n)]
            heights = [x * x for x in lefts]
            bars = rectangle_bars(axes, lefts, heights, [width] * n)
            self.play(Create(bars), run_time=0.9)
            self.wait(0.4)
            if n != 8:
                self.play(bars.animate.set_opacity(0.0), run_time=0.4)
                self.remove(bars)
        label = Text("\u222b\u2080\u00b2 x\u00b2 dx = 8/3").scale(0.6)
        label.next_to(title, DOWN)
        self.play(Write(label), run_time=0.8)
        self.wait(0.5)

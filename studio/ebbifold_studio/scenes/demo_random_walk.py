"""Demonstration scene: a bankroll random walk from a synthetic scripted stream.

Shows the trace-import path production scenes use for casino and telemetry
data. Synthetic content for pipeline verification.
"""
import json
import tempfile
from pathlib import Path

from manim import Create, FadeIn, Scene, Text, DOWN

from ebbifold_studio.components import styled_axes, walk_polyline
from ebbifold_studio.traces import load_bankroll_series

STREAM = [+1.0, -1.0, +1.0, +1.0, -1.0, -1.0, +1.0, -1.0]


def scripted_walk(initial=100.0, wager=5.0, stream=STREAM):
    values = [initial]
    bankroll = initial
    for outcome in stream:
        bankroll += outcome * wager
        values.append(bankroll)
    return values


class DemoRandomWalk(Scene):
    def construct(self):
        title = Text("Bankroll random walk (scripted stream)").scale(0.6)
        title.to_edge(DOWN)
        series = scripted_walk()
        # round-trip through the real importer to exercise the trace contract
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "walk.json"
            path.write_text(json.dumps(series), encoding="utf-8")
            loaded = load_bankroll_series(path)
        axes = styled_axes([0, len(loaded) - 1, 1], [80, 120, 10])
        walk = walk_polyline(axes, loaded)
        self.play(FadeIn(axes), run_time=0.8)
        self.play(Create(walk), run_time=1.5)
        self.play(Create(title), run_time=0.5)
        self.wait(0.5)

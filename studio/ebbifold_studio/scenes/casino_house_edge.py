"""FIRST PRODUCTION TARGET — why the house tends to win.

Structured scaffold for the premiere casino-mathematics video. The scene is
organized in narration-ready sections; each section is a method so beats can
be reordered, re-timed, and re-recorded independently.

Ownership boundary: this scaffold renders end-to-end with placeholder visual
logic so the pipeline is verifiable. THE LEARNER writes or adapts the actual
mathematical animation logic — the emberwheel arithmetic, the expectation
algebra, the long-run frequency argument — using the numbers verified in the
casino lab (subjects/mathematics/probability/enrichment/behavioral-risk). Narration is recorded separately;
narration infrastructure is deferred under issues #36/#42.

Typesetting note: equations use plain Unicode text so the scaffold renders
without a LaTeX installation. Once MiKTeX is installed (see the studio
README), swap the Text calls for MathTex to get typeset mathematics.
"""
from manim import FadeIn, FadeOut, Scene, Text, VGroup, Write, DOWN, UP

POCKETS = 38
PAYOUT = 35


class CasinoHouseEdge(Scene):
    """Sections: hook -> the bet -> odds gap -> expectation -> long run.

    Each section is one method; keep them short enough to re-render singly
    during editing.
    """

    def construct(self):
        self.hook()
        self.the_bet()
        self.odds_gap()
        self.expectation()
        self.long_run()

    def hook(self):
        title = Text("Why does the house tend to win?").scale(0.8)
        self.play(Write(title), run_time=1.0)
        self.wait(0.5)
        self.play(title.animate.scale(0.6).to_edge(UP), run_time=0.6)

    def the_bet(self):
        # LEARNER: replace with your own emberwheel visual — a wheel of 38
        # pockets, one marked, the wager placed.
        bet = Text(f"straight-up bet: {PAYOUT}:1 on {POCKETS} pockets").scale(0.55)
        note = Text("(scaffold — adapt this visual)", color="#888888").scale(0.35)
        note.next_to(bet, DOWN)
        self.play(FadeIn(bet), run_time=0.8)
        self.play(FadeIn(note), run_time=0.4)
        self.wait(0.5)
        self._beat = VGroup(bet, note)

    def odds_gap(self):
        # LEARNER: the heart of the video — true odds 37:1 against payout
        # 35:1, visualized so the gap is seen rather than stated.
        gap = Text(f"true odds {POCKETS - 1}:1   vs   payout {PAYOUT}:1").scale(0.55)
        self.play(FadeOut(self._beat), run_time=0.4)
        self.play(Write(gap), run_time=0.8)
        self.wait(0.5)
        self._beat = VGroup(gap)

    def expectation(self):
        # LEARNER: derive the per-round expectation from the wheel arithmetic.
        ev = Text("E[X] = 35\u00b7(1/38) \u2212 1\u00b7(37/38) = \u22122/38 \u2248 \u22125.3%").scale(0.5)
        self.play(FadeOut(self._beat), run_time=0.4)
        self.play(Write(ev), run_time=1.0)
        self.wait(0.5)
        self._beat = VGroup(ev)

    def long_run(self):
        # LEARNER: connect expectation to long-run frequencies — ideally with
        # an animated bankroll walk from your own verified simulation output.
        closing = Text("the house edge is arithmetic, not luck").scale(0.55)
        self.play(FadeOut(self._beat), run_time=0.4)
        closing.to_edge(DOWN)
        self.play(FadeIn(closing), run_time=0.8)
        self.wait(0.5)

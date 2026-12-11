"""Original calculator-free prompts and unseen checks for E078 section 2.1."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date
from fractions import Fraction
from itertools import product

from ebbifold.corpus.learning import AnswerPart
from ebbifold.labs.riemann import Method, calculate_riemann_sum

PILOT = "E078-SEC2.1-RIEMANN-SUM"
COMPETENCY = "competency:e078:2.1:riemann-sums"
PAPER_PROMPT = (
    "Sketch four left rectangles for f(x) = x² on [0, 1]. Before running code, "
    "predict whether their total is above or below the area and explain why. "
    "Then compare 4, 8 and 16 rectangles in Julia."
)


@dataclass(frozen=True)
class Warmup:
    kind: str
    prompt: str
    expected: tuple[int, ...]
    next_action: str

    def check(self, response: str) -> bool:
        parts = response.split(",")
        return len(parts) == len(self.expected) and all(
            AnswerPart(self.kind, Fraction(value), Fraction(0)).accepts(part)
            for part, value in zip(parts, self.expected, strict=True)
        )


def warmups(day: date) -> tuple[Warmup, ...]:
    # Use the local calendar date so the same learner can resume today's warm-up.
    n = day.toordinal()
    factor = 11 + n % 17
    x, y = 22 + n % 17, 26 + (n // 3) % 17
    a, b = 2 + n % 6, 2 + (n // 7) % 9
    return (
        Warmup(
            "arithmetic",
            f"Compute 11 × {factor} mentally.",
            (11 * factor,),
            "Break one factor into a ten and a one.",
        ),
        Warmup(
            "estimation",
            f"Round {x} and {y} separately to the nearest ten (ties up). Estimate their product.",
            (((x + 5) // 10) * ((y + 5) // 10) * 100,),
            "Mark each factor on a number line before multiplying.",
        ),
        Warmup(
            "algebra",
            f"Expand {a}(x − {b}). Enter the x coefficient and the signed constant, separated by a comma.",
            (a, -a * b),
            "Check your expansion against the original at x = 0 and x = 1.",
        ),
    )


@dataclass(frozen=True)
class Variation:
    start: int
    length: int
    count: int
    method: Method
    decreasing: bool
    offset: int

    @property
    def id(self) -> str:
        shape = "down" if self.decreasing else "up"
        return f"riemann-v1-{shape}-{self.method}-{self.start}-{self.length}-{self.count}-{self.offset}"

    @property
    def prompt(self) -> str:
        end = self.start + self.length
        function = (
            f"{end**2 + self.offset} − x²" if self.decreasing else f"x² + {self.offset}"
        )
        return (
            f"On [{self.start}, {end}], approximate the area under f(x) = {function} "
            f"with {self.count} equal rectangles using the {self.method} sample. "
            "Give the width, estimated area, and direction of the error (over, under or exact), "
            "separated by commas. Use integers, exact decimals or fractions. "
            "Explain how you selected the heights and justified the error direction."
        )

    def _key(self) -> tuple[Fraction, Fraction, str]:
        end = self.start + self.length
        base = calculate_riemann_sum(
            "square", (self.start, end), self.count, self.method
        )
        # Shifting all heights by a constant adds the same rectangle of area to
        # the estimate and integral. A vertical reflection reverses the error.
        shift = end**2 + self.offset if self.decreasing else self.offset
        sign = -1 if self.decreasing else 1
        estimate = self.length * shift + sign * base.estimate
        error = sign * base.signed_error
        direction = "exact"
        if error:
            direction = "over" if error > 0 else "under"
        return Fraction(self.length, self.count), estimate, direction

    def grade(self, answer: str) -> tuple[bool, bool, bool]:
        parts = [part.strip().lower() for part in answer.split(",")]
        if len(parts) != 3 or parts[2] not in {"over", "under", "exact"}:
            raise ValueError(
                "Enter width, estimate, and over/under/exact, separated by commas."
            )
        width, estimate, direction = self._key()
        return (
            AnswerPart("width", width, Fraction(0)).accepts(parts[0]),
            AnswerPart("estimate", estimate, Fraction(0)).accepts(parts[1]),
            parts[2] == direction,
        )

    def feedback(self, answer: str, *, worked: bool = False) -> dict:
        checks = self.grade(answer)
        next_actions = (
            "Width check failed. Mark the full interval and count the equal gaps.",
            "Area check failed. Label the selected height and the width of each rectangle.",
            "Direction check failed. Compare the drawn tops with the curve, including its curvature for midpoint sampling.",
        )
        action = next(
            (
                text
                for correct, text in zip(checks, next_actions, strict=True)
                if not correct
            ),
            "All three checks passed. Explain how changing the sampling point affects the estimate.",
        )
        result = {"correct": all(checks), "next_action": action}
        if worked:
            width, estimate, direction = self._key()
            result["check_values"] = f"width {width}, estimate {estimate}, {direction}"
            end = self.start + self.length
            geometry = calculate_riemann_sum(
                "square", (self.start, end), self.count, self.method
            )
            shift = end**2 + self.offset if self.decreasing else self.offset
            sign = -1 if self.decreasing else 1
            result["rectangles"] = [
                {
                    "sample": str(rectangle.sample_point),
                    "height": str(shift + sign * rectangle.height),
                    "area": str(width * (shift + sign * rectangle.height)),
                }
                for rectangle in geometry.rectangles
            ]
        return result


# Each unique key names the actual givens. Issuing a key reserves the prompt
# before displaying it, including when a learner exits without answering.
VARIATIONS = {
    item.id: item
    for item in (
        Variation(*parameters)
        for parameters in product(
            range(4),
            (1, 2, 3),
            (2, 3, 4),
            ("left", "right", "midpoint"),
            (False, True),
            (3, 4, 5),
        )
    )
}

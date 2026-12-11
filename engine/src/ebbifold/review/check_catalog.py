"""Stable local competency identities and their original, bounded check collections."""

from collections.abc import Mapping
from dataclasses import dataclass

from .course_items import JOINS, NAVIGATION, THRESHOLDS, NumericCheck
from .daily_items import COMPETENCY, VARIATIONS, Variation


@dataclass(frozen=True)
class CheckCollection:
    course: str
    competency: str
    title: str
    lesson: str
    scope: str
    answer_label: str
    items: Mapping[str, Variation | NumericCheck]


COLLECTIONS = (
    CheckCollection(
        "E078",
        COMPETENCY,
        "Riemann sums",
        "subjects/mathematics/calculus-ii/02-integration/2.1-riemann-sums/README.md",
        "Independent practice following §2.1.",
        "Width, estimate and direction",
        VARIATIONS,
    ),
    CheckCollection(
        "D276",
        "competency:d276:practice:responsive-navigation",
        "Responsive keyboard navigation",
        "subjects/software/web-development-foundations/06-mobile-web-development/6.7-keep-navigation-usable-at-two-widths/README.md",
        "Original transfer practice following the §6.7 navigation lab.",
        "Visible links, visual rows and focused destination number",
        NAVIGATION,
    ),
    CheckCollection(
        "D426",
        "competency:d426:practice:outer-join-counts",
        "Count rows after an outer join",
        "subjects/data/data-management-foundations/03-complex-queries/3.10-lab-select-movie-ratings-with-left-join/README.md",
        "Original transfer practice following the §3.5 aggregate and §3.10 left-join labs.",
        "Joined rows, non-NULL values and distinct non-NULL values",
        JOINS,
    ),
    CheckCollection(
        "E077",
        "competency:e077:enrichment:decision-thresholds",
        "Threshold errors and precision",
        "subjects/artificial-intelligence/intro-to-ai-engineering/enrichment/decision-thresholds/README.md",
        "Independent course enrichment following the decision-threshold lab.",
        "False positives, false negatives and precision",
        THRESHOLDS,
    ),
)
BY_COURSE = {collection.course: collection for collection in COLLECTIONS}
BY_COMPETENCY = {collection.competency: collection for collection in COLLECTIONS}


def course_checks(course: str) -> CheckCollection:
    try:
        return BY_COURSE[course]
    except KeyError as error:
        raise ValueError(
            "Choose a course with independent checks: " + ", ".join(BY_COURSE)
        ) from error

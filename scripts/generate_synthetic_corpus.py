"""Generate the synthetic domain-neutral regression corpus replacing the retired medical corpus (#61).

Run from repo root:  uv run --project engine python scripts/generate_synthetic_corpus.py
Writes under engine/tests/fixtures/review-corpus/open-content. All digests computed with the
library's own fingerprint functions, so the fail-closed gates match by construction.
"""
import hashlib, json, sys
from pathlib import Path

sys.path.insert(0, str(Path("engine/src").resolve()))
from ebbifold.corpus.fingerprint import (
    module_item_content_hash, module_source_fingerprint, cohort_card_serving_fingerprint,
    open_usmle_quote_set_sha256, open_usmle_registry_sha256, public_serving_fingerprint,
)

ROOT = Path("engine/tests/fixtures/review-corpus/open-content")
ATTRIB = "ebbifold contributors"

def w(path, obj):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(obj, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")

_POS = [0]
def qjson(qid, rotation, topics, nodes, qtype, diff, stem, correct, wrongs, extra):
    pos = _POS[0] % 4
    _POS[0] += 1
    texts = list(wrongs)
    while len(texts) < 3:
        texts.append("None of the other options")
    texts.insert(pos, correct)
    opts = []
    for i, wt in enumerate(texts):
        ok = wt == correct and i == pos
        opts.append({"label": chr(65 + i), "text": wt, "isCorrect": ok,
                     "misconception": "None; this is the correct result." if ok else f"Confusing the definition with {wt}.",
                     "explanation": f"{wt} follows directly from the definition." if ok else f"{wt} is a related but distinct concept."})
    q = {"id": qid, "rotation": rotation, "topics": topics, "moduleNodes": nodes,
         "questionType": qtype, "difficulty": diff, "stem": stem, "options": opts,
         "context": None}
    q.update(extra)
    return q

# ---------- Step 1 lane (12 questions, 3 topics) ----------
S1_SRC = "openstax-calculus"
PASSAGES = {
    "riemann": "A Riemann sum approximates a definite integral by summing signed areas of rectangles.",
    "series": "A geometric series converges when the absolute value of its ratio is less than one.",
    "probability": "The expected value of a discrete random variable is the sum of value times probability.",
}
s1_sources = [{"id": S1_SRC, "title": "Calculus Volume 2 (synthetic reference set)",
    "publisher": "OpenStax", "canonicalUrl": "https://openstax.org/details/books/calculus-volume-2",
    "attribution": ATTRIB, "licence": {"cls": "foss", "id": "cc-by-4.0", "url": "https://creativecommons.org/licenses/by/4.0/"},
    "passages": [{"id": pid, "locator": "synthetic", "quote": q} for pid, q in PASSAGES.items()]}]

S1 = [
    ("integrals", "riemann-sum-definition", "riemann", ["Riemann sums", "integration"], "mechanism", "easy",
     "A sum of rectangle areas used to approximate a definite integral is called what?",
     "A Riemann sum", ["A Taylor series", "A Newton iteration"]),
    ("integrals", "definite-integral-area", "riemann", ["integration", "area"], "mechanism", "easy",
     "The definite integral of a positive function over [a, b] measures which quantity?",
     "The signed area under the curve", ["The slope of the curve", "The arc length of the curve"]),
    ("integrals", "trapezoid-rule-idea", "riemann", ["numerical integration"], "mechanism", "medium",
     "The trapezoid rule improves on rectangle sums by approximating each subinterval with what shape?",
     "A trapezoid", ["A triangle", "A semicircle"]),
    ("integrals", "ftc-link", "riemann", ["fundamental theorem"], "mechanism", "medium",
     "The Fundamental Theorem of Calculus connects definite integrals to which operation?",
     "Antidifferentiation", ["Matrix inversion", "Polynomial factoring"]),
    ("series", "geometric-convergence", "series", ["geometric series", "convergence"], "mechanism", "easy",
     "A geometric series converges exactly when which condition on its ratio r holds?",
     "|r| < 1", ["r > 1", "r = 0 always"]),
    ("series", "geometric-sum-formula", "series", ["geometric series"], "mechanism", "medium",
     "For |r| < 1, the sum of a + ar + ar^2 + ... equals which expression?",
     "a / (1 - r)", ["a * (1 - r)", "a / r"]),
    ("series", "divergent-harmonic", "series", ["harmonic series"], "mechanism", "medium",
     "The harmonic series 1 + 1/2 + 1/3 + ... exhibits which behavior?",
     "It diverges", ["It converges to 2", "It converges to e"]),
    ("series", "p-series-threshold", "series", ["p-series"], "mechanism", "hard",
     "A p-series sum(1/n^p) converges for which values of p?",
     "p > 1", ["p < 1", "all positive p"]),
    ("probability", "expected-value-definition", "probability", ["expected value"], "mechanism", "easy",
     "The expected value of a discrete random variable is defined as what?",
     "The sum of each value weighted by its probability", ["The most frequent value", "The median outcome"]),
    ("probability", "variance-spread", "probability", ["variance"], "mechanism", "medium",
     "Variance primarily quantifies which property of a distribution?",
     "Its spread around the mean", ["Its symmetry", "Its maximum value"]),
    ("probability", "independent-events", "probability", ["independence"], "mechanism", "medium",
     "For independent events A and B, P(A and B) equals which product?",
     "P(A) * P(B)", ["P(A) + P(B)", "P(A) / P(B)"]),
    ("probability", "linearity-expectation", "probability", ["linearity of expectation"], "mechanism", "hard",
     "Linearity of expectation states that E[X + Y] equals what, even for dependent variables?",
     "E[X] + E[Y]", ["E[X] * E[Y]", "max(E[X], E[Y])"]),
]

step1_dir = ROOT / "question-bank"
qfiles = {}
for topic, slug, passage, topics, qtype, diff, stem, correct, wrongs in S1:
    qid = f"bank:usmle-step1:{slug}:v1"
    nodes = ["usmle/step1", f"usmle/step1/{topic}"]
    extra = {"cite": f"{S1_SRC}#{passage}",
             "publicUsmle": {"schemaVersion": 1, "origin": "authored",
                 "itemText": {"licence": "CC-BY-4.0", "attribution": ATTRIB},
                 "evidence": {"kind": "passage", "sourceId": S1_SRC, "passageId": passage,
                              "licence": {"cls": "foss", "id": "cc-by-4.0"}},
                 "media": {"kind": "none"}}}
    q = qjson(qid, "usmle-step1-open", topics, nodes, qtype, diff, stem, correct, wrongs, extra)
    rel = f"open-content/usmle/step1/questions/{topic}/{slug}.v1.json"
    qfiles[qid] = (q, rel)

baseline_ids = list(qfiles)[::3]  # 4 baseline questions
release_ids = list(qfiles)
fps = {}
for qid, (q, rel) in qfiles.items():
    w(step1_dir / rel.removeprefix("open-content/usmle/step1/"), q)
    fps[qid] = public_serving_fingerprint(q, source_file=rel, baseline_question_ids=set(baseline_ids))
w(step1_dir / "baseline-v1.json", {"schemaVersion": 1, "questionIds": baseline_ids})
w(step1_dir / "release-v1.json", {"schemaVersion": 2, "questionIds": release_ids, "questionFingerprints": fps})
w(step1_dir / "sources.json", {"schemaVersion": 1, "verifiedAt": "2026-12-04",
    "quoteSetSha256": open_usmle_quote_set_sha256(s1_sources),
    "registrySha256": open_usmle_registry_sha256("2026-12-04", s1_sources),
    "sources": s1_sources})

# ---------- Modules lane ----------
MOD_SRC = "ebbifold-math-notes"
mod_sources = {MOD_SRC: {"title": "Ebbifold synthetic mathematics notes", "publisher": ATTRIB,
    "url": "https://github.com/rmems/ebbifold", "verifiedAt": "2026-12-04",
    "licence": {"cls": "foss", "id": "cc-by-4.0"}}}

def module_q(qid, disc, topics, qtype, diff, stem, correct, wrongs, origin, trace_key, trace_val):
    prov = {"schemaVersion": 1, "origin": origin, "discipline": disc,
            "itemText": {"licence": "CC-BY-4.0", "attribution": ATTRIB},
            "evidence": {"kind": "reference", "sourceId": MOD_SRC}, "review": None}
    prov[trace_key] = trace_val
    q = qjson(qid, "cohort-open", topics, [f"cohort/{disc}"], qtype, diff, stem, correct, wrongs,
              {"publicModule": prov})
    prov["review"] = {"verdict": "passed", "contentHash": module_item_content_hash(q)}
    return q

MODS = [
    ("integral-applications", "mathematics", ["integration"], "mechanism", "easy",
     "Which accumulation represents the work done by a constant force over a displacement?",
     "Force times displacement", ["Force divided by time", "Mass times velocity"]),
    ("series-tests", "mathematics", ["series"], "mechanism", "medium",
     "The comparison test for series primarily compares a target series against what?",
     "A series whose convergence is already known", ["Its own partial sums", "A geometric mean"]),
    ("expectation-properties", "mathematics", ["expectation"], "mechanism", "medium",
     "If a fair die is rolled, the expected value of the outcome is closest to which value?",
     "3.5", ["3.0", "4.0"]),
    ("variance-computation", "mathematics", ["variance"], "mechanism", "hard",
     "Var(X) can be computed as which equivalent expression?",
     "E[X^2] - (E[X])^2", ["E[X]^2 - E[X^2]", "E[X] / E[X^2]"]),
    ("random-walk-basics", "computing", ["random walks", "simulation"], "mechanism", "easy",
     "In a symmetric one-dimensional random walk, the expected position after n steps is what?",
     "Zero", ["n", "sqrt(n)"]),
    ("complexity-big-o", "computing", ["complexity"], "mechanism", "medium",
     "Binary search on a sorted array of n elements has which time complexity?",
     "O(log n)", ["O(n)", "O(n log n)"]),
    ("recurrence-relations", "computing", ["recurrences"], "mechanism", "medium",
     "T(n) = 2T(n/2) + n describes the recurrence of which classic algorithm?",
     "Merge sort", ["Bubble sort", "Linear scan"]),
    ("floating-point-error", "computing", ["numerical error"], "mechanism", "hard",
     "Accumulating many small floating-point additions primarily risks which error type?",
     "Round-off accumulation", ["Stack overflow", "Integer underflow"]),
]
ORIGS = [
    ("ruin-intuition", "mathematics", ["gambler's ruin"], "mechanism", "hard",
     "In a gambler's ruin chain with negative expected value per round, the long-run ruin probability tends toward what?",
     "One", ["One half", "Zero"]),
    ("simulation-purpose", "computing", ["simulation"], "mechanism", "easy",
     "The primary purpose of a Monte Carlo simulation in this curriculum is what?",
     "Estimating quantities through repeated random sampling", ["Proving theorems", "Compressing data"]),
    ("energy-integration", "computing", ["energy", "integration"], "mechanism", "medium",
     "Energy consumed over a time interval is obtained from power measurements by which operation?",
     "Integrating power over time", ["Differentiating power", "Averaging voltage"]),
]

mod_dir = ROOT / "modules"
mirrored, originals = {}, {}
for slug, disc, topics, qtype, diff, stem, correct, wrongs in MODS:
    qid = f"bank:cohort:{disc}:q-{hashlib.sha256(slug.encode()).hexdigest()[:12]}:v1"
    q = module_q(qid, disc, topics, qtype, diff, stem, correct, wrongs, "mirrored", "mirroredFrom", f"upstream:{slug}")
    rel = f"open-content/modules/questions/{disc}/{slug}.v1.json"
    mirrored[qid] = (q, rel)
for slug, disc, topics, qtype, diff, stem, correct, wrongs in ORIGS:
    qid = f"bank:cohort:{disc}:q-{hashlib.sha256((slug+chr(39)+chr(111)+chr(114)+chr(105)+chr(103)).encode()).hexdigest()[:12]}:v1"
    q = module_q(qid, disc, topics, qtype, diff, stem, correct, wrongs, "original", "originalId", f"orig:{slug}")
    rel = f"open-content/modules/original-questions/{disc}/{slug}.v1.json"
    originals[qid] = (q, rel)

for store, release_name, sources_name, orig in ((mirrored, "release-v1.json", "sources.json", False),
                                                (originals, "original-questions-release-v1.json", "original-questions-sources.json", True)):
    fps_m, srcmap, srcfp = {}, {}, {}
    for qid, (q, rel) in store.items():
        w(ROOT / rel.removeprefix("open-content/"), q)
        fps_m[qid] = public_serving_fingerprint(q, source_file=rel)
        srcmap[qid] = MOD_SRC
        if orig:
            srcfp[qid] = module_source_fingerprint(MOD_SRC, mod_sources[MOD_SRC])
    rel_obj = {"schemaVersion": 1, "questionIds": list(store), "questionFingerprints": fps_m, "questionSources": srcmap}
    if orig:
        rel_obj["questionSourceFingerprints"] = srcfp
    w(mod_dir / release_name, rel_obj)
    w(mod_dir / sources_name, {"schemaVersion": 1, "sources": mod_sources})

# ---------- Cards lane (12 cards, 3 shards) ----------
CARD_TOPICS = [
    ("definition of a Riemann sum", "a sum of rectangle areas approximating an integral"),
    ("geometric series convergence condition", "|r| less than 1"),
    ("expected value definition", "probability-weighted average of outcomes"),
    ("variance identity", "E[X^2] minus (E[X])^2"),
    ("trapezoid rule", "approximating subintervals with trapezoids"),
    ("linearity of expectation", "E[X + Y] equals E[X] + E[Y]"),
    ("merge sort recurrence", "T(n) = 2T(n/2) + n"),
    ("binary search complexity", "O(log n)"),
    ("random walk expectation", "zero for symmetric steps"),
    ("Monte Carlo purpose", "estimating quantities by random sampling"),
    ("energy from power", "integral of power over time"),
    ("round-off error", "accumulated floating-point error"),
]
shards = {}
for i, (front_hint, back) in enumerate(CARD_TOPICS):
    hexd = "012"[i % 3]
    cid = f"card:mathematics:c-{hexd}{i:03d}"
    shards.setdefault(hexd, []).append({
        "id": cid, "origin": "authored", "discipline": "mathematics", "cardType": "cloze",
        "sourceComponent": "synthetic-corpus", "front": f"In this curriculum, [___] is the term for {front_hint}.",
        "back": back, "context": None, "complexity": 1, "importance": 2,
        "variantGroup": None, "variantIndex": None, "reference": None})
card_ids, card_fps = [], {}
for hexd, cards in sorted(shards.items()):
    w(mod_dir / "cards/mathematics" / f"{hexd}.json",
      {"schemaVersion": 1, "discipline": "mathematics", "licence": "CC-BY-4.0", "attribution": ATTRIB, "cards": cards})
    for c in cards:
        card_ids.append(c["id"])
        card_fps[c["id"]] = cohort_card_serving_fingerprint(c)
w(mod_dir / "cards-release-v1.json", {"schemaVersion": 1, "cardIds": card_ids, "cardFingerprints": card_fps})

# ---------- count report ----------
total = len([p for p in ROOT.rglob("*.json") if p.relative_to(ROOT).parts[0] != "calculus"])
print(json.dumps({"json_files": total, "step1_questions": len(qfiles), "baseline_questions": len(baseline_ids),
                  "module_questions": len(mirrored), "original_module_questions": len(originals),
                  "cloze_cards": len(card_ids), "baseline_ids": baseline_ids, "sample_step1_id": release_ids[0]}, indent=1))

# Expected payout and behavioral risk

Start with the [Julia experiment](julia/README.md) after a paper prediction. The [Python workspace](python/README.md) extends the same topic to variance, scripted walks and drawdowns.

**Prerequisites and vocabulary.** You need fractions and a weighted average. A net payout is the change in a fictional balance after one round, including its cost. An expected payout weights each possible change by its probability. It describes a repeated experiment. [OpenStax, Introductory Statistics 2e, §4.2 Mean or Expected Value](https://openstax.org/books/introductory-statistics-2e/pages/4-2-mean-or-expected-value-and-standard-deviation) (accessed 2026-12-09).

**Worked example.** A scripted stream pays +4 and then −2 sparks. The observed mean for those two rounds is +1 spark per round. To predict a new machine's long-run average, first specify how often each outcome is expected.

**Your attempt.** A fictional spinner pays +3 or −1 sparks per round. With equally likely outcomes, predict the expected change. Change only the probability of the positive outcome to one quarter and predict the direction of the difference. Write the function in [NetPayout.jl](julia/src/NetPayout.jl), then run the checks in the Julia guide. If a case fails, label the two probability weights and confirm they sum to one.

**Teach back.** How could a short scripted walk end positive even when the long-run mean is negative? Keep the prediction, code and explanation in a private attempt. One [optional hint](julia/hint.md) and a [delayed variation](julia/variation.md) are available separately.

Original guide, examples and new Julia scaffolding by OpenAI Codex, 2026-12-09. The learner supplies the derivation, implementation and interpretation.

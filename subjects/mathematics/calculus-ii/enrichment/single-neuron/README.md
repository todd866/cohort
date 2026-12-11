# One step of a leaky neuron

This Calculus II enrichment topic connects rates of change to the single-neuron simulation. Start with [Julia](julia/README.md), then use the [Python lab](python/README.md) for reset, threshold crossing and trace export. The same project also serves computational neuroscience.

**Prerequisites and vocabulary.** Read a slope as a change per unit time. The membrane potential is a voltage in millivolts. A time constant controls how quickly a passive membrane moves toward its resting voltage. An Euler step uses the slope at the beginning of a short interval to estimate the voltage at the end. [Gerstner et al., Neuronal Dynamics, §1.3 Integrate-and-fire models](https://neuronaldynamics.epfl.ch/online/Ch1.S3.html) (accessed 2026-12-09).

**Worked example.** If the slope at the start is +2 mV/ms and a step lasts 0.25 ms, the estimated change is +0.5 mV. That check on units works before choosing a membrane model.

**Your attempt.** Take the unforced model with slope `(rest − voltage) / tau`. Use −55 mV initially, −65 mV at rest and a 10 ms time constant. Compare steps of 1 and 0.5 ms, changing only step duration. Sketch an arrow for each predicted change, then implement the single update in [MembraneStep.jl](julia/src/MembraneStep.jl). If the sign check fails, mark the present and resting voltages on the same vertical axis.

Open [one hint](julia/hint.md) after recording an attempt. **Teach back:** What distinguishes this passive step from the threshold and reset in the Python simulation? Later open the [independent variation](julia/variation.md) with the first run closed.

Original guide, examples and new Julia scaffolding by OpenAI Codex, 2026-12-09. The learner supplies the derivation, implementation and interpretation.

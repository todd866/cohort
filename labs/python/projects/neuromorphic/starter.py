"""Neuromorphic mathematics — learner-owned starter.

Exponential decay, differential equations, and leaky integrate-and-fire
(LIF) neurons. You implement the mathematics; plotting and data plumbing
live elsewhere. hints/level-{1,2,3}.md — reveal one at a time.

Spike visualization contract: simulate_lif returns a dict with keys
"times" (list[float]), "voltages" (list[float]), "spike_times" (list[float]) —
plain sequences ready for matplotlib or the Manim studio trace importer.
"""


def exponential_decay(v0, tau, t):
    """Exact value of v0 * exp(-t / tau): relaxation without input."""
    raise NotImplementedError


def euler_step(f, y, t, dt):
    """One forward-Euler step of dy/dt = f(t, y): return y + dt * f(t, y)."""
    raise NotImplementedError


def lif_membrane_update(v, v_rest, tau_m, resistance, current, dt):
    """One Euler step of the LIF membrane equation.

    tau_m * dv/dt = -(v - v_rest) + R * I, integrated forward with step dt.
    Does NOT apply the threshold reset — that is simulate_lif's job.
    """
    raise NotImplementedError


def threshold_crossings(times, voltages, v_threshold):
    """Times at which the voltage reaches or exceeds the threshold.

    Return the time of each upward crossing (first sample at or above
    threshold after being below it).
    """
    raise NotImplementedError


def simulate_lif(v_rest, tau_m, resistance, current, v_threshold, v_reset, dt, t_stop):
    """Simulate a leaky integrate-and-fire neuron under constant current.

    Integrate the membrane equation with Euler steps; when the voltage
    reaches v_threshold, record a spike and reset to v_reset. Return the
    dict contract documented in the module docstring.
    """
    raise NotImplementedError

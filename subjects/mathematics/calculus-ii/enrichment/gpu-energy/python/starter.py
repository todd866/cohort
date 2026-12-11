"""GPU energy integration — learner-owned starter.

You implement the numerical integration here. The io.py module handles
loading, validation, and export; your functions take clean numeric sequences.

E078 connection: this is the definite integral as accumulated area — the
same mathematics as the section 2.1 Riemann sums, now with real units
(watts x seconds = joules) and measured data. hints/level-{1,2,3}.md.
"""


def trapezoid_integral(xs, ys):
    """Definite integral of samples (xs, ys) by the trapezoid rule.

    xs: strictly increasing sample positions; ys: aligned sample values.
    Returns the accumulated area as a float.
    """
    raise NotImplementedError


def energy_joules(times_s, powers_w):
    """Energy in joules of a power trace (watts x seconds)."""
    raise NotImplementedError


def energy_watt_hours(times_s, powers_w):
    """Energy in watt-hours. How many seconds are in an hour?"""
    raise NotImplementedError


def mean_power_w(times_s, powers_w):
    """Mean power over the trace: total energy divided by elapsed time."""
    raise NotImplementedError


def per_session_summary(sessions):
    """Aggregate energy statistics over several sessions.

    sessions: iterable of (times_s, powers_w) traces. Return a dict with
    keys "total_wh", "mean_wh", "count" — total energy across sessions,
    mean energy per session, and how many sessions were included.
    """
    raise NotImplementedError

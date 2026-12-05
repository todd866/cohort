# Level 2 — Euler stepping

A differential equation dy/dt = f(t, y) says how fast y changes; Euler's
method pretends that rate stays constant over one small step. Rearranged:
tau_m * dv/dt = -(v - v_rest) + R*I means dv/dt = (-(v - v_rest) + R*I)/tau_m.
The membrane update is one Euler step of exactly that f. Write f on paper
first, then the update is one line.

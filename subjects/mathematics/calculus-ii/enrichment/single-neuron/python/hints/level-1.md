# Level 1 — decay is the homogeneous solution

With no input current, the membrane voltage relaxes toward rest
exponentially: v(t) = v_rest + (v(0) - v_rest) * exp(-t/tau). The
exponential_decay function is the v_rest = 0 core of that solution. Check
the special cases before coding: what happens at t = 0? As t grows large?
At t = tau exactly?

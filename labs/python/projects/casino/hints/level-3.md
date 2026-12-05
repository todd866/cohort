# Level 3 — ruin

The gambler's ruin recursion p(i) = p_win * p(i+1) + q * p(i-1) with boundary
conditions p(0) = 1 and p(N) = 0 has a closed form. For the fair case the
solution is linear in i; for the unfair case it involves the ratio (q/p)^i.
Derive it or verify a textbook formula against the boundary conditions before
implementing — and test your implementation at the boundaries first.

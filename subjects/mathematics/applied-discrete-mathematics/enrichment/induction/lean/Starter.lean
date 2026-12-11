-- The counter is scaffold. The proof connecting it to Nat is learner-owned.
def ticks : Nat → Nat
  | 0 => 0
  | n + 1 => ticks n + 1

theorem ticksCountInputs (n : Nat) : ticks n = n := by
  sorry

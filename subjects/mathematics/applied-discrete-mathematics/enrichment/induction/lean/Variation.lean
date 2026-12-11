-- A new counter starts at one. State the changed base and step on paper.
def shiftedTicks : Nat → Nat
  | 0 => 1
  | n + 1 => shiftedTicks n + 1

theorem shiftedCount (n : Nat) : shiftedTicks n = n + 1 := by
  sorry

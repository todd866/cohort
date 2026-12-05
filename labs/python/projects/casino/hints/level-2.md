# Level 2 — variance and walks

Variance measures spread around the expectation: first compute the expected
squared payout, then subtract the squared expectation. For the random walk,
the stream is given to you — do not generate randomness yourself. Track the
bankroll round by round, append after each round, and stop early when the
bankroll cannot cover the next wager. Should the final partial round count?

# Texas Hold'em Odds Trainer
Plain HTML/CSS/JS, no framework, no build step, no betting/chips.

## Game flow
- Deal 2 hole cards to the player + N bot opponents (hidden), N configurable 1-5
- Reveal community cards in stages: preflop -> flop (3) -> turn (1) -> river (1)
- At each stage, player enters a % win estimate, then reveals calculated equity + delta
- Showdown reveals bot hands and the winner

## Odds calculation
- Equity = simulate only the unknown remaining board cards; bots' hole cards are fixed/hidden, not random
- River: 0 unknowns -> direct comparison
- Turn: ~45 possible rivers -> exact enumeration
- Preflop/flop: too many combos -> Monte Carlo, ~20,000 trials

## Files
index.html, style.css, deck.js, evaluator.js, equity.js, game.js

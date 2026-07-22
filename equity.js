/**
 * Equity module for Texas Hold'em Odds Trainer
 * Computes win / tie / loss percentages for the player given the known cards.
 *
 * Odds-calculation rules (from CLAUDE.md):
 *   - Equity = simulate ONLY the unknown remaining board cards.
 *   - Bots' hole cards are FIXED / hidden (their actual dealt cards), not random.
 *   - River  (0 unknowns): direct comparison (single board).
 *   - Turn   (~45 rivers): exact enumeration over every possible river.
 *   - Preflop / Flop (too many combos): Monte Carlo, ~20,000 trials.
 */
(function () {
    const { SUITS, RANKS, RANK_VALUES } = (typeof window !== 'undefined')
        ? window.PokerDeck
        : { SUITS: ['♠', '♥', '♦', '♣'], RANKS: ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'], RANK_VALUES: { 'A': 14, '2': 2, '3': 3, '4': 4, '5': 5, '6': 6, '7': 7, '8': 8, '9': 9, '10': 10, 'J': 11, 'Q': 12, 'K': 13 } };

    const CATEGORIES = {
        HIGH_CARD: 0,
        ONE_PAIR: 1,
        TWO_PAIR: 2,
        THREE_OF_A_KIND: 3,
        STRAIGHT: 4,
        FLUSH: 5,
        FULL_HOUSE: 6,
        FOUR_OF_A_KIND: 7,
        STRAIGHT_FLUSH: 8,
    };

    function buildFullDeck() {
        const deck = [];
        for (const suit of SUITS) {
            for (const rank of RANKS) {
                deck.push({ rank, suit, value: RANK_VALUES[rank] });
            }
        }
        return deck;
    }

    function cardKey(c) {
        return c.rank + c.suit;
    }

    /**
     * Evaluate exactly 5 cards into a comparable score object.
     * Returns { category, tiebreak } where higher category wins, and tiebreak is an
     * array of descending card values used to break ties within a category.
     */
    function evaluate5(cards) {
        const values = cards.map(c => c.value).sort((a, b) => b - a); // desc
        const suits = cards.map(c => c.suit);

        const isFlush = suits.every(s => s === suits[0]);

        // Group by value: [count, value], sorted by count desc then value desc.
        const counts = {};
        for (const v of values) counts[v] = (counts[v] || 0) + 1;
        const groups = Object.entries(counts).map(([v, c]) => [c, Number(v)]);
        groups.sort((a, b) => b[0] - a[0] || b[1] - a[1]);

        // Straight detection (5 distinct values).
        const uniqueVals = [...new Set(values)].sort((a, b) => b - a);
        let isStraight = false;
        let straightHigh = 0;
        if (uniqueVals.length === 5) {
            if (uniqueVals[0] - uniqueVals[4] === 4) {
                isStraight = true;
                straightHigh = uniqueVals[0];
            }
            // Wheel: A-2-3-4-5 (A treated as low -> high card is the 5).
            if (uniqueVals[0] === 14 && uniqueVals[1] === 5 && uniqueVals[4] === 2) {
                isStraight = true;
                straightHigh = 5;
            }
        }

        if (isStraight && isFlush) {
            return { category: CATEGORIES.STRAIGHT_FLUSH, tiebreak: [straightHigh] };
        }
        if (groups[0][0] === 4) {
            return { category: CATEGORIES.FOUR_OF_A_KIND, tiebreak: [groups[0][1], groups[1][1]] };
        }
        if (groups[0][0] === 3 && groups[1][0] === 2) {
            return { category: CATEGORIES.FULL_HOUSE, tiebreak: [groups[0][1], groups[1][1]] };
        }
        if (isFlush) {
            return { category: CATEGORIES.FLUSH, tiebreak: values };
        }
        if (isStraight) {
            return { category: CATEGORIES.STRAIGHT, tiebreak: [straightHigh] };
        }
        if (groups[0][0] === 3) {
            return { category: CATEGORIES.THREE_OF_A_KIND, tiebreak: [groups[0][1], groups[1][1], groups[2][1]] };
        }
        if (groups[0][0] === 2 && groups[1][0] === 2) {
            const pairs = groups.filter(g => g[0] === 2).map(g => g[1]).sort((a, b) => b - a);
            const kicker = groups.find(g => g[0] === 1)[1];
            return { category: CATEGORIES.TWO_PAIR, tiebreak: [...pairs, kicker] };
        }
        if (groups[0][0] === 2) {
            return { category: CATEGORIES.ONE_PAIR, tiebreak: [groups[0][1], groups[1][1], groups[2][1], groups[3][1]] };
        }
        return { category: CATEGORIES.HIGH_CARD, tiebreak: values };
    }

    /**
     * Compare two evaluation results.
     * Returns >0 if a beats b, <0 if b beats a, 0 if equal.
     */
    function compareEval(a, b) {
        if (a.category !== b.category) return a.category - b.category;
        const len = Math.max(a.tiebreak.length, b.tiebreak.length);
        for (let i = 0; i < len; i++) {
            const av = a.tiebreak[i] || 0;
            const bv = b.tiebreak[i] || 0;
            if (av !== bv) return av - bv;
        }
        return 0;
    }

    /**
     * Returns the 5 best cards from exactly 7 cards (2 hole + 5 board).
     */
    function getBestHand(sevenCards) {
        let best = null;
        let bestHand = null;
        // Enumerate all C(7,5) = 21 five-card combinations.
        for (let i = 0; i < 7; i++) {
            for (let j = i + 1; j < 7; j++) {
                const hand = sevenCards.filter((_, k) => k !== i && k !== j);
                const e = evaluate5(hand);
                if (!best || compareEval(e, best) > 0) {
                    best = e;
                    bestHand = hand;
                }
            }
        }
        return bestHand;
    }

    /**
     * Best 5-card score from exactly 7 cards (2 hole + 5 board).
     */
    function bestHandScore(sevenCards) {
        let best = null;
        for (let i = 0; i < 7; i++) {
            for (let j = i + 1; j < 7; j++) {
                const hand = sevenCards.filter((_, k) => k !== i && k !== j);
                const e = evaluate5(hand);
                if (!best || compareEval(e, best) > 0) best = e;
            }
        }
        return best;
    }

    /**
     * Compare two 5-card hands (as returned by getBestHand) for showdown.
     * Returns >0 if handA beats handB, <0 if handB beats handA, 0 if equal.
     */
    function compareHands(handA, handB) {
        const scoreA = evaluate5(handA);
        const scoreB = evaluate5(handB);
        return compareEval(scoreA, scoreB);
    }

    /**
     * Returns the pool of cards still in the deck (not yet known to anyone).
     */
    function getRemainingDeck(usedCards) {
        const used = new Set(usedCards.map(cardKey));
        return buildFullDeck().filter(c => !used.has(cardKey(c)));
    }

    /**
     * Evaluate one completed board (5 community cards) for player vs bots.
     * Bots' hole cards are fixed. Returns:
     *   1  -> player wins outright
     *   0  -> player ties for the best hand (multi-way tie)
     *  -1  -> some bot beats the player
     */
    function evaluateBoardResult(playerHole, botHoles, fullBoard) {
        const playerScore = bestHandScore([...playerHole, ...fullBoard]);
        let playerBeaten = false;
        let tied = false;
        for (const botHole of botHoles) {
            const s = bestHandScore([...botHole, ...fullBoard]);
            const cmp = compareEval(s, playerScore);
            if (cmp > 0) playerBeaten = true;
            else if (cmp === 0) tied = true;
        }
        if (playerBeaten) return -1;
        if (tied) return 0;
        return 1;
    }

    function round2(n) {
        return Math.round(n * 100) / 100;
    }

    /**
     * Core equity calculation.
     * @param {Card[]} playerHole - player's 2 hole cards
     * @param {Card[][]} botHoles - array of each bot's 2 hole cards (FIXED)
     * @param {Card[]} community - revealed community cards so far
     * @param {object} [options] - { trials } for Monte Carlo stages
     * @returns {{win:number, tie:number, loss:number, method:string, trials:number}}
     */
    function calculateEquity(playerHole, botHoles, community, options = {}) {
        const used = [...playerHole, ...botHoles.flat(), ...community];
        const remaining = getRemainingDeck(used);
        const unknowns = 5 - community.length;

        // --- River: 0 unknown board cards -> direct comparison ---
        if (unknowns === 0) {
            const r = evaluateBoardResult(playerHole, botHoles, community);
            return {
                win: r > 0 ? 100 : 0,
                tie: r === 0 ? 100 : 0,
                loss: r < 0 ? 100 : 0,
                method: 'exact',
                trials: 1,
            };
        }

        // --- Turn: 1 unknown board card -> exact enumeration over every river ---
        if (unknowns === 1) {
            let wins = 0, ties = 0, losses = 0;
            for (const card of remaining) {
                const full = [...community, card];
                const r = evaluateBoardResult(playerHole, botHoles, full);
                if (r > 0) wins++;
                else if (r === 0) ties++;
                else losses++;
            }
            const total = remaining.length;
            return {
                win: round2((wins / total) * 100),
                tie: round2((ties / total) * 100),
                loss: round2((losses / total) * 100),
                method: 'exact',
                trials: total,
            };
        }

        // --- Preflop / Flop: >1 unknown board cards -> Monte Carlo ---
        const trials = options.trials || 20000;
        let wins = 0, ties = 0, losses = 0;
        for (let t = 0; t < trials; t++) {
            // Partial Fisher-Yates shuffle of the remaining pool, then take `unknowns`.
            const sample = remaining.slice();
            for (let i = sample.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [sample[i], sample[j]] = [sample[j], sample[i]];
            }
            const full = [...community, ...sample.slice(0, unknowns)];
            const r = evaluateBoardResult(playerHole, botHoles, full);
            if (r > 0) wins++;
            else if (r === 0) ties++;
            else losses++;
        }
        return {
            win: round2((wins / trials) * 100),
            tie: round2((ties / trials) * 100),
            loss: round2((losses / trials) * 100),
            method: 'montecarlo',
            trials,
        };
    }

    /**
     * Convenience wrapper: compute equity directly from a Game instance.
     */
    function calculateEquityFromGame(game, options = {}) {
        const playerHole = game.player.holeCards;
        const botHoles = game.bots.map(b => b.holeCards);
        const community = game.communityCards;
        return calculateEquity(playerHole, botHoles, community, options);
    }

    /**
     * EquityCalculator engine — a structured interface over calculateEquity.
     * Holds configuration (e.g. Monte Carlo trial count) and exposes the
     * calculation for both raw card inputs and a live Game instance.
     */
    class EquityCalculator {
        constructor(options = {}) {
            this.trials = options.trials || 20000;
        }
        calculate(playerHole, botHoles, community) {
            return calculateEquity(playerHole, botHoles, community, { trials: this.trials });
        }
        calculateFromGame(game) {
            return calculateEquityFromGame(game, { trials: this.trials });
        }
    }

    const api = {
        EquityCalculator,
        calculateEquity,
        calculateEquityFromGame,
        evaluate5,
        compareEval,
        getBestHand,
        compareHands,
        bestHandScore,
        CATEGORIES,
    };

    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    if (typeof window !== 'undefined') window.PokerEquity = api;
})();
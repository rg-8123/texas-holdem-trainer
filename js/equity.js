/**
 * Equity Calculator for Texas Hold'em Odds Trainer
 * Computes win/tie/loss percentages for player vs fixed opponent hole cards.
 *
 * Rules:
 * - Equity = simulate ONLY unknown remaining board cards
 * - Bots' hole cards are FIXED (their actual dealt cards), not random ranges
 * - River (0 unknowns): direct comparison
 * - Turn (1 unknown): exact enumeration (~45 rivers)
 * - Preflop/Flop (many unknowns): Monte Carlo ~20,000 trials
 */

import { SUITS, RANKS, RANK_VALUES, Deck, Card, shuffleArray, dealFromArray } from './deck.js';
import { bestHandScore, compareEval } from './evaluator.js';

/**
 * Build a full 52-card deck as Card objects
 */
export function buildFullDeck() {
    const deck = [];
    for (const suit of SUITS) {
        for (const rank of RANKS) {
            deck.push(new Card(rank, suit));
        }
    }
    return deck;
}

/**
 * Create a card key for Set/Map lookups
 */
function cardKey(card) {
    return card.rank + card.suit.sym;
}

/**
 * Get remaining deck after removing known cards
 */
export function getRemainingDeck(usedCards) {
    const used = new Set(usedCards.map(cardKey));
    return buildFullDeck().filter(c => !used.has(cardKey(c)));
}

/**
 * Evaluate a complete 5-card board for player vs bots.
 * Returns: 1 = player wins, 0 = tie, -1 = player loses
 */
export function evaluateBoardResult(playerHole, botHoles, fullBoard) {
    const playerScore = bestHandScore([...playerHole, ...fullBoard]);
    let playerBeaten = false;
    let tied = false;

    for (const botHole of botHoles) {
        const botScore = bestHandScore([...botHole, ...fullBoard]);
        const cmp = compareEval(botScore, playerScore);
        if (cmp > 0) playerBeaten = true;
        else if (cmp === 0) tied = true;
    }

    if (playerBeaten) return -1;
    if (tied) return 0;
    return 1;
}

/**
 * Round to 2 decimal places
 */
function round2(n) {
    return Math.round(n * 100) / 100;
}

/**
 * Core equity calculation function
 *
 * @param {Card[]} playerHole - Player's 2 hole cards
 * @param {Card[][]} botHoles - Array of each bot's 2 hole cards (FIXED, known)
 * @param {Card[]} community - Currently revealed community cards
 * @param {Object} options - { trials: number } for Monte Carlo stages
 * @returns {Object} { win, tie, loss, method, trials }
 */
export function calculateEquity(playerHole, botHoles, community, options = {}) {
    const used = [...playerHole, ...botHoles.flat(), ...community];
    const remaining = getRemainingDeck(used);
    const unknowns = 5 - community.length;

    // River: 0 unknown board cards -> exact comparison
    if (unknowns === 0) {
        const result = evaluateBoardResult(playerHole, botHoles, community);
        return {
            win: result > 0 ? 100 : 0,
            tie: result === 0 ? 100 : 0,
            loss: result < 0 ? 100 : 0,
            method: 'exact',
            trials: 1,
        };
    }

    // Turn: 1 unknown board card -> exact enumeration over all possible rivers
    if (unknowns === 1) {
        let wins = 0, ties = 0, losses = 0;
        for (const riverCard of remaining) {
            const fullBoard = [...community, riverCard];
            const result = evaluateBoardResult(playerHole, botHoles, fullBoard);
            if (result > 0) wins++;
            else if (result === 0) ties++;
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

    // Preflop (3 unknowns) or Flop (2 unknowns): Monte Carlo
    const trials = options.trials || 20000;
    let wins = 0, ties = 0, losses = 0;

    for (let i = 0; i < trials; i++) {
        // Shuffle remaining and deal the unknown board cards
        const shuffled = [...remaining];
        shuffleArray(shuffled);
        const futureBoard = dealFromArray(shuffled, unknowns);
        const fullBoard = [...community, ...futureBoard];

        const result = evaluateBoardResult(playerHole, botHoles, fullBoard);
        if (result > 0) wins++;
        else if (result === 0) ties++;
        else losses++;
    }

    return {
        win: round2((wins / trials) * 100),
        tie: round2((ties / trials) * 100),
        loss: round2((losses / trials) * 100),
        method: 'monte-carlo',
        trials,
    };
}

/**
 * Format equity result for display
 */
export function formatEquity(equity) {
    const parts = [];
    if (equity.win > 0) parts.push(`${equity.win}% win`);
    if (equity.tie > 0) parts.push(`${equity.tie}% tie`);
    if (equity.loss > 0) parts.push(`${equity.loss}% loss`);
    return parts.join(' / ');
}

/**
 * Calculate delta between estimate and actual equity
 * Returns object with delta value, class ('over', 'under', 'exact'), and descriptive feedback
 */
export function calculateDelta(estimate, actualWinPct) {
    const delta = Math.round((estimate - actualWinPct) * 100) / 100;
    const absDiff = Math.round(Math.abs(estimate - actualWinPct) * 100) / 100;
    let cls = 'exact';
    if (delta > 0) cls = 'over';
    else if (delta < 0) cls = 'under';

    let feedback = '';
    if (absDiff < 1.0) {
        feedback = 'Spot on! Exceptional estimate.';
    } else if (absDiff <= 5.0) {
        feedback = `Great estimate! (Off by ${absDiff}%)`;
    } else if (absDiff <= 10.0) {
        feedback = `Fair estimate. (Off by ${absDiff}%)`;
    } else if (delta > 0) {
        feedback = `Overestimated by ${absDiff}%`;
    } else {
        feedback = `Underestimated by ${absDiff}%`;
    }

    return { delta, absDiff, class: cls, feedback };
}
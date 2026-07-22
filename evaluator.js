/**
 * Hand Evaluator for Texas Hold'em
 * Evaluates 7-card hands (2 hole + 5 community) to find the best 5-card poker hand.
 * ES Module export for browser and Node.
 */

import { RANK_VALUES } from './deck.js';

// Hand categories, ranked from worst (0) to best (8)
export const CATEGORIES = {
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

/**
 * Evaluate exactly 5 cards into a comparable score object.
 * Returns { category, tiebreak[] } where higher category wins,
 * and tiebreak array is compared lexicographically (highest first).
 */
export function evaluate5(cards) {
    // cards: array of 5 Card objects with .value and .suit
    const values = cards.map(c => c.value).sort((a, b) => b - a); // descending
    const suits = cards.map(c => c.suit.sym);

    const isFlush = suits.every(s => s === suits[0]);

    // Count ranks
    const counts = {};
    for (const v of values) {
        counts[v] = (counts[v] || 0) + 1;
    }
    // Groups: [[count, value], ...] sorted by count desc, then value desc
    const groups = Object.entries(counts)
        .map(([v, c]) => [c, Number(v)])
        .sort((a, b) => b[0] - a[0] || b[1] - a[1]);

    // Straight detection (5 distinct values)
    const uniqueVals = [...new Set(values)].sort((a, b) => b - a);
    let isStraight = false;
    let straightHigh = 0;

    if (uniqueVals.length === 5) {
        // Regular straight: high - low === 4
        if (uniqueVals[0] - uniqueVals[4] === 4) {
            isStraight = true;
            straightHigh = uniqueVals[0];
        }
        // Wheel straight: A-2-3-4-5 (Ace low)
        if (uniqueVals[0] === 14 && uniqueVals[1] === 5 && uniqueVals[4] === 2) {
            isStraight = true;
            straightHigh = 5; // 5-high straight
        }
    }

    // Straight flush
    if (isStraight && isFlush) {
        return { category: CATEGORIES.STRAIGHT_FLUSH, tiebreak: [straightHigh] };
    }

    // Four of a kind
    if (groups[0][0] === 4) {
        return { category: CATEGORIES.FOUR_OF_A_KIND, tiebreak: [groups[0][1], groups[1][1]] };
    }

    // Full house
    if (groups[0][0] === 3 && groups[1][0] === 2) {
        return { category: CATEGORIES.FULL_HOUSE, tiebreak: [groups[0][1], groups[1][1]] };
    }

    // Flush
    if (isFlush) {
        return { category: CATEGORIES.FLUSH, tiebreak: values };
    }

    // Straight
    if (isStraight) {
        return { category: CATEGORIES.STRAIGHT, tiebreak: [straightHigh] };
    }

    // Three of a kind
    if (groups[0][0] === 3) {
        return { category: CATEGORIES.THREE_OF_A_KIND, tiebreak: [groups[0][1], groups[1][1], groups[2][1]] };
    }

    // Two pair
    if (groups[0][0] === 2 && groups[1][0] === 2) {
        const pairs = [groups[0][1], groups[1][1]].sort((a, b) => b - a);
        const kicker = groups[2][1];
        return { category: CATEGORIES.TWO_PAIR, tiebreak: [...pairs, kicker] };
    }

    // One pair
    if (groups[0][0] === 2) {
        return { category: CATEGORIES.ONE_PAIR, tiebreak: [groups[0][1], groups[1][1], groups[2][1], groups[3][1]] };
    }

    // High card
    return { category: CATEGORIES.HIGH_CARD, tiebreak: values };
}

/**
 * Compare two evaluation results.
 * Returns >0 if a beats b, <0 if b beats a, 0 if tie.
 */
export function compareEval(a, b) {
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
 * Get the best 5-card hand from 7 cards (2 hole + 5 community).
 * Returns the array of 5 Card objects that make the best hand.
 */
export function getBestHand(sevenCards) {
    let best = null;
    let bestHand = null;

    // Iterate all C(7,5) = 21 combinations
    for (let i = 0; i < 7; i++) {
        for (let j = i + 1; j < 7; j++) {
            const hand = sevenCards.filter((_, k) => k !== i && k !== j);
            const evalResult = evaluate5(hand);
            if (!best || compareEval(evalResult, best) > 0) {
                best = evalResult;
                bestHand = hand;
            }
        }
    }
    return bestHand;
}

/**
 * Get the best hand score from 7 cards (without returning the hand itself).
 * Faster when you only need the score for comparison.
 */
export function bestHandScore(sevenCards) {
    let best = null;
    for (let i = 0; i < 7; i++) {
        for (let j = i + 1; j < 7; j++) {
            const hand = sevenCards.filter((_, k) => k !== i && k !== j);
            const evalResult = evaluate5(hand);
            if (!best || compareEval(evalResult, best) > 0) {
                best = evalResult;
            }
        }
    }
    return best;
}

/**
 * Compare two 5-card hands for showdown.
 * Returns >0 if handA wins, <0 if handB wins, 0 if tie.
 */
export function compareHands(handA, handB) {
    const scoreA = evaluate5(handA);
    const scoreB = evaluate5(handB);
    return compareEval(scoreA, scoreB);
}

/**
 * Get human-readable category name from category number
 */
export function categoryName(cat) {
    const names = Object.keys(CATEGORIES);
    return names.find(k => CATEGORIES[k] === cat) || 'UNKNOWN';
}

/**
 * Describe a hand for display
 */
export function describeHand(fiveCards) {
    const evalResult = evaluate5(fiveCards);
    const catName = categoryName(evalResult.category);
    return catName.replace(/_/g, ' ');
}
/**
 * Deck module for Texas Hold'em Odds Trainer
 * Handles card creation, shuffling, and dealing.
 * ES Module export for browser and Node.
 */

// Card constants
export const SUITS = [
    { sym: '♠', red: false },  // ♠
    { sym: '♥', red: true },   // ♥
    { sym: '♦', red: true },   // ♦
    { sym: '♣', red: false }   // ♣
];

export const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
export const RANK_VALUES = { '2': 2, '3': 3, '4': 4, '5': 5, '6': 6, '7': 7, '8': 8, '9': 9, '10': 10, 'J': 11, 'Q': 12, 'K': 13, 'A': 14 };

/**
 * Card class - represents a single playing card
 */
export class Card {
    constructor(rank, suit) {
        this.rank = rank;    // '2'-'10', 'J', 'Q', 'K', 'A'
        this.suit = suit;    // { sym: '♠', red: false }
    }

    /**
     * Get numeric value of rank (2-14)
     */
    get value() {
        return RANK_VALUES[this.rank];
    }

    /**
     * Check if card is red suit
     */
    get isRed() {
        return this.suit.red;
    }

    /**
     * String representation like "A♠" or "10♥"
     */
    toString() {
        return `${this.rank}${this.suit.sym}`;
    }

    /**
     * Short string for debugging
     */
    toShortString() {
        return `${this.rank}${this.suit.sym}`;
    }

    /**
     * Create card from string like "As" or "10h"
     */
    static fromString(str) {
        const rank = str.slice(0, -1).toUpperCase();
        const suitChar = str.slice(-1).toLowerCase();
        const suitMap = { 's': SUITS[0], 'h': SUITS[1], 'd': SUITS[2], 'c': SUITS[3] };
        const suit = suitMap[suitChar];
        if (!suit) throw new Error(`Invalid suit: ${suitChar}`);
        if (!RANK_VALUES[rank]) throw new Error(`Invalid rank: ${rank}`);
        return new Card(rank, suit);
    }

    /**
     * Equality check
     */
    equals(other) {
        return other instanceof Card && this.rank === other.rank && this.suit === other.suit;
    }
}

/**
 * Deck class - standard 52-card deck with shuffle and deal
 */
export class Deck {
    constructor() {
        this.cards = [];
        this.reset();
    }

    /**
     * Reset to full 52-card deck (unshuffled)
     */
    reset() {
        this.cards = [];
        for (const suit of SUITS) {
            for (const rank of RANKS) {
                this.cards.push(new Card(rank, suit));
            }
        }
        return this;
    }

    /**
     * Fisher-Yates shuffle
     */
    shuffle() {
        for (let i = this.cards.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [this.cards[i], this.cards[j]] = [this.cards[j], this.cards[i]];
        }
        return this;
    }

    /**
     * Deal one card from top of deck
     */
    deal() {
        return this.cards.pop();
    }

    /**
     * Deal multiple cards
     */
    dealCards(n) {
        const dealt = [];
        for (let i = 0; i < n; i++) {
            const card = this.deal();
            if (!card) break;
            dealt.push(card);
        }
        return dealt;
    }

    /**
     * Remove specific cards from deck (e.g., known hole/community cards)
     */
    removeCards(cards) {
        const toRemove = new Set(cards.map(c => c.toString()));
        this.cards = this.cards.filter(c => !toRemove.has(c.toString()));
        return this;
    }

    /**
     * Get remaining count
     */
    get remaining() {
        return this.cards.length;
    }

    /**
     * Create a fresh shuffled deck
     */
    static createShuffled() {
        return new Deck().shuffle();
    }
}

/**
 * Create a full deck of cards as plain objects (for rendering)
 */
export function createDeckObjects() {
    const deck = [];
    for (const suit of SUITS) {
        for (const rank of RANKS) {
            deck.push({ rank, suit });
        }
    }
    return deck;
}

/**
 * Shuffle an array in place (Fisher-Yates)
 */
export function shuffleArray(array) {
    for (let i = array.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [array[i], array[j]] = [array[j], array[i]];
    }
    return array;
}

/**
 * Deal cards from an array
 */
export function dealFromArray(array, count) {
    return array.splice(0, count);
}
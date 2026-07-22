/**
 * Deck module for Texas Hold'em Odds Trainer
 * Handles card creation, shuffling, and dealing.
 *
 * UMD-style wrapper: works as a CommonJS module in Node and attaches to
 * `window.PokerDeck` in the browser (no build step required).
 */
(function () {
    // Card constants
    const SUITS = ['♠', '♥', '♦', '♣'];
    const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
    const RANK_VALUES = { 'A': 14, '2': 2, '3': 3, '4': 4, '5': 5, '6': 6, '7': 7, '8': 8, '9': 9, '10': 10, 'J': 11, 'Q': 12, 'K': 13 };

    /**
     * Represents a playing card
     */
    class Card {
        constructor(rank, suit) {
            this.rank = rank;   // 'A', '2'-'10', 'J', 'Q', 'K'
            this.suit = suit;   // '♠', '♥', '♦', '♣'
            this.value = RANK_VALUES[rank]; // Numeric value for comparisons
        }

        toString() {
            return `${this.rank}${this.suit}`;
        }

        toDisplayString() {
            return `${this.rank}${this.suit}`;
        }

        isFaceCard() {
            return ['J', 'Q', 'K'].includes(this.rank);
        }

        isRed() {
            return this.suit === '♥' || this.suit === '♦';
        }
    }

    /**
     * Represents a deck of 52 cards
     */
    class Deck {
        constructor() {
            this.cards = [];
            this.createDeck();
        }

        /**
         * Create a standard 52-card deck
         */
        createDeck() {
            this.cards = [];
            for (const suit of SUITS) {
                for (const rank of RANKS) {
                    this.cards.push(new Card(rank, suit));
                }
            }
        }

        /**
         * Shuffle the deck using Fisher-Yates algorithm
         */
        shuffle() {
            for (let i = this.cards.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [this.cards[i], this.cards[j]] = [this.cards[j], this.cards[i]];
            }
        }

        /**
         * Deal a single card from the top of the deck
         * @returns {Card|null} The dealt card, or null if deck is empty
         */
        dealCard() {
            return this.cards.pop();
        }

        /**
         * Deal multiple cards from the deck
         * @param {number} count - Number of cards to deal
         * @returns {Card[]} Array of dealt cards
         */
        dealCards(count) {
            const dealt = [];
            for (let i = 0; i < count && this.cards.length > 0; i++) {
                dealt.push(this.dealCard());
            }
            return dealt;
        }

        /**
         * Get the number of remaining cards in the deck
         * @returns {number}
         */
        remaining() {
            return this.cards.length;
        }

        /**
         * Reset the deck to initial state
         */
        reset() {
            this.createDeck();
        }
    }

    const api = { Deck, Card, SUITS, RANKS, RANK_VALUES };
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    if (typeof window !== 'undefined') window.PokerDeck = api;
})();

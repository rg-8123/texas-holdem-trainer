/**
 * Game module for Texas Hold'em Odds Trainer
 * Manages game state, stages, dealing, and player/bot hands.
 *
 * UMD-style wrapper: works as a CommonJS module in Node and attaches to
 * `window.PokerGame` in the browser (no build step required).
 */
(function () {
    const { Card, Deck } = (typeof window !== 'undefined')
        ? window.PokerDeck
        : require('./deck.js');

    const STAGES = {
        PREFLOP: 'preflop',
        FLOP: 'flop',
        TURN: 'turn',
        RIVER: 'river',
        SHOWDOWN: 'showdown'
    };

    const STAGE_ORDER = [STAGES.PREFLOP, STAGES.FLOP, STAGES.TURN, STAGES.RIVER, STAGES.SHOWDOWN];

    /**
     * Represents a player (human or bot)
     */
    class Player {
        constructor(name, isBot = false) {
            this.name = name;
            this.isBot = isBot;
            this.holeCards = [];
            this.estimate = null; // Player's % win estimate for current stage
        }

        /**
         * Receive hole cards
         */
        receiveCards(cards) {
            this.holeCards = cards;
        }

        /**
         * Get best 5-card hand from 7 available (2 hole + 5 community)
         * @param {Card[]} communityCards
         * @returns {Card[]}
         */
        getBestHand(communityCards) {
            const allCards = [...this.holeCards, ...communityCards];
            // Use global evaluator set by HTML after PokerEquity loads
            return evaluator.getBestHand(allCards);
        }

        clearEstimate() {
            this.estimate = null;
        }
    }

    /**
     * Main game state machine
     */
    class Game {
        constructor(numBots = 2) {
            this.numBots = Math.max(1, Math.min(5, numBots)); // Clamp 1-5
            this.deck = new Deck();
            this.player = new Player('You', false);
            this.bots = [];
            this.communityCards = [];
            this.currentStage = STAGES.PREFLOP;
            this.stageIndex = 0;
            this.isGameOver = false;

            // Initialize bots
            for (let i = 1; i <= this.numBots; i++) {
                this.bots.push(new Player(`Bot ${i}`, true));
            }

            // For showdown - track winner
            this.winner = null;
            this.winningHand = null;
        }

        /**
         * Start a new hand
         */
        newHand() {
            this.deck = new Deck();
            this.deck.shuffle();
            this.communityCards = [];
            this.currentStage = STAGES.PREFLOP;
            this.stageIndex = 0;
            this.isGameOver = false;
            this.winner = null;
            this.winningHand = null;

            // Clear all estimates
            this.player.clearEstimate();
            this.bots.forEach(bot => bot.clearEstimate());

            // Deal hole cards: 2 to player, 2 to each bot
            this.player.receiveCards(this.deck.dealCards(2));
            this.bots.forEach(bot => {
                bot.receiveCards(this.deck.dealCards(2));
            });
        }

        /**
         * Get the current stage name
         */
        getCurrentStage() {
            return this.currentStage;
        }

        /**
         * Get all players (human + bots)
         */
        getAllPlayers() {
            return [this.player, ...this.bots];
        }

        /**
         * Advance to next stage (reveal community cards)
         * @returns {boolean} True if advanced, false if already at showdown
         */
        nextStage() {
            if (this.currentStage === STAGES.SHOWDOWN) {
                return false;
            }

            this.stageIndex++;
            this.currentStage = STAGE_ORDER[this.stageIndex];

            // Reveal community cards based on new stage
            if (this.currentStage === STAGES.FLOP) {
                this.communityCards = this.deck.dealCards(3);
            } else if (this.currentStage === STAGES.TURN || this.currentStage === STAGES.RIVER) {
                this.communityCards.push(...this.deck.dealCards(1));
            }

            // Clear estimates for new stage
            this.player.clearEstimate();
            this.bots.forEach(bot => bot.clearEstimate());

            return true;
        }

        /**
         * Set player's equity estimate for current stage
         * @param {number} percentage - Estimated win percentage (0-100)
         */
        setPlayerEstimate(percentage) {
            this.player.estimate = Math.max(0, Math.min(100, percentage));
        }

        /**
         * Check if player has made an estimate for current stage
         */
        hasPlayerEstimate() {
            return this.player.estimate !== null;
        }

        /**
         * Evaluate showdown - determine winner
         * @returns {{winner: Player, winningHand: Card[]}}
         */
        evaluateShowdown() {
            const allPlayers = this.getAllPlayers();
            let bestHand = null;
            let winner = null;

            for (const player of allPlayers) {
                const hand = player.getBestHand(this.communityCards);
                if (!bestHand || evaluator.compareHands(hand, bestHand) > 0) {
                    bestHand = hand;
                    winner = player;
                }
            }

            this.winner = winner;
            this.winningHand = bestHand;
            this.isGameOver = true;
            this.currentStage = STAGES.SHOWDOWN;

            return { winner, winningHand: bestHand };
        }

        /**
         * Get player's hole cards (for rendering)
         */
        getPlayerHoleCards() {
            return [...this.player.holeCards];
        }

        /**
         * Get bot hole cards (hidden until showdown)
         * @param {boolean} reveal - If true, return actual cards; if false, return hidden placeholders
         */
        getBotHoleCards(reveal = false) {
            return this.bots.map(bot => {
                if (reveal || this.currentStage === STAGES.SHOWDOWN) {
                    return [...bot.holeCards];
                } else {
                    // Return hidden placeholder cards
                    return [new Card('?', ''), new Card('?', '')];
                }
            });
        }

        /**
         * Get community cards (for rendering)
         */
        getCommunityCards() {
            return [...this.communityCards];
        }

        /**
         * Get game state summary
         */
        getState() {
            return {
                stage: this.currentStage,
                stageIndex: this.stageIndex,
                playerHoleCards: this.getPlayerHoleCards(),
                botHoleCards: this.getBotHoleCards(this.currentStage === STAGES.SHOWDOWN),
                communityCards: this.getCommunityCards(),
                playerEstimate: this.player.estimate,
                isGameOver: this.isGameOver,
                winner: this.winner ? this.winner.name : null,
                winningHand: this.winningHand ? this.winningHand.map(c => c.toString()) : null
            };
        }
    }

    const api = { Game, Player, STAGES, STAGE_ORDER };

    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    if (typeof window !== 'undefined') window.PokerGame = api;
})();

// Global evaluator reference for showdown evaluation
// Will be set by HTML after PokerEquity loads
let evaluator = null;
if (typeof window !== 'undefined') {
    Object.defineProperty(window, '_gameEvaluator', {
        set: (val) => { evaluator = val; },
        get: () => evaluator
    });
}
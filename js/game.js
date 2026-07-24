/**
 * GameState - Manages Texas Hold'em game flow
 * Handles: setup, dealing, equity estimation, showdown, reset
 */

import { Deck } from './deck.js';
import { bestHandScore, compareEval, getBestHand, describeHand } from './evaluator.js';
import { calculateEquity, formatEquity, calculateDelta } from './equity.js';

const STREET_LABELS = {
    ready: 'READY',
    preflop: 'PREFLOP',
    flop: 'FLOP',
    turn: 'TURN',
    river: 'RIVER',
    showdown: 'SHOWDOWN',
};

const DEAL_BUTTON_LABELS = ['Deal Flop', 'Deal Turn', 'Deal River', 'Showdown', 'Reset'];

export class GameState {
    constructor(numOpponents = 2) {
        this.numOpponents = Math.max(1, Math.min(5, numOpponents));
        this.reset();
    }

    reset() {
        this.street = 'ready';
        this.stageIndex = -1;
        this.playerHole = [];
        this.botHoles = [];
        this.community = [];
        this.deck = null;
        this.animating = false;
        this.equityResult = null;
        this.playerEstimate = null;
        this.showdownResult = null;
    }

    // ========================================================================
    // GAME FLOW
    // ========================================================================

    /**
     * Start a new hand: create deck, deal hole cards
     */
    async startNewHand() {
        this.reset();
        this.street = 'preflop';
        this.stageIndex = 0;

        this.deck = new Deck().shuffle();

        // Deal player hole cards (face up)
        for (let i = 0; i < 2; i++) {
            this.playerHole.push(this.deck.deal());
        }

        // Deal opponent hole cards (face down)
        this.botHoles = [];
        for (let o = 0; o < this.numOpponents; o++) {
            this.botHoles[o] = [this.deck.deal(), this.deck.deal()];
        }
    }

    /**
     * Advance to next street
     */
    async nextStreet() {
        if (this.animating) return false;

        this.animating = true;

        if (this.stageIndex === 0) {
            // Preflop -> Flop (3 cards)
            await this.revealCommunityCards(3);
            this.street = 'flop';
        } else if (this.stageIndex === 1) {
            // Flop -> Turn (1 card)
            await this.revealCommunityCards(1);
            this.street = 'turn';
        } else if (this.stageIndex === 2) {
            // Turn -> River (1 card)
            await this.revealCommunityCards(1);
            this.street = 'river';
        } else if (this.stageIndex === 3) {
            // River -> Showdown
            await this.startShowdown();
            this.street = 'showdown';
        } else if (this.stageIndex === 4) {
            // Showdown -> Reset
            this.reset();
            this.animating = false;
            return true;
        }

        this.stageIndex++;
        this.animating = false;
        return true;
    }

    /**
     * Deal and reveal community cards
     */
    async revealCommunityCards(count) {
        for (let i = 0; i < count; i++) {
            const card = this.deck.deal();
            this.community.push(card);
        }
    }

    /**
     * Start showdown: calculate final equity and determine winner
     */
    async startShowdown() {
        // Calculate exact equity on river
        this.equityResult = calculateEquity(this.playerHole, this.botHoles, this.community, { trials: 1 });

        // Determine winner
        this.showdownResult = this.determineWinner();
    }

    /**
     * Determine the winner at showdown
     * @returns {Object} { winner: 'player'|'opponent'|'tie', seat, hand, desc }
     */
    determineWinner() {
        const playerScore = bestHandScore([...this.playerHole, ...this.community]);
        const playerBestHand = getBestHand([...this.playerHole, ...this.community]);
        let playerBeaten = false;
        let tied = false;
        let winnerSeat = 'player';
        let winnerHand = playerBestHand;
        let winnerDesc = describeHand(playerBestHand);

        for (let i = 0; i < this.botHoles.length; i++) {
            const botHole = this.botHoles[i];
            const botScore = bestHandScore([...botHole, ...this.community]);
            const cmp = compareEval(botScore, playerScore);

            if (cmp > 0) {
                playerBeaten = true;
                // Bot beats player
                winnerSeat = `opponent-${i + 1}`;
                winnerHand = getBestHand([...botHole, ...this.community]);
                winnerDesc = describeHand(winnerHand);
            } else if (cmp === 0) {
                tied = true;
            }
        }

        let resultWinner;
        if (playerBeaten) resultWinner = 'opponent';
        else if (tied) resultWinner = 'tie';
        else resultWinner = 'player';

        return {
            winner: resultWinner,
            seat: winnerSeat,
            hand: winnerHand,
            desc: winnerDesc,
        };
    }

    /**
     * Get the winner info (for UI display)
     * @returns {Object} { seat, hand, desc }
     */
    winner() {
        return this.showdownResult || { seat: 'player', hand: [], desc: 'Unknown' };
    }

    // ========================================================================
    // EQUITY ESTIMATION
    // ========================================================================

    /**
     * Submit player's equity estimate and calculate actual equity
     * @param {number} estimate - Player's estimate (0-100)
     * @returns {Object} { equityResult, delta, deltaClass }
     */
    submitEstimate(estimate) {
        this.playerEstimate = estimate;

        // Determine trials based on street
        let trials;
        if (this.street === 'preflop' || this.street === 'flop') {
            trials = 20000; // Monte Carlo
        } else {
            trials = 1; // Exact
        }

        this.equityResult = calculateEquity(this.playerHole, this.botHoles, this.community, { trials });

        const deltaInfo = calculateDelta(estimate, this.equityResult.win);

        return {
            equityResult: this.equityResult,
            delta: deltaInfo.delta,
            deltaClass: deltaInfo.class,
        };
    }

    // ========================================================================
    // GETTERS
    // ========================================================================

    getStreetLabel() {
        return STREET_LABELS[this.street] || 'READY';
    }

    getDealButtonLabel() {
        if (this.stageIndex >= 0 && this.stageIndex < DEAL_BUTTON_LABELS.length) {
            return DEAL_BUTTON_LABELS[this.stageIndex];
        }
        return 'Deal Hand';
    }

    getEquityResult() {
        return this.equityResult;
    }

    getFormattedEquity() {
        return this.equityResult ? formatEquity(this.equityResult) : '';
    }

    isAnimating() {
        return this.animating;
    }

    setAnimating(value) {
        this.animating = value;
    }
}
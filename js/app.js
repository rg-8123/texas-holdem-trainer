/**
 * Texas Hold'em Odds Trainer - Main Application
 * Initializes game, UI, and wires up event handlers
 */

import { GameState } from './game.js';
import { UI } from './ui.js';

class App {
    constructor() {
        this.game = new GameState(2);
        this.ui = new UI();
        this.init();
    }

    init() {
        this.bindEvents();
        this.ui.updateOpponentSeats(this.game.numOpponents);
        this.ui.reset();
    }

    bindEvents() {
        // Deal/Next button - main game flow
        this.ui.els.dealHandBtn.addEventListener('click', () => this.handleDeal());
        this.ui.els.resetBtn.addEventListener('click', () => this.handleReset());

        // Equity estimation
        this.ui.els.equityEstimate.addEventListener('input', () => this.handleEstimateInput());
        this.ui.els.revealEquityBtn.addEventListener('click', () => this.handleRevealEquity());

        // Next hand button (winner overlay)
        this.ui.els.nextHandBtn.addEventListener('click', () => this.handleNextHand());

        // Opponent count
        this.ui.els.numOpponents.addEventListener('change', (e) => this.handleOpponentsChange(e));
    }

    async handleDeal() {
        if (this.game.isAnimating()) return;

        if (this.game.stageIndex === -1) {
            // First deal: start new hand
            this.game.setAnimating(true);
            await this.game.startNewHand();
            this.ui.updateStreetLabel(this.game.getStreetLabel());

            // Animate dealing (animate functions create and append cards)
            await this.ui.animatePlayerHoleDeal(this.game.playerHole);
            await this.ui.animateOpponentHoleDeal(this.game.botHoles);

            // Show equity estimation UI
            this.ui.showEstimateBar();
            this.game.setAnimating(false);
        } else {
            // Advance to next street (nextStreet manages its own animating state)
            await this.game.nextStreet();
            this.ui.updateStreetLabel(this.game.getStreetLabel());

            // Show equity estimation UI for new street (except showdown)
            if (this.game.street !== 'showdown') {
                this.ui.showEstimateBar();
            }

            if (this.game.street === 'flop') {
                // Animate flop (3 cards)
                await this.ui.animateCommunityDeal(this.game.community.slice(-3), 0);
            } else if (this.game.street === 'turn') {
                // Animate turn (1 card)
                await this.ui.animateCommunityDeal(this.game.community.slice(-1), 3);
            } else if (this.game.street === 'river') {
                // Animate river (1 card)
                await this.ui.animateCommunityDeal(this.game.community.slice(-1), 4);
            } else if (this.game.street === 'showdown') {
                // Showdown: reveal opponent cards
                await this.ui.animateShowdownReveal(this.game.botHoles);

                // Show winner overlay
                const winner = this.game.winner();
                this.ui.showWinner(winner);

                // Hide equity estimation UI
                this.ui.hideEstimateBar();
            }
        }

        // Update button label
        this.ui.updateDealButton(this.game.getDealButtonLabel());
    }

    handleReset() {
        this.game.reset();
        this.ui.reset();
        this.ui.updateOpponentSeats(this.game.numOpponents);
    }

    handleOpponentsChange(e) {
        this.game.numOpponents = Math.max(1, Math.min(5, parseInt(e.target.value) || 1));
        e.target.value = this.game.numOpponents;
        this.ui.updateOpponentSeats(this.game.numOpponents);
    }

    handleEstimateInput() {
        const val = parseFloat(this.ui.els.equityEstimate.value);
        const disabled = isNaN(val) || val < 0 || val > 100;
        this.ui.els.revealEquityBtn.disabled = disabled;
    }

    async handleRevealEquity() {
        const estimate = parseFloat(this.ui.els.equityEstimate.value);
        if (isNaN(estimate) || estimate < 0 || estimate > 100) return;

        this.ui.disableEstimateInput();

        const result = this.game.submitEstimate(estimate);

        if (this.game.street === 'preflop' || this.game.street === 'flop') {
            this.ui.displayMonteCarloResult(
                result.equityResult.win.toFixed(2) + '% win / ' +
                result.equityResult.tie.toFixed(2) + '% tie / ' +
                result.equityResult.loss.toFixed(2) + '% loss',
                result.delta,
                result.deltaClass,
                result.equityResult.trials
            );
        } else {
            this.ui.displayEquityResult(
                result.equityResult.win.toFixed(2) + '% win / ' +
                result.equityResult.tie.toFixed(2) + '% tie / ' +
                result.equityResult.loss.toFixed(2) + '% loss',
                result.delta,
                result.deltaClass
            );
        }
    }

    handleNextHand() {
        // Reset game and UI for next hand
        this.game.reset();
        this.ui.reset();
        this.ui.updateOpponentSeats(this.game.numOpponents);
    }
}

// Initialize app when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    window.app = new App();
});
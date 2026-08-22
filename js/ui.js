/**
 * UI Module - Handles all DOM rendering, animations, and user interactions
 */

import { Card } from './deck.js';

const MEDALLION_SVG = (function () {
    let petals = '';
    for (let i = 0; i < 8; i++) {
        petals += `<ellipse class="petal" cx="50" cy="27" rx="7" ry="17" transform="rotate(${i * 45} 50 50)"/>`;
    }
    return `<svg class="medallion" viewBox="0 0 100 100">
        <g opacity="0.95">${petals}</g>
        <circle class="ring" cx="50" cy="50" r="10" fill="none" stroke="var(--cream)" stroke-width="2.5"/>
        <circle class="dot" cx="50" cy="50" r="4" fill="var(--cream)"/>
    </svg>`;
})();

const SUIT_SYMBOLS = { '♠': '♠', '♥': '♥', '♦': '♦', '♣': '♣' };

export class UI {
    constructor() {
        this.els = {};
        this.cacheElements();
    }

    cacheElements() {
        // Table elements
        this.els.deckMarker = document.getElementById('deckMarker');
        this.els.streetLabel = document.getElementById('streetLabel');
        this.els.communitySlots = document.getElementById('communitySlots');
        this.els.playerHand = document.getElementById('playerHand');

        // Opponent hands (up to 5)
        this.els.oppHands = [
            document.getElementById('hand0'),
            document.getElementById('hand1'),
            document.getElementById('hand2'),
            document.getElementById('hand3'),
            document.getElementById('hand4'),
        ];
        this.els.oppSeats = [
            document.getElementById('opp0'),
            document.getElementById('opp1'),
            document.getElementById('opp2'),
            document.getElementById('opp3'),
            document.getElementById('opp4'),
        ];

        // Control bars
        this.els.estimateBar = document.getElementById('estimateBar');
        this.els.winnerOverlay = document.getElementById('winnerOverlay');
        this.els.winnerText = document.getElementById('winnerText');
        this.els.winnerDetail = document.getElementById('winnerDetail');
        this.els.nextHandBtn = document.getElementById('nextHandBtn');

        // Inputs & buttons
        this.els.numOpponents = document.getElementById('numOpponents');
        this.els.dealHandBtn = document.getElementById('dealHandBtn');
        this.els.resetBtn = document.getElementById('resetBtn');
        this.els.equityEstimate = document.getElementById('equityEstimate');
        this.els.revealEquityBtn = document.getElementById('revealEquityBtn');
        this.els.equityResult = document.getElementById('equityResult');

        // Note
        this.els.note = document.getElementById('note');
    }

    // ========================================================================
    // CARD CREATION & RENDERING
    // ========================================================================

    /**
     * Create a card DOM element
     * @param {Card} card - Card object
     * @param {boolean} faceUp - Whether to show face up initially
     * @returns {HTMLElement}
     */
    createCardElement(card, faceUp = false) {
        const cardDiv = document.createElement('div');
        cardDiv.className = 'card';
        cardDiv.dataset.rank = card.rank;
        cardDiv.dataset.suit = card.suit.sym;

        const isRed = card.suit.red;

        cardDiv.innerHTML = `
            <div class="card-inner">
                <div class="face front${isRed ? ' red' : ''}">
                    <span class="rank">${card.rank}${card.suit.sym}</span>
                    <span class="pip">${card.suit.sym}</span>
                    <span class="rank bottom">${card.rank}${card.suit.sym}</span>
                </div>
                <div class="face back">${MEDALLION_SVG}</div>
            </div>
        `;

        if (faceUp) {
            // Use requestAnimationFrame to ensure the initial state is applied before transition
            requestAnimationFrame(() => {
                cardDiv.classList.add('revealed');
            });
        }

        return cardDiv;
    }

    /**
     * Create community slot placeholder
     */
    createCommunitySlot() {
        const slot = document.createElement('div');
        slot.className = 'community-slot';
        return slot;
    }

    /**
     * Render player hole cards (face up)
     */
    renderPlayerHole(cards) {
        this.els.playerHand.innerHTML = '';
        for (const card of cards) {
            const cardEl = this.createCardElement(card, true);
            this.els.playerHand.appendChild(cardEl);
        }
    }

    /**
     * Render opponent hole cards (face down)
     */
    renderOpponentHoles(botHoles) {
        this.els.oppHands.forEach((handEl, i) => {
            handEl.innerHTML = '';
            if (botHoles[i]) {
                for (const card of botHoles[i]) {
                    const cardEl = this.createCardElement(card, false);
                    handEl.appendChild(cardEl);
                }
            }
        });
    }

    /**
     * Render community cards
     */
    renderCommunity(cards) {
        this.els.communitySlots.innerHTML = '';
        for (const card of cards) {
            const cardEl = this.createCardElement(card, true);
            this.els.communitySlots.appendChild(cardEl);
        }
    }

    /**
     * Clear all cards from table
     */
    clearTable() {
        this.els.playerHand.innerHTML = '';
        this.els.oppHands.forEach(hand => hand.innerHTML = '');
        this.els.communitySlots.innerHTML = '';
    }

    // ========================================================================
    // ANIMATIONS
    // ========================================================================

    /**
     * Animate card dealing from deck marker to position
     * @param {HTMLElement} cardEl - Card element
     * @param {number} delayMs - Delay before starting animation
     * @returns {Promise}
     */
    async dealFromDeck(cardEl, delayMs) {
        const deckRect = this.els.deckMarker.getBoundingClientRect();
        const cardRect = cardEl.getBoundingClientRect();

        const dx = (deckRect.left + deckRect.width / 2) - (cardRect.left + cardRect.width / 2);
        const dy = (deckRect.top + deckRect.height / 2) - (cardRect.top + cardRect.height / 2);

        // Start position: at deck
        cardEl.style.transition = 'none';
        cardEl.style.opacity = '0';
        cardEl.style.transform = `translate(${dx}px, ${dy}px) scale(0.7) rotate(-10deg)`;
        cardEl.classList.add('dealing');

        // Force reflow
        void cardEl.offsetHeight;

        // Wait for stagger delay
        await this.delay(delayMs);

        // Animate to final position
        cardEl.style.transition = 'transform 0.22s cubic-bezier(0.2,0.8,0.3,1.1), opacity 0.12s ease';
        cardEl.style.opacity = '1';
        cardEl.style.transform = 'translate(0,0) scale(1) rotate(0deg)';

        // Wait for animation to complete (0.22s)
        await this.delay(220);
        cardEl.classList.remove('dealing');
        cardEl.style.transition = '';
    }

    /**
     * Reveal a face-down card (flip animation)
     * @param {HTMLElement} cardEl - Card element
     * @param {number} delayMs - Delay before starting flip
     * @returns {Promise}
     */
    async revealCard(cardEl, delayMs) {
        await this.delay(delayMs);
        cardEl.classList.add('revealed');
        // Wait for flip animation (0.32s)
        await this.delay(320);
    }

    /**
     * Deal and reveal player hole cards with staggered animation
     * @param {Card[]} cards - Player's hole cards
     */
    async animatePlayerHoleDeal(cards) {
        for (let i = 0; i < cards.length; i++) {
            const cardEl = this.createCardElement(cards[i], true);
            this.els.playerHand.appendChild(cardEl);

            // Deal animation with stagger (70ms between cards)
            await this.dealFromDeck(cardEl, i * 70);
            // Reveal immediately after deal
            await this.revealCard(cardEl, i * 70 + 180);
        }
    }

    /**
     * Deal opponent hole cards (face down) with staggered animation
     * @param {Card[][]} botHoles - Array of opponent hole cards
     */
    async animateOpponentHoleDeal(botHoles) {
        for (let o = 0; o < botHoles.length; o++) {
            for (let i = 0; i < botHoles[o].length; i++) {
                const cardEl = this.createCardElement(botHoles[o][i], false);
                this.els.oppHands[o].appendChild(cardEl);

                // Staggered deal (65ms per card)
                const dealDelay = (o * 2 + i + 2) * 65;
                await this.dealFromDeck(cardEl, dealDelay);
                // Opponent cards stay face down - no reveal
            }
        }
    }

    /**
     * Deal and reveal community cards with staggered animation
     * @param {Card[]} cards - Community cards to add
     * @param {number} startIndex - Starting index in community array
     */
    async animateCommunityDeal(cards, startIndex) {
        for (let i = 0; i < cards.length; i++) {
            const cardEl = this.createCardElement(cards[i], true);
            this.els.communitySlots.appendChild(cardEl);

            // Deal from deck with stagger (70ms between cards)
            const dealDelay = i * 70;
            await this.dealFromDeck(cardEl, dealDelay);
            // Reveal immediately after deal
            await this.revealCard(cardEl, dealDelay + 180);
        }
    }

    /**
     * Reveal all opponent cards at showdown with stagger
     * @param {Card[][]} botHoles - Opponent hole cards
     */
    async animateShowdownReveal(botHoles) {
        for (let o = 0; o < botHoles.length; o++) {
            const handEl = this.els.oppHands[o];
            const cards = handEl.querySelectorAll('.card');

            for (let i = 0; i < cards.length; i++) {
                await this.delay(120); // Stagger between opponents
                cards[i].classList.add('revealed', 'showdown');
                // Wait for flip
                await this.delay(320);
            }
        }
    }

    // ========================================================================
    // UI STATE UPDATES
    // ========================================================================

    updateStreetLabel(label) {
        this.els.streetLabel.textContent = label;
    }

    updateOpponentSeats(numOpponents) {
        const positions = {
            1: ['opp-top-center'],
            2: ['opp-left', 'opp-right'],
            3: ['opp-left', 'opp-right', 'opp-top-center'],
            4: ['opp-left', 'opp-right', 'opp-left-bottom', 'opp-right-bottom'],
            5: ['opp-left', 'opp-right', 'opp-left-bottom', 'opp-right-bottom', 'opp-top-center'],
        };
        const activePos = positions[numOpponents] || positions[2];

        this.els.oppSeats.forEach((seat, i) => {
            seat.classList.remove('opp-left', 'opp-right', 'opp-left-bottom', 'opp-right-bottom', 'opp-top-center');
            if (i < numOpponents) {
                seat.classList.add(activePos[i]);
                seat.style.display = 'flex';
                seat.querySelector('.seat-label').textContent = `OPPONENT ${i + 1}`;
            } else {
                seat.style.display = 'none';
            }
        });
    }

    updateDealButton(label) {
        this.els.dealHandBtn.textContent = label;
    }

    showEstimateBar() {
        this.els.estimateBar.style.display = 'flex';
        this.els.equityEstimate.value = '';
        this.els.equityEstimate.disabled = false;
        this.els.revealEquityBtn.disabled = true;
        this.els.equityResult.textContent = '';
        this.els.equityEstimate.focus();
    }

    hideEstimateBar() {
        this.els.estimateBar.style.display = 'none';
    }

    setNote(text) {
        this.els.note.textContent = text;
    }

    enableEstimateInput() {
        this.els.equityEstimate.disabled = false;
        this.els.revealEquityBtn.disabled = true;
    }

    disableEstimateInput() {
        this.els.equityEstimate.disabled = true;
        this.els.revealEquityBtn.disabled = true;
    }

    displayEquityResult(formattedEquity, delta, deltaClass, feedback = '') {
        const deltaSign = delta > 0 ? '+' : '';
        this.els.equityResult.innerHTML = `
            Actual: <strong>${formattedEquity}</strong>
            &nbsp;
            <span class="delta ${deltaClass}">${deltaSign}${delta} pts</span>
            ${feedback ? `<span class="feedback-badge ${deltaClass}">${feedback}</span>` : ''}
        `;
        this.els.equityResult.style.display = 'inline';
    }

    displayMonteCarloResult(formattedEquity, delta, deltaClass, trials, feedback = '') {
        const deltaSign = delta > 0 ? '+' : '';
        this.els.equityResult.innerHTML = `
            Actual: <strong>${formattedEquity}</strong>
            &nbsp;
            <span class="delta ${deltaClass}">${deltaSign}${delta} pts</span>
            ${feedback ? `<span class="feedback-badge ${deltaClass}">${feedback}</span>` : ''}
        `;
        this.els.equityResult.style.display = 'inline';
    }

    resetEquityResult() {
        this.els.equityResult.textContent = '';
    }

    // ========================================================================
    // WINNER OVERLAY
    // ========================================================================

    /**
     * Show the winner overlay with winner info
     * @param {Object} winner - { seat, hand, desc }
     */
    showWinner(winner) {
        let displayText;
        if (winner.seat === 'player') {
            displayText = 'You Win!';
        } else if (winner.seat === 'tie') {
            displayText = 'Split Pot';
        } else {
            const oppNum = winner.seat.replace('opponent-', '');
            displayText = `Opponent ${oppNum} Wins`;
        }

        this.els.winnerText.textContent = displayText;
        this.els.winnerDetail.textContent = winner.desc;

        // Remove hidden class to trigger fade-in
        this.els.winnerOverlay.classList.remove('hidden');
    }

    hideWinner() {
        this.els.winnerOverlay.classList.add('hidden');
    }

    // ========================================================================
    // RESET
    // ========================================================================

    reset() {
        this.clearTable();
        this.hideEstimateBar();
        this.hideWinner();
        this.els.equityEstimate.value = '';
        this.els.equityEstimate.disabled = false;
        this.els.revealEquityBtn.disabled = true;
        this.els.equityResult.textContent = '';
        this.updateDealButton('Deal Hand');
        this.setNote('Set opponents (1–5), then click Deal Hand. Enter your equity estimate at each street, then Reveal Equity.');
    }

    // ========================================================================
    // UTILITIES
    // ========================================================================

    delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
}

export default UI;
/**
 * Texas Hold'em Odds Trainer - Game Controller
 * Manages game flow: setup, dealing, equity estimation, showdown
 */

import { Deck, Card, SUITS, RANKS, RANK_VALUES, createDeckObjects, shuffleArray, dealFromArray } from './deck.js';
import { bestHandScore, compareEval, describeHand } from './evaluator.js';
import { calculateEquity, formatEquity, calculateDelta } from './equity.js';

// ============================================================================
// DOM ELEMENTS
// ============================================================================
const els = {
    // Table elements
    deckMarker: document.getElementById('deckMarker'),
    streetLabel: document.getElementById('streetLabel'),
    communitySlots: document.getElementById('communitySlots'),
    playerHand: document.getElementById('playerHand'),

    // Opponent hands (up to 5)
    oppHands: [
        document.getElementById('hand0'),
        document.getElementById('hand1'),
        document.getElementById('hand2'),
        document.getElementById('hand3'),
        document.getElementById('hand4'),
    ],
    oppSeats: [
        document.getElementById('opp0'),
        document.getElementById('opp1'),
        document.getElementById('opp2'),
        document.getElementById('opp3'),
        document.getElementById('opp4'),
    ],

    // Control bars
    oddsBar: document.getElementById('oddsBar'),
    estimateBar: document.getElementById('estimateBar'),
    nextStreetBar: document.getElementById('nextStreetBar'),
    showdownBar: document.getElementById('showdownBar'),
    resultBar: document.getElementById('resultBar'),

    // Inputs & buttons
    numOpponents: document.getElementById('numOpponents'),
    newHandBtn: document.getElementById('newHandBtn'),
    streetDisplay: document.getElementById('streetDisplay'),
    equityEstimate: document.getElementById('equityEstimate'),
    revealEquityBtn: document.getElementById('revealEquityBtn'),
    equityResult: document.getElementById('equityResult'),
    nextStreetBtn: document.getElementById('nextStreetBtn'),
    showdownBtn: document.getElementById('showdownBtn'),
    finalResult: document.getElementById('finalResult'),

    // Note
    note: document.getElementById('note'),
};

// ============================================================================
// GAME STATE
// ============================================================================
const state = {
    numOpponents: 2,
    street: 'preflop', // preflop, flop, turn, river, showdown
    playerHole: [],
    botHoles: [],
    community: [],
    deck: null,
    animating: false,
    equityResult: null,
    playerEstimate: null,
};

// Street order
const STREETS = ['preflop', 'flop', 'turn', 'river', 'showdown'];
const STREET_LABELS = {
    preflop: 'PREFLOP',
    flop: 'FLOP',
    turn: 'TURN',
    river: 'RIVER',
    showdown: 'SHOWDOWN',
};
const COMMUNITY_CARDS_PER_STREET = {
    preflop: 0,
    flop: 3,
    turn: 1,
    river: 1,
};

// ============================================================================
// INITIALIZATION
// ============================================================================
function init() {
    bindEvents();
    resetGame();
}

function bindEvents() {
    els.newHandBtn.addEventListener('click', startNewHand);
    els.revealEquityBtn.addEventListener('click', revealEquity);
    els.nextStreetBtn.addEventListener('click', goToNextStreet);
    els.showdownBtn.addEventListener('click', startShowdown);
    els.equityEstimate.addEventListener('input', onEstimateInput);
    els.numOpponents.addEventListener('change', (e) => {
        state.numOpponents = Math.max(1, Math.min(5, parseInt(e.target.value) || 1));
        els.numOpponents.value = state.numOpponents;
        updateOpponentSeats();
    });
}

// ============================================================================
// GAME FLOW
// ============================================================================
function resetGame() {
    state.street = 'preflop';
    state.playerHole = [];
    state.botHoles = [];
    state.community = [];
    state.deck = null;
    state.animating = false;
    state.equityResult = null;
    state.playerEstimate = null;

    // Reset UI
    clearTable();
    updateStreetLabel();
    updateOpponentSeats();
    showUI('setup');
    els.note.textContent = 'Set opponents (1–5), then click New Hand.';
}

async function startNewHand() {
    if (state.animating) return;
    state.animating = true;

    // Reset for new hand
    clearTable();
    state.street = 'preflop';
    state.playerHole = [];
    state.botHoles = [];
    state.community = [];
    state.equityResult = null;
    state.playerEstimate = null;

    // Create and shuffle deck
    state.deck = new Deck().shuffle();

    // Deal hole cards: player (face up), opponents (face down)
    await dealHoleCards();

    // Update street label
    updateStreetLabel();

    // Show equity estimation UI
    showUI('estimate');
    els.equityEstimate.value = '';
    els.equityEstimate.disabled = false;
    els.revealEquityBtn.disabled = true;
    els.equityResult.textContent = '';

    state.animating = false;
}

async function dealHoleCards() {
    // Deal 2 cards to player (face up)
    for (let i = 0; i < 2; i++) {
        const card = state.deck.deal();
        state.playerHole.push(card);
        const cardEl = createCardElement(card, true);
        els.playerHand.appendChild(cardEl);
        await dealFromDeck(cardEl, i * 90);
        await revealCard(cardEl, i * 90 + 420);
    }

    // Deal 2 cards to each opponent (face down)
    for (let o = 0; o < state.numOpponents; o++) {
        state.botHoles[o] = [];
        const handEl = els.oppHands[o];
        for (let i = 0; i < 2; i++) {
            const card = state.deck.deal();
            state.botHoles[o].push(card);
            const cardEl = createCardElement(card, false);
            handEl.appendChild(cardEl);
            await dealFromDeck(cardEl, (o * 2 + i + 2) * 90);
            // Don't reveal opponent cards yet
        }
    }
}

async function revealCommunityCards(count, streetName) {
    state.street = streetName;
    updateStreetLabel();

    for (let i = 0; i < count; i++) {
        const card = state.deck.deal();
        state.community.push(card);

        // Find the corresponding community slot
        const slotIndex = state.community.length - 1;
        const slot = els.communitySlots.children[slotIndex];
        const cardEl = slot.querySelector('.card');

        // Update the card face
        updateCardFace(cardEl, card);

        // Deal animation from deck
        await dealFromDeck(cardEl, i * 110);
        await revealCard(cardEl, i * 110 + 430);
    }
}

async function goToNextStreet() {
    if (state.animating) return;
    state.animating = true;

    // Reset equity UI
    els.equityEstimate.value = '';
    els.equityEstimate.disabled = false;
    els.revealEquityBtn.disabled = true;
    els.equityResult.textContent = '';

    if (state.street === 'preflop') {
        await revealCommunityCards(3, 'flop');
    } else if (state.street === 'flop') {
        await revealCommunityCards(1, 'turn');
    } else if (state.street === 'turn') {
        await revealCommunityCards(1, 'river');
    } else if (state.street === 'river') {
        await startShowdown();
        state.animating = false;
        return;
    }

    // Show equity estimation UI for new street
    showUI('estimate');
    state.animating = false;
}

async function startShowdown() {
    if (state.animating) return;
    state.animating = true;

    state.street = 'showdown';
    updateStreetLabel();

    // Reveal all opponent cards with staggered animation
    for (let o = 0; o < state.numOpponents; o++) {
        const handEl = els.oppHands[o];
        const cards = handEl.querySelectorAll('.card');
        for (let i = 0; i < cards.length; i++) {
            await delay(120);
            cards[i].classList.add('revealed', 'showdown');
        }
    }

    // Calculate final equity (exact on river)
    state.equityResult = calculateEquity(state.playerHole, state.botHoles, state.community, { trials: 1 });

    // Determine and display winner
    const winner = determineWinner();
    displayShowdownResult(winner, state.equityResult);

    showUI('result');
    state.animating = false;
}

// ============================================================================
// EQUITY ESTIMATION
// ============================================================================
function onEstimateInput() {
    const val = parseFloat(els.equityEstimate.value);
    els.revealEquityBtn.disabled = isNaN(val) || val < 0 || val > 100;
}

async function revealEquity() {
    const estimate = parseFloat(els.equityEstimate.value);
    if (isNaN(estimate) || estimate < 0 || estimate > 100) return;

    state.playerEstimate = estimate;
    els.equityEstimate.disabled = true;
    els.revealEquityBtn.disabled = true;

    // Calculate equity
    const trials = (state.street === 'preflop' || state.street === 'flop') ? 20000 : 1;
    state.equityResult = calculateEquity(state.playerHole, state.botHoles, state.community, { trials });

    // Calculate delta
    const delta = calculateDelta(estimate, state.equityResult.win);
    const deltaClass = delta > 0 ? 'over' : (delta < 0 ? 'under' : '');
    const deltaSign = delta > 0 ? '+' : '';

    // Display result
    els.equityResult.innerHTML = `
        Actual: <strong>${formatEquity(state.equityResult)}</strong>
        &nbsp;
        <span class="delta ${deltaClass}">${deltaSign}${delta} pts</span>
        <span class="method">(${state.equityResult.method}, ${state.equityResult.trials} trials)</span>
    `;

    // Show next street or showdown button
    if (state.street === 'river') {
        showUI('showdown');
    } else {
        showUI('nextStreet');
    }
}

// ============================================================================
// WINNER DETERMINATION
// ============================================================================
function determineWinner() {
    const playerScore = bestHandScore([...state.playerHole, ...state.community]);
    let playerBeaten = false;
    let tied = false;

    for (const botHole of state.botHoles) {
        const botScore = bestHandScore([...botHole, ...state.community]);
        const cmp = compareEval(botScore, playerScore);
        if (cmp > 0) playerBeaten = true;
        else if (cmp === 0) tied = true;
    }

    if (playerBeaten) return 'opponent';
    if (tied) return 'tie';
    return 'player';
}

function displayShowdownResult(winner, equity) {
    let resultHtml = '';

    if (winner === 'player') {
        resultHtml = '<span style="color: #6fb98f;">YOU WIN!</span>';
    } else if (winner === 'opponent') {
        resultHtml = '<span style="color: #e4a35c;">OPPONENT WINS</span>';
    } else {
        resultHtml = '<span style="color: #e4c869;">SPLIT POT</span>';
    }

    resultHtml += ` &nbsp; | &nbsp; Final Equity: ${formatEquity(equity)}`;
    els.finalResult.innerHTML = resultHtml;
}

// ============================================================================
// UI HELPERS
// ============================================================================
function showUI(phase) {
    // Hide all bars
    [els.oddsBar, els.estimateBar, els.nextStreetBar, els.showdownBar, els.resultBar].forEach(bar => {
        bar.style.display = 'none';
    });

    switch (phase) {
        case 'setup':
            els.oddsBar.style.display = 'flex';
            break;
        case 'estimate':
            els.estimateBar.style.display = 'flex';
            break;
        case 'nextStreet':
            els.nextStreetBar.style.display = 'flex';
            break;
        case 'showdown':
            els.showdownBar.style.display = 'flex';
            break;
        case 'result':
            els.resultBar.style.display = 'flex';
            break;
    }
}

function updateStreetLabel() {
    els.streetLabel.textContent = STREET_LABELS[state.street] || 'PREFLOP';
    if (els.streetDisplay) {
        els.streetDisplay.textContent = STREET_LABELS[state.street] || 'PREFLOP';
    }
}

function updateOpponentSeats() {
    els.oppSeats.forEach((seat, i) => {
        if (i < state.numOpponents) {
            seat.style.display = 'flex';
            seat.querySelector('.seat-label').textContent = `OPPONENT ${i + 1}`;
        } else {
            seat.style.display = 'none';
        }
    });
}

function clearTable() {
    // Clear player hand
    els.playerHand.innerHTML = '';

    // Clear opponent hands
    els.oppHands.forEach(hand => hand.innerHTML = '');

    // Clear community slots - reset to face-down blank cards
    const slots = els.communitySlots.children;
    for (let i = 0; i < slots.length; i++) {
        const cardEl = slots[i].querySelector('.card');
        if (cardEl) {
            resetCardElement(cardEl);
        }
    }

    // Reset street label
    state.street = 'preflop';
    updateStreetLabel();
}

// ============================================================================
// CARD ANIMATION & RENDERING
// ============================================================================
const MEDALLION_SVG = `
<svg class="medallion" viewBox="0 0 100 100">
    <path class="petal" d="M50 5 L30 40 L50 95 L70 40 Z" fill="var(--cream)"/>
    <circle class="ring" cx="50" cy="50" r="42" fill="none" stroke="var(--cream)" stroke-width="2.5"/>
    <circle class="dot" cx="50" cy="50" r="6" fill="var(--cream)"/>
</svg>
`;

function createCardElement(card, faceUp) {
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
        requestAnimationFrame(() => cardDiv.classList.add('revealed'));
    }

    return cardDiv;
}

function updateCardFace(cardEl, card) {
    cardEl.dataset.rank = card.rank;
    cardEl.dataset.suit = card.suit.sym;

    const isRed = card.suit.red;
    const front = cardEl.querySelector('.face.front');
    front.className = `face front${isRed ? ' red' : ''}`;
    front.innerHTML = `
        <span class="rank">${card.rank}${card.suit.sym}</span>
        <span class="pip">${card.suit.sym}</span>
        <span class="rank bottom">${card.rank}${card.suit.sym}</span>
    `;
}

function resetCardElement(cardEl) {
    cardEl.dataset.rank = '';
    cardEl.dataset.suit = '';
    cardEl.classList.remove('revealed', 'showdown');

    const front = cardEl.querySelector('.face.front');
    front.className = 'face front';
    front.innerHTML = '';
}

async function dealFromDeck(cardEl, delayMs) {
    const deckRect = els.deckMarker.getBoundingClientRect();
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

    // Animate to final position
    await delay(delayMs);
    cardEl.style.transition = 'transform 0.5s cubic-bezier(0.2,0.8,0.3,1.1), opacity 0.18s ease';
    cardEl.style.opacity = '1';
    cardEl.style.transform = 'translate(0,0) scale(1) rotate(0deg)';

    // Wait for animation
    await delay(500);
    cardEl.classList.remove('dealing');
    cardEl.style.transition = '';
}

async function revealCard(cardEl, delayMs) {
    await delay(delayMs);
    cardEl.classList.add('revealed');
    // Wait for flip animation
    await delay(550);
}

function delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

// ============================================================================
// START
// ============================================================================
document.addEventListener('DOMContentLoaded', init);

// Export for debugging
window.gameState = state;
window.gameEls = els;
import crypto from 'node:crypto';
import { ACTION_VALUES, COLORS, NUMBER_VALUES } from './constants.js';

/**
 * Builds the official 108-card UNO deck:
 * - Per color (4): one 0, two each of 1-9, two each of skip/reverse/draw2 (25 * 4 = 100)
 * - Wilds: 4 wild, 4 wild4 (8)
 */
export function createDeck() {
  const deck = [];
  let seq = 0;

  const pushCard = (color, value, type) => {
    seq += 1;
    deck.push({
      id: `${color}-${value}-${seq}-${crypto.randomBytes(2).toString('hex')}`,
      color,
      value,
      type,
    });
  };

  for (const color of COLORS) {
    pushCard(color, '0', 'number');
    for (const val of NUMBER_VALUES.slice(1)) {
      pushCard(color, val, 'number');
      pushCard(color, val, 'number');
    }
    for (const action of ACTION_VALUES) {
      pushCard(color, action, 'action');
      pushCard(color, action, 'action');
    }
  }

  for (let i = 0; i < 4; i += 1) {
    pushCard('wild', 'wild', 'wild');
    pushCard('wild', 'wild4', 'wild');
  }

  return deck;
}

/**
 * Fisher-Yates shuffle returning a new shuffled array.
 */
export function shuffleDeck(cards) {
  const copy = [...cards];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Determines whether a card can legally be played onto the current discard pile.
 */
export function isCardPlayable(card, topCard, activeColor) {
  if (!card || !topCard) return false;
  if (card.color === 'wild') return true;
  if (card.color === activeColor) return true;
  if (card.value === topCard.value) return true;
  return false;
}

/**
 * Computes official UNO point value for end-of-round tally.
 */
export function getCardPoints(card) {
  if (card.type === 'wild') return 50;
  if (card.type === 'action') return 20;
  return Number.parseInt(card.value, 10) || 0;
}

export function getHandPoints(hand) {
  return hand.reduce((sum, card) => sum + getCardPoints(card), 0);
}

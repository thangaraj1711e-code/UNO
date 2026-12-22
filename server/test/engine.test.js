import assert from 'node:assert/strict';
import test from 'node:test';
import { createDeck, isCardPlayable } from '../game/deck.js';
import {
  addPlayerToRoom,
  callUno,
  catchUno,
  createRoom,
  drawForTurn,
  makePlayer,
  passTurn,
  playCard,
  sanitizeStateForPlayer,
  startGame,
} from '../game/engine.js';

function setupTwoPlayerGame() {
  const p1 = makePlayer({ id: 'p1', sessionId: 's1', socketId: 'k1', name: 'Alice', isHost: true });
  const p2 = makePlayer({ id: 'p2', sessionId: 's2', socketId: 'k2', name: 'Bob', isHost: false });
  p2.ready = true;

  const room = createRoom({ roomCode: 'TEST', hostPlayer: p1 });
  addPlayerToRoom(room, p2);
  startGame(room, 'p1');

  room.discardPile = [{ id: 'top-1', color: 'red', value: '5', type: 'number' }];
  room.activeColor = 'red';
  room.currentTurnIndex = 0;
  room.direction = 1;
  room.pendingDrawnCardId = null;

  return { room, p1, p2 };
}

test('official 108-card deck composition', () => {
  const deck = createDeck();
  assert.equal(deck.length, 108);
  assert.equal(deck.filter((c) => c.value === 'wild').length, 4);
  assert.equal(deck.filter((c) => c.value === 'wild4').length, 4);
  assert.equal(deck.filter((c) => c.color === 'red').length, 25);
  assert.equal(deck.filter((c) => c.color === 'blue' && c.value === '0').length, 1);
  assert.equal(deck.filter((c) => c.color === 'green' && c.value === 'draw2').length, 2);
});

test('2-player reverse acts as skip (current player goes again)', () => {
  const { room, p1 } = setupTwoPlayerGame();
  p1.hand = [
    { id: 'c-rev', color: 'red', value: 'reverse', type: 'action' },
    { id: 'c-num', color: 'blue', value: '2', type: 'number' },
  ];

  const res = playCard(room, 'p1', 'c-rev');
  assert.equal(res.ok, true);
  assert.equal(room.currentTurnIndex, 0);
});

test('draw playable card lets player choose to play or pass', () => {
  const { room, p1 } = setupTwoPlayerGame();
  p1.hand = [{ id: 'c-bad', color: 'blue', value: '9', type: 'number' }];
  room.drawPile = [{ id: 'c-good', color: 'red', value: '8', type: 'number' }];

  const drawRes = drawForTurn(room, 'p1');
  assert.equal(drawRes.ok, true);
  assert.equal(drawRes.drawnPlayable, true);
  assert.equal(room.pendingDrawnCardId, 'c-good');
  assert.equal(room.currentTurnIndex, 0);

  const wrongRes = playCard(room, 'p1', 'c-bad');
  assert.ok(wrongRes.error);

  const passRes = passTurn(room, 'p1');
  assert.equal(passRes.ok, true);
  assert.equal(room.currentTurnIndex, 1);
  assert.equal(room.pendingDrawnCardId, null);
});

test('UNO call and Catch +2 penalty', () => {
  const { room, p1, p2 } = setupTwoPlayerGame();
  p1.hand = [
    { id: 'c1', color: 'red', value: '4', type: 'number' },
    { id: 'c2', color: 'green', value: '7', type: 'number' },
  ];

  playCard(room, 'p1', 'c1');
  assert.equal(p1.hand.length, 1);
  assert.equal(p1.unoVulnerable, true);

  const catchRes = catchUno(room, 'p2', 'p1');
  assert.equal(catchRes.ok, true);
  assert.equal(p1.hand.length, 3);
  assert.equal(p1.unoVulnerable, false);

  room.currentTurnIndex = 0;
  p1.hand = [
    { id: 'c3', color: 'red', value: '6', type: 'number' },
    { id: 'c4', color: 'yellow', value: '1', type: 'number' },
  ];
  const unoRes = callUno(room, 'p1');
  assert.equal(unoRes.ok, true);
  playCard(room, 'p1', 'c3');
  assert.equal(p1.unoSafe, true);
  assert.equal(p1.unoVulnerable, false);
  const failedCatch = catchUno(room, 'p2', 'p1');
  assert.ok(failedCatch.error);
});

test('sanitizeStateForPlayer never leaks opponent hands', () => {
  const { room, p1 } = setupTwoPlayerGame();
  const stateForP1 = sanitizeStateForPlayer(room, 'p1');
  assert.equal(stateForP1.myHand.length, p1.hand.length);
  assert.ok(stateForP1.myHand.length >= 7);
  for (const player of stateForP1.players) {
    assert.equal('hand' in player, false);
  }
  assert.equal(isCardPlayable({ color: 'wild', value: 'wild4', type: 'wild' }, stateForP1.topCard, 'red'), true);
});

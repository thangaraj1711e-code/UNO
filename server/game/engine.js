import {
  COLORS,
  INITIAL_HAND_SIZE,
  MAX_PLAYERS,
  MIN_PLAYERS,
  TURN_DURATION_MS,
} from './constants.js';
import {
  createDeck,
  getHandPoints,
  isCardPlayable,
  shuffleDeck,
} from './deck.js';

function nextIndex(currentIndex, direction, playerCount, steps = 1) {
  const offset = (direction * steps) % playerCount;
  return (currentIndex + offset + playerCount * 10) % playerCount;
}

function drawFromRoomPile(room, count) {
  const drawn = [];
  for (let i = 0; i < count; i += 1) {
    if (room.drawPile.length === 0) {
      if (room.discardPile.length <= 1) break;
      const top = room.discardPile[room.discardPile.length - 1];
      const recyclable = room.discardPile.slice(0, -1);
      room.discardPile = [top];
      room.drawPile = shuffleDeck(recyclable);
    }
    const card = room.drawPile.pop();
    if (card) drawn.push(card);
  }
  return drawn;
}

function clearOtherUnoVulnerability(room, exceptPlayerId) {
  for (const p of room.players) {
    if (p.id !== exceptPlayerId) {
      p.unoVulnerable = false;
      if (p.hand.length !== 1) p.unoSafe = false;
    }
  }
}

export function createRoom({ roomCode, hostPlayer }) {
  return {
    roomCode,
    phase: 'lobby',
    hostId: hostPlayer.id,
    players: [hostPlayer],
    drawPile: [],
    discardPile: [],
    activeColor: 'red',
    direction: 1,
    currentTurnIndex: 0,
    turnStartedAt: null,
    turnExpiresAt: null,
    pendingDrawnCardId: null,
    winnerId: null,
    standings: [],
    lastAction: null,
    actionSeq: 0,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
}

export function makePlayer({ id, sessionId, socketId, name, avatar, color, isHost = false }) {
  return {
    id,
    sessionId,
    socketId,
    name: name.trim().slice(0, 16) || 'Player',
    avatar: avatar || '🦊',
    color: color || '#ef4444',
    ready: isHost,
    connected: true,
    autoDraw: false,
    hand: [],
    unoSafe: false,
    unoVulnerable: false,
    totalScore: 0,
  };
}

export function addPlayerToRoom(room, player) {
  if (room.phase !== 'lobby') {
    return { error: 'Game already in progress.' };
  }
  if (room.players.length >= MAX_PLAYERS) {
    return { error: `Room is full (max ${MAX_PLAYERS} players).` };
  }
  room.players.push(player);
  room.updatedAt = Date.now();
  return { ok: true };
}

export function recordAction(room, action) {
  room.actionSeq += 1;
  room.lastAction = {
    seq: room.actionSeq,
    timestamp: Date.now(),
    ...action,
  };
  room.updatedAt = Date.now();
}

export function refreshTurnClock(room, durationMs = TURN_DURATION_MS) {
  const now = Date.now();
  room.turnStartedAt = now;
  room.turnExpiresAt = now + durationMs;
}

export function startGame(room, requesterId) {
  if (room.hostId !== requesterId) {
    return { error: 'Only the host can start the game.' };
  }
  if (room.players.length < MIN_PLAYERS) {
    return { error: `Need at least ${MIN_PLAYERS} players to start.` };
  }
  const unready = room.players.filter((p) => p.id !== room.hostId && !p.ready);
  if (unready.length > 0) {
    return { error: 'All players must be Ready before starting.' };
  }

  let deck = shuffleDeck(createDeck());
  for (const player of room.players) {
    player.hand = deck.splice(0, INITIAL_HAND_SIZE);
    player.unoSafe = false;
    player.unoVulnerable = false;
  }

  let firstCard = deck.pop();
  while (firstCard && firstCard.value === 'wild4') {
    deck.unshift(firstCard);
    deck = shuffleDeck(deck);
    firstCard = deck.pop();
  }

  room.drawPile = deck;
  room.discardPile = [firstCard];
  room.direction = 1;
  room.currentTurnIndex = 0;
  room.pendingDrawnCardId = null;
  room.winnerId = null;
  room.standings = [];
  room.phase = 'playing';

  if (firstCard.color === 'wild') {
    room.activeColor = COLORS[Math.floor(Math.random() * COLORS.length)];
    recordAction(room, {
      type: 'game_start',
      message: `Game started! Starting color: ${room.activeColor.toUpperCase()}`,
      card: firstCard,
      chosenColor: room.activeColor,
    });
  } else if (firstCard.value === 'skip') {
    room.activeColor = firstCard.color;
    const skipped = room.players[0];
    room.currentTurnIndex = nextIndex(0, 1, room.players.length, 1);
    recordAction(room, {
      type: 'skip',
      targetId: skipped.id,
      targetName: skipped.name,
      message: `Opening Skip! ${skipped.name} is skipped.`,
      card: firstCard,
    });
  } else if (firstCard.value === 'reverse') {
    room.activeColor = firstCard.color;
    room.direction = -1;
    room.currentTurnIndex = nextIndex(0, -1, room.players.length, 1);
    recordAction(room, {
      type: 'reverse',
      message: 'Opening Reverse! Direction flipped.',
      card: firstCard,
    });
  } else if (firstCard.value === 'draw2') {
    room.activeColor = firstCard.color;
    const victim = room.players[0];
    victim.hand.push(...drawFromRoomPile(room, 2));
    room.currentTurnIndex = nextIndex(0, 1, room.players.length, 1);
    recordAction(room, {
      type: 'draw2',
      targetId: victim.id,
      targetName: victim.name,
      message: `Opening +2! ${victim.name} draws 2 cards.`,
      card: firstCard,
    });
  } else {
    room.activeColor = firstCard.color;
    recordAction(room, {
      type: 'game_start',
      message: 'Cards dealt! Game on!',
      card: firstCard,
    });
  }

  refreshTurnClock(room);
  return { ok: true };
}

export function playCard(room, playerId, cardId, chosenColor) {
  if (room.phase !== 'playing') {
    return { error: 'Game is not active.' };
  }

  const currentPlayer = room.players[room.currentTurnIndex];
  if (!currentPlayer || currentPlayer.id !== playerId) {
    return { error: 'It is not your turn.' };
  }

  if (room.pendingDrawnCardId && room.pendingDrawnCardId !== cardId) {
    return { error: 'You can only play the card you just drew, or pass.' };
  }

  const cardIndex = currentPlayer.hand.findIndex((c) => c.id === cardId);
  if (cardIndex === -1) {
    return { error: 'Card not found in your hand.' };
  }

  const card = currentPlayer.hand[cardIndex];
  const topCard = room.discardPile[room.discardPile.length - 1];

  if (!isCardPlayable(card, topCard, room.activeColor)) {
    return { error: 'That card cannot be played on the current discard.' };
  }

  if (card.color === 'wild' && !COLORS.includes(chosenColor)) {
    return { error: 'Please select a valid color for your Wild card.' };
  }

  currentPlayer.hand.splice(cardIndex, 1);
  room.discardPile.push(card);
  room.pendingDrawnCardId = null;
  room.activeColor = card.color === 'wild' ? chosenColor : card.color;

  clearOtherUnoVulnerability(room, currentPlayer.id);

  if (currentPlayer.hand.length === 0) {
    room.phase = 'finished';
    room.winnerId = currentPlayer.id;
    room.turnStartedAt = null;
    room.turnExpiresAt = null;

    let roundPoints = 0;
    for (const p of room.players) {
      if (p.id !== currentPlayer.id) {
        roundPoints += getHandPoints(p.hand);
      }
    }
    currentPlayer.totalScore += roundPoints;

    room.standings = [...room.players]
      .map((p) => ({
        id: p.id,
        name: p.name,
        avatar: p.avatar,
        color: p.color,
        cardsLeft: p.hand.length,
        handPoints: getHandPoints(p.hand),
        totalScore: p.totalScore,
        isWinner: p.id === currentPlayer.id,
      }))
      .sort((a, b) => a.cardsLeft - b.cardsLeft || a.handPoints - b.handPoints);

    recordAction(room, {
      type: 'win',
      playerId: currentPlayer.id,
      playerName: currentPlayer.name,
      roundPoints,
      card,
      message: `${currentPlayer.name} wins the round (+${roundPoints} pts)!`,
    });

    return { ok: true, won: true };
  }

  if (currentPlayer.hand.length === 1) {
    if (!currentPlayer.unoSafe) {
      currentPlayer.unoVulnerable = true;
    }
  } else {
    currentPlayer.unoSafe = false;
    currentPlayer.unoVulnerable = false;
  }

  const n = room.players.length;
  let steps = 1;
  let actionType = 'play';
  let targetPlayer = null;
  let message = `${currentPlayer.name} played ${card.color === 'wild' ? room.activeColor.toUpperCase() : card.color} ${card.value.toUpperCase()}`;

  if (card.value === 'skip') {
    targetPlayer = room.players[nextIndex(room.currentTurnIndex, room.direction, n, 1)];
    steps = 2;
    actionType = 'skip';
    message = `${currentPlayer.name} skipped ${targetPlayer.name}!`;
  } else if (card.value === 'reverse') {
    actionType = 'reverse';
    if (n === 2) {
      targetPlayer = room.players[nextIndex(room.currentTurnIndex, room.direction, n, 1)];
      steps = 2;
      message = `${currentPlayer.name} reversed — goes again!`;
    } else {
      room.direction *= -1;
      steps = 1;
      message = `${currentPlayer.name} reversed direction!`;
    }
  } else if (card.value === 'draw2') {
    targetPlayer = room.players[nextIndex(room.currentTurnIndex, room.direction, n, 1)];
    targetPlayer.hand.push(...drawFromRoomPile(room, 2));
    targetPlayer.unoSafe = false;
    targetPlayer.unoVulnerable = false;
    steps = 2;
    actionType = 'draw2';
    message = `${targetPlayer.name} draws +2 cards!`;
  } else if (card.value === 'wild4') {
    targetPlayer = room.players[nextIndex(room.currentTurnIndex, room.direction, n, 1)];
    targetPlayer.hand.push(...drawFromRoomPile(room, 4));
    targetPlayer.unoSafe = false;
    targetPlayer.unoVulnerable = false;
    steps = 2;
    actionType = 'wild4';
    message = `${targetPlayer.name} draws +4! Color: ${room.activeColor.toUpperCase()}`;
  } else if (card.value === 'wild') {
    actionType = 'wild';
    message = `${currentPlayer.name} chose ${room.activeColor.toUpperCase()}!`;
  }

  room.currentTurnIndex = nextIndex(room.currentTurnIndex, room.direction, n, steps);
  refreshTurnClock(room);

  recordAction(room, {
    type: actionType,
    playerId: currentPlayer.id,
    playerName: currentPlayer.name,
    targetId: targetPlayer?.id ?? null,
    targetName: targetPlayer?.name ?? null,
    chosenColor: card.color === 'wild' ? room.activeColor : null,
    card,
    message,
  });

  return { ok: true, won: false };
}

export function drawForTurn(room, playerId, { isAuto = false } = {}) {
  if (room.phase !== 'playing') {
    return { error: 'Game is not active.' };
  }
  const currentPlayer = room.players[room.currentTurnIndex];
  if (!currentPlayer || currentPlayer.id !== playerId) {
    return { error: 'It is not your turn.' };
  }
  if (room.pendingDrawnCardId) {
    return { error: 'You already drew a card this turn. Play it or pass.' };
  }

  clearOtherUnoVulnerability(room, currentPlayer.id);

  const [drawnCard] = drawFromRoomPile(room, 1);
  if (!drawnCard) {
    room.currentTurnIndex = nextIndex(room.currentTurnIndex, room.direction, room.players.length, 1);
    refreshTurnClock(room);
    recordAction(room, {
      type: 'pass',
      playerId: currentPlayer.id,
      playerName: currentPlayer.name,
      message: `Deck empty — ${currentPlayer.name} passed.`,
    });
    return { ok: true, drawnPlayable: false };
  }

  currentPlayer.hand.push(drawnCard);
  currentPlayer.unoSafe = false;
  currentPlayer.unoVulnerable = false;

  const topCard = room.discardPile[room.discardPile.length - 1];
  const playable = isCardPlayable(drawnCard, topCard, room.activeColor);

  if (playable) {
    room.pendingDrawnCardId = drawnCard.id;
    recordAction(room, {
      type: 'draw_playable',
      playerId: currentPlayer.id,
      playerName: currentPlayer.name,
      message: `${currentPlayer.name} ${isAuto ? 'auto-' : ''}drew a playable card!`,
    });
    return { ok: true, drawnPlayable: true, drawnCard };
  }

  room.pendingDrawnCardId = null;
  room.currentTurnIndex = nextIndex(room.currentTurnIndex, room.direction, room.players.length, 1);
  refreshTurnClock(room);
  recordAction(room, {
    type: 'draw_pass',
    playerId: currentPlayer.id,
    playerName: currentPlayer.name,
    message: `${currentPlayer.name} drew 1 card & passed.`,
  });

  return { ok: true, drawnPlayable: false, drawnCard };
}

export function passTurn(room, playerId) {
  if (room.phase !== 'playing') {
    return { error: 'Game is not active.' };
  }
  const currentPlayer = room.players[room.currentTurnIndex];
  if (!currentPlayer || currentPlayer.id !== playerId) {
    return { error: 'It is not your turn.' };
  }
  if (!room.pendingDrawnCardId) {
    return { error: 'Draw a card before passing your turn.' };
  }

  room.pendingDrawnCardId = null;
  room.currentTurnIndex = nextIndex(room.currentTurnIndex, room.direction, room.players.length, 1);
  refreshTurnClock(room);

  recordAction(room, {
    type: 'pass',
    playerId: currentPlayer.id,
    playerName: currentPlayer.name,
    message: `${currentPlayer.name} kept the card and passed.`,
  });

  return { ok: true };
}

export function callUno(room, playerId) {
  if (room.phase !== 'playing') {
    return { error: 'Game is not active.' };
  }
  const player = room.players.find((p) => p.id === playerId);
  if (!player) return { error: 'Player not found.' };

  const isMyTurn = room.players[room.currentTurnIndex]?.id === playerId;
  const canPreCall = isMyTurn && player.hand.length === 2;
  const canSaveSelf = player.hand.length === 1 && player.unoVulnerable;

  if (!canPreCall && !canSaveSelf) {
    return { error: 'You can only call UNO with 1 card (or 2 cards on your turn).' };
  }

  player.unoSafe = true;
  player.unoVulnerable = false;

  recordAction(room, {
    type: 'uno',
    playerId: player.id,
    playerName: player.name,
    message: `${player.name} shouted UNO!`,
  });

  return { ok: true };
}

export function catchUno(room, catcherId, targetId) {
  if (room.phase !== 'playing') {
    return { error: 'Game is not active.' };
  }
  if (catcherId === targetId) {
    return { error: 'You cannot catch yourself.' };
  }

  const catcher = room.players.find((p) => p.id === catcherId);
  const target = room.players.find((p) => p.id === targetId);
  if (!catcher || !target) return { error: 'Player not found.' };

  if (target.hand.length !== 1 || !target.unoVulnerable) {
    return { error: `${target.name} is already safe!` };
  }

  const penaltyCards = drawFromRoomPile(room, 2);
  target.hand.push(...penaltyCards);
  target.unoVulnerable = false;
  target.unoSafe = false;

  recordAction(room, {
    type: 'catch',
    playerId: catcher.id,
    playerName: catcher.name,
    targetId: target.id,
    targetName: target.name,
    message: `${catcher.name} caught ${target.name}! +2 penalty cards!`,
  });

  return { ok: true };
}

export function handleTurnTimeout(room) {
  if (room.phase !== 'playing') return { ok: false };
  const currentPlayer = room.players[room.currentTurnIndex];
  if (!currentPlayer) return { ok: false };

  if (room.pendingDrawnCardId) {
    return passTurn(room, currentPlayer.id);
  }

  clearOtherUnoVulnerability(room, currentPlayer.id);
  const drawn = drawFromRoomPile(room, 1);
  if (drawn.length > 0) {
    currentPlayer.hand.push(...drawn);
    currentPlayer.unoSafe = false;
    currentPlayer.unoVulnerable = false;
  }

  room.pendingDrawnCardId = null;
  room.currentTurnIndex = nextIndex(room.currentTurnIndex, room.direction, room.players.length, 1);
  refreshTurnClock(room);

  recordAction(room, {
    type: 'timeout',
    playerId: currentPlayer.id,
    playerName: currentPlayer.name,
    message: `Time's up! ${currentPlayer.name} drew 1 card.`,
  });

  return { ok: true };
}

export function resetToLobby(room, requesterId) {
  if (room.hostId !== requesterId) {
    return { error: 'Only the host can return the room to lobby.' };
  }
  room.phase = 'lobby';
  room.drawPile = [];
  room.discardPile = [];
  room.pendingDrawnCardId = null;
  room.winnerId = null;
  room.standings = [];
  room.turnStartedAt = null;
  room.turnExpiresAt = null;
  for (const p of room.players) {
    p.hand = [];
    p.unoSafe = false;
    p.unoVulnerable = false;
    p.ready = p.id === room.hostId;
  }
  recordAction(room, {
    type: 'lobby_reset',
    message: 'Returned to lobby for a rematch!',
  });
  return { ok: true };
}

export function sanitizeStateForPlayer(room, playerId) {
  const me = room.players.find((p) => p.id === playerId);
  const topCard = room.discardPile[room.discardPile.length - 1] ?? null;
  const currentTurnPlayer = room.phase === 'playing' ? room.players[room.currentTurnIndex] : null;
  const isMyTurn = currentTurnPlayer?.id === playerId;

  const myHand = (me?.hand ?? []).map((card) => {
    const allowedByPending = !room.pendingDrawnCardId || room.pendingDrawnCardId === card.id;
    return {
      ...card,
      playable: Boolean(
        room.phase === 'playing' &&
          isMyTurn &&
          allowedByPending &&
          isCardPlayable(card, topCard, room.activeColor)
      ),
    };
  });

  return {
    roomCode: room.roomCode,
    phase: room.phase,
    hostId: room.hostId,
    direction: room.direction,
    activeColor: room.activeColor,
    topCard,
    drawPileCount: room.drawPile.length,
    discardCount: room.discardPile.length,
    currentTurnPlayerId: currentTurnPlayer?.id ?? null,
    turnStartedAt: room.turnStartedAt,
    turnExpiresAt: room.turnExpiresAt,
    serverNow: Date.now(),
    pendingDrawnCardId: isMyTurn ? room.pendingDrawnCardId : null,
    winnerId: room.winnerId,
    standings: room.standings,
    lastAction: room.lastAction,
    me: me
      ? {
          id: me.id,
          name: me.name,
          avatar: me.avatar,
          color: me.color,
          ready: me.ready,
          autoDraw: me.autoDraw,
          unoSafe: me.unoSafe,
          unoVulnerable: me.unoVulnerable,
          totalScore: me.totalScore,
        }
      : null,
    myHand,
    players: room.players.map((p) => ({
      id: p.id,
      name: p.name,
      avatar: p.avatar,
      color: p.color,
      ready: p.ready,
      connected: p.connected,
      cardCount: p.hand.length,
      unoSafe: p.unoSafe,
      unoVulnerable: p.unoVulnerable,
      totalScore: p.totalScore,
      isHost: p.id === room.hostId,
    })),
  };
}

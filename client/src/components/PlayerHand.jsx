import React from 'react';
import { Card } from './Card';

export function PlayerHand({
  hand,
  isMyTurn,
  selectedCardId,
  pendingDrawnCardId,
  onCardTap,
}) {
  const count = hand.length;
  const overlapClass =
    count <= 5
      ? '-ml-3 first:ml-0'
      : count <= 9
        ? '-ml-7 first:ml-0'
        : '-ml-10 first:ml-0';

  return (
    <div className="w-full flex flex-col items-center">
      <div className="w-full overflow-x-auto no-scrollbar pt-9 pb-2 px-4 flex items-end justify-start sm:justify-center">
        <div className="flex items-end mx-auto min-w-max">
          {hand.map((card, index) => {
            const isSelected = selectedCardId === card.id;
            const isPendingDrawn = pendingDrawnCardId === card.id;
            const canTap = isMyTurn && card.playable;

            const mid = (count - 1) / 2;
            const dist = index - mid;
            const angle = count <= 11 ? dist * 2.2 : 0;
            const archY = count <= 11 ? Math.abs(dist) * Math.abs(dist) * 0.55 : 0;

            return (
              <div
                key={card.id}
                className={`relative transition-all duration-200 ease-out ${overlapClass} ${
                  isSelected ? 'z-30 -translate-y-7 scale-110' : isPendingDrawn ? 'z-20 -translate-y-3' : 'hover:z-20'
                }`}
                style={{
                  transform: isSelected
                    ? 'translateY(-28px) scale(1.1) rotate(0deg)'
                    : `translateY(${archY}px) rotate(${angle}deg)`,
                }}
              >
                <Card
                  card={card}
                  size="md"
                  selected={isSelected}
                  playable={canTap}
                  dimmed={isMyTurn && !card.playable}
                  onClick={canTap ? () => onCardTap(card) : undefined}
                />
                {isPendingDrawn && (
                  <span className="absolute -top-3 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 font-bold text-[10px] shadow whitespace-nowrap">
                    DRAWN
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

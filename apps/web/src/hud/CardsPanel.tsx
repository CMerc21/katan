"use client";

/**
 * The Cards panel (docs/phase12.md §5): opened by the small round button.
 * Base game: the development cards as playable buttons with reasons. Crown
 * & Castle: the progress cards (a playable one opens the sheet on that
 * card; face-up point cards just count).
 */

import {
  TRACKS,
  isHiddenProgress,
  trackOfCard,
  type Action,
  type DevCard,
  type ProgressCard,
} from "@katan/engine";
import type { RedactedState } from "@/driver/types";
import {
  DEV_CARD_HELP,
  DEV_CARD_LABEL,
  PROGRESS_CARD_HELP,
  PROGRESS_CARD_LABEL,
  currentPlayerId,
} from "@/game/labels";
import { DevCardFace, ProgressCardFace } from "@/components/cards";
import { progressReason } from "@/components/crown/ProgressSheet";
import { useMemo, type ReactNode } from "react";
import { useTipHandlers } from "./HelpTip";
import { useOpenSound } from "./primitives";

function devCardReason(
  view: RedactedState,
  playedThisTurn: boolean,
  card: DevCard,
  legal: readonly Action[],
  isCurrent: boolean,
): string | null {
  if (card.type === "victoryPoint") return "Counts automatically";
  if (!isCurrent) return "Not your turn";
  const type =
    card.type === "knight"
      ? "PLAY_KNIGHT"
      : card.type === "roadBuilding"
        ? "PLAY_ROAD_BUILDING"
        : card.type === "invention"
          ? "PLAY_INVENTION"
          : "PLAY_MONOPOLY";
  if (legal.some((a) => a.type === type)) return null;
  if (playedThisTurn) return "Already played a card this turn";
  if (card.boughtOnTurn === view.turn)
    return "Bought this turn; play it next turn";
  if (view.phase.kind !== "action")
    return card.type === "knight" ? "Not right now" : "Only after rolling";
  if (card.type === "roadBuilding") return "Nowhere to build a road";
  return "Not right now";
}

/** Card width in the panel: wide enough for the title plate. */
const TILE = 84;

/** One card in the panel: the face itself is the button; an unplayable card dims and says why. */
function CardTile({
  playable,
  reason,
  help,
  label,
  onClick,
  testId,
  revealed,
  passive,
  children,
}: {
  playable: boolean;
  reason: string | null;
  help: string;
  label: string;
  onClick: () => void;
  testId: string;
  revealed?: boolean;
  passive?: boolean;
  children: ReactNode;
}) {
  const tip = useTipHandlers(
    useMemo(
      () => (
        <>
          <b>{label}</b>
          <span className="block">{help}.</span>
          {!playable && reason && (
            <span className="block opacity-70">{reason}.</span>
          )}
        </>
      ),
      [label, help, playable, reason],
    ),
    150,
  );
  return (
    <span className="hud-card-tile-wrap" {...tip}>
      <button
        type="button"
        className="hud-card-tile"
        data-playable={playable ? "true" : "false"}
        data-passive={passive ? "true" : undefined}
        disabled={!playable}
        aria-label={
          playable
            ? `Play ${label}: ${help}`
            : `${label}: ${help}. ${reason ?? ""}`
        }
        onClick={onClick}
        data-testid={testId}
        data-revealed={revealed ? "true" : undefined}
      >
        {children}
        <span className="hud-card-tile-note">{playable ? "Play" : reason}</span>
      </button>
    </span>
  );
}

export interface CardsPanelProps {
  view: RedactedState;
  me: string;
  devCards: readonly DevCard[];
  legal: Action[];
  draining: boolean;
  onDispatch: (a: Action) => void;
  onPickResources: (card: "invention" | "monopoly") => void;
  onProgress: (card: ProgressCard) => void;
  onClose: () => void;
}

export function CardsPanel({
  view,
  me,
  devCards,
  legal,
  draining,
  onDispatch,
  onPickResources,
  onProgress,
  onClose,
}: CardsPanelProps) {
  useOpenSound();
  const crown = view.scenario?.crown === true;
  const player = view.players.find((p) => p.id === me)!;
  const isCurrent = currentPlayerId(view) === me;
  const cp = crown ? view.crown?.players[me] : undefined;
  // Grouped by track (trade, politics, science) so each colour sits together (docs/phase17.md §9).
  const progress = cp && !isHiddenProgress(cp.progress) ? [...cp.progress].sort((a, b) => TRACKS.indexOf(trackOfCard(a.card)) - TRACKS.indexOf(trackOfCard(b.card))) : [];
  return (
    <div
      className="hud-panel hud-dark hud-interactive hud-cards-panel"
      role="dialog"
      aria-label={crown ? "Progress cards" : "Development cards"}
      data-testid={crown ? "progress-hand" : "dev-hand"}
    >
      {!crown && devCards.length === 0 && (
        <span className="text-sm text-ink-soft">No development cards yet.</span>
      )}
      {!crown &&
        devCards.map((card, i) => {
          const reason = draining
            ? "Wait for the animation"
            : devCardReason(
                view,
                player.devCardPlayedThisTurn,
                card,
                legal,
                isCurrent,
              );
          const playable = reason === null;
          return (
            <CardTile
              key={`${card.type}-${card.boughtOnTurn}-${i}`}
              playable={playable}
              reason={reason}
              help={DEV_CARD_HELP[card.type]}
              label={DEV_CARD_LABEL[card.type]}
              passive={card.type === "victoryPoint"}
              onClick={() => {
                if (card.type === "knight")
                  onDispatch({ type: "PLAY_KNIGHT", playerId: me });
                else if (card.type === "roadBuilding")
                  onDispatch({ type: "PLAY_ROAD_BUILDING", playerId: me });
                else if (card.type === "invention" || card.type === "monopoly")
                  onPickResources(card.type);
              }}
              testId={`dev-${card.type}`}
            >
              <DevCardFace type={card.type} size={TILE} />
            </CardTile>
          );
        })}
      {crown && progress.length === 0 && (
        <span className="text-sm text-ink-soft">No progress cards yet.</span>
      )}
      {crown &&
        progress.map((held, i) => {
          const reason = draining
            ? "Wait for the animation"
            : progressReason(view, me, held.card, held.revealed, legal);
          const playable = reason === null;
          return (
            <CardTile
              key={`${held.card}-${i}`}
              playable={playable}
              reason={reason}
              help={PROGRESS_CARD_HELP[held.card]}
              label={PROGRESS_CARD_LABEL[held.card]}
              onClick={() => onProgress(held.card)}
              testId={`progress-${held.card}`}
              revealed={held.revealed}
              passive={held.revealed}
            >
              <ProgressCardFace card={held.card} size={TILE} />
              {held.revealed && <span className="hud-card-tile-tag">+1</span>}
            </CardTile>
          );
        })}
      <button
        type="button"
        className="hud-close"
        aria-label="Close cards"
        onClick={onClose}
      >
        ✕
      </button>
    </div>
  );
}

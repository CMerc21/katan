"use client";

/**
 * The middle of the screen (docs/phase17.md §2). The moments a turn hangs on
 * used to happen at the edges: the dice under the hand, the barbarians'
 * attack as a pill that filled and a toast, an accepted trade as nothing at
 * all. Each one now plays here, over the board, one at a time, for exactly
 * as long as its step in the animation queue: the roll, the attack (the
 * fleet's strength against the knights', then the verdict), the Defender's
 * medal flying to its owner's banner, and a trade with both sides' cards
 * crossing. `stageMoment` (story.ts) picks them; nothing here takes input.
 */

import { useMemo, type CSSProperties } from "react";
import { RESOURCES, type Commodity, type Hand, type Resource } from "@katan/engine";
import { useAnchors } from "@/components/anim/anchors";
import { CardFace, VictoryEmblem } from "@/components/cards";
import type { RedactedState } from "@/driver/types";
import type { Step } from "@/game/eventQueue";
import { playerName } from "@/game/labels";
import { PLAYER_FILL, PLAYER_TEXT } from "@/game/theme";
import { Die, EventDieFace } from "./DiceWidget";
import { HUD_COPY } from "./hudCopy";
import { Icon } from "./icons";
import { stageMoment, type Moment } from "./story";

const COPY = HUD_COPY.stage;
/** Where the stage's centre sits, as fractions of the viewport: a little above the middle, clear of the hand. */
export const STAGE_X = 0.5;
export const STAGE_Y = 0.44;

function NameTag({ view, id, me }: { view: RedactedState; id: string; me: string }) {
  const p = view.players.find((x) => x.id === id);
  if (!p) return null;
  return (
    <span className="stage-name" style={{ background: PLAYER_FILL[p.color], color: PLAYER_TEXT[p.color] }}>
      {id === me ? "You" : p.name}
    </span>
  );
}

function cardsOf(hand: Hand): (Resource | Commodity)[] {
  const out: (Resource | Commodity)[] = [];
  for (const r of RESOURCES) for (let k = 0; k < hand[r]; k++) out.push(r);
  return out;
}

function Roll({ m, view, me }: { m: Extract<Moment, { kind: "roll" }>; view: RedactedState; me: string }) {
  return (
    <div className="stage-roll" data-testid="stage-roll">
      <div className="stage-dice">
        <Die n={m.dice[0]} rolling delay={0} red={m.red} size={84} />
        <Die n={m.dice[1]} rolling delay={90} size={84} />
        {m.event && <EventDieFace event={m.event} rolling delay={180} size={84} />}
        <span className="stage-total hud-num">{m.total}</span>
      </div>
      <NameTag view={view} id={m.playerId} me={me} />
    </div>
  );
}

function Attack({ m, view, me }: { m: Extract<Moment, { kind: "attack" }>; view: RedactedState; me: string }) {
  const held = m.result === "defended";
  const losers = m.losers.map((id) => (id === me ? "You" : playerName(view, id)));
  return (
    <div className="stage-panel hud-panel hud-dark stage-attack" data-testid="stage-attack" data-result={m.result}>
      <div className="stage-title">{COPY.attackTitle}</div>
      <div className="stage-versus">
        <div className="stage-side stage-foe">
          <Icon name="sail" size={44} />
          <b className="hud-num">{m.strength}</b>
          <span>{COPY.barbarians}</span>
        </div>
        <div className="stage-vs">vs</div>
        <div className="stage-side stage-home">
          <Icon name="shield" size={44} />
          <b className="hud-num">{m.defense}</b>
          <span>{COPY.knights}</span>
          <div className="stage-pips">
            {m.sides.length === 0 && <span className="hud-dim">{COPY.noKnights}</span>}
            {m.sides.map((s) => {
              const p = view.players.find((x) => x.id === s.playerId);
              return p ? (
                <span key={s.playerId} className="stage-pip" style={{ background: PLAYER_FILL[p.color], color: PLAYER_TEXT[p.color] }}>
                  {s.playerId === me ? "You" : p.name} {s.strength}
                </span>
              ) : null;
            })}
          </div>
        </div>
      </div>
      <div className="stage-verdict" data-tone={held ? "good" : "bad"}>
        {held ? COPY.held : COPY.fell}
        {!held && losers.length > 0 && <small>{COPY.loses(losers)}</small>}
      </div>
    </div>
  );
}

function Defender({ m, view, me }: { m: Extract<Moment, { kind: "defender" }>; view: RedactedState; me: string }) {
  const anchors = useAnchors();
  // The medal ends its flight on its owner's banner.
  const fly = useMemo(() => {
    const to = anchors.point(`player:${m.playerId}`);
    if (!to || typeof window === "undefined") return { "--tx": "0px", "--ty": "-40vh" };
    return { "--tx": `${to.x - window.innerWidth * STAGE_X}px`, "--ty": `${to.y - window.innerHeight * STAGE_Y}px` };
  }, [anchors, m.playerId]);
  return (
    <div className="stage-defender" data-testid="stage-defender" style={fly as CSSProperties}>
      <div className="stage-medal">{m.chip ? <VictoryEmblem size={112} /> : <Icon name="card" size={84} />}</div>
      <div className="stage-defender-text">
        <b>{m.chip ? COPY.defenderTitle : COPY.defenderCard}</b>
        <span>
          <NameTag view={view} id={m.playerId} me={me} />
          {m.chip && <em>{COPY.defenderPoint}</em>}
        </span>
      </div>
    </div>
  );
}

function Trade({ m, view, me }: { m: Extract<Moment, { kind: "trade" }>; view: RedactedState; me: string }) {
  const give = cardsOf(m.give);
  const receive = cardsOf(m.receive);
  return (
    <div className="stage-panel hud-panel hud-dark stage-trade" data-testid="stage-trade">
      <div className="stage-title">{COPY.tradeTitle}</div>
      <div className="stage-trade-row">
        <NameTag view={view} id={m.from} me={me} />
        <div className="stage-lanes">
          <div className="stage-lane stage-lane-out">
            {give.map((c, i) => (
              <CardFace key={i} card={c} size={52} />
            ))}
          </div>
          <div className="stage-lane stage-lane-back">
            {receive.map((c, i) => (
              <CardFace key={i} card={c} size={52} />
            ))}
          </div>
        </div>
        <NameTag view={view} id={m.to} me={me} />
      </div>
    </div>
  );
}

export function StageMoments({ step, view, me }: { step: Step | null; view: RedactedState; me: string }) {
  const m = step?.kind === "event" && step.duration > 0 ? stageMoment(step.event, view) : null;
  if (!m || !step) return null;
  return (
    <div key={m.seq} className="stage" data-kind={m.kind} style={{ "--stage-ms": `${step.duration}ms`, left: `${STAGE_X * 100}%`, top: `${STAGE_Y * 100}%` } as CSSProperties} aria-hidden>
      {m.kind === "roll" && <Roll m={m} view={view} me={me} />}
      {m.kind === "attack" && <Attack m={m} view={view} me={me} />}
      {m.kind === "defender" && <Defender m={m} view={view} me={me} />}
      {m.kind === "trade" && <Trade m={m} view={view} me={me} />}
    </div>
  );
}

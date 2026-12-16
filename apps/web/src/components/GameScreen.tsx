"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import type { BotLevel } from "@katan/bots";
import { RESOURCES, isHiddenCount, nextActor, viewToState, type Action, type EdgeId, type GameEvent, type Hand, type HexId, type ProgressCard, type VertexId } from "@katan/engine";
import type { ConnectionState, GameDriver, SeatInfo } from "@/driver/types";
import type { Step } from "@/game/eventQueue";
import { clearDriver } from "@/game/store";
import { errorText, playerName } from "@/game/labels";
import { effectiveSpeed, loadSettings, useSettings, type Quality } from "@/game/settings";
import { QUALITY_PRESETS, resolveDpr, stepDown, type QualitySource } from "@/board3d/quality";
import type { CrownPick, TargetMode } from "@/board3d/Board3D";
import { NO_PICK } from "@/board3d/Interaction";
import { boardBounds } from "@/board3d/layout3d";
import { installHudSounds, playSound } from "@/game/sound";
import { startAmbience } from "@/game/ambience";
import { useEventQueue } from "@/hooks/useEventQueue";
import { useGame } from "@/hooks/useGame";
import { BankDecks } from "@/board/props/BankDecks";
import { SCENES } from "@/board3d/scene";
import { BarbarianTrack } from "@/board/props/BarbarianTrack";
import { ImprovementCard } from "@/board/props/ImprovementCard";
import { PiecePiles } from "@/board/props/PiecePiles";
import { HudLayer } from "@/hud/HudLayer";
import type { Toast } from "@/hud/EventToast";
import { AnchorsProvider } from "./anim/anchors";
import { Confetti, DevCardReveal, FlightLayer } from "./anim/effects";
import type { TrayPicking } from "@/hud/ResourceTray";
import type { TrayCard } from "@/hud/model";
import { DiscardBar, EndedOverlay, GoldDialog, HandoffOverlay, ResourcePicker, StealPopover, TradeDialog } from "./dialogs";
import { FishSheet } from "./wayfarers/FishSheet";
import { NeighborlyDialog } from "./wayfarers/NeighborlyDialog";
// Crown & Castle (docs/phase11.md §11)
import { CommercialSwapDialog, DefenderDrawDialog, DeserterDialog, DiscardProgressDialog, DowngradeDialog, FreeKnightDialog, GiveCardsDialog, MetropolisDialog, RetreatDialog, SpyDialog } from "./crown/CrownDialogs";
import { ImprovementSheet } from "./crown/ImprovementSheet";
import { BuildMenu, KnightMenu } from "./crown/KnightMenu";
// Banner & Blade (docs/phase16.md §7)
import { DuelPanel, SiegePanel, SpoilsDialog, battleFromPrompt, type DuelShown } from "./banner/SiegePanel";
import { WarSheet } from "./banner/WarSheet";
import { battleReduce, type Battle } from "@/game/battle";
import { ProgressSheet } from "./crown/ProgressSheet";

type Dialog = { kind: "trade" } | { kind: "picker"; card: "invention" | "monopoly" } | { kind: "fish" } | { kind: "improve" } | { kind: "progress"; card: ProgressCard | null } | { kind: "war" } | null;

/** The absent-player threshold when the driver does not carry the lobby's own (docs/phase5.md §4). */
const ABSENT_MS = 10 * 60 * 1000;
const EMPTY_HAND: Hand = { wood: 0, clay: 0, wool: 0, grain: 0, ore: 0 };

/** The diorama needs WebGL and the DOM; never render it on the server (docs/phase7-5.md). */
const Board3D = dynamic(() => import("@/board3d/Board3D").then((m) => m.Board3D), {
  ssr: false,
  loading: () => (
    <div className="grid h-full w-full place-items-center text-sm text-[var(--hud-text-dim)]" aria-busy="true">
      Setting the table…
    </div>
  ),
});

/** The game screen for any driver (docs/phase3.md §3.2, docs/phase5.md §2–§5, docs/phase7.md §2–§3, docs/phase12.md). */
export function GameScreen({ driver, onExit }: { driver: GameDriver; onExit?: () => void }) {
  return (
    <AnchorsProvider>
      <GameScreenInner driver={driver} onExit={onExit} />
    </AnchorsProvider>
  );
}

function GameScreenInner({ driver, onExit }: { driver: GameDriver; onExit?: (() => void) | undefined }) {
  const router = useRouter();
  const { legal, dispatch } = useGame(driver);
  const [settings] = useSettings();
  const [seats, setSeats] = useState<SeatInfo[] | undefined>(undefined);
  const isBot = useCallback((id: string) => seats?.find((s) => s.playerId === id)?.kind === "bot", [seats]);
  const onStep = useCallback(
    (step: Step) => {
      if (!settings.sound || effectiveSpeed(settings) === "off" || step.kind !== "event") return;
      switch (step.event.kind) {
        case "diceRolled":
          playSound("dice");
          break;
        case "produced":
        case "stole":
        case "tradeAccepted":
        case "maritimeTrade":
        case "devCardBought":
        case "goldChosen":
        // Wayfarers (docs/phase10.md) and Crown & Castle (docs/phase11.md §11) reuse the existing cues.
        case "fishDrawn":
        case "fishSpent":
        case "bootPassed":
        case "neighborlyGave":
        case "coinsAwarded":
        case "spiceProduced":
        case "goodLoaded":
        case "resourcesTaken":
        case "commoditiesProduced":
        case "progressDrawn":
        case "progressPlayed":
        case "cardsTaken":
        case "commercialSwap":
        case "commodityMonopolised":
        case "resourceMonopolised":
          playSound("card");
          break;
        case "built":
        case "buildUndone":
        case "shipBuilt":
        case "shipMoved":
        case "castleBuilt":
        case "guardPlaced":
        case "hexRebuilt":
        case "caravanExtended":
        case "wagonMoved":
        case "bridgeBuilt":
        case "knightBuilt":
        case "knightActivated":
        case "knightPromoted":
        case "knightMoved":
        case "knightDisplaced":
        case "knightRetreated":
        case "wallBuilt":
        case "roadRemoved":
        case "tokensSwapped":
        case "palisadeBuilt":
          playSound("piece");
          break;
        // Banner & Blade (docs/phase16.md §7)
        case "siegeRound":
          playSound("dice");
          break;
        case "robberMoved":
        case "pirateMoved":
        case "raidersAdvanced":
        case "raid":
        case "fleetAdvanced":
        case "fleetAttacked":
        case "robberChased":
        case "cityDowngraded":
        case "siegeDeclared":
        case "palisadeBroken":
        case "wallDestroyed":
        case "knightDemoted":
        case "buildingRazed":
        case "citySacked":
          playSound("robber");
          break;
        case "chipMoved":
        case "delivered":
        case "turnStarted":
        case "improvementBuilt":
        case "metropolisPlaced":
        case "defenderAwarded":
        case "merchantPlaced":
        case "buildingCaptured":
        case "honourAwarded":
        case "ceasefireDeclared":
        case "settlementRansomed":
          playSound("turn");
          break;
        case "gameEnded":
          playSound("win");
          break;
        default:
          break;
      }
    },
    [settings],
  );
  const { view, latest, current, draining, skip } = useEventQueue(driver, settings, isBot, onStep);
  const me = latest.viewer;

  // HUD sound hooks (docs/phase12.md §8): read the live setting so a toggle applies at once.
  useEffect(() => installHudSounds(() => loadSettings().sound && effectiveSpeed(loadSettings()) !== "off"), []);

  // The ambience bed (docs/phase15.md §4): sea, wind and birds under the game while sound is on.
  const ambience = settings.sound && effectiveSpeed(settings) !== "off";
  useEffect(() => (ambience ? startAmbience() : undefined), [ambience]);

  // Graphics quality (docs/phase7-5.md §6): a manual preset is used as is and the watchdog stays off;
  // Auto starts from detection and may be stepped down by the watchdog for this session only.
  const [detected, setDetected] = useState<Quality>("medium");
  const [degraded, setDegraded] = useState<Quality | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const pushToast = useCallback((text: string, kind?: string) => setToasts((q) => [...q, { id: Date.now() + q.length, text, kind }]), []);
  const shiftToast = useCallback((id: number) => setToasts((q) => q.filter((t) => t.id !== id)), []);
  const manual = settings.quality !== "auto";
  const quality: Quality = manual ? settings.quality : (degraded ?? detected);
  const qualitySource: QualitySource = manual ? "manual" : degraded ? "watchdog" : "auto";
  useEffect(() => setDegraded(null), [settings.quality]);
  const onDegrade = useCallback(
    (from: Quality) => {
      const next = stepDown(from);
      if (!next) return;
      setDegraded(next);
      pushToast(`Graphics lowered to ${next} to keep the game smooth`, "quality");
    },
    [pushToast],
  );
  useEffect(() => {
    const dpr = resolveDpr(quality, window.devicePixelRatio);
    console.info(`[katan] graphics preset: ${quality} (${qualitySource}, render dpr ${dpr}, device dpr ${window.devicePixelRatio})`);
  }, [quality, qualitySource]);

  const [mode, setModeRaw] = useState<TargetMode>(null);
  const [moveFrom, setMoveFrom] = useState<EdgeId | null>(null);
  // Wayfarers, wagons (docs/phase10.md §7): the stops picked so far in wagon mode.
  const [wagonPath, setWagonPath] = useState<VertexId[]>([]);
  // Crown & Castle (docs/phase11.md §11): the knight being moved / the first pick of a two-step card, and the open knight menu.
  const [crownPick, setCrownPick] = useState<CrownPick>(NO_PICK);
  const [knightMenu, setKnightMenu] = useState<VertexId | null>(null);
  const setMode = useCallback((m: TargetMode) => {
    setModeRaw(m);
    setMoveFrom(null);
    setWagonPath([]);
    setCrownPick(NO_PICK);
    setKnightMenu(null);
  }, []);
  const knightMode = useCallback((m: TargetMode, from: VertexId) => {
    setModeRaw(m);
    setMoveFrom(null);
    setWagonPath([]);
    setCrownPick({ from, first: null });
    setKnightMenu(null);
  }, []);
  const pickFirst = useCallback((id: string) => setCrownPick((p) => ({ ...p, first: id })), []);
  const pickStep = useCallback((v: VertexId) => setWagonPath((path) => [...path, v]), []);
  const undoStep = useCallback(() => setWagonPath((path) => path.slice(0, -1)), []);
  const wagon = useMemo(() => ({ path: wagonPath, onUndo: undoStep }), [wagonPath, undoStep]);
  const [dialog, setDialog] = useState<Dialog>(null);
  // Banner & Blade (docs/phase16.md §7): the siege on screen, folded from the event stream so every seat sees it.
  const [battle, setBattle] = useState<Battle | null>(null);
  // With animations on the battle follows the queue, one event at a time; with them off the queue snaps, so it folds each view's batch.
  const animationsOff = effectiveSpeed(settings) === "off";
  useEffect(() => {
    if (!animationsOff && current?.kind === "event") setBattle((b) => battleReduce(b, current.event));
  }, [current, animationsOff]);
  useEffect(() => {
    if (animationsOff) setBattle((b) => latest.events.reduce(battleReduce, b));
  }, [latest, animationsOff]);
  useEffect(() => {
    if (!battle || battle.result === null) return;
    const t = setTimeout(() => setBattle((b) => (b === battle ? null : b)), 6000);
    return () => clearTimeout(t);
  }, [battle]);
  // A duel between equal knights (docs/rules.md §18.11): the challenge waiting for its roll, and the last one fought.
  const [duelAction, setDuelAction] = useState<Extract<Action, { type: "KNIGHT_DISPLACE" }> | null>(null);
  const [duelResult, setDuelResult] = useState<DuelShown | null>(null);
  const duelReduce = useCallback((shown: DuelShown | null, e: GameEvent): DuelShown | null => (e.kind === "knightDuel" ? { attacker: e.playerId, defender: e.defender, level: e.level, from: e.from, to: e.to, result: { attackDie: e.attackDie, defenceDie: e.defenceDie, won: e.won, seq: e.seq } } : shown), []);
  useEffect(() => {
    if (!animationsOff && current?.kind === "event") setDuelResult((d) => duelReduce(d, current.event));
  }, [current, animationsOff, duelReduce]);
  useEffect(() => {
    if (animationsOff) setDuelResult((d) => latest.events.reduce(duelReduce, d));
  }, [latest, animationsOff, duelReduce]);
  useEffect(() => {
    if (!duelResult) return;
    const t = setTimeout(() => setDuelResult((d) => (d === duelResult ? null : d)), 5500);
    return () => clearTimeout(t);
  }, [duelResult]);
  // A hovered banner outlines that player's pieces on the board.
  const [highlight, setHighlight] = useState<string | null>(null);
  const [tradeGive, setTradeGive] = useState<Hand>(EMPTY_HAND);
  const [error, setError] = useState<string | null>(null);
  const [connected, setConnected] = useState<ReadonlySet<string> | undefined>(undefined);
  const [connection, setConnection] = useState<ConnectionState>("live");
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => driver.subscribeSeats?.(setSeats), [driver]);
  useEffect(() => driver.subscribePresence?.(setConnected), [driver]);
  useEffect(() => driver.subscribeConnection?.(setConnection), [driver]);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);

  const ended = view.phase.kind === "ended";
  const handoffFor = driver.pendingHandoff?.() ?? null;
  const handoff = !ended && !draining && handoffFor !== null;

  const mySeat = seats?.find((s) => s.playerId === me);
  const seatIsBot = mySeat?.kind === "bot";
  const isHost = Boolean(driver.userId && driver.hostUserId && driver.userId() === driver.hostUserId());
  const waitingOn = useMemo(() => nextActor(viewToState(latest)), [latest]);

  const absentAfter = driver.absentAfterMs?.() ?? ABSENT_MS;
  // How long the waited-on human has been away (offline, by last heartbeat), for the banner's away chip.
  const away = useMemo(() => {
    const out = new Map<string, number>();
    if (!seats || ended || !connected) return out;
    for (const s of seats) {
      if (s.kind !== "human" || s.playerId !== waitingOn || s.playerId === me || connected.has(s.playerId)) continue;
      const lastSeen = s.lastSeenAt ? Date.parse(s.lastSeenAt) : 0;
      if (lastSeen > 0) out.set(s.playerId, Math.max(0, now - lastSeen));
    }
    return out;
  }, [seats, ended, connected, waitingOn, me, now]);
  const botifiable = useMemo(() => {
    const out = new Set<string>();
    if (!isHost || !driver.botifyAbsent) return out;
    for (const [id, ms] of away) if (ms > absentAfter) out.add(id);
    return out;
  }, [isHost, driver, away, absentAfter]);

  const run = useCallback(
    async (action: Action) => {
      const result = await dispatch(action);
      if (!result.ok) {
        setError(errorText(result.error.code));
        return;
      }
      setError(null);
      setMode(null);
      setDialog(null);
    },
    [dispatch, setMode],
  );

  // A click on the board at rest. Two cases stop for a word first: a spot that takes a settlement or a knight, and a duel (§18.11), which is rolled by hand.
  const [buildMenu, setBuildMenu] = useState<VertexId | null>(null);
  const boardAction = useCallback(
    (action: Action) => {
      if (action.type === "KNIGHT_DISPLACE") {
        const knights = view.crown?.knights ?? [];
        const mover = knights.find((k) => k.at === action.from);
        const victim = knights.find((k) => k.at === action.to);
        if (mover && victim && mover.level === victim.level) {
          setDuelAction(action);
          return;
        }
      }
      if (action.type === "BUILD_SETTLEMENT" && mode === null && view.phase.kind === "action" && legal.some((a) => a.type === "BUILD_KNIGHT" && a.vertex === action.vertex)) {
        setKnightMenu(null);
        setBuildMenu(action.vertex);
        return;
      }
      void run(action);
    },
    [view.crown, view.phase.kind, mode, legal, run],
  );
  useEffect(() => {
    if (mode !== "knightDisplace") setDuelAction(null);
  }, [mode]);
  useEffect(() => {
    if (mode !== null || view.phase.kind !== "action") setBuildMenu(null);
  }, [mode, view.phase.kind, view.turn]);

  const capability = useCallback(async (fn: (() => Promise<{ ok: boolean; error?: { code: string } }>) | undefined) => {
    if (!fn) return;
    const result = await fn();
    if (!result.ok && result.error) setError(errorText(result.error.code));
  }, []);

  useEffect(() => {
    if (view.phase.kind !== "action" && view.phase.kind !== "specialBuild") setMode(null);
  }, [view.phase.kind, setMode]);

  useEffect(() => {
    if (!error) return;
    const t = setTimeout(() => setError(null), 4000);
    return () => clearTimeout(t);
  }, [error]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (dialog) {
          setDialog(null);
          if (dialog.kind === "war") setMode(null);
        } else if (mode !== null) setMode(null);
      }
      if (e.key === " " && draining && !(e.target instanceof HTMLInputElement)) {
        e.preventDefault();
        skip();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mode, draining, skip, dialog, setMode]);

  const meView = view.players.find((p) => p.id === me)!;
  const myHand = isHiddenCount(meView.hand) ? null : meView.hand;
  const owed = view.phase.kind === "discard" ? (view.pendingDiscards[me] ?? 0) : 0;
  const goldOwed = view.phase.kind === "chooseGold" ? (view.phase.owed[me] ?? 0) : 0;
  const goldChoice = legal.find((a): a is Extract<Action, { type: "CHOOSE_GOLD" }> => a.type === "CHOOSE_GOLD");
  // Wayfarers (docs/phase10.md): the Neighborly help prompt for me.
  const neighborly = view.phase.kind === "modulePrompt" && view.phase.prompt.kind === "neighborlyHelp" && view.phase.prompt.playerId === me ? view.phase.prompt : null;
  // Crown & Castle (docs/phase11.md §11): the module prompts for me, and my commodities.
  const crownOn = view.scenario?.crown === true;
  const prompt = view.phase.kind === "modulePrompt" && view.phase.prompt.playerId === me ? view.phase.prompt.kind : null;
  const myCommodities = crownOn ? view.crown?.players[me]?.commodities : undefined;
  const crownHand = crownOn && myCommodities && myHand ? { hand: myHand, commodities: myCommodities } : null;
  // Banner & Blade (docs/phase16.md §7): the battle to show; a siege prompt seen without its events (a reload) still gets its panel.
  const bannerOn = crownOn && view.scenario?.banner !== undefined;
  const siegePrompt = view.phase.kind === "modulePrompt" && view.phase.prompt.kind === "siege" ? view.phase.prompt : null;
  const shownBattle = !bannerOn ? null : siegePrompt ? (battle && battle.id === siegePrompt.id ? battle : battleFromPrompt(view)) : battle;
  // A battle whose end never reached us (the queue snapped past it) must not linger.
  useEffect(() => {
    if (!draining && battle && battle.result === null && !siegePrompt) setBattle(null);
  }, [draining, battle, siegePrompt]);
  const siegeMark = useMemo(() => (shownBattle && shownBattle.result === null ? { target: shownBattle.target, attacker: shownBattle.attacker } : null), [shownBattle]);
  const closeWar = () => {
    setDialog(null);
    setMode(null);
  };
  // Input is disabled while the queue drains (docs/phase7.md §2.1); legal actions come from the latest server view.
  const interactive = !handoff && !seatIsBot && !draining;
  const activeLegal = interactive ? legal : [];
  const glint = current?.kind === "event" && (current.event.kind === "specialCardMoved" || current.event.kind === "chipMoved") ? current.event.to : null;
  const winner = ended && view.winner ? view.players.find((p) => p.id === view.winner) : undefined;
  const bounds = useMemo(() => boardBounds([...(Object.keys(view.board.hexes) as HexId[]), ...view.board.sea]), [view.board]);
  const shadows = QUALITY_PRESETS[quality].shadows;

  const openTrade = useCallback(() => {
    setTradeGive(EMPTY_HAND);
    setDialog({ kind: "trade" });
  }, []);
  // docs/phase17.md §3: a discard is chosen by tapping cards in the tray. The choice starts over whenever what is owed, or who owes it, changes.
  const [discardPick, setDiscardPick] = useState<Partial<Record<TrayCard, number>>>({});
  const discarding = interactive && owed > 0 && myHand !== null;
  useEffect(() => setDiscardPick({}), [owed, me]);
  const discardCount = Object.values(discardPick).reduce((n, x) => n + (x ?? 0), 0);
  const trayPicking = useMemo<TrayPicking | null>(() => {
    if (discarding && myHand) {
      const held = (c: TrayCard) => (c === "cloth" || c === "coin" || c === "paper" ? (myCommodities?.[c] ?? 0) : myHand[c]);
      return {
        purpose: "discard",
        chosen: discardPick,
        commodities: myCommodities !== undefined,
        full: discardCount >= owed,
        onPick: (c) => setDiscardPick((d) => ({ ...d, [c]: Math.min(held(c), (d[c] ?? 0) + 1) })),
      };
    }
    if (dialog?.kind === "trade" && myHand) {
      return {
        purpose: "offer",
        chosen: tradeGive,
        onPick: (c) => {
          if (c === "cloth" || c === "coin" || c === "paper") return;
          setTradeGive((g) => ({ ...g, [c]: Math.min(myHand[c], g[c] + 1) }));
        },
      };
    }
    return null;
  }, [discarding, myHand, myCommodities, discardPick, discardCount, owed, dialog, tradeGive]);
  const confirmDiscard = () => {
    const cards: Hand = { ...EMPTY_HAND };
    for (const r of RESOURCES) cards[r] = discardPick[r] ?? 0;
    const goods = { cloth: discardPick.cloth ?? 0, coin: discardPick.coin ?? 0, paper: discardPick.paper ?? 0 };
    const withGoods = myCommodities !== undefined && goods.cloth + goods.coin + goods.paper > 0;
    void run({ type: "DISCARD", playerId: me, cards, ...(withGoods ? { commodities: goods } : {}) });
  };

  // docs/phase17.md §3: with one player to rob there is nothing to choose, so the card is taken without a menu.
  const autoStolen = useRef<unknown>(null);
  useEffect(() => {
    if (!interactive || view.phase.kind !== "steal" || view.players[view.currentPlayer]?.id !== me) return;
    if (view.phase.targets.length !== 1 || autoStolen.current === view.phase) return;
    autoStolen.current = view.phase;
    void run({ type: "STEAL", playerId: me, targetPlayerId: view.phase.targets[0]! });
  }, [interactive, view.phase, view.players, view.currentPlayer, me, run]);

  const exit = () => {
    driver.close?.();
    clearDriver();
    if (onExit) onExit();
    else router.push("/");
  };

  return (
    <div className="relative h-dvh w-full overflow-hidden" data-draining={draining ? "true" : "false"}>
      <main className="absolute inset-0" aria-label="Board">
        <Board3D
          view={view}
          introHeld={handoff}
          scene={settings.scene}
          tableBounds={bounds}
          tableProps={
            <>
              <BankDecks view={view} bounds={bounds} />
              <PiecePiles view={view} bounds={bounds} shadows={shadows} />
              {crownOn && <ImprovementCard view={view} bounds={bounds} shadows={shadows} onOpen={interactive ? () => setDialog({ kind: "improve" }) : undefined} />}
            </>
          }
          legal={activeLegal}
          mode={mode}
          moveFrom={moveFrom}
          onPickShip={setMoveFrom}
          wagonPath={wagonPath}
          onPickStep={pickStep}
          crownPick={crownPick}
          siege={siegeMark}
          onPickKnight={(v) => {
            setBuildMenu(null);
            setKnightMenu((open) => (open === v ? null : v));
          }}
          onPick={pickFirst}
          meColor={meView.color}
          highlight={highlight}
          onAction={boardAction}
          step={current}
          onSkip={draining ? skip : undefined}
          onCancelMode={() => setMode(null)}
          quality={quality}
          {...(manual ? {} : { onDegrade })}
          onDetected={setDetected}
          followTurns={settings.followTurns}
          overlay={
            interactive && view.phase.kind === "steal" && view.phase.targets.length > 1 && view.players[view.currentPlayer]!.id === me
              ? {
                  hex: view.phase.hex,
                  node: <StealPopover view={view} targets={view.phase.targets} onSteal={(targetPlayerId) => run({ type: "STEAL", playerId: me, targetPlayerId })} />,
                }
              : interactive && crownHand && knightMenu !== null && view.phase.kind === "action"
                ? {
                    vertex: knightMenu,
                    node: <KnightMenu view={view} me={me} vertex={knightMenu} hand={crownHand.hand} legal={legal} onDispatch={run} onMode={knightMode} onClose={() => setKnightMenu(null)} />,
                  }
                : interactive && buildMenu !== null && view.phase.kind === "action"
                  ? {
                      vertex: buildMenu,
                      node: (
                        <BuildMenu
                          legal={legal}
                          vertex={buildMenu}
                          onDispatch={(a) => {
                            setBuildMenu(null);
                            void run(a);
                          }}
                          onClose={() => setBuildMenu(null)}
                        />
                      ),
                    }
                  : null
          }
        >
          {/* On-table props (docs/phase12.md §7): the bank, the piece piles and, under Crown & Castle, the fleet's track and the improvement cards. */}
          {crownOn && <BarbarianTrack view={view} bounds={bounds} shadows={shadows} outdoor={SCENES[settings.scene].outdoor} />}
        </Board3D>
        <DevCardReveal step={current} view={view} />
        {/* Crown & Castle (docs/phase11.md §11): the prompts answered on the board. */}
        {interactive && crownOn && prompt === "downgradeCity" && <DowngradeDialog legal={legal} onDispatch={run} />}
        {interactive && crownOn && prompt === "placeMetropolis" && <MetropolisDialog view={view} legal={legal} onDispatch={run} />}
        {interactive && crownOn && prompt === "deserter" && <DeserterDialog view={view} legal={legal} onDispatch={run} />}
        {interactive && crownOn && prompt === "placeFreeKnight" && <FreeKnightDialog legal={legal} onDispatch={run} />}
        {interactive && crownOn && prompt === "knightRetreat" && <RetreatDialog legal={legal} onDispatch={run} />}
        {/* Banner & Blade (docs/phase16.md §7): the war sheet, the siege everyone watches, and the captor's choice. */}
        {interactive && bannerOn && dialog?.kind === "war" && view.phase.kind === "action" && (
          <WarSheet view={view} me={me} legal={legal} mode={mode} target={crownPick.first as VertexId | null} onMode={setMode} onTarget={pickFirst} onDispatch={run} onClose={closeWar} />
        )}
        {shownBattle && !handoff && !ended && dialog?.kind !== "war" && (prompt === null || prompt === "siege") && <SiegePanel view={view} me={me} battle={shownBattle} animate={!animationsOff} legal={interactive && prompt === "siege" ? legal : []} onDispatch={run} />}
        {bannerOn && !ended && (duelAction !== null ? !handoff : duelResult !== null) && (
          <DuelPanel
            view={view}
            me={me}
            animate={!animationsOff}
            duel={duelAction !== null ? { attacker: me, defender: view.crown?.knights.find((k) => k.at === duelAction.to)?.owner ?? me, level: view.crown?.knights.find((k) => k.at === duelAction.from)?.level ?? 1, from: duelAction.from, to: duelAction.to, result: null } : (duelResult as DuelShown)}
            onRoll={
              duelAction !== null && interactive
                ? () => {
                    const action = duelAction;
                    setDuelAction(null);
                    void run(action);
                  }
                : undefined
            }
            onCancel={duelAction !== null ? () => setDuelAction(null) : undefined}
          />
        )}
        {interactive && bannerOn && prompt === "siegeSpoils" && <SpoilsDialog view={view} legal={legal} onDispatch={run} />}
      </main>

      <HudLayer
        driver={driver}
        view={view}
        me={me}
        legal={activeLegal}
        seats={seats}
        connected={connected}
        botifiable={botifiable}
        away={away}
        absentAfter={absentAfter}
        onBotify={(playerId: string, level: BotLevel) => void capability(driver.botifyAbsent ? () => driver.botifyAbsent!(playerId, level) : undefined)}
        step={current}
        draining={draining}
        onSkip={skip}
        interactive={interactive}
        revealed={!handoff}
        mode={mode}
        onMode={setMode}
        crownPick={crownPick}
        wagon={wagon}
        onDispatch={run}
        error={seatIsBot ? "A bot is playing your seat. Take it back to act." : error}
        waitingOn={waitingOn}
        glint={glint}
        activeQuality={{ quality, source: qualitySource }}
        toasts={toasts}
        pushToast={pushToast}
        shiftToast={shiftToast}
        tradePicking={trayPicking}
        aboveTray={discarding ? <DiscardBar owed={owed} chosen={discardPick} onReturn={(c) => setDiscardPick((d) => ({ ...d, [c]: Math.max(0, (d[c] ?? 0) - 1) }))} onDiscard={confirmDiscard} /> : null}
        onTrade={openTrade}
        onPickResources={(card) => setDialog({ kind: "picker", card })}
        onFish={() => setDialog({ kind: "fish" })}
        onImprove={() => setDialog({ kind: "improve" })}
        onProgress={(card?: ProgressCard) => setDialog({ kind: "progress", card: card ?? null })}
        onWar={() => (dialog?.kind === "war" ? closeWar() : setDialog({ kind: "war" }))}
        onExit={exit}
        onCapability={(fn) => void capability(fn)}
        onHighlight={setHighlight}
      >
        {connection !== "live" && (
          <div className="hud-toast hud-panel" style={{ top: "12%" }} role="status" data-testid="connection">
            {connection === "offline" ? "Connection lost. Reconnecting…" : "Couldn't reach the game server. Retrying…"}
          </div>
        )}
      </HudLayer>
      <FlightLayer step={current} view={view} />

      {handoff && handoffFor && <HandoffOverlay name={playerName(view, handoffFor)} onReady={() => driver.acknowledgeHandoff?.()} />}

      {interactive && goldOwed > 0 && goldChoice && <GoldDialog owed={goldChoice.resources.length} legal={legal} onChoose={run} />}

      {interactive && dialog?.kind === "trade" && myHand && <TradeDialog view={view} me={me} hand={myHand} legal={legal} onDispatch={run} onClose={() => setDialog(null)} seats={seats} give={tradeGive} onGive={setTradeGive} />}

      {interactive && dialog?.kind === "picker" && <ResourcePicker card={dialog.card} legal={legal} onPlay={run} onClose={() => setDialog(null)} />}

      {/* Wayfarers (docs/phase10.md): the fish sheet and the Neighborly help prompt. */}
      {interactive && dialog?.kind === "fish" && <FishSheet view={view} me={me} legal={legal} onDispatch={run} onMode={setMode} onClose={() => setDialog(null)} />}
      {interactive && neighborly && <NeighborlyDialog view={view} legal={legal} to={neighborly.to} onGive={run} />}

      {/* Crown & Castle (docs/phase11.md §11): the improvement and progress sheets, and the hidden-information prompts. */}
      {interactive && crownOn && dialog?.kind === "improve" && <ImprovementSheet view={view} me={me} legal={legal} onDispatch={run} onClose={() => setDialog(null)} />}
      {interactive && crownOn && dialog?.kind === "progress" && <ProgressSheet view={view} me={me} legal={legal} initial={dialog.card} onDispatch={run} onMode={setMode} onClose={() => setDialog(null)} />}
      {interactive && crownOn && prompt === "discardProgress" && <DiscardProgressDialog view={view} legal={legal} onDispatch={run} />}
      {interactive && crownOn && prompt === "spy" && <SpyDialog view={view} legal={legal} onDispatch={run} />}
      {interactive && crownOn && prompt === "defenderDraw" && <DefenderDrawDialog view={view} legal={legal} onDispatch={run} />}
      {interactive && crownOn && prompt === "commercialHarbor" && <CommercialSwapDialog view={view} legal={legal} onDispatch={run} />}
      {interactive && crownOn && prompt === "giveCards" && crownHand && <GiveCardsDialog view={view} me={me} hand={crownHand.hand} commodities={crownHand.commodities} legal={legal} onDispatch={run} />}

      {ended && !draining && winner && effectiveSpeed(settings) !== "off" && <Confetti color={winner.color} />}
      {ended && !draining && <EndedOverlay view={view} onPlayAgain={exit} seats={seats} />}
    </div>
  );
}

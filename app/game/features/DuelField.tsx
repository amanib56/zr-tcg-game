"use client";

import { useState } from "react";
import {
  ActionRail,
  BattleMessage,
  CardHand,
  CharacterCard,
  EndTurnControl,
  FieldPile,
  type ActionItem,
} from "../components";
import { classById, EQUIPMENT } from "../registry";
import {
  getCardCost,
  getCardTargetMode,
  getCardTargetTeam,
} from "../event-system";
import type {
  CardDefinition,
  CardTargetMode,
  CardTargetTeam,
  ClassDefinition,
  ClassId,
  EventCommand,
  GameRules,
} from "../types";
import type {
  CombatEvent,
  Fighter,
  MatchState,
  MoveAnimation,
  SideId,
} from "../session-types";
import { DuelToolbar } from "../components/DuelToolbar";
import { playSound } from "../audio";

type DuelFieldProps = {
  match: MatchState | null;
  youTeam: ClassId[];
  enemyTeam: ClassId[];
  youStartingClass: ClassId | null;
  enemyStartingClass: ClassId | null;
  classes: ClassDefinition[];
  cards: CardDefinition[];
  rules: GameRules;
  deck: string[];
  active?: Fighter;
  selectedEnemy?: Fighter;
  targetKey?: string;
  cardPreview: { side: SideId; card: CardDefinition; cost: number } | null;
  motion: MoveAnimation | null;
  messageVisible: boolean;
  mulliganMode: boolean;
  mulliganSelection: number[];
  actions: ActionItem[];
  message: string;
  onBegin: () => void;
  onChooseStartingClass: (side: SideId, classId: ClassId) => void;
  onEnd: () => void;
  onTarget: (key?: string) => void;
  onPlayCard: (index: number, targetKey?: string) => void;
  onChooseRecovery: (cardId: string) => void;
  onToggleMulligan: () => void;
  onMulligan: () => void;
  onCancelMulligan: () => void;
  onMatchups: () => void;
  onTuning: () => void;
  onMenu: () => void;
};

function hasSingleTargetDamage(commands: EventCommand[]): boolean {
  return commands.some(
    (command) =>
      (command.type === "damage" && command.target !== "all") ||
      (command.type === "if" &&
        (hasSingleTargetDamage(command.then) ||
          hasSingleTargetDamage(command.otherwise ?? []))),
  );
}

function cardHasSingleTargetDamage(card: CardDefinition): boolean {
  if (card.events?.length) return hasSingleTargetDamage(card.events);
  return [
    "damage-draw",
    "damage-any",
    "familiar",
    "damage-forge",
    "damage-barrier",
    "elemental-damage",
    "overload",
    "damage-lock",
  ].includes(card.effect);
}

function FighterRow({
  fighters,
  side,
  activeKey,
  targetKey,
  motion,
  classes,
  combatEvents,
  dragTargetKey,
  dragging,
  onTarget,
  onInspectFighter,
  onDragTarget,
  onDropCard,
}: {
  fighters: Fighter[];
  side: SideId;
  activeKey: string;
  targetKey?: string;
  motion: MoveAnimation | null;
  classes: ClassDefinition[];
  combatEvents: CombatEvent[];
  dragTargetKey?: string;
  dragging?: boolean;
  onTarget: (key: string) => void;
  onInspectFighter: (fighter: Fighter) => void;
  onDragTarget: (key: string) => void;
  onDropCard: (index: number, targetKey: string) => void;
}) {
  return (
    <div
      className={`relative ${dragging ? "z-30" : "z-10"} flex w-full items-start justify-center gap-6 ${side === "enemy" ? "pt-1" : "items-end"}`}
    >
      {fighters.map((fighter) => {
        const combatEvent = combatEvents
          .filter((event) => event.fighterKey === fighter.key)
          .slice(-1)[0];
        const actorMotion =
          motion?.side === side && motion.actorKey === fighter.key
            ? motion
            : null;
        const actionAnimation: "attack" | "conjure" | "summon" | undefined =
          actorMotion &&
          ["whole", "target", "follow", "finish"].includes(actorMotion.phase)
            ? actorMotion.visual === "attack"
              ? "attack"
              : actorMotion.phase === "follow"
                ? actorMotion.visual
                : undefined
            : undefined;
        return (
          <CharacterCard
            key={fighter.key}
            fighter={fighter}
            side={side}
            active={fighter.key === activeKey}
            selected={fighter.key === targetKey}
            moving={motion?.side === side && motion.actorKey === fighter.key}
            targeting={
              motion?.phase === "target" && motion.targetKey === fighter.key
            }
            definition={classes.find((item) => item.id === fighter.classId)!}
            combatEvent={combatEvent}
            actionAnimation={actionAnimation}
            dragTarget={dragTargetKey === fighter.key}
            onSelect={() => {
              playSound("cursor");
              onTarget(fighter.key);
            }}
            onInspect={() => onInspectFighter(fighter)}
            onDragTarget={onDragTarget}
            onDropCard={onDropCard}
          />
        );
      })}
    </div>
  );
}

function SetupRow({
  team,
  side,
  startingClass,
  selectable,
  onChooseStartingClass,
}: {
  team: ClassId[];
  side: SideId;
  startingClass: ClassId | null;
  selectable: boolean;
  onChooseStartingClass: (side: SideId, classId: ClassId) => void;
}) {
  return (
    <div
      className={`flex w-full items-start justify-center gap-6 ${side === "enemy" ? "pt-1" : "items-end"}`}
    >
      {team.map((id) => (
        <button
          type="button"
          data-character-card
          aria-label={
            selectable
              ? `Choose ${classById(id).name} as your starting character`
              : `${classById(id).name}${startingClass === id ? ", selected by the AI to start" : ", on the rival team"}`
          }
          aria-pressed={startingClass === id}
          disabled={!selectable}
          onClick={() => onChooseStartingClass(side, id)}
          key={id}
          style={{ "--accent": classById(id).accent } as React.CSSProperties}
          className={`relative flex aspect-[.64] w-40 shrink-0 flex-col items-center justify-center rounded-md border bg-[linear-gradient(160deg,#294b3b,#142b24)] text-(--accent) shadow-[0_8px_20px_#06140f70] transition ${selectable ? "hover:-translate-y-1" : "cursor-default"} ${startingClass === id ? "border-[#f1dfaa] ring-2 ring-[#f1dfaa90]" : "border-[color-mix(in_srgb,var(--accent)_50%,#263c31)]"}`}
        >
          <span className="font-serif text-7xl">{classById(id).emblem}</span>
          <b className="absolute bottom-8 font-serif text-sm text-[#eee9dc]">
            {classById(id).name}
          </b>
          <span className="absolute bottom-2 text-[8px] font-bold tracking-[.15em] text-[#f1dfaa]">
            {startingClass === id
              ? selectable
                ? "STARTING ACTIVE"
                : "AI STARTER"
              : selectable
                ? "CHOOSE START"
                : "BENCHED"}
          </span>
        </button>
      ))}
    </div>
  );
}

export function DuelField(props: DuelFieldProps) {
  const {
    match,
    youTeam,
    enemyTeam,
    youStartingClass,
    enemyStartingClass,
    classes,
    cards,
    rules,
    deck,
    active,
    selectedEnemy,
    targetKey,
    cardPreview,
    motion,
    messageVisible,
    mulliganMode,
    mulliganSelection,
    actions,
    message,
    onBegin,
    onChooseStartingClass,
    onEnd,
    onTarget,
    onPlayCard,
    onChooseRecovery,
    onToggleMulligan,
    onMulligan,
    onCancelMulligan,
    onMatchups,
    onTuning,
    onMenu,
  } = props;
  const you = match?.sides.you;
  const enemy = match?.sides.enemy;
  const [isDragging, setIsDragging] = useState(false);
  const [dragTargetKey, setDragTargetKey] = useState<string>();
  const [draggedTargetMode, setDraggedTargetMode] =
    useState<CardTargetMode>();
  const [draggedTargetTeam, setDraggedTargetTeam] =
    useState<CardTargetTeam>();
  const [pendingPlay, setPendingPlay] = useState<{
    index: number;
    targetKey?: string;
    targetMode: CardTargetMode;
  }>();
  const [cardInspection, setCardInspection] = useState<{
    card: CardDefinition;
    cost: number;
  }>();
  const [fighterInspection, setFighterInspection] = useState<Fighter>();
  const inspectedFighterDefinition = fighterInspection
    ? classes.find((item) => item.id === fighterInspection.classId)
    : undefined;
  const openPlayConfirmation = (index: number, destination?: string) => {
    if (!match || match.turn !== "you" || motion || mulliganMode) return;
    const cardId = you?.hand[index];
    const card = cardId && cards.find((item) => item.id === cardId);
    if (!card) return;
    const targetMode = getCardTargetMode(card);
    if (destination && targetMode !== "target") return;
    let selectedKey: string | undefined;
    if (targetMode === "self") {
      selectedKey = match.sides.you.activeKey;
    } else if (targetMode === "target") {
      selectedKey = destination ?? targetKey;
      if (!selectedKey) return;
      const selectedSide = match.sides.you.fighters.some(
        (fighter) => fighter.key === selectedKey && !fighter.ko,
      )
        ? "self"
        : match.sides.enemy.fighters.some(
              (fighter) => fighter.key === selectedKey && !fighter.ko,
            )
          ? "opponent"
          : undefined;
      const targetTeam = getCardTargetTeam(card);
      if (
        !selectedSide ||
        (targetTeam !== "any" && selectedSide !== targetTeam)
      )
        return;
      if (selectedSide === "opponent" && cardHasSingleTargetDamage(card))
        selectedKey = match.sides.enemy.activeKey;
    }
    setPendingPlay({ index, targetKey: selectedKey, targetMode });
    setIsDragging(false);
    setDragTargetKey(undefined);
    setDraggedTargetMode(undefined);
  };
  const handleDrop = (
    event: React.DragEvent<HTMLElement>,
    destination?: string,
  ) => {
    event.preventDefault();
    const rawIndex = event.dataTransfer.getData("text/plain");
    if (!rawIndex) return;
    const index = Number(rawIndex);
    if (Number.isInteger(index) && index >= 0)
      openPlayConfirmation(index, destination);
  };
  const pendingCard =
    pendingPlay && you
      ? cards.find((card) => card.id === you.hand[pendingPlay.index])
      : undefined;
  const pendingTarget = pendingPlay?.targetKey
    ? match?.sides.enemy.fighters.find(
        (fighter) => fighter.key === pendingPlay.targetKey,
      ) ??
      match?.sides.you.fighters.find(
        (fighter) => fighter.key === pendingPlay.targetKey,
      )
    : undefined;
  const highlightDropTarget = (key: string) => {
    if (draggedTargetMode !== "target" || !match) {
      if (draggedTargetMode !== "self") setDragTargetKey(undefined);
      return;
    }
    const side = match.sides.you.fighters.some(
      (fighter) => fighter.key === key,
    )
      ? "self"
      : match.sides.enemy.fighters.some((fighter) => fighter.key === key)
        ? "opponent"
        : undefined;
    if (
      side &&
      (draggedTargetTeam === "any" || draggedTargetTeam === side)
    )
      setDragTargetKey(key);
    else setDragTargetKey(undefined);
  };
  const targetSummary = pendingPlay
    ? pendingPlay.targetMode === "all"
      ? "All affected characters"
      : pendingPlay.targetMode === "none"
        ? "No character target"
        : pendingPlay.targetMode === "self"
          ? `Active ${pendingTarget ? classById(pendingTarget.classId).name : "character"}`
          : pendingTarget
            ? classById(pendingTarget.classId).name
            : "Selected character"
    : "";
  return (
    <main
      onClick={(event) => {
        const target = event.target;
        if (
          target instanceof Element &&
          !target.closest("[data-character-card]")
        )
          onTarget(undefined);
      }}
      className="relative grid h-dvh min-h-175 min-w-275 grid-rows-[44px_minmax(0,1fr)_138px] overflow-hidden bg-[#102721] text-[#eee9dc] bg-[radial-gradient(ellipse_at_50%_46%,#65895d33,transparent_50%),repeating-linear-gradient(2deg,transparent_0_27px,#ffffff03_28px,transparent_29px_55px)]"
    >
      <DuelToolbar
        onMenu={onMenu}
        onMatchups={onMatchups}
        onTuning={onTuning}
        enemyHandCount={enemy?.hand.length ?? 0}
      />
      {cardPreview && (
        <aside
          role="status"
          aria-live="polite"
          aria-label={`${cardPreview.side === "you" ? "Player" : "Rival"} plays ${cardPreview.card.name}`}
          className="pointer-events-none absolute left-5 top-1/2 z-50 w-[clamp(210px,19vw,285px)] -translate-y-1/2 rounded border border-[#d6bd77] bg-[linear-gradient(155deg,#f3eddb,#d9d3c3)] p-4 text-[#263d32] shadow-[0_12px_42px_#000b]"
        >
          <div className="mb-3 flex items-center justify-between border-b border-[#263d3240] pb-2">
            <span className="text-[9px] font-bold tracking-[.16em] text-[#786538]">
              {cardPreview.side === "you" ? "YOUR PLAY" : "RIVAL PLAYS"}
            </span>
            <span className="text-[9px] uppercase text-[#6d766d]">
              {cardPreview.card.kind}
            </span>
          </div>
          <div className="grid h-32 place-items-center border border-[#8a79504d] bg-[radial-gradient(ellipse_at_50%_45%,#c3b48180,transparent_68%)] text-7xl text-[#647b65]">
            {cardPreview.card.classId
              ? classById(cardPreview.card.classId).emblem
              : cardPreview.card.kind === "equipment"
                ? "⬡"
                : "✦"}
          </div>
          <div className="mt-3 flex items-start justify-between gap-2">
            <div>
              <p className="text-[8px] uppercase tracking-[.14em] text-[#818579]">
                {cardPreview.card.classId
                  ? classById(cardPreview.card.classId).name
                  : cardPreview.card.kind}
              </p>
              <h2 className="mt-1 font-serif text-2xl">
                {cardPreview.card.name}
              </h2>
            </div>
            <span className="grid size-9 shrink-0 place-items-center rounded-full border border-[#bca56e] bg-[#e6dec6] text-sm text-[#68572f]">
              ◉ {cardPreview.cost}
            </span>
          </div>
          <p className="mt-3 min-h-12 text-xs leading-relaxed text-[#555e53]">
            {cardPreview.card.description}
          </p>
          <p className="mt-3 border-t border-[#263d3240] pt-2 text-[8px] font-bold tracking-[.18em] text-[#8a6e31]">
            RESOLVING AFTER REVEAL
          </p>
        </aside>
      )}
      <div
        className="relative grid min-h-0 grid-rows-2 px-6 pb-3 pt-2"
      >
        <FieldPile
          label="DECK · E"
          count={enemy?.deck.length ?? deck.length}
          side="enemy"
          position="left-5 top-[14%]"
        />
        <FieldPile
          label="DISCARD · E"
          count={enemy?.discard.length ?? 0}
          side="enemy"
          position="right-5 top-[14%]"
        />
        <FieldPile
          label="DECK"
          count={you?.deck.length ?? deck.length}
          side="you"
          position="left-5 bottom-[15%]"
        />
        <FieldPile
          label="DISCARD"
          count={you?.discard.length ?? 0}
          side="you"
          position="right-5 bottom-[15%]"
        />
        <EndTurnControl
          disabled={
            !match ||
            match.turn !== "you" ||
            Boolean(match.winner) ||
            Boolean(motion)
          }
          onEnd={onEnd}
        />
        {match?.lastEnded === "enemy" && !match.winner && (
          <div className="pointer-events-none absolute left-1/2 top-1 z-20 -translate-x-1/2 border border-[#d6bd7790] bg-[#10251fe8] px-3 py-1 text-[9px] font-bold tracking-[.16em] text-[#f1dfaa]">
            RIVAL ENDED TURN
          </div>
        )}
        {match?.lastEnded === "you" && !match.winner && (
          <div className="pointer-events-none absolute bottom-1 left-1/2 z-20 -translate-x-1/2 border border-[#d6bd7790] bg-[#10251fe8] px-3 py-1 text-[9px] font-bold tracking-[.16em] text-[#f1dfaa]">
            YOU ENDED TURN
          </div>
        )}
        {match && enemy ? (
          <FighterRow
            fighters={enemy.fighters}
            side="enemy"
            activeKey={enemy.activeKey}
            targetKey={selectedEnemy?.key}
            motion={motion}
            classes={classes}
            combatEvents={match.combatEvents.filter(
              (event) => event.side === "enemy",
            )}
            dragTargetKey={dragTargetKey}
            dragging={isDragging && draggedTargetMode === "target"}
            onTarget={onTarget}
            onInspectFighter={setFighterInspection}
            onDragTarget={highlightDropTarget}
            onDropCard={(index, destination) =>
              openPlayConfirmation(index, destination)
            }
          />
        ) : (
          <SetupRow
            team={enemyTeam}
            side="enemy"
            startingClass={enemyStartingClass}
            selectable={false}
            onChooseStartingClass={onChooseStartingClass}
          />
        )}
        <div
          aria-label="Drop a card here to play it on the selected rival"
          onDragOver={(event) => {
            event.preventDefault();
            event.dataTransfer.dropEffect = "move";
            if (draggedTargetMode === "self") setDragTargetKey(active?.key);
            else if (draggedTargetMode === "target")
              highlightDropTarget(targetKey ?? "");
            else setDragTargetKey(undefined);
          }}
          onDrop={(event) => handleDrop(event)}
          className={
            isDragging
              ? "absolute inset-x-6 top-1/2 z-20 flex -translate-y-1/2 items-center justify-center rounded border border-dashed border-[#e8d28e99] bg-[#d6bd7730] text-[#e8d28e]"
              : "hidden"
          }
          style={{ height: 320 }}
        >
          <span className="rounded-full bg-[#102721cc] px-4 py-2 text-[9px] font-bold tracking-[.16em]">
            {isDragging
              ? draggedTargetMode === "self"
                ? `DROP TO PLAY · ACTIVE ${active ? classById(active.classId).name.toUpperCase() : "CHARACTER"}`
                : draggedTargetMode === "target"
                  ? "DROP ON A CHARACTER · TARGET"
                  : draggedTargetMode === "all"
                    ? "DROP TO PLAY · ALL AFFECTED"
                    : "DROP TO PLAY · NO TARGET"
              : "DROP A CARD HERE TO PLAY"}
          </span>
        </div>
        {match && you ? (
          <FighterRow
            fighters={you.fighters}
            side="you"
            activeKey={you.activeKey}
            targetKey={targetKey}
            motion={motion}
            classes={classes}
            combatEvents={match.combatEvents.filter(
              (event) => event.side === "you",
            )}
            dragTargetKey={dragTargetKey}
            dragging={isDragging && draggedTargetMode === "target"}
            onTarget={onTarget}
            onInspectFighter={setFighterInspection}
            onDragTarget={highlightDropTarget}
            onDropCard={(index, destination) =>
              openPlayConfirmation(index, destination)
            }
          />
        ) : (
          <SetupRow
            team={youTeam}
            side="you"
            startingClass={youStartingClass}
            selectable
            onChooseStartingClass={onChooseStartingClass}
          />
        )}
        <BattleMessage
          text={motion?.label ?? message}
          visible={!match || messageVisible}
          action={
            !match
              ? {
                  label: "BEGIN DUEL ↗",
                  onUse: onBegin,
                  disabled: !youStartingClass,
                }
              : undefined
          }
        />
        <ActionRail actions={actions} />
      </div>
      <div
        className={`relative z-10 flex min-h-0 justify-center ${motion ? "pointer-events-none" : ""}`}
      >
        <CardHand
          hand={you?.hand ?? deck.slice(0, rules.openingHand)}
          cards={cards}
          classes={classes}
          active={active}
          match={match}
          selected={mulliganSelection}
          mulliganMode={mulliganMode}
          onPlay={onPlayCard}
          onInspectCard={(card, cost) => {
            playSound("cursorAlt");
            setCardInspection({ card, cost });
          }}
          onDragStart={(index) => {
            const cardId = you?.hand[index];
            const card = cardId && cards.find((item) => item.id === cardId);
            const mode = card ? getCardTargetMode(card) : "none";
            setDraggedTargetMode(mode);
            setDraggedTargetTeam(card ? getCardTargetTeam(card) : undefined);
            setIsDragging(true);
            if (mode === "self") setDragTargetKey(active?.key);
            else if (mode === "target") highlightDropTarget(targetKey ?? "");
            else setDragTargetKey(undefined);
          }}
          onDragEnd={() => {
            setIsDragging(false);
            setDragTargetKey(undefined);
            setDraggedTargetMode(undefined);
            setDraggedTargetTeam(undefined);
          }}
          onMulligan={onMulligan}
          onToggleMulligan={onToggleMulligan}
          onCancelMulligan={onCancelMulligan}
        />
      </div>
      {pendingPlay && pendingCard && (
        <div
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setPendingPlay(undefined);
          }}
          className="fixed inset-0 z-[100] grid place-items-center bg-[#020806d9] p-4 backdrop-blur-sm"
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-card-title"
            className="w-full max-w-md rounded border border-[#d6bd77] bg-[linear-gradient(155deg,#f3eddb,#d9d3c3)] p-6 text-[#263d32] shadow-[0_18px_70px_#000c]"
          >
            <p className="text-[9px] font-bold tracking-[.18em] text-[#866d35]">
              CONFIRM CARD PLAY
            </p>
            <h2
              id="confirm-card-title"
              className="mt-2 font-serif text-3xl"
            >
              {pendingCard.name}
            </h2>
            <p className="mt-1 text-[10px] uppercase tracking-wider text-[#818579]">
              {pendingCard.classId
                ? classById(pendingCard.classId).name
                : pendingCard.kind}
            </p>
            <p className="mt-4 border-y border-[#263d3230] py-3 text-sm leading-relaxed text-[#555e53]">
              {pendingCard.description}
            </p>
            <dl className="mt-4 grid grid-cols-2 gap-3 text-xs">
              <div className="rounded border border-[#263d3225] bg-white/25 p-3">
                <dt className="text-[8px] uppercase tracking-widest text-[#818579]">
                  Cost
                </dt>
                <dd className="mt-1 font-bold">
                  {active && match
                    ? getCardCost(match, "you", pendingCard, active, classes)
                    : pendingCard.cost}{" "}
                  orbs
                </dd>
              </div>
              <div className="rounded border border-[#263d3225] bg-white/25 p-3">
                <dt className="text-[8px] uppercase tracking-widest text-[#818579]">
                  Target
                </dt>
                <dd className="mt-1 font-bold">
                  {targetSummary}
                </dd>
              </div>
            </dl>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                  onClick={() => {
                    playSound("cancel");
                    setPendingPlay(undefined);
                  }}
                className="rounded border border-[#263d3255] px-4 py-2 text-xs font-bold tracking-wider"
              >
                CANCEL
              </button>
              <button
                type="button"
                onClick={() => {
                  playSound("confirm");
                  onPlayCard(pendingPlay.index, pendingPlay.targetKey);
                  setPendingPlay(undefined);
                }}
                className="rounded border border-[#806b36] bg-[#31513e] px-5 py-2 text-xs font-bold tracking-wider text-[#f1dfaa] hover:bg-[#41674c]"
              >
                CONFIRM PLAY
              </button>
            </div>
          </section>
        </div>
      )}
      {match?.recoveryOptions?.side === "you" && (
        <div className="fixed inset-0 z-[110] grid place-items-center bg-[#020806df] p-4 backdrop-blur-sm">
          <section role="dialog" aria-modal="true" aria-labelledby="recovery-title" className="w-full max-w-2xl border border-[#d6bd77] bg-[linear-gradient(155deg,#f3eddb,#d9d3c3)] p-6 text-[#263d32] shadow-[0_18px_70px_#000c]">
            <p className="text-[9px] font-bold tracking-[.18em] text-[#866d35]">DISCARD RECOVERY</p>
            <h2 id="recovery-title" className="mt-2 font-serif text-3xl">Choose a card to keep</h2>
            <div className="mt-5 grid grid-cols-3 gap-3">
              {match.recoveryOptions.cardIds.map((cardId, index) => {
                const card = cards.find((item) => item.id === cardId);
                if (!card) return null;
                return (
                  <button key={`${cardId}-${index}`} type="button" onClick={() => onChooseRecovery(cardId)} className="min-h-28 border border-[#263d3255] bg-white/35 p-4 text-left transition hover:border-[#806b36] hover:bg-white/70">
                    <span className="text-[8px] font-bold uppercase tracking-[.15em] text-[#866d35]">{card.kind}</span>
                    <b className="mt-2 block font-serif text-xl">{card.name}</b>
                    <span className="mt-2 block text-xs leading-relaxed text-[#555e53]">{card.description}</span>
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      )}
      {cardInspection && (
        <div
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              playSound("cancelAlt");
              setCardInspection(undefined);
            }
          }}
          className="fixed inset-0 z-[90] grid place-items-center bg-[#020806e8] p-4 backdrop-blur-md"
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="card-inspection-title"
            className="flex max-h-[90dvh] w-full max-w-4xl flex-row overflow-hidden rounded border border-[#d6bd7790] bg-[#10251f] text-[#eee9dc] shadow-[0_24px_90px_#000e]"
          >
            <div
              style={{
                "--accent": cardInspection.card.classId
                  ? classById(cardInspection.card.classId).accent
                  : "#c7a86c",
                backgroundImage:
                  "radial-gradient(ellipse at 50% 35%, #c3b48155, transparent 48%), linear-gradient(155deg, #294b3b, #142b24)",
                backgroundSize: "cover",
                backgroundPosition: "center 25%",
              } as React.CSSProperties}
              className="relative flex min-h-[560px] w-[40%] shrink-0 flex-col justify-between overflow-hidden border-r border-[#d6bd7750] p-5"
            >
              <span className="pointer-events-none absolute inset-3 rounded-sm border border-white/20 shadow-[inset_0_0_35px_#0008]" />
              <div className="relative flex items-start justify-between gap-3">
                <span className="rounded border border-white/25 bg-[#08130fcc] px-3 py-2 text-[9px] font-bold uppercase tracking-[.16em] text-[#f1dfaa]">
                  {cardInspection.card.classId
                    ? classById(cardInspection.card.classId).name
                    : cardInspection.card.kind}
                </span>
                <span className="grid size-12 place-items-center rounded-full border border-[#e5d39a] bg-[#10251fe8] font-serif text-sm font-bold text-[#f1dfaa] shadow-lg">
                  ◉ {cardInspection.cost}
                </span>
              </div>
              <span className="absolute inset-0 grid place-items-center font-serif text-8xl text-(--accent) opacity-75 drop-shadow-[0_8px_18px_#000b]">
                {cardInspection.card.classId
                  ? classById(cardInspection.card.classId).emblem
                  : cardInspection.card.kind === "equipment"
                    ? "⬡"
                    : "✦"}
              </span>
              <div className="relative">
                <p className="text-[9px] font-bold uppercase tracking-[.2em] text-[#e2d09a]">
                  {cardInspection.card.kind} card
                </p>
                <h2
                  id="card-inspection-title"
                  className="mt-2 font-serif text-4xl text-white drop-shadow-[0_3px_8px_#000]"
                >
                  {cardInspection.card.name}
                </h2>
                <p className="mt-2 text-xs font-bold uppercase tracking-wider text-[#e6d9b2]">
                  {cardInspection.card.classId
                    ? classById(cardInspection.card.classId).title
                    : cardInspection.card.effect.replaceAll("-", " ")}
                </p>
              </div>
            </div>
            <div className="flex min-h-0 flex-1 flex-col overflow-y-auto p-8">
              <header className="flex items-start justify-between gap-4 border-b border-white/15 pb-4">
                <div>
                  <p className="text-[9px] font-bold uppercase tracking-[.2em] text-[#d3bd7a]">
                    CARD INSPECTION
                  </p>
                  <h3 className="mt-1 font-serif text-2xl">Effect details</h3>
                </div>
                <button
                  type="button"
                  aria-label="Close card details"
                  onClick={() => {
                    playSound("cancelAlt");
                    setCardInspection(undefined);
                  }}
                  className="grid size-9 shrink-0 place-items-center rounded-full border border-white/20 text-lg text-[#e7d8a8] hover:bg-white/10"
                >
                  ×
                </button>
              </header>
              <dl className="mt-5 grid grid-cols-2 gap-3 text-xs">
                {[
                  ["Cost", `${cardInspection.cost} orbs`],
                  ["Type", cardInspection.card.kind],
                  ["Effect", cardInspection.card.effect.replaceAll("-", " ")],
                  ["Targeting", getCardTargetMode(cardInspection.card)],
                ].map(([label, value]) => (
                  <div
                    key={label}
                    className="rounded border border-[#d6bd7730] bg-[#ffffff08] p-3"
                  >
                    <dt className="text-[8px] font-bold uppercase tracking-[.16em] text-[#c7a86c]">
                      {label}
                    </dt>
                    <dd className="mt-1 font-semibold capitalize text-[#f0ead8]">
                      {value}
                    </dd>
                  </div>
                ))}
              </dl>
              <section className="mt-6 border-t border-white/15 pt-5">
                <h3 className="font-serif text-lg text-[#f1dfaa]">
                  Rules text
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#d0d5c9]">
                  {cardInspection.card.description}
                </p>
              </section>
              <p className="mt-auto border-t border-white/15 pt-5 text-[9px] font-bold uppercase tracking-[.16em] text-[#d3bd7a]">
                {getCardTargetMode(cardInspection.card) === "target"
                  ? cardHasSingleTargetDamage(cardInspection.card)
                    ? "Single-target damage always hits the Active character"
                    : "Drag onto a character to play"
                  : "Drag to the center to play"}
              </p>
            </div>
          </section>
        </div>
      )}
      {fighterInspection && inspectedFighterDefinition && (
        <div
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              playSound("cancelAlt");
              setFighterInspection(undefined);
            }
          }}
          className="fixed inset-0 z-[90] grid place-items-center bg-[#020806e8] p-4 backdrop-blur-md"
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="fighter-inspection-title"
            className="flex max-h-[90dvh] w-full max-w-4xl flex-row overflow-hidden rounded border border-[#d6bd7790] bg-[#10251f] text-[#eee9dc] shadow-[0_24px_90px_#000e]"
          >
            <div
              style={{
                "--accent": inspectedFighterDefinition.accent,
                backgroundImage: `linear-gradient(180deg, #10251f20 0%, #10251f35 42%, #10251ff2 100%), url("/images/classes/${inspectedFighterDefinition.name}.png")`,
                backgroundSize: "cover",
                backgroundPosition: "center 25%",
              } as React.CSSProperties}
              className="relative flex min-h-[560px] w-[40%] shrink-0 flex-col justify-between overflow-hidden border-r border-[#d6bd7750] p-5"
            >
              <span className="pointer-events-none absolute inset-3 rounded-sm border border-white/20 shadow-[inset_0_0_35px_#0008]" />
              <p className="relative text-[9px] font-bold uppercase tracking-[.2em] text-[#e2d09a]">
                {inspectedFighterDefinition.title}
              </p>
              <div className="relative mt-auto">
                <h2 className="font-serif text-4xl text-white drop-shadow-[0_3px_8px_#000]">
                  {inspectedFighterDefinition.name}
                </h2>
                <p className="mt-2 text-xs font-bold uppercase tracking-wider text-[#e6d9b2]">
                  Character card
                </p>
              </div>
            </div>
            <div className="flex min-h-0 flex-1 flex-col overflow-y-auto p-8">
              <header className="flex items-start justify-between gap-4 border-b border-white/15 pb-4">
                <div>
                  <p className="text-[9px] font-bold uppercase tracking-[.2em] text-[#d3bd7a]">
                    CHARACTER INSPECTION
                  </p>
                  <h2
                    id="fighter-inspection-title"
                    className="mt-1 font-serif text-2xl"
                  >
                    {inspectedFighterDefinition.name}
                  </h2>
                </div>
                <button
                  type="button"
                  aria-label="Close character details"
                  onClick={() => {
                    playSound("cancelAlt");
                    setFighterInspection(undefined);
                  }}
                  className="grid size-9 shrink-0 place-items-center rounded-full border border-white/20 text-lg text-[#e7d8a8] hover:bg-white/10"
                >
                  ×
                </button>
              </header>
              <dl className="mt-5 grid grid-cols-4 gap-3 text-xs">
                {[
                  ["Health", `${fighterInspection.hp} HP`],
                  ["Orbs", `${fighterInspection.orbs}`],
                  ["Shield", `${fighterInspection.shield}`],
                  ["Conjure", `${fighterInspection.pips}/${inspectedFighterDefinition.conjureCost}`],
                ].map(([label, value]) => (
                  <div
                    key={label}
                    className="rounded border border-[#d6bd7730] bg-[#ffffff08] p-3"
                  >
                    <dt className="text-[8px] font-bold uppercase tracking-[.16em] text-[#c7a86c]">
                      {label}
                    </dt>
                    <dd className="mt-1 font-semibold text-[#f0ead8]">
                      {value}
                    </dd>
                  </div>
                ))}
              </dl>
              <section className="mt-6 border-t border-white/15 pt-5">
                <h3 className="font-serif text-lg text-[#f1dfaa]">Passive</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#d0d5c9]">
                  {inspectedFighterDefinition.passive}
                </p>
              </section>
              {fighterInspection.equipment && (
                <section className="mt-5 border-t border-white/15 pt-5">
                  <h3 className="font-serif text-lg text-[#f1dfaa]">
                    Equipment · {EQUIPMENT[fighterInspection.equipment].name}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#d0d5c9]">
                    {EQUIPMENT[fighterInspection.equipment].description}
                  </p>
                </section>
              )}
              <section className="mt-5 grid grid-cols-2 gap-3 border-t border-white/15 pt-5">
                <div className="rounded border border-[#d6bd7730] bg-[#ffffff08] p-4">
                  <h3 className="font-serif text-base text-[#f1dfaa]">
                    {inspectedFighterDefinition.signature}
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-[#d0d5c9]">
                    Signature · {inspectedFighterDefinition.signatureCost} orbs ·{" "}
                    {inspectedFighterDefinition.signatureEffect.replaceAll("-", " ")}{" "}
                    ({inspectedFighterDefinition.signatureValues.amount})
                  </p>
                </div>
                <div className="rounded border border-[#d6bd7730] bg-[#ffffff08] p-4">
                  <h3 className="font-serif text-base text-[#f1dfaa]">
                    {inspectedFighterDefinition.conjure}
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-[#d0d5c9]">
                    Conjure · {inspectedFighterDefinition.conjureCost} pips ·{" "}
                    {inspectedFighterDefinition.conjureEffect.replaceAll("-", " ")}{" "}
                    ({inspectedFighterDefinition.conjureValues.amount})
                  </p>
                </div>
              </section>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}

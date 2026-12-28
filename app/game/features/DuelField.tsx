import {
  ActionRail,
  BattleMessage,
  CardHand,
  CharacterCard,
  EndTurnControl,
  FieldPile,
  type ActionItem,
} from "../components";
import { classById } from "../registry";
import type {
  CardDefinition,
  ClassDefinition,
  ClassId,
  GameRules,
} from "../types";
import type {
  Fighter,
  MatchState,
  MoveAnimation,
  SideId,
} from "../session-types";
import { DuelToolbar } from "../components/DuelToolbar";

type DuelFieldProps = {
  match: MatchState | null;
  youTeam: ClassId[];
  enemyTeam: ClassId[];
  classes: ClassDefinition[];
  cards: CardDefinition[];
  rules: GameRules;
  deck: string[];
  active?: Fighter;
  selectedEnemy?: Fighter;
  targetKey?: string;
  motion: MoveAnimation | null;
  messageVisible: boolean;
  mulliganMode: boolean;
  mulliganSelection: number[];
  actions: ActionItem[];
  message: string;
  onBegin: () => void;
  onEnd: () => void;
  onTarget: (key: string) => void;
  onPlayCard: (index: number) => void;
  onToggleMulligan: () => void;
  onMulligan: () => void;
  onCancelMulligan: () => void;
  onMatchups: () => void;
  onTuning: () => void;
};

function FighterRow({
  fighters,
  side,
  activeKey,
  targetKey,
  motion,
  classes,
  onTarget,
}: {
  fighters: Fighter[];
  side: SideId;
  activeKey: string;
  targetKey?: string;
  motion: MoveAnimation | null;
  classes: ClassDefinition[];
  onTarget: (key: string) => void;
}) {
  return (
    <div
      className={`flex w-full items-start justify-center gap-6 ${side === "enemy" ? "pt-1" : "items-end"}`}
    >
      {fighters.map((fighter) => (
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
          onSelect={() => onTarget(fighter.key)}
        />
      ))}
    </div>
  );
}

function SetupRow({ team, side }: { team: ClassId[]; side: SideId }) {
  return (
    <div
      className={`flex w-full items-start justify-center gap-6 ${side === "enemy" ? "pt-1" : "items-end"}`}
    >
      {team.map((id) => (
        <div
          key={id}
          style={{ "--accent": classById(id).accent } as React.CSSProperties}
          className="relative flex aspect-[.64] w-40 shrink-0 flex-col items-center justify-center rounded-md border border-[color-mix(in_srgb,var(--accent)_50%,#263c31)] bg-[linear-gradient(160deg,#294b3b,#142b24)] text-(--accent) shadow-[0_8px_20px_#06140f70]"
        >
          <span className="font-serif text-7xl">{classById(id).emblem}</span>
          <b className="absolute bottom-8 font-serif text-sm text-[#eee9dc]">
            {classById(id).name}
          </b>
        </div>
      ))}
    </div>
  );
}

export function DuelField(props: DuelFieldProps) {
  const {
    match,
    youTeam,
    enemyTeam,
    classes,
    cards,
    rules,
    deck,
    active,
    selectedEnemy,
    targetKey,
    motion,
    messageVisible,
    mulliganMode,
    mulliganSelection,
    actions,
    message,
    onBegin,
    onEnd,
    onTarget,
    onPlayCard,
    onToggleMulligan,
    onMulligan,
    onCancelMulligan,
    onMatchups,
    onTuning,
  } = props;
  const you = match?.sides.you;
  const enemy = match?.sides.enemy;
  return (
    <main className="relative grid h-dvh min-h-175 min-w-275 grid-rows-[44px_minmax(0,1fr)_138px] overflow-hidden bg-[#102721] text-[#eee9dc] bg-[radial-gradient(ellipse_at_50%_46%,#65895d33,transparent_50%),repeating-linear-gradient(2deg,transparent_0_27px,#ffffff03_28px,transparent_29px_55px)]">
      <DuelToolbar onMatchups={onMatchups} onTuning={onTuning} />
      <div className="relative grid min-h-0 grid-rows-[minmax(0,1fr)_64px_minmax(0,1fr)] px-6 pb-3 pt-2">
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
        <div
          className={`absolute inset-0 pointer-events-none transition-opacity ${motion ? "opacity-0" : "opacity-100"}`}
        >
          <div className="absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-1 font-serif text-[clamp(34px,4vw,62px)] leading-none text-[#e2d4a9] drop-shadow-[0_2px_12px_#0009]">
            <span>
              {match?.log[0]?.match(/(\d+)\s+damage/i)?.[1]
                ? `−${match.log[0].match(/(\d+)\s+damage/i)?.[1]}`
                : ""}
            </span>
            <small className="font-sans text-[9px] tracking-[.18em]">
              {match?.log[0]?.match(/\d+\s+damage/i) ? "DAMAGE" : ""}
            </small>
          </div>
        </div>
        {match && enemy ? (
          <FighterRow
            fighters={enemy.fighters}
            side="enemy"
            activeKey={enemy.activeKey}
            targetKey={selectedEnemy?.key}
            motion={motion}
            classes={classes}
            onTarget={onTarget}
          />
        ) : (
          <SetupRow team={enemyTeam} side="enemy" />
        )}
        <div aria-hidden="true" className="min-h-0" />
        {match && you ? (
          <FighterRow
            fighters={you.fighters}
            side="you"
            activeKey={you.activeKey}
            targetKey={targetKey}
            motion={motion}
            classes={classes}
            onTarget={onTarget}
          />
        ) : (
          <SetupRow team={youTeam} side="you" />
        )}
        <BattleMessage
          text={motion?.label ?? message}
          visible={!match || messageVisible}
          action={
            !match ? { label: "BEGIN DUEL ↗", onUse: onBegin } : undefined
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
          onMulligan={onMulligan}
          onToggleMulligan={onToggleMulligan}
          onCancelMulligan={onCancelMulligan}
        />
      </div>
    </main>
  );
}

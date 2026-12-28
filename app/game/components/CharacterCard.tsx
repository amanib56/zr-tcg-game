import type { ClassDefinition } from "../types";
import type { CombatEvent, Fighter, SideId } from "../session-types";
import { EQUIPMENT } from "../registry";

type CharacterCardProps = {
  fighter: Fighter;
  side: SideId;
  active: boolean;
  selected: boolean;
  moving: boolean;
  targeting: boolean;
  definition: ClassDefinition;
  combatEvent?: CombatEvent;
  actionAnimation?: "attack" | "conjure" | "summon";
  dragTarget?: boolean;
  onSelect: () => void;
  onInspect: () => void;
  onDragTarget?: (key: string) => void;
  onDropCard?: (index: number, targetKey: string) => void;
};

export function CharacterCard({
  fighter,
  side,
  active,
  selected,
  moving,
  targeting,
  definition,
  combatEvent,
  actionAnimation,
  dragTarget,
  onSelect,
  onInspect,
  onDragTarget,
  onDropCard,
}: CharacterCardProps) {
  return (
    <button
      type="button"
      data-character-card="true"
      aria-label={`${definition.name}, ${fighter.hp} HP${active ? ", active" : ""}. Double click to inspect.`}
      disabled={moving}
      onClick={onSelect}
      onDoubleClick={onInspect}
      onDragOver={(event) => {
        if (!onDragTarget || !onDropCard) return;
        event.preventDefault();
        event.stopPropagation();
        event.dataTransfer.dropEffect = "move";
        onDragTarget(fighter.key);
      }}
      onDrop={(event) => {
        if (!onDropCard) return;
        event.preventDefault();
        event.stopPropagation();
        const index = Number(event.dataTransfer.getData("text/plain"));
        if (Number.isInteger(index) && index >= 0)
          onDropCard(index, fighter.key);
      }}
      style={{
        "--accent": definition.accent,
        backgroundImage: `linear-gradient(180deg, #10251f24 0%, #10251f55 48%, #10251ff2 100%), url("/images/classes/${definition.name}.png")`,
        backgroundSize: "cover",
        backgroundPosition: "center 25%",
      } as React.CSSProperties}
      className={`relative flex aspect-[.64] w-40 shrink-0 flex-col overflow-visible rounded-md border border-[color-mix(in_srgb,var(--accent)_50%,#263c31)] bg-[linear-gradient(160deg,#294b3b,#142b24)] p-2 text-left text-[#eee9dc] shadow-[0_8px_20px_#06140f70] transition-transform duration-300 ${active ? `active-fighter-glow outline outline-2 outline-offset-2 ${side === "you" ? "-translate-y-4" : "translate-y-4"}` : ""} ${moving ? side === "you" ? "-translate-y-12 scale-105" : "translate-y-12 scale-105" : ""} ${selected ? "ring-2 ring-[#e4d398]" : ""} ${dragTarget ? "z-20 scale-105 ring-4 ring-[#f0d275] shadow-[0_0_30px_#f0d27599]" : ""} ${targeting ? "animate-pulse" : ""} ${fighter.ko ? "grayscale opacity-40 -rotate-2" : ""}`}
    >
      {actionAnimation && (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 z-10 rounded-md ${actionAnimation === "attack" ? "animate-attack-flash" : actionAnimation === "conjure" ? "animate-conjure-flash" : "animate-orb-flash"}`}
        />
      )}
      {combatEvent?.kind === "damage" && (
        <span
          key={`impact-${combatEvent.id}`}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 rounded-md animate-hit-flash"
        />
      )}
      {combatEvent && (
        <span
          key={combatEvent.id}
          aria-label={
            combatEvent.kind === "damage"
              ? `${combatEvent.amount} damage`
              : `${combatEvent.amount} HP healed`
          }
          className={`pointer-events-none absolute left-1/2 top-1/2 z-30 grid min-h-20 min-w-20 place-items-center rounded-full border-2 px-5 py-3 font-serif text-4xl font-black shadow-[0_4px_24px_#000c] animate-combat-pop ${combatEvent.kind === "damage" ? "border-[#ffd4be] bg-[#6f302cee] text-[#fff0df]" : "border-[#b6f0c7] bg-[#14553cee] text-[#e2ffe9]"}`}
        >
          {combatEvent.kind === "damage" ? "−" : "+"}
          {combatEvent.amount}
        </span>
      )}
      <div className="relative -mx-1 mb-1 flex min-h-0 flex-1 items-center justify-center overflow-visible border-b border-white/10 bg-[radial-gradient(ellipse_at_50%_46%,color-mix(in_srgb,var(--accent)_20%,transparent),transparent_68%)] text-(--accent)">
        <span className="font-serif text-[72px] leading-none drop-shadow-[0_4px_14px_color-mix(in_srgb,var(--accent)_45%,transparent)]">{definition.emblem}</span>
        <span className="absolute left-1 top-1 font-serif text-[9px] text-white/60">{side === "you" ? "I" : "II"}</span>
        <span className="absolute -right-2 -top-2 z-10 flex aspect-square w-14.5 flex-col items-center justify-center rounded-full border border-white/40 bg-[#b6bbb3] text-center text-[#263832] shadow-md">
          <small className="text-[6px] leading-[1.05]">CURRENT<br/>HP</small><b className="font-serif text-sm">{fighter.hp}</b>
        </span>
        <span
          className={`character-orbs absolute right-1 top-15.5 z-10 flex flex-col gap-1.5 ${actionAnimation === "summon" ? "orb-summon-burst" : ""}`}
          title={`${fighter.orbs} orbs`}
        >
          {Array.from({ length: 3 }, (_, index) => {
            const filled = index < fighter.orbs;
            return (
              <i
                key={index}
                className={`orb-icon block aspect-square w-5.25 rounded-full border ${filled ? "orb-icon-filled border-[#eab5aa] bg-[#d99794] shadow-[inset_0_0_0_2px_#ffe6dc40]" : "border-[#de9e99aa] bg-transparent"} ${actionAnimation === "summon" && index === fighter.orbs - 1 ? "orb-icon-arriving" : ""}`}
              />
            );
          })}
        </span>
        {fighter.equipment && <span className="absolute bottom-1 left-1 text-[11px] text-[#e5c779]" title={EQUIPMENT[fighter.equipment].name}>⬡</span>}
      </div>
      <div className="relative flex h-12 items-end justify-center">
        <span className="absolute -bottom-2 left-1/2 flex aspect-square w-13.5 -translate-x-1/2 flex-col items-center justify-center rounded-full border border-[#e3dfca6b] bg-[#adb5aa] text-center text-[#233832] shadow-md">
          <small className="text-[6px] leading-none">CONJURE<br/>GAUGE</small>
          <span className="mt-1 flex gap-1">{Array.from({ length: Math.min(3, definition.conjureCost) }, (_, index) => <i key={index} className={`block aspect-square w-2 rounded-full border border-[#66776a] ${index < fighter.pips ? "bg-[#e3cb87]" : "bg-transparent"}`} />)}</span>
        </span>
        {fighter.shield > 0 && (
          <span
            className="absolute bottom-0 right-0 flex min-h-6 min-w-6 items-center justify-center gap-0.5 rounded-full border border-[#d6c27b80] bg-[#263c31] px-1 text-[9px] text-[#e5c779]"
            title={`Shield: ${fighter.shield} point${fighter.shield === 1 ? "" : "s"}`}
            aria-label={`${fighter.shield} shield point${fighter.shield === 1 ? "" : "s"}`}
          >
            ⬡ {fighter.shield}
          </span>
        )}
        {fighter.ko && <strong className="absolute bottom-0 left-0 text-[9px] tracking-widest text-[#f0c286]">K.O.</strong>}
      </div>
    </button>
  );
}

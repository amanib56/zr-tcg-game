import type { ClassDefinition } from "../types";
import type { Fighter, SideId } from "../session-types";

type CharacterCardProps = {
  fighter: Fighter;
  side: SideId;
  active: boolean;
  selected: boolean;
  moving: boolean;
  targeting: boolean;
  definition: ClassDefinition;
  onSelect: () => void;
};

export function CharacterCard({ fighter, side, active, selected, moving, targeting, definition, onSelect }: CharacterCardProps) {
  return (
    <button
      type="button"
      aria-label={`${definition.name}, ${fighter.hp} HP${active ? ", active" : ""}`}
      disabled={fighter.ko || moving}
      onClick={onSelect}
      style={{ "--accent": definition.accent } as React.CSSProperties}
      className={`relative flex aspect-[.64] w-40 shrink-0 flex-col overflow-visible rounded-md border border-[color-mix(in_srgb,var(--accent)_50%,#263c31)] bg-[linear-gradient(160deg,#294b3b,#142b24)] p-2 text-left text-[#eee9dc] shadow-[0_8px_20px_#06140f70] transition-transform duration-300 ${active ? side === "you" ? "-translate-y-4" : "translate-y-4" : ""} ${moving ? side === "you" ? "-translate-y-12 scale-105" : "translate-y-12 scale-105" : ""} ${selected ? "ring-2 ring-[#e4d398]" : ""} ${targeting ? "animate-pulse" : ""} ${fighter.ko ? "grayscale opacity-40 -rotate-2" : ""}`}
    >
      <div className="relative -mx-1 mb-1 flex min-h-0 flex-1 items-center justify-center overflow-visible border-b border-white/10 bg-[radial-gradient(ellipse_at_50%_46%,color-mix(in_srgb,var(--accent)_20%,transparent),transparent_68%)] text-(--accent)">
        <span className="font-serif text-[72px] leading-none drop-shadow-[0_4px_14px_color-mix(in_srgb,var(--accent)_45%,transparent)]">{definition.emblem}</span>
        <span className="absolute left-1 top-1 font-serif text-[9px] text-white/60">{side === "you" ? "I" : "II"}</span>
        <span className="absolute -right-2 -top-2 z-10 flex aspect-square w-14.5 flex-col items-center justify-center rounded-full border border-white/40 bg-[#b6bbb3] text-center text-[#263832] shadow-md">
          <small className="text-[6px] leading-[1.05]">CURRENT<br/>HP</small><b className="font-serif text-sm">{fighter.hp}</b>
        </span>
        <span className="absolute right-1 top-15.5 z-10 flex flex-col gap-1.5" title={`${fighter.orbs} orbs`}>
          {Array.from({ length: 3 }, (_, index) => <i key={index} className={`block aspect-square w-5.25 rounded-full border ${index < fighter.orbs ? "border-[#eab5aa] bg-[#d99794] shadow-[inset_0_0_0_2px_#ffe6dc40]" : "border-[#de9e99aa] bg-transparent"}`} />)}
        </span>
        {fighter.equipment && <span className="absolute bottom-1 left-1 text-[11px] text-[#e5c779]" title={fighter.equipment}>⬡</span>}
      </div>
      <div className="relative flex h-12 items-end justify-center">
        <span className="absolute -bottom-2 left-1/2 flex aspect-square w-13.5 -translate-x-1/2 flex-col items-center justify-center rounded-full border border-[#e3dfca6b] bg-[#adb5aa] text-center text-[#233832] shadow-md">
          <small className="text-[6px] leading-none">CONJURE<br/>GAUGE</small>
          <span className="mt-1 flex gap-1">{Array.from({ length: Math.min(3, definition.conjureCost) }, (_, index) => <i key={index} className={`block aspect-square w-2 rounded-full border border-[#66776a] ${index < fighter.pips ? "bg-[#e3cb87]" : "bg-transparent"}`} />)}</span>
        </span>
        <span className="absolute bottom-0 right-0 grid aspect-square w-6 place-items-center rounded-full border border-[#28392f59] text-[10px] text-[#44594c]" title={`Shield ${fighter.shield}`}>⬡</span>
        {fighter.ko && <strong className="absolute bottom-0 left-0 text-[9px] tracking-widest text-[#f0c286]">K.O.</strong>}
      </div>
    </button>
  );
}

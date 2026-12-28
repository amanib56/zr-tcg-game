import { cardById, classById } from "../registry";
import type { CardDefinition, ClassDefinition } from "../types";
import type { Fighter, MatchState } from "../session-types";

type CardHandProps = {
  hand: string[];
  cards: CardDefinition[];
  classes: ClassDefinition[];
  active?: Fighter;
  match: MatchState | null;
  selected: number[];
  mulliganMode: boolean;
  onPlay: (index: number) => void;
  onMulligan: () => void;
  onToggleMulligan: () => void;
  onCancelMulligan: () => void;
};

const fan = ["translate-y-3 -rotate-6", "translate-y-1 rotate-[-3deg]", "rotate-0", "translate-y-1 rotate-[3deg]", "translate-y-3 rotate-6"];

export function CardHand({ hand, cards, classes, active, match, selected, mulliganMode, onPlay, onMulligan, onToggleMulligan, onCancelMulligan }: CardHandProps) {
  const cardIds = hand;
  return (
    <section aria-label="Your hand" className="flex min-w-0 flex-col items-center justify-end">
      <header className="relative z-10 flex min-h-6 w-[min(48vw,720px)] items-center justify-between text-[9px] font-bold tracking-[.14em] text-[#aeb8a7]">
        <span>HAND <b className="ml-1 text-[#e1ca87]">{hand.length}</b></span>
        {match && !match.mulliganUsed && !match.hasActed && <span className="flex gap-2">
          <button type="button" onClick={mulliganMode ? onMulligan : onToggleMulligan} disabled={mulliganMode && selected.length === 0} className="rounded border border-[#cfc2954d] bg-[#1d3b31] px-2 py-1 text-[8px] tracking-wider text-[#d5cba9] disabled:opacity-40">{mulliganMode ? `REDRAW ${selected.length}` : "MULLIGAN"}</button>
          {mulliganMode && <button type="button" onClick={onCancelMulligan} className="rounded border border-[#cfc2954d] px-2 py-1 text-[8px] text-[#d5cba9]">CANCEL</button>}
        </span>}
      </header>
      <div className="flex w-[min(48vw,720px)] items-start justify-center overflow-visible px-5 pb-2">
        {cardIds.map((id, index) => {
          const card = cards.find((item) => item.id === id) ?? cardById(id);
          const classTax = active?.classId === "savant" && card.kind === "ability" && card.classId !== active.classId ? classes.find((item) => item.id === "savant")?.passiveValues.amount ?? 1 : 0;
          const cost = Math.max(0, card.cost + (match?.costTax.you && card.kind === "ability" ? 1 : 0) + classTax);
          const playable = Boolean(match && match.turn === "you" && !active?.ko && active && active.orbs >= cost && (card.kind !== "ability" || card.classId === active.classId || active.classId === "savant"));
          const isSelected = selected.includes(index);
          return (
            <button key={`${id}-${index}`} type="button" disabled={!match || (mulliganMode ? false : !playable)} onClick={() => onPlay(index)} className={`relative z-0 -ml-3 flex h-[clamp(138px,18vh,164px)] w-[clamp(100px,8vw,118px)] shrink-0 flex-col overflow-hidden rounded-sm border border-[#d5cdb46e] border-t-2 border-t-[#98ae9d] bg-[linear-gradient(155deg,#f3eddb,#d9d3c3)] p-2 text-left text-[#263d32] shadow-[0_3px_8px_#0004] transition duration-200 first:ml-0 hover:z-20 hover:-translate-y-2 hover:rotate-0 disabled:cursor-not-allowed disabled:opacity-90 ${card.kind === "equipment" ? "border-t-[#d0ab5f]" : ""} ${fan[index] ?? "translate-y-4 rotate-6"} ${isSelected ? "z-10 -translate-y-3 rotate-0 ring-2 ring-[#f0d275]" : ""}`}>
              <span className="absolute left-1/2 top-2 grid size-9 -translate-x-1/2 place-items-center rounded-full border border-[#bca56e] bg-[#e6dec6] text-[15px] text-[#68572f]">◉ {cost}</span>
              <span className="mt-11 text-[8px] uppercase tracking-widest text-[#818579]">{card.kind === "ability" ? classById(card.classId!).name : card.kind}</span>
              <strong className="mt-1 font-serif text-[13px] font-medium">{card.name}</strong>
              <small className="mt-1 line-clamp-4 text-[8px] leading-snug text-[#555e53]">{card.description}</small>
            </button>
          );
        })}
      </div>
    </section>
  );
}

type FieldPileProps = { label: string; count: number; position: string; side: "you" | "enemy" };

export function FieldPile({ label, count, position, side }: FieldPileProps) {
  return <div aria-label={`${side === "you" ? "Your" : "Enemy"} ${label.toLowerCase()}, ${count} cards`} className={`absolute z-10 flex h-[clamp(118px,24vh,200px)] w-[clamp(92px,10vw,138px)] select-none flex-col items-center justify-center gap-4 rounded-md border border-[#dccd9f70] bg-[repeating-linear-gradient(145deg,#d5c59714_0_2px,#0f261f_2px_8px)] text-[#e7dfc9] shadow-[0_4px_12px_#0004,inset_0_0_0_4px_#e0d2ac0d] ${position}`}><span className="text-[9px] tracking-[.15em] text-[#c3c4b1]">{label}</span><b className="font-serif text-2xl font-medium text-[#e4ce8d]">{count}</b></div>;
}

type EndTurnControlProps = { disabled: boolean; onEnd: () => void };

export function EndTurnControl({ disabled, onEnd }: EndTurnControlProps) {
  return <button type="button" onClick={onEnd} disabled={disabled} title="End turn" aria-label="End turn" className="absolute left-6 top-1/2 z-20 grid size-14 -translate-y-1/2 place-items-center rounded-full border border-[#e5d4a47d] bg-[radial-gradient(circle_at_50%_34%,#446b51,#1d3b31_72%)] text-xl text-[#f1e5c4] shadow-[0_5px_16px_#0005,inset_0_0_0_4px_#ebd9a712] transition hover:scale-105 hover:brightness-125 disabled:cursor-not-allowed disabled:opacity-40">⏎</button>;
}

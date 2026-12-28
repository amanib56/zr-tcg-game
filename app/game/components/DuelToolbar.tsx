type DuelToolbarProps = {
  onMenu: () => void;
  onMatchups: () => void;
  onTuning: () => void;
  enemyHandCount: number;
};

export function DuelToolbar({
  onMenu,
  onMatchups,
  onTuning,
  enemyHandCount,
}: DuelToolbarProps) {
  return (
    <header className="relative z-20 flex h-11 items-center justify-between px-6 text-[#e9e3d3]">
      <div className="flex items-center gap-3 text-[10px] font-bold tracking-[.12em]">
        <span className="grid size-7 rotate-45 place-items-center border border-[#9e8855] text-[#d6bb73]">
          <b className="-rotate-45 font-serif text-[9px]">ZR</b>
        </span>
        <span>
          ZR / TCG
          <small className="mt-0.5 block text-[7px] font-medium tracking-[.16em] text-[#849287]">
            PLAYTEST BUILD
          </small>
        </span>
      </div>
      <div className="absolute left-1/2 flex -translate-x-1/2 items-center gap-3">
        <span className="font-serif text-xl text-[#ede5d0]">ENEMY</span>
        <small className="text-[9px] text-[#a0ad9e]">AUTOMATON</small>
        <span
          aria-label={`Rival hand, ${enemyHandCount} cards`}
          title={`Rival hand · ${enemyHandCount} cards`}
          className="flex items-center gap-1 border-l border-white/15 pl-3"
        >
          <span className="flex -space-x-1">
            {Array.from({ length: Math.min(enemyHandCount, 5) }, (_, index) => (
              <i
                key={index}
                aria-hidden="true"
                className="h-4 w-3 rounded-sm border border-[#d6bd77] bg-[#264536]"
              />
            ))}
          </span>
          <small className="text-[8px] text-[#a0ad9e]">{enemyHandCount}</small>
        </span>
      </div>
      <div className="flex gap-2">
        <button
          type="button"
          title="Main menu"
          aria-label="Main menu"
          onClick={onMenu}
          className="grid size-8 place-items-center rounded border border-white/15 bg-white/5 text-[#d6c27b] hover:bg-white/10"
        >
          ⌂
        </button>
        <button
          type="button"
          title="Run matchup tests"
          aria-label="Run matchup tests"
          onClick={onMatchups}
          className="grid size-8 place-items-center rounded border border-white/15 bg-white/5 text-[#d6c27b] hover:bg-white/10"
        >
          ⌁
        </button>
        <button
          type="button"
          title="Tune rules"
          aria-label="Tune rules"
          onClick={onTuning}
          className="grid size-8 place-items-center rounded border border-white/15 bg-white/5 text-[#d6c27b] hover:bg-white/10"
        >
          ⚙
        </button>
      </div>
    </header>
  );
}

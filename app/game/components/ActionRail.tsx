export type ActionItem = { id: string; label: string; detail: string; icon: string; disabled: boolean; onUse: () => void };

type ActionRailProps = { actions: ActionItem[] };

export function ActionRail({ actions }: ActionRailProps) {
  return (
    <div className="absolute right-[clamp(260px,22vw,320px)] top-1/2 z-20 flex -translate-y-1/2 flex-col gap-3">
      {actions.map((action) => (
        <button key={action.id} type="button" title={`${action.label} · ${action.detail}`} aria-label={`${action.label} · ${action.detail}`} disabled={action.disabled} onClick={action.onUse} className="grid size-12 place-items-center rounded-full border border-[#ddcd9f77] bg-[radial-gradient(circle_at_50%_30%,#385c47,#1a332b_75%)] text-xl text-[#e7cf86] shadow-[0_3px_9px_#0005,inset_0_0_0_3px_#e4d3a610] transition hover:border-[#e3c67b] hover:bg-[#3b634a] disabled:cursor-not-allowed disabled:opacity-40">
          {action.icon}
        </button>
      ))}
    </div>
  );
}

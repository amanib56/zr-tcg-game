export type ActionItem = {
  id: string;
  label: string;
  detail: string;
  icon: string;
  disabled: boolean;
  hidden?: boolean;
  name?: string;
  description?: string;
  cost?: string;
  onUse: () => void;
};

type ActionRailProps = { actions: ActionItem[] };

export function ActionRail({ actions }: ActionRailProps) {
  return (
    <div className="fixed bottom-3 right-4 z-40 flex flex-row items-end gap-2">
      {actions.filter((action) => !action.hidden).map((action) => (
        <div key={action.id} className="group relative">
          <div
            id={`action-info-${action.id}`}
            role="tooltip"
            className="pointer-events-none absolute bottom-full right-0 mb-2 w-56 translate-y-1 rounded border border-[#d6bd7755] bg-[#050908f2] p-3 text-left text-[#eee9dc] opacity-0 shadow-[0_8px_24px_#000b] transition duration-150 group-hover:translate-y-0 group-hover:opacity-100 group-focus-within:translate-y-0 group-focus-within:opacity-100"
          >
            <strong className="block font-serif text-sm text-[#f1dfaa]">
              {action.name ?? action.label}
            </strong>
            <p className="mt-1 text-[10px] leading-relaxed text-[#c2c9bd]">
              {action.description ?? action.detail}
            </p>
            <p className="mt-2 border-t border-white/10 pt-2 text-[9px] font-bold uppercase tracking-wider text-[#d6bd77]">
              {action.cost ?? action.detail}
            </p>
          </div>
          <button
            type="button"
            aria-label={action.name ?? action.label}
            aria-describedby={`action-info-${action.id}`}
            disabled={action.disabled}
            onClick={action.onUse}
            className="grid size-11 place-items-center rounded-full border border-[#ddcd9f77] bg-[radial-gradient(circle_at_50%_30%,#385c47,#1a332b_75%)] text-xl text-[#e7cf86] shadow-[0_3px_9px_#0005,inset_0_0_0_3px_#e4d3a610] transition hover:border-[#e3c67b] hover:bg-[#3b634a] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f0d275] disabled:cursor-not-allowed disabled:opacity-40"
          >
            {action.icon}
          </button>
        </div>
      ))}
    </div>
  );
}

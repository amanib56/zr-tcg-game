import Image from "next/image";

type MainMenuProps = {
  onSoloRun: () => void;
  soloRunReady: boolean;
  onVersus: () => void;
  onDeckBuilder: () => void;
  onSettings: () => void;
};

const menuItem = "group flex w-full items-center gap-4 border-b border-[#ffffff20] py-3.5 text-left transition hover:border-[#d6bd77]";

export function MainMenu({ onSoloRun, soloRunReady, onVersus, onDeckBuilder, onSettings }: MainMenuProps) {
  return (
    <main className="relative grid min-h-dvh grid-cols-[minmax(500px,1fr)_minmax(360px,0.82fr)] overflow-hidden bg-[#102721] text-[#eee9dc]">
      <section className="relative z-10 flex min-h-dvh flex-col justify-center px-[clamp(48px,8vw,128px)] py-10">
        <header className="mb-10 animate-[menu-rise_500ms_ease-out_both]">
          <p className="text-[10px] font-bold tracking-[.24em] text-[#d0b773]">ZR / TCG <span className="mx-2 text-[#71847a]">·</span> PLAYTEST STUDIO</p>
          <h1 className="mt-5 font-serif text-7xl leading-none">Enter the<br /><span className="text-[#d6bd77]">duel.</span></h1>
          <p className="mt-5 max-w-sm border-l border-[#d6bd77] pl-3 text-xs leading-relaxed text-[#aeb7a7]">Build a team. Read the field. Make every turn count.</p>
        </header>

        <nav aria-label="Main menu" className="max-w-lg">
          <button type="button" onClick={onSoloRun} className={`${menuItem} animate-[menu-rise_500ms_80ms_ease-out_both]`}>
            <span className="grid size-10 shrink-0 place-items-center border border-[#d6bd77] bg-[#d6bd77] text-lg text-[#172a24] transition group-hover:bg-[#e8d69e]">↗</span>
            <span className="min-w-0 flex-1">
              <b className="block font-serif text-xl text-[#f4eddb]">Solo Run</b>
              <small className="mt-1 block text-[10px] text-[#aeb7a7]">{soloRunReady ? "Quick battle with your current loadout" : "Adjust your deck size before battle"}</small>
            </span>
            <span className="text-lg text-[#d6bd77] transition-transform group-hover:translate-x-1">›</span>
          </button>
          <button type="button" onClick={onVersus} className={`${menuItem} animate-[menu-rise_500ms_140ms_ease-out_both]`}>
            <span className="grid size-10 shrink-0 place-items-center border border-[#ffffff30] text-sm font-bold text-[#d6bd77]">VS</span>
            <span className="min-w-0 flex-1">
              <b className="block font-serif text-xl text-[#f4eddb]">Versus</b>
              <small className="mt-1 block text-[10px] text-[#aeb7a7]">Configure teams and challenge the Automaton</small>
            </span>
            <span className="text-lg text-[#aeb7a7] transition-transform group-hover:translate-x-1">›</span>
          </button>
          <div className={`${menuItem} cursor-not-allowed opacity-45 animate-[menu-rise_500ms_200ms_ease-out_both]`} aria-disabled="true">
            <span className="grid size-10 shrink-0 place-items-center border border-[#ffffff30] text-lg text-[#aeb7a7]">⌁</span>
            <span className="min-w-0 flex-1">
              <b className="block font-serif text-xl text-[#f4eddb]">Play a Friend</b>
              <small className="mt-1 block text-[10px] text-[#aeb7a7]">Direct challenges are on the way</small>
            </span>
            <span className="border border-[#ffffff30] px-2 py-1 text-[8px] font-bold tracking-[.12em]">WIP</span>
          </div>
          <button type="button" onClick={onDeckBuilder} className={`${menuItem} animate-[menu-rise_500ms_260ms_ease-out_both]`}>
            <span className="grid size-10 shrink-0 place-items-center border border-[#ffffff30] text-lg text-[#d6bd77]">▤</span>
            <span className="min-w-0 flex-1"><b className="block font-serif text-xl text-[#f4eddb]">Deck Builder</b><small className="mt-1 block text-[10px] text-[#aeb7a7]">Tune your roster and card list</small></span>
            <span className="text-lg text-[#aeb7a7] transition-transform group-hover:translate-x-1">›</span>
          </button>
          <button type="button" onClick={onSettings} className={`${menuItem} animate-[menu-rise_500ms_320ms_ease-out_both]`}>
            <span className="grid size-10 shrink-0 place-items-center border border-[#ffffff30] text-lg text-[#d6bd77]">⚙</span>
            <span className="min-w-0 flex-1"><b className="block font-serif text-xl text-[#f4eddb]">Settings</b><small className="mt-1 block text-[10px] text-[#aeb7a7]">Adjust rules and card values</small></span>
            <span className="text-lg text-[#aeb7a7] transition-transform group-hover:translate-x-1">›</span>
          </button>
        </nav>

        <footer className="mt-9 flex items-center gap-2 text-[8px] font-bold tracking-[.16em] text-[#71847a]">
          <span className="size-1.5 rounded-full bg-[#81b08b] shadow-[0_0_8px_#81b08b]" />
          LOCAL PLAYTEST <span className="mx-1 text-[#43574d]">/</span> BUILD 01
        </footer>
      </section>

      <aside className="relative min-h-dvh overflow-hidden bg-[#c4c5c3]" aria-label="Savant character artwork">
        <div className="absolute inset-0 bg-[linear-gradient(90deg,#10272118,transparent_22%),linear-gradient(0deg,#10272145,transparent_38%)]" />
        <Image src="/images/classes/Savant.png" alt="Savant, the Star Reader" fill priority sizes="45vw" className="object-contain object-center" />
        <div className="absolute bottom-10 left-8 border-l-2 border-[#b3904e] pl-4 text-[#202a27]">
          <p className="text-[9px] font-bold tracking-[.2em]">FIELD NOTES · 01</p>
          <p className="mt-1 font-serif text-2xl">Savant</p>
          <p className="mt-1 text-[10px]">The Star Reader <span className="mx-1">·</span> CLASS / SAVANT</p>
        </div>
        <span className="absolute right-7 top-7 border border-[#202a2730] px-3 py-2 text-[8px] font-bold tracking-[.16em] text-[#202a27]">CLASS ARCHIVE / 05</span>
      </aside>

      <style jsx>{`
        @keyframes menu-rise {
          from { opacity: 0; transform: translateY(12px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @media (prefers-reduced-motion: reduce) {
          :global(*) { animation-duration: 0.01ms !important; }
        }
      `}</style>
    </main>
  );
}

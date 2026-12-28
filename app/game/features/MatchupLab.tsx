import { classById } from "../registry";
import type {
  ClassDefinition,
  ClassId,
  GameRules,
  CardDefinition,
} from "../types";
import type { MatchupSummary } from "../engine";
import { simulateMatchups } from "../engine";
import { Sigil } from "../components/Sigil";

type MatchupLabProps = {
  youTeam: ClassId[];
  enemyTeam: ClassId[];
  classes: ClassDefinition[];
  cards: CardDefinition[];
  rules: GameRules;
  runs: number;
  simulation: MatchupSummary | null;
  onRuns: (runs: number) => void;
  onSimulation: (result: MatchupSummary) => void;
  onEditDeck: () => void;
  onMenu: () => void;
};

export function MatchupLab({
  youTeam,
  enemyTeam,
  classes,
  cards,
  rules,
  runs,
  simulation,
  onRuns,
  onSimulation,
  onEditDeck,
  onMenu,
}: MatchupLabProps) {
  const run = () =>
    onSimulation(
      simulateMatchups(youTeam, enemyTeam, runs, rules, classes, cards),
    );
  return (
    <main className="mx-auto min-h-dvh max-w-340 px-8 py-8 text-[#e9e3d3]">
      <header className="mb-8 flex items-end justify-between border-b border-[#ffffff20] pb-5">
        <p className="mb-2 text-[10px] font-bold tracking-[.2em] text-[#c7a86c]">
          SIMULATION ENGINE
        </p>
        <h1 className="font-serif text-4xl">Matchup lab</h1>
        <p className="mt-2 text-sm text-[#aeb7a7]">
          Quick-play estimates for your current roster and tuned rules.
        </p>
        <button type="button" onClick={onMenu} className="rounded border border-[#ffffff30] px-4 py-2 text-xs tracking-widest hover:bg-white/10">
          MAIN MENU
        </button>
      </header>
      <section className="grid grid-cols-[1fr_64px_1fr] items-center gap-8 rounded border border-[#ffffff20] bg-[#152d26] px-8 py-7">
        <div>
          <p className="text-[9px] font-bold tracking-[.16em] text-[#c7a86c]">
            YOUR TEAM
          </p>
          <strong className="mt-2 block font-serif text-2xl">Playtester</strong>
          <div className="mt-4 flex gap-4">
            {youTeam.map((id) => (
              <span key={id} className="flex items-center gap-2 text-sm">
                <Sigil classId={id} size="small" />
                {classById(id).name}
              </span>
            ))}
          </div>
          <button
            className="mt-4 text-xs text-[#d3c181]"
            type="button"
            onClick={onEditDeck}
          >
            EDIT LINEUP ↗
          </button>
        </div>
        <span className="grid size-14 place-items-center rounded-full border border-[#d6c9a9] font-serif text-sm text-[#d3bf81]">
          VS
        </span>
        <div className="text-right">
          <p className="text-[9px] font-bold tracking-[.16em] text-[#c7a86c]">
            TRAINING PARTNER
          </p>
          <strong className="mt-2 block font-serif text-2xl">Automaton</strong>
          <div className="mt-4 flex justify-end gap-4">
            {enemyTeam.map((id) => (
              <span key={id} className="flex items-center gap-2 text-sm">
                <Sigil classId={id} size="small" />
                {classById(id).name}
              </span>
            ))}
          </div>
          <button
            className="mt-4 text-xs text-[#d3c181]"
            type="button"
            onClick={onEditDeck}
          >
            EDIT LINEUP ↗
          </button>
        </div>
      </section>
      <div className="my-6 flex items-center gap-4">
        <span className="text-[9px] font-bold tracking-widest text-[#aeb7a7]">
          GAMES TO SIMULATE
        </span>
        <div className="flex gap-1 rounded border border-[#ffffff20] p-1">
          {[25, 100, 500].map((count) => (
            <button
              key={count}
              type="button"
              onClick={() => onRuns(count)}
              className={`rounded px-3 py-1 text-xs ${runs === count ? "bg-[#e2e0d4] text-[#304339]" : "text-[#c5c9b9]"}`}
            >
              {count}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={run}
          className="ml-auto rounded border border-[#d6bd77] bg-[#31513e] px-5 py-3 text-xs font-bold tracking-widest text-[#f1dfaa]"
        >
          RUN {runs} GAMES ↗
        </button>
      </div>
      {simulation ? (
        <section className="rounded border border-[#ffffff20] bg-[#152d26] p-7">
          <p className="text-[9px] font-bold tracking-[.18em] text-[#c7a86c]">
            {simulation.games} GAMES
          </p>
          <h2 className="mt-2 font-serif text-3xl">
            {Math.round((simulation.youWins / simulation.games) * 100)}% player
            win rate
          </h2>
          <div className="mt-6 grid grid-cols-3 gap-6 border-t border-[#ffffff20] pt-5">
            {[
              [simulation.averageRounds, "AVG. ROUNDS"],
              [simulation.averageConjures, "CONJURES / GAME"],
              [simulation.draws, "DRAWS"],
            ].map(([value, label]) => (
              <div key={label}>
                <strong className="font-serif text-2xl">{value}</strong>
                <p className="mt-1 text-[9px] tracking-widest text-[#aeb7a7]">
                  {label}
                </p>
              </div>
            ))}
          </div>
          <p className="mt-5 text-xs text-[#aeb7a7]">
            Estimates use class HP, signatures, abilities and conjures. Validate
            in the full duel field.
          </p>
        </section>
      ) : (
        <section className="grid min-h-52 place-items-center rounded border border-dashed border-[#ffffff30] text-center">
          <div>
            <strong className="font-serif text-xl">
              Set the lineups against each other.
            </strong>
            <p className="mt-2 text-xs text-[#aeb7a7]">
              Run repeated games to compare win rates, game length and knockout
              patterns.
            </p>
          </div>
        </section>
      )}
    </main>
  );
}

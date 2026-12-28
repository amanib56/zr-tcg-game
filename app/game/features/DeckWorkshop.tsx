import { buildDeck } from "../engine";
import { classById } from "../registry";
import type {
  CardDefinition,
  ClassDefinition,
  ClassId,
  GameRules,
} from "../types";
import { Sigil } from "../components/Sigil";

type DeckWorkshopProps = {
  classes: ClassDefinition[];
  cards: CardDefinition[];
  team: ClassId[];
  enemyTeam: ClassId[];
  rules: GameRules;
  onToggleClass: (side: "you" | "enemy", id: ClassId) => void;
  onDeal: () => void;
  onShowMatchups: () => void;
};

export function DeckWorkshop({
  classes,
  cards,
  team,
  enemyTeam,
  rules,
  onToggleClass,
  onDeal,
  onShowMatchups,
}: DeckWorkshopProps) {
  const deck = buildDeck(team, cards);
  const abilityCards = team.flatMap((id) =>
    cards
      .filter((card) => card.kind === "ability" && card.classId === id)
      .map((card) => ({ card, copies: 2 })),
  );
  const commonCards = cards
    .filter((card) => !card.classId)
    .map((card) => ({ card, copies: 2 }));
  const rows = [...abilityCards, ...commonCards];

  return (
    <main className="mx-auto min-h-dvh max-w-375 px-8 py-8 text-[#e9e3d3]">
      <header className="mb-8 flex items-end justify-between border-b border-[#ffffff20] pb-5">
        <div>
          <p className="mb-2 text-[10px] font-bold tracking-[.2em] text-[#c7a86c]">
            LOADOUT · {rules.deckSize} CARDS
          </p>
          <h1 className="font-serif text-4xl">Deck workshop</h1>
          <p className="mt-2 text-sm text-[#aeb7a7]">
            Pick three classes and a training partner.
          </p>
        </div>
        <button
          type="button"
          onClick={onDeal}
          className="rounded border border-[#d6bd77] bg-[#31513e] px-5 py-3 text-xs font-bold tracking-widest text-[#f1dfaa] hover:bg-[#41674c]"
        >
          DEAL THIS DECK ↗
        </button>
      </header>
      <div className="mb-7 flex items-center gap-8 rounded border border-[#ffffff20] bg-[#152d26] px-5 py-4">
        <div>
          <strong className="font-serif text-2xl">
            {deck.length}
            <small className="text-sm text-[#aab39f]">
              {" "}
              / {rules.deckSize}
            </small>
          </strong>
          <p className="mt-1 text-[9px] tracking-widest text-[#aab39f]">
            CARDS IN DECK
          </p>
        </div>
        <div className="h-1 w-52 bg-[#ffffff1a]">
          <span
            className="block h-full bg-[#9dad7b]"
            style={{
              width: `${Math.min(100, (deck.length / rules.deckSize) * 100)}%`,
            }}
          />
        </div>
        <p className="text-[9px] tracking-widest text-[#b8c2ac]">
          {deck.length === rules.deckSize
            ? "DECK IS LEGAL"
            : `${Math.max(0, rules.deckSize - deck.length)} TO GO`}
        </p>
        <p className="ml-auto text-[10px] tracking-wider text-[#b8c2ac]">
          {team.length}/{rules.teamSize} CLASSES
        </p>
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)_300px] gap-8">
        <section>
          <header className="mb-3 flex items-end justify-between">
            <div>
              <p className="text-[9px] font-bold tracking-[.18em] text-[#c7a86c]">
                YOUR TEAM
              </p>
              <h2 className="mt-1 font-serif text-2xl">Choose classes</h2>
            </div>
            <span className="text-xs text-[#aeb7a7]">
              {team.length} selected
            </span>
          </header>
          <div className="mb-8 grid grid-cols-5 gap-3">
            {classes.map((definition) => (
              <button
                key={definition.id}
                type="button"
                onClick={() => onToggleClass("you", definition.id)}
                style={{ "--accent": definition.accent } as React.CSSProperties}
                className={`relative flex min-h-32 items-center gap-3 rounded border p-3 text-left transition hover:-translate-y-1 ${team.includes(definition.id) ? "border-[color-mix(in_srgb,var(--accent)_70%,transparent)] bg-[#ffffff12]" : "border-[#ffffff20] bg-[#10251f]"}`}
              >
                <Sigil classId={definition.id} size="small" />
                <span className="min-w-0">
                  <b className="block font-serif text-sm">{definition.name}</b>
                  <small className="mt-1 block text-[9px] text-[#b0b8a8]">
                    {definition.title}
                  </small>
                  <small className="mt-3 block text-[9px] text-[#d3c181]">
                    {definition.hp} HP
                  </small>
                </span>
                <i className="absolute right-2 top-2 text-xs not-italic text-[#e3cf8d]">
                  {team.includes(definition.id) ? "✓" : "+"}
                </i>
              </button>
            ))}
          </div>
          <header className="mb-3">
            <p className="text-[9px] font-bold tracking-[.18em] text-[#c7a86c]">
              YOUR DECK
            </p>
            <h2 className="mt-1 font-serif text-2xl">20-card list</h2>
          </header>
          <div className="divide-y divide-[#ffffff20] border-y border-[#ffffff20]">
            {rows.map(({ card, copies }) => (
              <div
                key={card.id}
                className="grid min-h-14 grid-cols-[36px_minmax(0,1fr)_100px_42px_32px] items-center gap-3 px-2"
              >
                <span className="grid size-8 place-items-center border border-[#ffffff20] bg-[#ffffff0b] text-[#d7bd77]">
                  {card.classId ? classById(card.classId).emblem : "✦"}
                </span>
                <span className="min-w-0">
                  <b className="block font-serif text-sm">{card.name}</b>
                  <small className="block truncate text-[9px] text-[#aeb7a7]">
                    {card.description}
                  </small>
                </span>
                <span className="text-[9px] text-[#aeb7a7]">
                  {card.classId ? classById(card.classId).name : card.kind}
                </span>
                <span className="text-xs text-[#ddc47b]">◉ {card.cost}</span>
                <span className="text-right text-xs text-[#c8cfbb]">
                  ×{copies}
                </span>
              </div>
            ))}
          </div>
        </section>
        <aside className="h-fit rounded border border-[#ffffff20] bg-[#152d26] p-5">
          <p className="text-[9px] font-bold tracking-[.18em] text-[#c7a86c]">
            TRAINING PARTNER
          </p>
          <h2 className="mt-1 font-serif text-2xl">Enemy lineup</h2>
          <p className="mt-2 text-xs text-[#aeb7a7]">
            Choose the opposing party.
          </p>
          <div className="mt-4 flex flex-col gap-2">
            {classes.map((definition) => (
              <button
                key={definition.id}
                type="button"
                onClick={() => onToggleClass("enemy", definition.id)}
                className={`flex h-11 items-center gap-2 rounded border px-2 text-left ${enemyTeam.includes(definition.id) ? "border-[#b9a268] bg-[#ffffff10]" : "border-transparent hover:bg-[#ffffff08]"}`}
              >
                <Sigil classId={definition.id} size="small" />
                <span className="flex-1 font-serif text-sm">
                  {definition.name}
                </span>
                <span className="text-[#d6bf7d]">
                  {enemyTeam.includes(definition.id) ? "✓" : "+"}
                </span>
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={onShowMatchups}
            className="mt-5 w-full border-t border-[#ffffff20] pt-4 text-left text-xs text-[#d3c181] hover:text-[#fff0bd]"
          >
            COMPARE MATCHUPS ↗
          </button>
        </aside>
      </div>
    </main>
  );
}

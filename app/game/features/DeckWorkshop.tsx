"use client";

import { useMemo, useState } from "react";
import { classById } from "../registry";
import type {
  AiDifficulty,
  AiPersonality,
  CardDefinition,
  CardKind,
  ClassDefinition,
  ClassId,
  GameRules,
} from "../types";

type DeckWorkshopProps = {
  classes: ClassDefinition[];
  cards: CardDefinition[];
  team: ClassId[];
  enemyTeam: ClassId[];
  startingClass: ClassId | null;
  enemyStartingClass: ClassId | null;
  deck: string[];
  aiDifficulty: AiDifficulty;
  aiPersonality: AiPersonality;
  rules: GameRules;
  onToggleClass: (side: "you" | "enemy", id: ClassId) => void;
  onStartingClass: (
    side: "you" | "enemy",
    id: ClassId | null,
  ) => void;
  onAddCard: (id: string) => void;
  onRemoveCard: (id: string) => void;
  onAiDifficulty: (value: AiDifficulty) => void;
  onAiPersonality: (value: AiPersonality) => void;
  onDeal: () => void;
  onShowMatchups: () => void;
};

const cardFilters: Array<"all" | CardKind> = [
  "all",
  "ability",
  "support",
  "equipment",
];

function WorkshopCard({
  card,
  copies,
  disabled,
  action,
  onClick,
}: {
  card: CardDefinition;
  copies: number;
  disabled?: boolean;
  action: "add" | "remove";
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={`${action === "add" ? "Add" : "Remove"} ${card.name}${copies ? `, ${copies} in deck` : ""}`}
      disabled={disabled}
      onClick={onClick}
      className="group relative flex h-52 w-36 shrink-0 flex-col overflow-hidden rounded-sm border border-[#94865f] border-t-4 border-t-[#c7a86c] bg-[linear-gradient(155deg,#f3eddb,#d9d3c3)] p-3 text-left text-[#263d32] shadow-[0_5px_12px_#0005] transition hover:-translate-y-1 hover:shadow-[0_9px_20px_#0008] disabled:cursor-not-allowed disabled:opacity-45"
    >
      <span className="absolute right-2 top-2 grid size-8 place-items-center rounded-full border border-[#bca56e] bg-[#e6dec6] text-[10px] font-bold text-[#68572f]">
        ◉ {card.cost}
      </span>
      <span className="mt-8 text-[8px] uppercase tracking-[.14em] text-[#818579]">
        {card.classId ? classById(card.classId).name : card.kind}
      </span>
      <strong className="mt-1 font-serif text-base font-medium leading-tight">
        {card.name}
      </strong>
      <span className="mt-2 line-clamp-5 text-[9px] leading-relaxed text-[#555e53]">
        {card.description}
      </span>
      {copies > 0 && (
        <span className="absolute bottom-2 right-2 rounded-full bg-[#263d32] px-2 py-1 text-[9px] font-bold text-[#f3eddb]">
          ×{copies}
        </span>
      )}
      <span className="mt-auto pt-2 text-[8px] font-bold uppercase tracking-widest text-[#866d35] opacity-70 group-hover:opacity-100">
        {action === "add" ? "Click to add" : "Click to remove"}
      </span>
    </button>
  );
}

export function DeckWorkshop({
  classes,
  cards,
  team,
  enemyTeam,
  startingClass,
  enemyStartingClass,
  deck,
  aiDifficulty,
  aiPersonality,
  rules,
  onToggleClass,
  onStartingClass,
  onAddCard,
  onRemoveCard,
  onAiDifficulty,
  onAiPersonality,
  onDeal,
  onShowMatchups,
}: DeckWorkshopProps) {
  const [deckModalOpen, setDeckModalOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all" | CardKind>("all");
  const deckCounts = useMemo(
    () =>
      deck.reduce<Record<string, number>>((counts, id) => {
        counts[id] = (counts[id] ?? 0) + 1;
        return counts;
      }, {}),
    [deck],
  );
  const catalog = cards.filter((card) => {
    if (card.kind === "ability" && !team.includes(card.classId!)) return false;
    if (filter !== "all" && card.kind !== filter) return false;
    const text = `${card.name} ${card.description} ${card.classId ? classById(card.classId).name : card.kind}`.toLowerCase();
    return text.includes(search.trim().toLowerCase());
  });
  const isReady =
    team.length === rules.teamSize &&
    enemyTeam.length === rules.teamSize &&
    startingClass !== null &&
    team.includes(startingClass) &&
    enemyStartingClass !== null &&
    enemyTeam.includes(enemyStartingClass) &&
    deck.length === rules.deckSize;
  const teamSelect = (
    side: "you" | "enemy",
    selected: ClassId[],
    starting: ClassId | null,
  ) => (
    <section>
      <header className="mb-3 flex items-end justify-between">
        <div>
          <p className="text-[9px] font-bold tracking-[.18em] text-[#c7a86c]">
            {side === "you" ? "YOUR CHARACTERS" : "OPPONENT CHARACTERS"}
          </p>
          <h2 className="mt-1 font-serif text-2xl">
            {side === "you" ? "Choose your team" : "Choose the rival"}
          </h2>
        </div>
        <span className="text-xs text-[#aeb7a7]">
          {selected.length}/{rules.teamSize}
          <span className="ml-3 text-[#d3c181]">
            Start: {starting ? classById(starting).name : "choose"}
          </span>
        </span>
      </header>
      <div className="flex gap-3 overflow-x-auto pb-2">
        {classes.map((definition) => {
          const selectionOrder = selected.indexOf(definition.id) + 1;
          return (
            <div key={definition.id} className="relative h-48 w-32 shrink-0">
              <button
                type="button"
                onClick={() => onToggleClass(side, definition.id)}
                style={{
                  "--accent": definition.accent,
                  backgroundImage: `linear-gradient(180deg, #10251f1c 0%, #10251f38 42%, #10251ff2 100%), url("/images/classes/${definition.name}.png")`,
                  backgroundSize: "cover",
                  backgroundPosition: "center 25%",
                } as React.CSSProperties}
                aria-label={`${definition.name}, ${definition.hp} HP${selectionOrder ? `, selection order ${selectionOrder}` : ""}`}
                aria-pressed={selectionOrder > 0}
                className={`group relative flex h-full w-full flex-col justify-end overflow-hidden rounded border p-3 text-left text-[#eee9dc] shadow-[0_6px_16px_#0008] transition hover:-translate-y-1 ${selectionOrder ? "border-[#e3cf8d] ring-2 ring-[#e3cf8d70]" : "border-[#ffffff30]"}`}
              >
                <span className="absolute left-2 top-2 grid size-8 place-items-center rounded-full border border-[#e3cf8d] bg-[#10251fe8] font-serif text-sm font-bold text-[#f1dfaa]">
                  {selectionOrder || "+"}
                </span>
                <span className="font-serif text-lg font-bold drop-shadow-[0_2px_4px_#000]">
                  {definition.name}
                </span>
                <span className="mt-1 text-[10px] font-bold tracking-wider text-[#f1dfaa] drop-shadow-[0_1px_3px_#000]">
                  {definition.hp} HP
                </span>
              </button>
              {selectionOrder > 0 && (
                <button
                  type="button"
                  aria-label={`${starting === definition.id ? "Clear" : "Set"} ${definition.name} as starting character`}
                  aria-pressed={starting === definition.id}
                  onClick={() =>
                    onStartingClass(
                      side,
                      starting === definition.id ? null : definition.id,
                    )
                  }
                  className={`absolute right-1 top-1 rounded border px-1.5 py-1 text-[8px] font-bold tracking-wider shadow ${starting === definition.id ? "border-[#f1dfaa] bg-[#d6bd77] text-[#263d32]" : "border-[#e3cf8d80] bg-[#10251fe8] text-[#f1dfaa] hover:bg-[#31513e]"}`}
                >
                  {starting === definition.id ? "STARTS" : "START"}
                </button>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );

  return (
    <main className="min-h-dvh bg-[#102721] px-5 py-7 text-[#e9e3d3] md:px-10">
      <div className="mx-auto max-w-7xl">
        <header className="mb-6 flex flex-wrap items-end justify-between gap-5 border-b border-[#ffffff20] pb-5">
          <div>
            <p className="mb-2 text-[10px] font-bold tracking-[.2em] text-[#c7a86c]">
              ZR / TCG · PLAYTEST
            </p>
            <h1 className="font-serif text-4xl">Prepare for battle</h1>
            <p className="mt-2 text-sm text-[#aeb7a7]">
              Choose your teams and deck, then set a START character for each
              side.
            </p>
          </div>
          <button
            type="button"
            onClick={onDeal}
            disabled={!isReady}
            className="rounded border border-[#d6bd77] bg-[#31513e] px-5 py-3 text-xs font-bold tracking-widest text-[#f1dfaa] hover:bg-[#41674c] disabled:cursor-not-allowed disabled:opacity-40"
          >
            START DUEL ↗
          </button>
        </header>

        <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_340px]">
          <div className="space-y-8">
            {teamSelect("you", team, startingClass)}
            {teamSelect("enemy", enemyTeam, enemyStartingClass)}
            <section className="rounded border border-[#ffffff20] bg-[#152d26] p-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="text-[9px] font-bold tracking-[.18em] text-[#c7a86c]">
                    YOUR DECK
                  </p>
                  <h2 className="mt-1 font-serif text-2xl">
                    {deck.length} / {rules.deckSize} cards
                  </h2>
                  <p className="mt-1 text-xs text-[#aeb7a7]">
                    {deck.length === rules.deckSize
                      ? "Deck is ready."
                      : `${Math.abs(rules.deckSize - deck.length)} ${deck.length < rules.deckSize ? "more cards needed" : "cards over the limit"}.`}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDeckModalOpen(true)}
                  className="rounded border border-[#d6bd77] px-4 py-2 text-xs font-bold tracking-wider text-[#f1dfaa] hover:bg-[#ffffff10]"
                >
                  BUILD YOUR DECK
                </button>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                {cards
                  .filter((card) => deckCounts[card.id])
                  .map((card) => (
                    <span
                      key={card.id}
                      className="rounded border border-[#ffffff20] bg-[#ffffff08] px-2 py-1 text-[10px] text-[#d5cba9]"
                    >
                      {card.name} ×{deckCounts[card.id]}
                    </span>
                  ))}
              </div>
            </section>
          </div>

          <aside className="h-fit rounded border border-[#ffffff20] bg-[#152d26] p-5">
            <p className="text-[9px] font-bold tracking-[.18em] text-[#c7a86c]">
              OPPONENT AI
            </p>
            <h2 className="mt-1 font-serif text-2xl">Set rival behavior</h2>
            <label className="mt-5 block text-xs text-[#c8cfbb]">
              Difficulty
              <select
                value={aiDifficulty}
                onChange={(event) =>
                  onAiDifficulty(event.target.value as AiDifficulty)
                }
                className="mt-2 w-full rounded border border-[#ffffff25] bg-[#10251f] px-3 py-2 text-sm text-[#eee9dc]"
              >
                <option value="easy">Easy</option>
                <option value="normal">Normal</option>
                <option value="hard">Hard</option>
                <option value="expert">Expert</option>
              </select>
            </label>
            <label className="mt-4 block text-xs text-[#c8cfbb]">
              Main personality
              <select
                value={aiPersonality}
                onChange={(event) =>
                  onAiPersonality(event.target.value as AiPersonality)
                }
                className="mt-2 w-full rounded border border-[#ffffff25] bg-[#10251f] px-3 py-2 text-sm text-[#eee9dc]"
              >
                <option value="balanced">Balanced</option>
                <option value="aggressive">Aggressive</option>
                <option value="cautious">Cautious</option>
                <option value="setup">Setup-focused</option>
                <option value="clueless">Clueless</option>
              </select>
            </label>
            <p className="mt-4 text-[11px] leading-relaxed text-[#aeb7a7]">
              Difficulty changes how consistently the rival picks its best
              move. Personality shifts priorities between damage, defense,
              setup, and unpredictable plays.
            </p>
            <button
              type="button"
              onClick={onShowMatchups}
              className="mt-5 border-t border-[#ffffff20] pt-4 text-left text-xs text-[#d3c181] hover:text-[#fff0bd]"
            >
              COMPARE MATCHUPS ↗
            </button>
          </aside>
        </div>
      </div>

      {deckModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#020a08dd] p-3 md:p-8"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setDeckModalOpen(false);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="deck-builder-title"
            className="flex h-[min(90vh,850px)] w-full max-w-7xl flex-col overflow-hidden rounded border border-[#bca56e80] bg-[#102721] shadow-2xl"
          >
            <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#ffffff20] px-5 py-4">
              <div>
                <p className="text-[9px] font-bold tracking-[.18em] text-[#c7a86c]">
                  DECK BUILDER
                </p>
                <h2 id="deck-builder-title" className="font-serif text-2xl">
                  Choose your cards · {deck.length}/{rules.deckSize}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setDeckModalOpen(false)}
                className="rounded border border-[#ffffff30] px-3 py-2 text-xs text-[#e9e3d3]"
              >
                DONE
              </button>
            </header>
            <div className="flex min-h-0 flex-1 flex-col">
              <div className="flex flex-wrap gap-2 border-b border-[#ffffff20] px-4 py-3">
                <input
                  type="search"
                  aria-label="Search cards"
                  placeholder="Search cards"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  className="min-w-48 flex-1 rounded border border-[#ffffff25] bg-[#0b1c17] px-3 py-2 text-sm text-[#eee9dc] placeholder:text-[#77867a]"
                />
                {cardFilters.map((item) => (
                  <button
                    key={item}
                    type="button"
                    aria-pressed={filter === item}
                    onClick={() => setFilter(item)}
                    className={`rounded border px-3 py-2 text-[10px] uppercase tracking-wider ${filter === item ? "border-[#d6bd77] bg-[#ffffff12] text-[#f1dfaa]" : "border-[#ffffff20] text-[#aeb7a7]"}`}
                  >
                    {item}
                  </button>
                ))}
              </div>
              <section className="flex min-h-0 flex-1 flex-col border-b border-[#ffffff20] px-4 py-3">
                <header className="mb-2 flex items-baseline justify-between gap-3">
                  <h3 className="font-serif text-lg">Your deck · click to remove</h3>
                  <p
                    className={`text-xs ${deck.length === rules.deckSize ? "text-[#b8cf9f]" : "text-[#e7c786]"}`}
                    role="status"
                  >
                    {deck.length} of {rules.deckSize} cards
                  </p>
                </header>
                <div className="flex min-h-0 flex-1 items-center gap-3 overflow-x-auto overflow-y-hidden pb-2">
                  {deck.map((id, index) => {
                    const card = cards.find((item) => item.id === id);
                    if (!card) return null;
                    return (
                      <WorkshopCard
                        key={`${id}-${index}`}
                        card={card}
                        copies={deckCounts[id] ?? 0}
                        action="remove"
                        onClick={() => onRemoveCard(id)}
                      />
                    );
                  })}
                  {!deck.length && (
                    <p className="text-sm text-[#aeb7a7]">
                      Add cards from the collection below.
                    </p>
                  )}
                </div>
              </section>
              <section className="flex min-h-0 flex-1 flex-col px-4 py-3">
                <header className="mb-2 flex items-baseline justify-between gap-3">
                  <h3 className="font-serif text-lg">
                    Card collection · click to add
                  </h3>
                  <p className="text-[10px] text-[#aeb7a7]">
                    Two copies maximum per card
                  </p>
                </header>
                <div className="flex min-h-0 flex-1 items-center gap-3 overflow-x-auto overflow-y-hidden pb-2">
                  {catalog.map((card) => {
                    const copies = deckCounts[card.id] ?? 0;
                    return (
                      <WorkshopCard
                        key={card.id}
                        card={card}
                        copies={copies}
                        disabled={deck.length >= rules.deckSize || copies >= 2}
                        action="add"
                        onClick={() => onAddCard(card.id)}
                      />
                    );
                  })}
                  {!catalog.length && (
                    <p className="text-sm text-[#aeb7a7]">
                      No matching cards.
                    </p>
                  )}
                </div>
              </section>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}

import type {
  CardDefinition,
  ClassDefinition,
  ClassId,
  GameRules,
} from "../types";
import { Sigil } from "../components/Sigil";

type RuleTuningProps = {
  rules: GameRules;
  classes: ClassDefinition[];
  cards: CardDefinition[];
  loaded: boolean;
  onRule: (key: keyof GameRules, value: number) => void;
  onClass: (
    id: ClassId,
    field:
      | "hp"
      | "signatureCost"
      | "conjureCost"
      | "signatureDamage"
      | "conjureDamage",
    value: number,
  ) => void;
  onCard: (id: string, key: "cost" | "amount", value: number) => void;
  onReset: () => void;
  onMenu: () => void;
};
const ruleFields: [keyof GameRules, string][] = [
  ["roundLimit", "Round limit"],
  ["orbCap", "Orb cap"],
  ["conjureCost", "Conjure pips"],
  ["handLimit", "Hand limit"],
  ["shieldCap", "Shield cap"],
  ["maxSummonsPerRound", "Summons per round"],
  ["openingHand", "Opening hand"],
  ["secondPlayerOrbBonus", "Second player bonus"],
];

export function RuleTuning({
  rules,
  classes,
  cards,
  loaded,
  onRule,
  onClass,
  onCard,
  onReset,
  onMenu,
}: RuleTuningProps) {
  return (
    <main className="mx-auto min-h-dvh max-w-340 px-8 py-8 text-[#e9e3d3]">
      <header className="mb-7 flex items-end justify-between border-b border-[#ffffff20] pb-5">
        <div>
          <p className="mb-2 text-[10px] font-bold tracking-[.2em] text-[#c7a86c]">
            LIVE CONFIGURATION
          </p>
          <h1 className="font-serif text-4xl">Rule tuning</h1>
          <p className="mt-2 text-sm text-[#aeb7a7]">
            Changes save locally and are used by new duels and simulations.
          </p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={onMenu} className="rounded border border-[#ffffff30] px-4 py-2 text-xs tracking-widest hover:bg-white/10">
            MAIN MENU
          </button>
          <button
            type="button"
            onClick={onReset}
            className="rounded border border-[#ffffff30] px-4 py-2 text-xs tracking-widest hover:bg-white/10"
          >
            ↺ RESET DEFAULTS
          </button>
        </div>
      </header>
      <div className="mb-7 flex items-center gap-3 border-l-2 border-[#bb9958] bg-[#e7e9df15] px-4 py-3 text-sm text-[#d7dfca]">
        <span className="text-[#ad8d53]">✳</span>
        <span>{loaded ? "Saved locally" : "Loading saved values"}</span>
      </div>
      <section className="mb-10">
        <header className="mb-3">
          <p className="text-[9px] font-bold tracking-[.18em] text-[#c7a86c]">
            CORE RULES
          </p>
          <h2 className="mt-1 font-serif text-2xl">Match structure</h2>
        </header>
        <div className="grid grid-cols-2 gap-x-8 border-y border-[#ffffff20]">
          {ruleFields.map(([key, title]) => (
            <label
              key={key}
              className="flex min-h-14 items-center justify-between border-b border-[#ffffff15] text-sm"
            >
              <strong className="font-medium text-[#d7dfca]">{title}</strong>
              <span className="flex h-8 items-center border border-[#ffffff25] bg-[#10251f]">
                <button
                  type="button"
                  onClick={() => onRule(key, Math.max(1, rules[key] - 1))}
                  className="w-8 hover:bg-white/10"
                >
                  −
                </button>
                <input
                  type="number"
                  min="1"
                  value={rules[key]}
                  onChange={(event) =>
                    onRule(key, Math.max(1, Number(event.target.value) || 1))
                  }
                  className="w-12 border-x border-[#ffffff20] bg-transparent text-center text-xs"
                />
                <button
                  type="button"
                  onClick={() => onRule(key, rules[key] + 1)}
                  className="w-8 hover:bg-white/10"
                >
                  +
                </button>
              </span>
            </label>
          ))}
        </div>
      </section>
      <section className="mb-10">
        <header className="mb-3">
          <p className="text-[9px] font-bold tracking-[.18em] text-[#c7a86c]">
            CLASS BALANCE
          </p>
          <h2 className="mt-1 font-serif text-2xl">Class definitions</h2>
        </header>
        <div className="grid gap-3">
          {classes.map((definition) => (
            <article
              key={definition.id}
              className="grid grid-cols-[180px_70px_1fr_1fr] items-center gap-4 rounded border border-[#ffffff20] bg-[#152d26] p-4"
              style={{ "--accent": definition.accent } as React.CSSProperties}
            >
              <div className="flex items-center gap-3">
                <Sigil classId={definition.id} size="small" />
                <span>
                  <b className="block font-serif">{definition.name}</b>
                  <small className="text-[10px] text-[#aeb7a7]">
                    {definition.title}
                  </small>
                </span>
              </div>
              <label className="text-[9px] text-[#aeb7a7]">
                HP{" "}
                <input
                  type="number"
                  min="1"
                  value={definition.hp}
                  onChange={(event) =>
                    onClass(
                      definition.id,
                      "hp",
                      Number(event.target.value) || 1,
                    )
                  }
                  className="ml-1 w-12 rounded border border-[#ffffff25] bg-[#10251f] p-1 text-center text-xs text-white"
                />
              </label>
              <div>
                <p className="mb-2 text-[9px] tracking-widest text-[#aeb7a7]">
                  SIGNATURE · {definition.signature}
                </p>
                <label className="mr-2 text-[8px] text-[#aeb7a7]">
                  COST{" "}
                  <input
                    type="number"
                    min="0"
                    value={definition.signatureCost}
                    onChange={(event) =>
                      onClass(
                        definition.id,
                        "signatureCost",
                        Number(event.target.value) || 0,
                      )
                    }
                    className="ml-1 w-12 rounded border border-[#ffffff25] bg-[#10251f] p-1 text-center text-xs text-white"
                  />
                </label>
                <label className="text-[8px] text-[#aeb7a7]">
                  DAMAGE{" "}
                  <input
                    type="number"
                    min="0"
                    value={definition.signatureValues.amount}
                    onChange={(event) =>
                      onClass(
                        definition.id,
                        "signatureDamage",
                        Number(event.target.value) || 0,
                      )
                    }
                    className="ml-1 w-12 rounded border border-[#ffffff25] bg-[#10251f] p-1 text-center text-xs text-white"
                  />
                </label>
              </div>
              <div>
                <p className="mb-2 text-[9px] tracking-widest text-[#aeb7a7]">
                  CONJURE · {definition.conjure}
                </p>
                <label className="mr-2 text-[8px] text-[#aeb7a7]">
                  COST{" "}
                  <input
                    type="number"
                    min="1"
                    value={definition.conjureCost}
                    onChange={(event) =>
                      onClass(
                        definition.id,
                        "conjureCost",
                        Number(event.target.value) || 1,
                      )
                    }
                    className="ml-1 w-12 rounded border border-[#ffffff25] bg-[#10251f] p-1 text-center text-xs text-white"
                  />
                </label>
                <label className="text-[8px] text-[#aeb7a7]">
                  DAMAGE{" "}
                  <input
                    type="number"
                    min="0"
                    value={definition.conjureValues.amount}
                    onChange={(event) =>
                      onClass(
                        definition.id,
                        "conjureDamage",
                        Number(event.target.value) || 0,
                      )
                    }
                    className="ml-1 w-12 rounded border border-[#ffffff25] bg-[#10251f] p-1 text-center text-xs text-white"
                  />
                </label>
              </div>
            </article>
          ))}
        </div>
      </section>
      <section>
        <header className="mb-3">
          <p className="text-[9px] font-bold tracking-[.18em] text-[#c7a86c]">
            CARD BALANCE
          </p>
          <h2 className="mt-1 font-serif text-2xl">Cards</h2>
        </header>
        <div className="divide-y divide-[#ffffff18] border-y border-[#ffffff20]">
          {cards.map((card) => (
            <div
              key={card.id}
              className="grid min-h-14 grid-cols-[minmax(0,1fr)_80px_80px] items-center gap-4"
            >
              <span>
                <b className="block font-serif text-sm">{card.name}</b>
                <small className="text-[9px] text-[#aeb7a7]">
                  {card.description}
                </small>
              </span>
              <label className="text-[8px] text-[#aeb7a7]">
                ORB{" "}
                <input
                  type="number"
                  min="0"
                  value={card.cost}
                  onChange={(event) =>
                    onCard(card.id, "cost", Number(event.target.value) || 0)
                  }
                  className="ml-1 w-12 rounded border border-[#ffffff25] bg-[#10251f] p-1 text-center text-xs text-white"
                />
              </label>
              <label className="text-[8px] text-[#aeb7a7]">
                VALUE{" "}
                <input
                  type="number"
                  min="0"
                  value={card.values.amount}
                  onChange={(event) =>
                    onCard(card.id, "amount", Number(event.target.value) || 0)
                  }
                  className="ml-1 w-12 rounded border border-[#ffffff25] bg-[#10251f] p-1 text-center text-xs text-white"
                />
              </label>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}

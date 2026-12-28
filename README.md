This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

## Card and battle events

Cards can define ordered `events` in [`app/game/cards.ts`](./app/game/cards.ts). Class abilities and conjures use `signatureEvents` and `conjureEvents`; class passives use prioritized `passiveEvents` pages in [`app/game/classes`](./app/game/classes). Event types and command shapes are defined in [`app/game/types.ts`](./app/game/types.ts).

Commands include `damage`, `heal`, `shield`, `orbs`, `pips`, `draw`, `buff`, `fast-switch`, `equip`, `if`, and `log`. Targets can be `self`, `current`, `previous`, `next`, `selected`, or `all`, with `team: "self"` or `"opponent"`. Previous/next chooses the nearest living teammate before/after that team's active fighter; selected falls back to the active fighter when no valid selection exists. Single-target damage always resolves against the target side's Active character; an `all`/area-damage command can still hit Benched characters.

Orb and pip command amounts can be negative to subtract resources. Shield is a pool of points: each point absorbs one incoming damage, and the character card shows the remaining shield count only while it is above zero. Buff stats are `damage`, `card-cost`, `ability-cost`, and `switch-cost`; buff duration `0` is permanent, while positive durations count rounds.

For example, damage a selected opponent, then reduce ability costs for one round if the active character has at least two orbs:

```ts
events: [
  { type: "damage", amount: 2, team: "opponent", target: "selected" },
  {
    type: "if",
    condition: {
      type: "orbs-at-least",
      value: 2,
      team: "self",
      target: "current",
    },
    then: [
      {
        type: "buff",
        stat: "ability-cost",
        amount: 1,
        duration: 1,
      },
    ],
  },
]
```

Passive event pages support `round-start`, `turn-start`, `card-played`, `switch`, and `damage-taken` triggers, optional conditions, and `priority` (higher values run first). Buff duration `0` is permanent; fast-switch duration `0` grants a free switch for the current round.

## Quick guide: playing and tuning

### Playing cards and actions

1. In your hand, the small badge says how a card chooses its target:
   - **self**: drop in the middle; it uses your active character.
   - **target**: drop on a legal character, or select that character first and then drop in the middle.
   - **none**: drop in the middle; no character is selected.
   - **all**: drop in the middle; the card affects the group defined by its effect.
2. Review the confirmation window, then choose **Confirm play**. Click outside it or choose **Cancel** to keep the card.
3. Click a hand card to inspect it. Single-click a character to select it; double-click to open its character display. Clicking elsewhere clears the selection. Ability/action buttons activate immediately; hover or keyboard-focus an action icon for its name, explanation, and current cost.

Card targeting is inferred from its effect and event commands. Set the optional `targeting` field on a card in [`cards.ts`](./app/game/cards.ts) to `"self"`, `"target"`, `"none"`, or `"all"` to override that inference. Targeted event commands should use `target: "selected"`; their `team` determines which characters can be chosen.

### Where to change values

- **No-code balance edits:** use **Tune rules** during a duel. [`RuleTuning.tsx`](./app/game/features/RuleTuning.tsx) exposes core limits, class health/ability costs/strength, and card costs/strength. These edits save in this browser and apply to new duels and simulations.
- **Card behavior:** edit card descriptions, costs, numeric values, targeting, and ordered event commands in [`cards.ts`](./app/game/cards.ts). `amount`, `secondary`, `duration`, and `cost` live in each card's `values`.
- **Class abilities and passives:** edit class stats, signature/conjure values and events in the appropriate file under [`classes/`](./app/game/classes). Event page conditions, triggers, and priorities are described in [`types.ts`](./app/game/types.ts).
- **Rules and resolution:** [`usePlaytest.ts`](./app/game/usePlaytest.ts) creates matches and runs actions/events; [`event-system.ts`](./app/game/event-system.ts) holds shared cost and targeting helpers.

### Where to change timing and presentation

- **Card reveal and effect timing:** edit `previewDelay` and the adjacent scheduled callbacks in `runAction` in [`usePlaytest.ts`](./app/game/usePlaytest.ts). The reveal duration and action-resolution delays are coordinated there.
- **Damage popup duration:** keep the `2000` ms event expiry in `dealDamage` in [`usePlaytest.ts`](./app/game/usePlaytest.ts) in sync with the `damage-pop 2s` animation in [`globals.css`](./app/globals.css).
- **Card/action windows and placement:** adjust the modal, drop-zone, and action layout in [`DuelField.tsx`](./app/game/features/DuelField.tsx) and [`ActionRail.tsx`](./app/game/components/ActionRail.tsx). Hand-card visuals are in [`CardHand.tsx`](./app/game/components/CardHand.tsx).

## Match setup and opponent AI

The app opens on the match setup screen. Choose both teams, configure the rival's difficulty/personality, and use **Build your deck** to search and filter cards in a wide deck-building modal. **START DUEL** opens the battle field, where you choose your starting character and the rival AI chooses its own; **BEGIN DUEL** then creates the match. Teams, deck list, and AI settings are saved in browser storage; opening characters are chosen anew for each match. The first player is chosen randomly at match start; after both sides end their turns, the side that ended first starts the next round. The rival receives its own shuffled deck and hidden hand.

Battle audio is served from `public/audio/`. `app/game/audio.ts` uses the Ogg `LOOPSTART` and sample-count metadata for the battle-music loop, and maps the supplied sound effects to battle entry, card plays, damage, healing, abilities, and UI actions.

AI difficulty controls how often the rival chooses a suboptimal legal move. Personality adjusts its scoring priorities: balanced, aggressive, cautious, setup-focused, or clueless. It evaluates its hand, legal costs, likely damage/healing, resources, target health, and switching before choosing actions.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

import type { GameRules } from "./types";

export const DEFAULT_RULES: GameRules = {
  teamSize: 3,
  deckSize: 20,
  openingHand: 5,
  startingHp: 0,
  startingOrbs: 0,
  orbCap: 3,
  roundLimit: 10,
  handLimit: 10,
  shieldCap: 4,
  conjureCost: 3,
  summonOrbsPerRound: 2,
  maxSummonsPerRound: 2,
  secondPlayerOrbBonus: 1,
};

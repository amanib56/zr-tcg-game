export type ClassId = "savant" | "summoner" | "shaper" | "infuser" | "encoder";
export type EquipmentId = "sword" | "grimoire" | "shield";
export type CardKind = "ability" | "support" | "equipment";
export type EffectId =
  | "damage-draw"
  | "damage-any"
  | "damage-all"
  | "familiar"
  | "damage-shield"
  | "damage-forge"
  | "damage-barrier"
  | "elemental-damage"
  | "overload"
  | "damage-lock"
  | "heal"
  | "draw"
  | "orb-transfer"
  | "conjure-pip"
  | "free-switch"
  | "shield"
  | "bonus-damage";

export type TunableValues = {
  amount: number;
  secondary: number;
  duration: number;
  cost: number;
};

export type ClassDefinition = {
  id: ClassId;
  name: string;
  title: string;
  hp: number;
  accent: string;
  emblem: string;
  passive: string;
  passiveValues: TunableValues;
  signature: string;
  signatureCost: number;
  signatureEffect: EffectId;
  signatureValues: TunableValues;
  conjure: string;
  conjureCost: number;
  conjureEffect: EffectId;
  conjureValues: TunableValues;
};

export type CardDefinition = {
  id: string;
  name: string;
  kind: CardKind;
  classId?: ClassId;
  cost: number;
  effect: EffectId;
  values: TunableValues;
  description: string;
};

export type GameRules = {
  teamSize: number;
  deckSize: number;
  openingHand: number;
  startingHp: number;
  startingOrbs: number;
  orbCap: number;
  roundLimit: number;
  handLimit: number;
  shieldCap: number;
  conjureCost: number;
  summonOrbsPerRound: number;
  maxSummonsPerRound: number;
  secondPlayerOrbBonus: number;
};

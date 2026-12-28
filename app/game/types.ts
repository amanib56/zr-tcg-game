export type ClassId = "savant" | "summoner" | "shaper" | "infuser" | "encoder";
export type EquipmentId = "sword" | "grimoire" | "shield" | "spell-lens";
export type CardKind = "ability" | "support" | "equipment";
export type CardTargetMode = "self" | "target" | "none" | "all";
export type CardTargetTeam = "self" | "opponent" | "any";
export type AiDifficulty = "easy" | "normal" | "hard" | "expert";
export type AiPersonality =
  | "balanced"
  | "aggressive"
  | "cautious"
  | "setup"
  | "clueless";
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
  | "recover"
  | "orb-transfer"
  | "conjure-pip"
  | "free-switch"
  | "shield"
  | "bonus-damage";

export type EventTeam = "self" | "opponent";
export type EventTarget =
  | "self"
  | "current"
  | "previous"
  | "next"
  | "selected"
  | "all";
export type EventBuffStat =
  | "damage"
  | "card-cost"
  | "ability-cost"
  | "switch-cost";
export type EventTrigger =
  | "round-start"
  | "turn-start"
  | "card-played"
  | "switch"
  | "damage-taken";
export type EventCondition =
  | { type: "round-at-least"; value: number }
  | { type: "round-at-most"; value: number }
  | {
      type: "hp-at-least" | "hp-at-most" | "orbs-at-least";
      value: number;
      team?: EventTeam;
      target?: EventTarget;
    }
  | {
      type: "class-is";
      classId: ClassId;
      team?: EventTeam;
      target?: EventTarget;
    }
  | {
      type: "has-equipment";
      equipment?: EquipmentId;
      team?: EventTeam;
      target?: EventTarget;
    }
  | {
      type: "has-buff";
      stat: EventBuffStat;
      team?: EventTeam;
      target?: EventTarget;
    };
export type EventCommand =
  | {
      type: "damage" | "heal" | "shield" | "orbs" | "pips";
      amount: number;
      team?: EventTeam;
      target?: EventTarget;
    }
  | { type: "draw"; amount: number }
  | {
      type: "buff";
      stat: EventBuffStat;
      amount: number;
      duration: number;
      team?: EventTeam;
      target?: EventTarget;
    }
  | { type: "fast-switch"; duration?: number }
  | {
      type: "equip";
      item: EquipmentId;
      team?: EventTeam;
      target?: EventTarget;
    }
  | {
      type: "if";
      condition: EventCondition;
      then: EventCommand[];
      otherwise?: EventCommand[];
    }
  | { type: "log"; text: string };
export type EventPage = {
  trigger: EventTrigger;
  priority?: number;
  condition?: EventCondition;
  commands: EventCommand[];
};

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
  passiveEvents?: EventPage[];
  signature: string;
  signatureCost: number;
  signatureEffect: EffectId;
  signatureValues: TunableValues;
  signatureEvents?: EventCommand[];
  conjure: string;
  conjureCost: number;
  conjureEffect: EffectId;
  conjureValues: TunableValues;
  conjureEvents?: EventCommand[];
};

export type CardDefinition = {
  id: string;
  name: string;
  kind: CardKind;
  targeting?: CardTargetMode;
  classId?: ClassId;
  cost: number;
  effect: EffectId;
  values: TunableValues;
  description: string;
  events?: EventCommand[];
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

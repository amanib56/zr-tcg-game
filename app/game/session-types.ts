import type { ClassId, EquipmentId } from "./types";

export type SideId = "you" | "enemy";
export type ViewId = "arena" | "deck" | "matchups" | "tuning";
export type MovePhase = "setup" | "whole" | "target" | "follow" | "finish";

export type Fighter = {
  key: string;
  classId: ClassId;
  hp: number;
  orbs: number;
  shield: number;
  pips: number;
  equipment?: EquipmentId | "spell-lens";
  ko: boolean;
};

export type SideState = {
  fighters: Fighter[];
  activeKey: string;
  deck: string[];
  hand: string[];
  discard: string[];
  ended: boolean;
  summons: number;
  supportPlayed: boolean;
  manaGiftUsed: boolean;
  freeSwitch: boolean;
};

export type MatchState = {
  sides: Record<SideId, SideState>;
  round: number;
  turn: SideId;
  firstNext: SideId;
  log: string[];
  winner?: SideId | "draw";
  hasActed: boolean;
  mulliganUsed: boolean;
  costTax: Record<SideId, boolean>;
  lockedSwitch: Record<SideId, boolean>;
};

export type MoveAnimation = {
  phase: MovePhase;
  side: SideId;
  actorKey: string;
  targetKey?: string;
  whole: boolean;
  command: string;
  label: string;
};

import { CARD_DEFINITIONS, COMMON_CARD_IDS } from "./cards";
import { CLASS_DEFINITIONS } from "./classes";
import type { CardDefinition, ClassDefinition, ClassId } from "./types";

export { CARD_DEFINITIONS, CLASS_DEFINITIONS, COMMON_CARD_IDS };
export { DEFAULT_RULES } from "./rules";
export { EQUIPMENT } from "./equipment";
export type {
  CardDefinition,
  CardKind,
  ClassDefinition,
  ClassId,
  EffectId,
  EquipmentId,
  GameRules,
  TunableValues,
} from "./types";

export const classById = (id: ClassId): ClassDefinition =>
  CLASS_DEFINITIONS.find((item) => item.id === id)!;
export const cardById = (id: string): CardDefinition =>
  CARD_DEFINITIONS.find((item) => item.id === id)!;

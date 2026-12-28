import type { EquipmentId } from "./types";

export const EQUIPMENT: Record<
  EquipmentId,
  {
    name: string;
    description: string;
    attackBonus?: number;
    roundShield?: number;
  }
> = {
  sword: {
    name: "Sword",
    description: "Attacks deal 1 extra damage.",
    attackBonus: 1,
  },
  grimoire: {
    name: "Grimoire",
    description: "Single-target attacks deal 1 extra damage to the Active character.",
    attackBonus: 1,
  },
  shield: {
    name: "Shield",
    description: "Gain 1 shield each round start.",
    roundShield: 1,
  },
  "spell-lens": {
    name: "Spell Lens",
    description: "Attacks deal 1 extra damage.",
    attackBonus: 1,
  },
};

import type { EquipmentId } from "./types";

export const EQUIPMENT: Record<
  EquipmentId,
  { name: string; description: string }
> = {
  sword: { name: "Sword", description: "Attacks deal 1 extra damage." },
  grimoire: {
    name: "Grimoire",
    description: "Single-target attacks also deal 1 damage to Benched enemies.",
  },
  shield: { name: "Shield", description: "Gain 1 shield each round start." },
};

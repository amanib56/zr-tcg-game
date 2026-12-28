import type { ClassDefinition } from "../types";

const shaper: ClassDefinition = {
  id: "shaper", name: "Shaper", title: "The Iron Bloom", hp: 25, accent: "#cb795e", emblem: "⬡",
  passive: "Takes 1 less damage from attacks that hit all characters.", passiveValues: { amount: 1, cost: 0, secondary: 0, duration: 0 },
  signature: "Forge", signatureCost: 2, signatureEffect: "damage-forge", signatureValues: { amount: 2, cost: 2, secondary: 0, duration: 0 },
  conjure: "Bulwark", conjureCost: 3, conjureEffect: "damage-barrier", conjureValues: { amount: 5, cost: 3, secondary: 4, duration: 0 },
};

export default shaper;

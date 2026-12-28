import type { ClassDefinition } from "../types";

const encoder: ClassDefinition = {
  id: "encoder", name: "Encoder", title: "The Quiet Syntax", hp: 20, accent: "#7892b7", emblem: "⌘",
  passive: "First support card each round costs 1 less.", passiveValues: { amount: 1, cost: 0, secondary: 0, duration: 0 },
  signature: "Cipher", signatureCost: 2, signatureEffect: "damage-lock", signatureValues: { amount: 2, cost: 2, secondary: 0, duration: 0 },
  conjure: "Rewrite", conjureCost: 3, conjureEffect: "bonus-damage", conjureValues: { amount: 4, cost: 3, secondary: 2, duration: 0 },
};

export default encoder;

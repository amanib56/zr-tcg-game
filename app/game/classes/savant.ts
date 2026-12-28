import type { ClassDefinition } from "../types";

const savant: ClassDefinition = {
  id: "savant", name: "Savant", title: "The Star Reader", hp: 20, accent: "#d8b15f", emblem: "✳",
  passive: "May use other classes’ ability cards for 1 extra orb.", passiveValues: { amount: 1, cost: 0, secondary: 0, duration: 0 },
  signature: "Insight", signatureCost: 2, signatureEffect: "damage-draw", signatureValues: { amount: 3, cost: 2, secondary: 0, duration: 0 },
  signatureEvents: [
    { type: "damage", amount: 3, team: "opponent", target: "selected" },
    { type: "draw", amount: 1 },
  ],
  conjure: "Checkmate", conjureCost: 3, conjureEffect: "damage-any", conjureValues: { amount: 6, cost: 3, secondary: 0, duration: 0 },
  conjureEvents: [
    { type: "damage", amount: 6, team: "opponent", target: "selected" },
  ],
};

export default savant;

import type { ClassDefinition } from "../types";

const infuser: ClassDefinition = {
  id: "infuser", name: "Infuser", title: "Flame in Motion", hp: 20, accent: "#db8161", emblem: "◈",
  passive: "Elemental attacks deal 1 extra damage.", passiveValues: { amount: 1, cost: 0, secondary: 0, duration: 0 },
  signature: "Flame", signatureCost: 2, signatureEffect: "elemental-damage", signatureValues: { amount: 2, cost: 2, secondary: 0, duration: 0 },
  conjure: "Overload", conjureCost: 3, conjureEffect: "overload", conjureValues: { amount: 5, cost: 3, secondary: 2, duration: 1 },
};

export default infuser;

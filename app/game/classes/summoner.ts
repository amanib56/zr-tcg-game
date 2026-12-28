import type { ClassDefinition } from "../types";

const summoner: ClassDefinition = {
  id: "summoner",
  name: "Summoner",
  title: "Keeper of Echoes",
  hp: 9,
  accent: "#6eaaa1",
  emblem: "✦",
  passive: "Gains 1 extra orb each round start.",
  passiveValues: { amount: 1, cost: 0, secondary: 0, duration: 0 },
  passiveEvents: [
    {
      trigger: "round-start",
      commands: [{ type: "orbs", amount: 1, team: "self", target: "self" }],
    },
  ],
  signature: "Blast",
  signatureCost: 3,
  signatureEffect: "damage-all",
  signatureValues: { amount: 2, cost: 3, secondary: 0, duration: 0 },
  conjure: "Familiar",
  conjureCost: 3,
  conjureEffect: "familiar",
  conjureValues: { amount: 2, cost: 3, secondary: 0, duration: 3 },
};

export default summoner;

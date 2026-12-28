import type {
  CardDefinition,
  CardTargetMode,
  CardTargetTeam,
  ClassDefinition,
  EventBuffStat,
  EventCommand,
} from "./types";
import type { Fighter, MatchState, SideId } from "./session-types";

export function getEventBuffAmount(
  match: MatchState,
  side: SideId,
  stat: EventBuffStat,
  fighterKey?: string,
) {
  return match.eventBuffs.reduce(
    (total, buff) =>
      buff.side === side &&
      buff.stat === stat &&
      (!buff.fighterKey || buff.fighterKey === fighterKey)
        ? total + buff.amount
        : total,
    0,
  );
}

export function getCardCost(
  match: MatchState,
  side: SideId,
  card: CardDefinition,
  active: Fighter,
  classes: ClassDefinition[],
) {
  const activeDefinition = classes.find(
    (definition) => definition.id === active.classId,
  );
  const isAbility = card.kind === "ability";
  const tax = isAbility && match.costTax[side] ? 1 : 0;
  const savantCost =
    isAbility &&
    active.classId === "savant" &&
    card.classId !== active.classId
      ? (activeDefinition?.passiveValues.amount ?? 1)
      : 0;
  const encoderDiscount =
    card.kind === "support" &&
    !match.sides[side].supportPlayed &&
    active.classId === "encoder"
      ? (activeDefinition?.passiveValues.amount ?? 1)
      : 0;
  const reductions =
    getEventBuffAmount(match, side, "card-cost", active.key) +
    (isAbility
      ? getEventBuffAmount(match, side, "ability-cost", active.key)
      : 0);

  return Math.max(0, card.cost + tax + savantCost - encoderDiscount - reductions);
}

function eventTargetModes(commands: EventCommand[]): CardTargetMode[] {
  return commands.flatMap((command) => {
    if (command.type === "if")
      return [
        ...eventTargetModes(command.then),
        ...eventTargetModes(command.otherwise ?? []),
      ];
    if (command.type === "draw" || command.type === "log" || command.type === "fast-switch")
      return [];

    const team = command.team ?? (command.type === "damage" ? "opponent" : "self");
    const target =
      command.target ?? (command.type === "damage" ? "selected" : "current");
    if (target === "all") return ["all"];
    if (target === "selected") return ["target"];
    if (team === "self" && (target === "self" || target === "current"))
      return ["self"];
    return [];
  });
}

function selectedEventTeams(commands: EventCommand[]): CardTargetTeam[] {
  return commands.flatMap((command) => {
    if (command.type === "if")
      return [
        ...selectedEventTeams(command.then),
        ...selectedEventTeams(command.otherwise ?? []),
      ];
    if (command.type === "draw" || command.type === "log" || command.type === "fast-switch")
      return [];

    const team = command.team ?? (command.type === "damage" ? "opponent" : "self");
    const target =
      command.target ?? (command.type === "damage" ? "selected" : "current");
    if (target !== "selected") return [];
    return [team === "self" ? "self" : "opponent"];
  });
}

export function getCardTargetMode(card: CardDefinition): CardTargetMode {
  if (card.targeting) return card.targeting;
  if (card.events?.length) {
    const modes = eventTargetModes(card.events);
    if (modes.includes("target")) return "target";
    if (modes.includes("all")) return "all";
    if (modes.includes("self")) return "self";
    return "none";
  }

  switch (card.effect) {
    case "damage-all":
    case "damage-shield":
      return "all";
    case "damage-draw":
    case "damage-any":
    case "familiar":
    case "damage-forge":
    case "damage-barrier":
    case "elemental-damage":
    case "overload":
    case "damage-lock":
    case "heal":
    case "orb-transfer":
      return "target";
    case "shield":
    case "conjure-pip":
      return "self";
    case "bonus-damage":
      return card.id === "spell-lens" ? "self" : "target";
    default:
      return "none";
  }
}

export function getCardTargetTeam(card: CardDefinition): CardTargetTeam {
  if (card.events?.length) {
    const teams = new Set(selectedEventTeams(card.events));
    if (teams.size > 1) return "any";
    return [...teams][0] ?? "any";
  }

  switch (card.effect) {
    case "heal":
    case "orb-transfer":
      return "self";
    case "damage-draw":
    case "damage-any":
    case "familiar":
    case "damage-forge":
    case "damage-barrier":
    case "elemental-damage":
    case "overload":
    case "damage-lock":
      return "opponent";
    case "bonus-damage":
      return card.id === "spell-lens" ? "self" : "opponent";
    default:
      return "any";
  }
}

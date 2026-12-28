import { CARD_DEFINITIONS, CLASS_DEFINITIONS } from "./registry";
import type {
  CardDefinition,
  ClassDefinition,
  ClassId,
  GameRules,
} from "./types";

export type MatchupSummary = {
  games: number;
  youWins: number;
  rivalWins: number;
  draws: number;
  averageRounds: number;
  averageConjures: number;
  firstKnockouts: Partial<Record<ClassId, number>>;
};

export function buildDeck(
  classIds: ClassId[],
  cards = CARD_DEFINITIONS,
): string[] {
  const classAbilities = cards
    .filter(
      (card) => card.kind === "ability" && classIds.includes(card.classId!),
    )
    .flatMap((card) => [card.id, card.id]);
  const commonCards = cards
    .filter((card) => card.kind !== "ability")
    .flatMap((card) => [card.id, card.id]);
  return [...classAbilities, ...commonCards];
}

export function simulateMatchups(
  youTeam: ClassId[],
  rivalTeam: ClassId[],
  games: number,
  rules: GameRules,
  classes: ClassDefinition[] = CLASS_DEFINITIONS,
  cards: CardDefinition[] = CARD_DEFINITIONS,
): MatchupSummary {
  const definitions = new Map(classes.map((item) => [item.id, item]));
  const summary: MatchupSummary = {
    games,
    youWins: 0,
    rivalWins: 0,
    draws: 0,
    averageRounds: 0,
    averageConjures: 0,
    firstKnockouts: {},
  };
  let roundTotal = 0;
  let conjureTotal = 0;
  let randomSeed = 9341;
  const random = () => {
    randomSeed = (randomSeed * 16807) % 2147483647;
    return (randomSeed - 1) / 2147483646;
  };

  for (let game = 0; game < games; game += 1) {
    const teams = [youTeam, rivalTeam].map((team) =>
      team.map((id) => ({
        classId: id,
        hp: definitions.get(id)?.hp ?? rules.startingHp,
        orbs: rules.startingOrbs,
        pips: 0,
      })),
    );
    let totalConjures = 0;
    let firstKnockout: ClassId | undefined;
    let roundsPlayed = 0;

    for (let round = 1; round <= rules.roundLimit; round += 1) {
      roundsPlayed = round;
      for (const team of teams) {
        for (const fighter of team) {
          if (fighter.hp <= 0) continue;
          const definition = definitions.get(fighter.classId);
          fighter.orbs = Math.min(
            rules.orbCap,
            fighter.orbs +
              1 +
              (fighter.classId === "summoner"
                ? (definition?.passiveValues.amount ?? 1)
                : 0),
          );
        }
      }

      const initiative = (game + round) % 2 === 0 ? [0, 1] : [1, 0];
      for (const side of [...initiative, ...initiative]) {
        const attackers = teams[side].filter((fighter) => fighter.hp > 0);
        const targets = teams[1 - side].filter((fighter) => fighter.hp > 0);
        const attacker = attackers[0];
        const target = targets[0];
        if (!attacker || !target) continue;
        const definition = definitions.get(attacker.classId);
        const ability = cards.find(
          (card) =>
            card.kind === "ability" && card.classId === attacker.classId,
        );
        let damage = 3 + (random() < 0.28 ? 2 : 0);
        if (ability && attacker.orbs >= ability.cost && random() < 0.32) {
          attacker.orbs -= ability.cost;
          damage = ability.values.amount;
          if (
            ability.effect === "elemental-damage" &&
            attacker.classId === "infuser"
          )
            damage += definition?.passiveValues.amount ?? 1;
          attacker.pips = Math.min(3, attacker.pips + 1);
        } else if (definition && attacker.orbs >= definition.signatureCost) {
          attacker.orbs -= definition.signatureCost;
          damage = definition.signatureValues.amount;
          if (attacker.classId === "infuser")
            damage += definition.passiveValues.amount;
          attacker.pips = Math.min(3, attacker.pips + 1);
        } else {
          attacker.pips = Math.min(3, attacker.pips + 1);
        }
        if (
          attacker.pips >= (definition?.conjureCost ?? rules.conjureCost) &&
          definition
        ) {
          attacker.pips = 0;
          damage += definition.conjureValues.amount;
          totalConjures += 1;
        }
        target.hp -= Math.max(1, damage);
        if (target.hp <= 0 && !firstKnockout) firstKnockout = target.classId;
      }
      if (teams.some((team) => team.every((fighter) => fighter.hp <= 0))) break;
    }

    roundTotal += roundsPlayed;
    conjureTotal += totalConjures;
    const youHp = teams[0].reduce(
      (total, fighter) => total + Math.max(0, fighter.hp),
      0,
    );
    const rivalHp = teams[1].reduce(
      (total, fighter) => total + Math.max(0, fighter.hp),
      0,
    );
    if (teams[1].every((fighter) => fighter.hp <= 0) || youHp > rivalHp)
      summary.youWins += 1;
    else if (teams[0].every((fighter) => fighter.hp <= 0) || rivalHp > youHp)
      summary.rivalWins += 1;
    else summary.draws += 1;
    if (firstKnockout)
      summary.firstKnockouts[firstKnockout] =
        (summary.firstKnockouts[firstKnockout] ?? 0) + 1;
  }

  summary.averageRounds = Number((roundTotal / games).toFixed(1));
  summary.averageConjures = Number((conjureTotal / games).toFixed(1));
  return summary;
}

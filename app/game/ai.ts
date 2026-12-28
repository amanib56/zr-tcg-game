import { getCardCost, getEventBuffAmount } from "./event-system";
import type {
  AiDifficulty,
  AiPersonality,
  CardDefinition,
  ClassDefinition,
  EventCommand,
  EventCondition,
  EventTarget,
  EventTeam,
  ClassId,
  GameRules,
} from "./types";
import type { Fighter, MatchState, SideId } from "./session-types";

export type AiChoice = { command: string; targetKey?: string };
type AiMode = "attack" | "defense" | "setup" | "switch" | "end";
type Candidate = AiChoice & { score: number; mode: AiMode };

function otherSide(side: SideId): SideId {
  return side === "you" ? "enemy" : "you";
}

function activeFighter(match: MatchState, side: SideId) {
  const player = match.sides[side];
  return (
    player.fighters.find(
      (fighter) => fighter.key === player.activeKey && !fighter.ko,
    ) ?? player.fighters.find((fighter) => !fighter.ko)
  );
}

function maxHp(fighter: Fighter, classes: ClassDefinition[]) {
  return classes.find((item) => item.id === fighter.classId)?.hp ?? fighter.hp;
}

function resolveTargets(
  match: MatchState,
  side: SideId,
  team: EventTeam,
  target: EventTarget,
  selectedKey?: string,
): { side: SideId; fighter: Fighter }[] {
  const targetSide = team === "self" ? side : otherSide(side);
  const player = match.sides[targetSide];
  const active = activeFighter(match, targetSide);
  if (target === "all")
    return player.fighters
      .filter((fighter) => !fighter.ko)
      .map((fighter) => ({ side: targetSide, fighter }));
  if (target === "self" || target === "current")
    return active ? [{ side: targetSide, fighter: active }] : [];
  if (target === "selected") {
    const fighter =
      player.fighters.find(
        (item) => item.key === selectedKey && !item.ko,
      ) ?? active;
    return fighter ? [{ side: targetSide, fighter }] : [];
  }
  const activeIndex = player.fighters.findIndex(
    (fighter) => fighter.key === player.activeKey,
  );
  const step = target === "previous" ? -1 : 1;
  for (
    let index = activeIndex + step;
    index >= 0 && index < player.fighters.length;
    index += step
  ) {
    const fighter = player.fighters[index];
    if (fighter && !fighter.ko) return [{ side: targetSide, fighter }];
  }
  return [];
}

function conditionIsMet(
  match: MatchState,
  side: SideId,
  condition: EventCondition,
  selectedKey?: string,
) {
  if (condition.type === "round-at-least")
    return match.round >= condition.value;
  if (condition.type === "round-at-most")
    return match.round <= condition.value;
  const targets = resolveTargets(
    match,
    side,
    condition.team ?? "self",
    condition.target ?? "current",
    selectedKey,
  );
  switch (condition.type) {
    case "hp-at-least":
      return targets.some(({ fighter }) => fighter.hp >= condition.value);
    case "hp-at-most":
      return targets.some(({ fighter }) => fighter.hp <= condition.value);
    case "orbs-at-least":
      return targets.some(({ fighter }) => fighter.orbs >= condition.value);
    case "class-is":
      return targets.some(({ fighter }) => fighter.classId === condition.classId);
    case "has-equipment":
      return targets.some(({ fighter }) =>
        condition.equipment
          ? fighter.equipment === condition.equipment
          : Boolean(fighter.equipment),
      );
    case "has-buff": {
      const buffSide = condition.team === "opponent" ? otherSide(side) : side;
      return match.eventBuffs.some(
        (buff) =>
          buff.side === buffSide &&
          buff.stat === condition.stat &&
          (!buff.fighterKey ||
            targets.some(({ fighter }) => fighter.key === buff.fighterKey)),
      );
    }
  }
}

function scoreDamage(targets: Fighter[], amount: number, aoe = false) {
  return targets.reduce((score, target) => {
    const damage = Math.max(
      0,
      amount - (aoe && target.classId === "shaper" ? 1 : 0),
    );
    const damageAfterShield = Math.max(0, damage - target.shield);
    return (
      score +
      Math.min(damage, target.hp + target.shield) * 1.15 +
      (damageAfterShield >= target.hp && damageAfterShield > 0 ? 4 : 0)
    );
  }, 0);
}

function scoreCommands(
  commands: EventCommand[],
  match: MatchState,
  side: SideId,
  actor: Fighter,
  classes: ClassDefinition[],
  rules: GameRules,
  targetKey?: string,
): number {
  let score = 0;
  for (const command of commands) {
    if (command.type === "if") {
      score += scoreCommands(
        conditionIsMet(match, side, command.condition, targetKey)
          ? command.then
          : (command.otherwise ?? []),
        match,
        side,
        actor,
        classes,
        rules,
        targetKey,
      );
      continue;
    }
    if (command.type === "damage") {
      const damageTarget =
        command.target === "all" ? "all" : "current";
      const targets = resolveTargets(
        match,
        side,
        command.team ?? "opponent",
        damageTarget,
        targetKey,
      ).map(({ fighter }) => fighter);
      score += scoreDamage(
        targets,
        command.amount + getEventBuffAmount(match, side, "damage", actor.key),
      );
    } else if (command.type === "heal") {
      const targets = resolveTargets(
        match,
        side,
        command.team ?? "self",
        command.target ?? "current",
        targetKey,
      );
      score += targets.reduce(
        (total, { fighter }) =>
          total +
          Math.min(
            command.amount,
            Math.max(0, maxHp(fighter, classes) - fighter.hp),
          ) *
            1.25,
        0,
      );
    } else if (command.type === "shield") {
      const targets = resolveTargets(
        match,
        side,
        command.team ?? "self",
        command.target ?? "current",
        targetKey,
      );
      score += targets.reduce(
        (total, { fighter }) =>
          total +
          Math.min(
            command.amount,
            Math.max(0, rules.shieldCap - fighter.shield),
          ) *
            0.85,
        0,
      );
    } else if (command.type === "orbs" || command.type === "pips") {
      const targets = resolveTargets(
        match,
        side,
        command.team ?? "self",
        command.target ?? "current",
        targetKey,
      );
      score += targets.reduce((total, { fighter }) => {
        const current = command.type === "orbs" ? fighter.orbs : fighter.pips;
        const cap = command.type === "orbs" ? rules.orbCap : rules.conjureCost;
        return (
          total +
          Math.min(command.amount, Math.max(0, cap - current)) * 0.6
        );
      }, 0);
    } else if (command.type === "draw") {
      score += Math.min(command.amount, match.sides[side].deck.length) * 0.8;
    } else if (command.type === "buff") {
      const duration = command.duration === 0 ? 3 : command.duration;
      const weight =
        command.stat === "damage"
          ? 1.3
          : command.stat === "switch-cost"
            ? 0.8
            : 1.5;
      score += command.amount * weight * Math.min(3, duration);
    } else if (command.type === "fast-switch") {
      score += 1.1;
    } else if (command.type === "equip") {
      score += actor.equipment === command.item ? 0.1 : 1.4;
    }
  }
  return score;
}

function scoreEffect(
  effect: CardDefinition["effect"],
  amount: number,
  secondary: number,
  match: MatchState,
  side: SideId,
  actor: Fighter,
  classes: ClassDefinition[],
  rules: GameRules,
  targetKey?: string,
): number {
  const own = match.sides[side];
  const rival = match.sides[otherSide(side)];
  const foe =
    rival.fighters.find(
      (fighter) => fighter.key === targetKey && !fighter.ko,
    ) ?? activeFighter(match, otherSide(side));
  const foes = rival.fighters.filter((fighter) => !fighter.ko);
  switch (effect) {
    case "damage-all":
    case "damage-shield":
      return (
        scoreDamage(foes, amount, true) +
        (effect === "damage-shield"
          ? Math.min(secondary, rules.shieldCap - actor.shield) * 0.9
          : 0)
      );
    case "damage-draw":
      return (
        scoreDamage(foe ? [foe] : [], amount) +
        Math.min(1, own.deck.length) * 0.8
      );
    case "damage-any":
    case "elemental-damage":
    case "overload":
    case "damage-lock":
    case "damage-forge":
    case "familiar":
      return (
        scoreDamage(foe ? [foe] : [], amount) +
        (effect === "damage-forge" && !actor.equipment ? 0.8 : 0)
      );
    case "damage-barrier":
      return (
        scoreDamage(foe ? [foe] : [], amount) +
        Math.min(secondary, rules.shieldCap - actor.shield) * 0.9
      );
    case "heal":
      {
        const target = own.fighters.find(
          (fighter) => fighter.key === targetKey && !fighter.ko,
        ) ?? activeFighter(match, side);
        return target
          ? Math.min(
              amount,
              Math.max(0, maxHp(target, classes) - target.hp),
            ) * 1.25
          : 0;
      }
    case "draw":
      return Math.min(amount, own.deck.length) * 0.8;
    case "recover":
      return Math.min(3, own.discard.length) * 1.1;
    case "orb-transfer": {
      const donor = own.fighters.find(
        (fighter) =>
          fighter.key === targetKey &&
          fighter.key !== actor.key &&
          !fighter.ko,
      );
      return donor
        ? Math.min(amount, donor.orbs, rules.orbCap - actor.orbs) * 0.65
        : 0;
    }
    case "conjure-pip":
      return Math.min(amount, rules.conjureCost - actor.pips) * 0.7;
    case "free-switch":
      return 1.2;
    case "shield":
      return Math.min(amount, rules.shieldCap - actor.shield) * 0.9;
    case "bonus-damage":
      return foe ? scoreDamage([foe], amount) + secondary * 0.25 : 0.5;
    default:
      return 0;
  }
}

function eventLeaves(
  commands: EventCommand[],
  match: MatchState,
  side: SideId,
  selectedKey?: string,
): EventCommand[] {
  return commands.flatMap((command) =>
    command.type === "if"
      ? eventLeaves(
          conditionIsMet(match, side, command.condition, selectedKey)
            ? command.then
            : (command.otherwise ?? []),
          match,
          side,
          selectedKey,
        )
      : [command],
  );
}

function chooseTarget(
  match: MatchState,
  side: SideId,
  classes: ClassDefinition[],
  card?: CardDefinition,
): string | undefined {
  const own = match.sides[side];
  const opponent = match.sides[otherSide(side)];
  const injured = own.fighters
    .filter((fighter) => !fighter.ko && fighter.hp < maxHp(fighter, classes))
    .sort(
      (left, right) =>
        left.hp / maxHp(left, classes) - right.hp / maxHp(right, classes),
    )[0];
  if (card?.effect === "heal") return injured?.key ?? own.activeKey;
  if (card?.effect === "orb-transfer")
    return own.fighters
      .filter((fighter) => !fighter.ko && fighter.key !== own.activeKey)
      .sort((left, right) => right.orbs - left.orbs)[0]?.key;
  const targetCommand = card?.events
    ? eventLeaves(card.events, match, side).find(
        (command) =>
          command.type === "damage" ||
          command.type === "heal" ||
          command.type === "shield" ||
          command.type === "orbs" ||
          command.type === "pips" ||
          command.type === "equip",
      )
    : undefined;
  const targetTeam =
    targetCommand && "team" in targetCommand
      ? (targetCommand.team ??
        (targetCommand.type === "damage" ? "opponent" : "self"))
      : "opponent";
  if (targetTeam === "self") {
    if (targetCommand?.type === "heal") return injured?.key ?? own.activeKey;
    return own.activeKey;
  }
  if (
    targetCommand?.type === "damage" ||
    (card &&
      [
        "damage-draw",
        "damage-any",
        "familiar",
        "damage-forge",
        "damage-barrier",
        "elemental-damage",
        "overload",
        "damage-lock",
      ].includes(card.effect))
  )
    return opponent.activeKey;
  return opponent.fighters
    .filter((fighter) => !fighter.ko)
    .sort((left, right) => left.hp + left.shield - (right.hp + right.shield))[0]
    ?.key;
}

function containsCommand(
  commands: EventCommand[],
  types: EventCommand["type"][],
): boolean {
  return commands.some(
    (command) =>
      types.includes(command.type) ||
      (command.type === "if" &&
        (containsCommand(command.then, types) ||
          containsCommand(command.otherwise ?? [], types))),
  );
}

function modeForCard(card: CardDefinition): AiMode {
  if (
    card.kind === "ability" ||
    (card.events && containsCommand(card.events, ["damage"])) ||
    [
      "damage-draw",
      "damage-any",
      "damage-all",
      "damage-shield",
      "damage-forge",
      "damage-barrier",
      "elemental-damage",
      "overload",
      "damage-lock",
      "bonus-damage",
    ].includes(card.effect)
  )
    return "attack";
  if (
    card.effect === "heal" ||
    card.effect === "shield" ||
    (card.events && containsCommand(card.events, ["heal", "shield"]))
  )
    return "defense";
  return card.kind === "equipment" || card.kind === "support"
    ? "setup"
    : "attack";
}

type StartingProfile = { attack: number; defense: number; setup: number };

function scoreStartingCommands(commands: EventCommand[]): StartingProfile {
  const score: StartingProfile = { attack: 0, defense: 0, setup: 0 };
  for (const command of commands) {
    if (command.type === "if") {
      const thenScore = scoreStartingCommands(command.then);
      const elseScore = scoreStartingCommands(command.otherwise ?? []);
      score.attack += (thenScore.attack + elseScore.attack) / 2;
      score.defense += (thenScore.defense + elseScore.defense) / 2;
      score.setup += (thenScore.setup + elseScore.setup) / 2;
    } else if (command.type === "damage") score.attack += command.amount;
    else if (command.type === "heal" || command.type === "shield")
      score.defense += command.amount;
    else if (
      command.type === "draw" ||
      command.type === "orbs" ||
      command.type === "pips"
    )
      score.setup += command.amount;
    else if (command.type === "buff")
      score[command.stat === "damage" ? "attack" : "setup"] += command.amount;
    else if (command.type === "fast-switch" || command.type === "equip")
      score.setup += 1;
  }
  return score;
}

function scoreStartingEffect(
  effect: CardDefinition["effect"],
  amount: number,
  secondary: number,
): StartingProfile {
  if (
    effect === "damage-all" ||
    effect === "damage-draw" ||
    effect === "damage-any" ||
    effect === "familiar" ||
    effect === "damage-forge" ||
    effect === "elemental-damage" ||
    effect === "overload" ||
    effect === "damage-lock" ||
    effect === "bonus-damage"
  )
    return {
      attack: amount,
      defense: 0,
      setup: effect === "damage-draw" ? 0.75 : 0,
    };
  if (effect === "damage-shield" || effect === "damage-barrier")
    return { attack: amount, defense: secondary, setup: 0 };
  if (effect === "heal" || effect === "shield")
    return { attack: 0, defense: amount, setup: 0 };
  if (
    effect === "draw" ||
    effect === "orb-transfer" ||
    effect === "conjure-pip" ||
    effect === "free-switch"
  )
    return { attack: 0, defense: 0, setup: amount };
  return { attack: 0, defense: 0, setup: 0 };
}

export function chooseAiStartingClass(
  team: ClassId[],
  classes: ClassDefinition[],
  difficulty: AiDifficulty,
  personality: AiPersonality,
): ClassId {
  const candidates = team.flatMap((id) => {
    const definition = classes.find((item) => item.id === id);
    if (!definition) return [];

    const signature = definition.signatureEvents?.length
      ? scoreStartingCommands(definition.signatureEvents)
      : scoreStartingEffect(
          definition.signatureEffect,
          definition.signatureValues.amount,
          definition.signatureValues.secondary,
        );
    const conjure = definition.conjureEvents?.length
      ? scoreStartingCommands(definition.conjureEvents)
      : scoreStartingEffect(
          definition.conjureEffect,
          definition.conjureValues.amount,
          definition.conjureValues.secondary,
        );
    const passive = scoreStartingCommands(
      (definition.passiveEvents ?? [])
        .filter((page) => page.trigger === "round-start")
        .flatMap((page) => page.commands),
    );
    const attack = signature.attack * 0.65 + conjure.attack * 0.35;
    const defense =
      definition.hp * 0.08 +
      signature.defense * 0.65 +
      conjure.defense * 0.35;
    const setup =
      signature.setup * 0.65 + conjure.setup * 0.35 + passive.setup;
    const weights = {
      balanced: { attack: 1, defense: 1, setup: 1 },
      aggressive: { attack: 1.4, defense: 0.7, setup: 0.8 },
      cautious: { attack: 0.75, defense: 1.5, setup: 1 },
      setup: { attack: 0.8, defense: 1, setup: 1.4 },
      clueless: { attack: 1, defense: 1, setup: 1 },
    }[personality];
    const noise = { easy: 2.8, normal: 1.2, hard: 0.45, expert: 0.08 }[
      difficulty
    ];

    return [
      {
        id,
        score:
          attack * weights.attack +
          defense * weights.defense +
          setup * weights.setup +
          (Math.random() - 0.5) * noise,
      },
    ];
  });

  if (!candidates.length)
    throw new Error("The rival team has no valid starting character.");
  if (personality === "clueless")
    return candidates[Math.floor(Math.random() * candidates.length)]!.id;

  candidates.sort((left, right) => right.score - left.score);
  return candidates[0]!.id;
}

export function chooseAiAction(
  match: MatchState,
  rules: GameRules,
  classes: ClassDefinition[],
  cards: CardDefinition[],
  difficulty: AiDifficulty,
  personality: AiPersonality,
): AiChoice {
  const side: SideId = "enemy";
  const own = match.sides[side];
  const actor = activeFighter(match, side);
  if (!actor) return { command: "end" };
  const definition = classes.find((item) => item.id === actor.classId);
  if (!definition) return { command: "end" };
  const choices: Candidate[] = [{ command: "end", score: 0.25, mode: "end" }];
  const attackTarget = activeFighter(match, "you")?.key;
  const abilityDiscount = getEventBuffAmount(
    match,
    side,
    "ability-cost",
    actor.key,
  );
  const signatureCost = Math.max(
    0,
    definition.signatureCost +
      (match.costTax[side] ? 1 : 0) -
      abilityDiscount,
  );
  if (actor.orbs >= signatureCost) {
    const score = definition.signatureEvents?.length
      ? scoreCommands(
          definition.signatureEvents,
          match,
          side,
          actor,
          classes,
          rules,
          attackTarget,
        )
      : scoreEffect(
          definition.signatureEffect,
          definition.signatureValues.amount,
          definition.signatureValues.secondary,
          match,
          side,
          actor,
          classes,
          rules,
          attackTarget,
        );
    choices.push({
      command: "signature",
      targetKey: attackTarget,
      score: score - signatureCost * 0.42 + 0.8,
      mode: "attack",
    });
  }
  const conjureCost = Math.max(
    0,
    definition.conjureCost - abilityDiscount,
  );
  if (actor.pips >= conjureCost) {
    const score = definition.conjureEvents?.length
      ? scoreCommands(
          definition.conjureEvents,
          match,
          side,
          actor,
          classes,
          rules,
          attackTarget,
        )
      : scoreEffect(
          definition.conjureEffect,
          definition.conjureValues.amount,
          definition.conjureValues.secondary,
          match,
          side,
          actor,
          classes,
          rules,
          attackTarget,
        );
    choices.push({
      command: "conjure",
      targetKey: attackTarget,
      score: score + 1.2,
      mode: "attack",
    });
  }
  if (
    own.summons < rules.maxSummonsPerRound &&
    actor.orbs < rules.orbCap
  )
    choices.push({
      command: "summon",
      score: 0.7 + (rules.orbCap - actor.orbs) * 0.3,
      mode: "setup",
    });
  for (const cardId of new Set(own.hand)) {
    const card = cards.find((item) => item.id === cardId);
    if (!card) continue;
    const healing = card.effect === "heal";
    if (
      (card.kind === "ability" &&
        card.classId !== actor.classId &&
        actor.classId !== "savant") ||
      (card.kind === "support" && !healing && own.supportPlayed) ||
      (card.id === "mana-gift" && own.manaGiftUsed)
    )
      continue;
    const cost = getCardCost(match, side, card, actor, classes);
    if (actor.orbs < cost) continue;
    const targetKey = chooseTarget(match, side, classes, card) ?? attackTarget;
    const score = card.events?.length
      ? scoreCommands(
          card.events,
          match,
          side,
          actor,
          classes,
          rules,
          targetKey,
        )
      : scoreEffect(
          card.effect,
          card.values.amount,
          card.values.secondary,
          match,
          side,
          actor,
          classes,
          rules,
          targetKey,
        );
    choices.push({
      command: `card:${card.id}`,
      targetKey,
      score: score - cost * 0.4 + (card.kind === "ability" ? 0.5 : 0),
      mode: modeForCard(card),
    });
  }
  for (const bench of own.fighters) {
    if (bench.ko || bench.key === own.activeKey) continue;
    const switchCost = Math.max(
      0,
      1 - getEventBuffAmount(match, side, "switch-cost", actor.key),
    );
    if (!own.freeSwitch && actor.orbs < switchCost) continue;
    const activeRatio = actor.hp / maxHp(actor, classes);
    const benchRatio = bench.hp / maxHp(bench, classes);
    choices.push({
      command: "switch",
      targetKey: bench.key,
      score:
        0.15 +
        Math.max(0, 0.4 - activeRatio) * 5 +
        Math.max(0, benchRatio - activeRatio) * 2 -
        switchCost * 0.3,
      mode: "switch",
    });
  }
  const personalityBonus = (choice: Candidate) => {
    if (personality === "aggressive" && choice.mode === "attack") return 2;
    if (personality === "cautious" && choice.mode === "defense") return 2;
    if (
      personality === "cautious" &&
      choice.mode === "switch" &&
      actor.hp / maxHp(actor, classes) < 0.45
    )
      return 3;
    if (personality === "setup" && choice.mode === "setup") return 1.6;
    if (personality === "setup" && choice.mode === "defense") return 0.6;
    return 0;
  };
  if (personality === "clueless") {
    const randomChoices = choices.filter(
      (choice) => choice.mode !== "end" || Math.random() < 0.5,
    );
    const pick =
      randomChoices[Math.floor(Math.random() * randomChoices.length)];
    return pick
      ? { command: pick.command, targetKey: pick.targetKey }
      : { command: "end" };
  }
  const noise: Record<AiDifficulty, number> = {
    easy: 2.8,
    normal: 1.2,
    hard: 0.45,
    expert: 0.08,
  };
  const mistakeChance: Record<AiDifficulty, number> = {
    easy: 0.55,
    normal: 0.2,
    hard: 0.05,
    expert: 0,
  };
  const ranked = choices
    .map((choice) => ({
      ...choice,
      score:
        choice.score +
        personalityBonus(choice) +
        (Math.random() - 0.5) * noise[difficulty],
    }))
    .sort((left, right) => right.score - left.score);
  const choice =
    Math.random() < mistakeChance[difficulty] && ranked.length > 1
      ? ranked[Math.floor(Math.random() * Math.min(3, ranked.length))]
      : ranked[0];
  return choice
    ? { command: choice.command, targetKey: choice.targetKey }
    : { command: "end" };
}

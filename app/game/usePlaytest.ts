"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  CARD_DEFINITIONS,
  CLASS_DEFINITIONS,
  DEFAULT_RULES,
  EQUIPMENT,
  classById,
} from "./registry";
import { buildDeck, type MatchupSummary } from "./engine";
import { chooseAiAction, chooseAiStartingClass } from "./ai";
import type {
  AiDifficulty,
  AiPersonality,
  CardDefinition,
  ClassDefinition,
  ClassId,
  EffectId,
  EventCommand,
  EventCondition,
  EventTarget,
  EventTeam,
  EventTrigger,
  GameRules,
  TunableValues,
} from "./types";
import type {
  Fighter,
  MatchState,
  MoveAnimation,
  SideId,
  ViewId,
} from "./session-types";
import type { ActionItem } from "./components/ActionRail";
import {
  getCardCost,
  getCardTargetMode,
  getEventBuffAmount,
} from "./event-system";
import { playSound, startBattleMusic, stopBattleMusic } from "./audio";

const DAMAGE_EFFECTS: ReadonlySet<EffectId> = new Set([
  "damage-draw",
  "damage-any",
  "damage-all",
  "familiar",
  "damage-shield",
  "damage-forge",
  "damage-barrier",
  "elemental-damage",
  "overload",
  "damage-lock",
]);

function commandsDealDamage(commands: EventCommand[]): boolean {
  return commands.some(
    (command) =>
      command.type === "damage" ||
      (command.type === "if" &&
        (commandsDealDamage(command.then) ||
          commandsDealDamage(command.otherwise ?? []))),
  );
}

function shuffled<T>(items: T[]): T[] {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(Math.random() * (index + 1));
    [result[index], result[swap]] = [result[swap], result[index]];
  }
  return result;
}

function drawCards(player: MatchState["sides"][SideId], count: number, limit: number) {
  const drawn = player.deck.splice(0, Math.max(0, Math.trunc(count)));
  player.hand.push(...drawn);
  if (player.hand.length > limit)
    player.discard.push(...player.hand.splice(limit));
  return drawn.length;
}

export function activeFighter(state: MatchState, side: SideId) {
  const fighters = state.sides[side].fighters;
  return (
    fighters.find(
      (fighter) => fighter.key === state.sides[side].activeKey && !fighter.ko,
    ) ?? fighters.find((fighter) => !fighter.ko)
  );
}

function createMatch(
  youTeam: ClassId[],
  enemyTeam: ClassId[],
  youStartingClass: ClassId,
  enemyStartingClass: ClassId,
  youDeck: string[],
  enemyDeck: string[],
  rules: GameRules,
  classes: ClassDefinition[],
): MatchState {
  const makeSide = (
    team: ClassId[],
    deckIds: string[],
    side: SideId,
    startingClass: ClassId,
  ) => {
    const fighters = team.map((classId, index) => {
      const definition = classes.find((item) => item.id === classId)!;
      return {
        key: `${side}-${classId}-${index}`,
        classId,
        hp: definition.hp,
        orbs: Math.min(rules.orbCap, rules.startingOrbs + 1),
        shield: 0,
        pips: 0,
        ko: false,
      };
    });
    const drawPile = shuffled(deckIds);
    return {
      fighters,
      activeKey:
        fighters.find((fighter) => fighter.classId === startingClass)?.key ??
        fighters[0]?.key ??
        "",
      deck: drawPile,
      hand: drawPile.splice(0, rules.openingHand),
      discard: [],
      ended: false,
      summons: 0,
      supportPlayed: false,
      manaGiftUsed: false,
      freeSwitch: false,
    };
  };
  const first: SideId = Math.random() < 0.5 ? "you" : "enemy";
  const sides = {
    you: makeSide(youTeam, youDeck, "you", youStartingClass),
    enemy: makeSide(enemyTeam, enemyDeck, "enemy", enemyStartingClass),
  };
  const second = first === "you" ? "enemy" : "you";
  const secondStartingFighter = sides[second].fighters.find(
    (fighter) => fighter.key === sides[second].activeKey,
  );
  if (secondStartingFighter)
    secondStartingFighter.orbs = Math.min(
      rules.orbCap,
      secondStartingFighter.orbs + rules.secondPlayerOrbBonus,
    );
  const state: MatchState = {
    sides,
    round: 1,
    turn: first,
    firstNext: first,
    log: [
      `Round 1 · ${first === "you" ? "You" : "The rival"} take the first turn.`,
    ],
    hasActed: false,
    mulliganUsed: false,
    costTax: { you: false, enemy: false },
    lockedSwitch: { you: false, enemy: false },
    eventBuffs: [],
    combatEvents: [],
  };
  for (const side of ["you", "enemy"] as const)
    runPassiveEvents(state, side, "round-start", undefined, rules, classes);
  runPassiveEvents(
    state,
    state.turn,
    "turn-start",
    undefined,
    rules,
    classes,
    activeFighter(state, state.turn)?.key,
  );
  return state;
}

function getEventTargets(
  state: MatchState,
  side: SideId,
  team: EventTeam,
  target: EventTarget,
  selectedTarget: string | undefined,
  actorKey: string | undefined,
): { side: SideId; fighter: Fighter }[] {
  const targetSide: SideId =
    team === "self" ? side : side === "you" ? "enemy" : "you";
  const player = state.sides[targetSide];
  const living = player.fighters.filter((fighter) => !fighter.ko);
  if (target === "all")
    return living.map((fighter) => ({ side: targetSide, fighter }));
  if (target === "self") {
    const actor =
      targetSide === side
        ? player.fighters.find(
            (fighter) => fighter.key === actorKey && !fighter.ko,
          )
        : undefined;
    const fighter = actor ?? activeFighter(state, targetSide);
    return fighter ? [{ side: targetSide, fighter }] : [];
  }
  if (target === "selected") {
    const selected = player.fighters.find(
      (fighter) => fighter.key === selectedTarget && !fighter.ko,
    );
    const fighter = selected ?? activeFighter(state, targetSide);
    return fighter ? [{ side: targetSide, fighter }] : [];
  }
  if (target === "current") {
    const fighter = activeFighter(state, targetSide);
    return fighter ? [{ side: targetSide, fighter }] : [];
  }
  const activeIndex = player.fighters.findIndex(
    (fighter) => fighter.key === player.activeKey,
  );
  const direction = target === "previous" ? -1 : 1;
  for (
    let index = activeIndex + direction;
    index >= 0 && index < player.fighters.length;
    index += direction
  ) {
    const fighter = player.fighters[index];
    if (fighter && !fighter.ko) return [{ side: targetSide, fighter }];
  }
  return [];
}

function eventConditionMet(
  state: MatchState,
  side: SideId,
  actorKey: string | undefined,
  selectedTarget: string | undefined,
  condition: EventCondition,
): boolean {
  if (condition.type === "round-at-least")
    return state.round >= condition.value;
  if (condition.type === "round-at-most")
    return state.round <= condition.value;
  const targets = getEventTargets(
    state,
    side,
    condition.team ?? "self",
    condition.target ?? "current",
    selectedTarget,
    actorKey,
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
      const buffSide =
        condition.team === "opponent"
          ? side === "you"
            ? "enemy"
            : "you"
          : side;
      return state.eventBuffs.some(
        (buff) =>
          buff.side === buffSide &&
          buff.stat === condition.stat &&
          (!buff.fighterKey ||
            targets.some(({ fighter }) => fighter.key === buff.fighterKey)),
      );
    }
  }
}

function executeEventCommands(
  state: MatchState,
  side: SideId,
  actorKey: string | undefined,
  selectedTarget: string | undefined,
  commands: EventCommand[],
  rules: GameRules,
  classes: ClassDefinition[],
  sourceId: string,
  depth = 0,
) {
  if (depth > 16) {
    state.log.unshift("Event chain stopped at the recursion limit.");
    return;
  }
  for (const command of commands) {
    if (command.type === "if") {
      executeEventCommands(
        state,
        side,
        actorKey,
        selectedTarget,
        eventConditionMet(state, side, actorKey, selectedTarget, command.condition)
          ? command.then
          : (command.otherwise ?? []),
        rules,
        classes,
        sourceId,
        depth + 1,
      );
      continue;
    }
    if (command.type === "log") {
      state.log.unshift(command.text);
      continue;
    }
    if (command.type === "draw") {
      const drawn = drawCards(state.sides[side], command.amount, rules.handLimit);
      state.log.unshift(`${sourceId}: draw ${drawn}.`);
      continue;
    }
    if (command.type === "fast-switch") {
      const duration = Math.trunc(command.duration ?? 0);
      if (duration <= 0) state.sides[side].freeSwitch = true;
      else
        state.eventBuffs.push({
          id: `${sourceId}-${side}-${state.round}-${state.eventBuffs.length}`,
          side,
          stat: "switch-cost",
          amount: 1,
          roundsLeft: duration,
        });
      continue;
    }
    if (command.type === "buff") {
      const team = command.team ?? "self";
      const targets = getEventTargets(
        state,
        side,
        team,
        command.target ?? "current",
        selectedTarget,
        actorKey,
      );
      const targetSide: SideId =
        team === "self" ? side : side === "you" ? "enemy" : "you";
      const duration = Math.trunc(command.duration);
      for (const target of targets) {
        state.eventBuffs.push({
          id: `${sourceId}-${target.fighter.key}-${state.round}-${state.eventBuffs.length}`,
          side: targetSide,
          fighterKey:
            command.stat === "damage" ? target.fighter.key : undefined,
          stat: command.stat,
          amount: command.amount,
          roundsLeft: duration > 0 ? duration : 0,
        });
      }
      continue;
    }
    const team =
      "team" in command
        ? (command.team ?? (command.type === "damage" ? "opponent" : "self"))
        : command.type === "damage"
          ? "opponent"
          : "self";
    const targets = getEventTargets(
      state,
      side,
      team,
      command.target ?? (command.type === "damage" ? "selected" : "current"),
      selectedTarget,
      actorKey,
    );
    for (const target of targets) {
      if (command.type === "damage") {
        const attack = attackDamage(
          state,
          side,
          target.side,
          target.fighter,
          command.amount,
          command.target === "all",
          classes,
          rules,
          actorKey,
          depth + 1,
        );
        state.log.unshift(
          `${sourceId} · ${classById(attack.fighter.classId).name} takes ${attack.amount} damage.`,
        );
      } else if (command.type === "heal") {
        const maxHp =
          classes.find((item) => item.id === target.fighter.classId)?.hp ??
          target.fighter.hp;
        const healed = Math.min(
          Math.max(0, maxHp - target.fighter.hp),
          Math.max(0, command.amount),
        );
        target.fighter.hp += healed;
        recordCombatEvent(state, target.side, target.fighter, "heal", healed);
      } else if (command.type === "shield") {
        target.fighter.shield = Math.min(
          rules.shieldCap,
          Math.max(0, target.fighter.shield + command.amount),
        );
      } else if (command.type === "orbs") {
        target.fighter.orbs = Math.min(
          rules.orbCap,
          Math.max(0, target.fighter.orbs + command.amount),
        );
      } else if (command.type === "pips") {
        target.fighter.pips = Math.min(
          rules.conjureCost,
          Math.max(0, target.fighter.pips + command.amount),
        );
      } else if (command.type === "equip") {
        target.fighter.equipment = command.item;
      }
    }
  }
}

function runPassiveEvents(
  state: MatchState,
  side: SideId,
  trigger: EventTrigger,
  selectedTarget: string | undefined,
  rules: GameRules,
  classes: ClassDefinition[],
  actorKey?: string,
  depth = 0,
) {
  if (depth > 16) {
    state.log.unshift("Event chain stopped at the recursion limit.");
    return;
  }
  const fighters =
    trigger === "round-start" || trigger === "card-played"
      ? state.sides[side].fighters.filter((fighter) => !fighter.ko)
      : [state.sides[side].fighters.find((fighter) => fighter.key === actorKey)]
          .filter((fighter): fighter is Fighter => Boolean(fighter && !fighter.ko));
  for (const fighter of fighters) {
    const definition = classes.find((item) => item.id === fighter.classId);
    if (!definition) continue;
    const pages = (definition.passiveEvents ?? [])
      .filter((page) => page.trigger === trigger)
      .sort((left, right) => (right.priority ?? 0) - (left.priority ?? 0));
    for (const page of pages) {
      if (
        (page.condition &&
          !eventConditionMet(
            state,
            side,
            fighter.key,
            selectedTarget,
            page.condition,
          ))
      )
        continue;
      executeEventCommands(
        state,
        side,
        fighter.key,
        selectedTarget,
        page.commands,
        rules,
        classes,
        `${definition.name} passive`,
        depth + 1,
      );
    }
  }
}

function recordCombatEvent(
  state: MatchState,
  side: SideId,
  fighter: Fighter,
  kind: "damage" | "heal",
  amount: number,
) {
  if (amount <= 0) return;
  const now = Date.now();
  state.combatEvents.push({
    id: `${now}-${state.combatEvents.length}`,
    side,
    fighterKey: fighter.key,
    kind,
    amount,
    expiresAt: now + 2000,
  });
}

function dealDamage(
  state: MatchState,
  side: SideId,
  fighter: Fighter,
  amount: number,
  aoe: boolean,
  classes: ClassDefinition[],
  rules: GameRules,
  eventDepth = 0,
) {
  const reduction =
    aoe && fighter.classId === "shaper"
      ? (classes.find((item) => item.id === "shaper")?.passiveValues.amount ??
        1)
      : 0;
  let damage = Math.max(0, amount - reduction);
  recordCombatEvent(state, side, fighter, "damage", damage);
  const absorbed = Math.min(fighter.shield, damage);
  fighter.shield -= absorbed;
  damage -= absorbed;
  fighter.hp = Math.max(0, fighter.hp - damage);
  if (fighter.hp === 0) {
    fighter.ko = true;
    fighter.orbs = 0;
    fighter.pips = 0;
    fighter.shield = 0;
    fighter.equipment = undefined;
    if (state.sides[side].activeKey === fighter.key)
      state.sides[side].activeKey =
        state.sides[side].fighters.find((item) => !item.ko)?.key ?? "";
  }
  if (!fighter.ko)
    runPassiveEvents(
      state,
      side,
      "damage-taken",
      undefined,
      rules,
      classes,
      fighter.key,
      eventDepth,
    );
}

function attackDamage(
  state: MatchState,
  side: SideId,
  targetSide: SideId,
  target: Fighter,
  amount: number,
  aoe: boolean,
  classes: ClassDefinition[],
  rules: GameRules,
  actorKey?: string,
  eventDepth = 0,
) {
  const actor =
    state.sides[side].fighters.find(
      (fighter) => fighter.key === actorKey && !fighter.ko,
    ) ?? activeFighter(state, side);
  const equipment = actor?.equipment
    ? EQUIPMENT[actor.equipment]
    : undefined;
  const primaryTarget = aoe
    ? target
    : activeFighter(state, targetSide) ?? target;
  const buff = getEventBuffAmount(state, side, "damage", actor?.key);
  const boosted = amount + buff + (equipment?.attackBonus ?? 0);
  dealDamage(
    state,
    targetSide,
    primaryTarget,
    boosted,
    aoe,
    classes,
    rules,
    eventDepth,
  );
  return { fighter: primaryTarget, amount: boosted };
}

function applyEffect(
  state: MatchState,
  side: SideId,
  effect: EffectId,
  values: TunableValues,
  label: string,
  rules: GameRules,
  classes: ClassDefinition[],
  targetKey?: string,
  sourceId?: string,
) {
  const other: SideId = side === "you" ? "enemy" : "you";
  const own = state.sides[side];
  const rival = state.sides[other];
  const user = activeFighter(state, side);
  const opponent =
    rival.fighters.find(
      (fighter) => fighter.key === targetKey && !fighter.ko,
    ) ?? activeFighter(state, other);
  const elementalBonus =
    (effect === "elemental-damage" || effect === "overload") &&
    user?.classId === "infuser"
      ? (classes.find((item) => item.id === "infuser")?.passiveValues.amount ??
        1)
      : 0;
  const damage = (
    fighter: Fighter | undefined,
    amount: number,
    aoe = false,
  ) => {
    if (!fighter || fighter.ko) return;
    const attack = attackDamage(
      state,
      side,
      other,
      fighter,
      amount,
      aoe,
      classes,
      rules,
      user?.key,
    );
    state.log.unshift(
      `${label} · ${classById(attack.fighter.classId).name} takes ${attack.amount} damage.`,
    );
  };
  const draw = (count: number) => drawCards(own, count, rules.handLimit);
  switch (effect) {
    case "damage-draw":
      damage(opponent, values.amount + elementalBonus);
      if (label === "Insight") draw(1);
      if (label === "Gambit") own.freeSwitch = true;
      break;
    case "damage-any":
      damage(opponent, values.amount);
      break;
    case "damage-all":
      for (const fighter of rival.fighters)
        damage(fighter, values.amount + elementalBonus, true);
      break;
    case "familiar":
      state.log.unshift(
        `Familiar marks the enemy Active for ${values.duration} rounds.`,
      );
      damage(opponent, values.amount);
      break;
    case "damage-shield":
      for (const fighter of rival.fighters)
        damage(fighter, values.amount, true);
      if (user)
        user.shield = Math.min(rules.shieldCap, user.shield + values.secondary);
      break;
    case "damage-forge":
      damage(
        opponent,
        values.amount + (user?.equipment ? values.secondary : 0),
      );
      if (label === "Forge" && user)
        user.equipment = (["sword", "grimoire", "shield"] as const)[
          Math.floor(Math.random() * 3)
        ];
      break;
    case "damage-barrier":
      damage(opponent, values.amount);
      if (user)
        user.shield = Math.min(rules.shieldCap, user.shield + values.secondary);
      break;
    case "elemental-damage":
      damage(opponent, values.amount + elementalBonus);
      break;
    case "overload":
      damage(opponent, values.amount + elementalBonus);
      break;
    case "damage-lock":
      damage(opponent, values.amount);
      if (label === "Cipher") state.costTax[other] = true;
      if (label === "Lockout") state.lockedSwitch[other] = true;
      break;
    case "heal": {
      const recipient =
        own.fighters.find(
          (fighter) => fighter.key === targetKey && !fighter.ko,
        ) ?? user;
      if (recipient) {
        const maxHp =
          classes.find((item) => item.id === recipient.classId)?.hp ??
          recipient.hp;
        const healed = Math.min(
          Math.max(0, maxHp - recipient.hp),
          Math.max(0, values.amount),
        );
        recipient.hp += healed;
        recordCombatEvent(state, side, recipient, "heal", healed);
      }
      state.log.unshift(`${label} restores ${values.amount} health.`);
      break;
    }
    case "draw":
      draw(values.amount);
      state.log.unshift(`${label}: draw ${values.amount}.`);
      break;
    case "recover": {
      const options = shuffled(own.discard).slice(0, 3);
      if (options.length) {
        if (side === "you") state.recoveryOptions = { side, cardIds: options };
        else {
          const chosen = options[0];
          if (chosen) {
            own.discard.splice(own.discard.indexOf(chosen), 1);
            own.hand.push(chosen);
            if (own.hand.length > rules.handLimit)
              own.discard.push(...own.hand.splice(rules.handLimit));
            state.log.unshift(`${label}: recovered a card.`);
          }
        }
      } else state.log.unshift(`${label}: no cards in discard to recover.`);
      break;
    }
    case "orb-transfer": {
      const donor = own.fighters.find(
        (fighter) =>
          fighter.key === targetKey && fighter !== user && !fighter.ko,
      );
      if (user && donor) {
        const moved = Math.min(
          values.amount,
          donor.orbs,
          rules.orbCap - user.orbs,
        );
        donor.orbs -= moved;
        user.orbs += moved;
      }
      break;
    }
    case "conjure-pip":
      if (user)
        user.pips = Math.min(rules.conjureCost, user.pips + values.amount);
      break;
    case "free-switch":
      own.freeSwitch = true;
      break;
    case "shield":
      if (user)
        user.shield = Math.min(rules.shieldCap, user.shield + values.amount);
      break;
    case "bonus-damage":
      if (label === "Rewrite") {
        damage(opponent, values.amount);
        if (opponent) {
          opponent.shield = 0;
          opponent.pips = Math.max(0, opponent.pips - values.secondary);
        }
      } else if (sourceId === "spell-lens" && user)
        user.equipment = "spell-lens";
      break;
  }
}

function startRound(
  state: MatchState,
  rules: GameRules,
  classes: ClassDefinition[],
): MatchState {
  const next = structuredClone(state);
  next.round += 1;
  if (next.round > rules.roundLimit) {
    const hp = (side: SideId) =>
      next.sides[side].fighters.reduce(
        (total, fighter) => total + fighter.hp,
        0,
      );
    next.winner =
      hp("you") === hp("enemy")
        ? "draw"
        : hp("you") > hp("enemy")
          ? "you"
          : "enemy";
    next.log.unshift("The round limit is reached.");
    return next;
  }
  next.eventBuffs = next.eventBuffs.flatMap((buff) =>
    buff.roundsLeft === 0
      ? [buff]
      : buff.roundsLeft > 1
        ? [{ ...buff, roundsLeft: buff.roundsLeft - 1 }]
        : [],
  );
  for (const side of ["you", "enemy"] as const) {
    const player = next.sides[side];
    for (const fighter of player.fighters) {
      if (fighter.ko) continue;
      fighter.orbs = Math.min(
        rules.orbCap,
        fighter.orbs + 1,
      );
      const roundShield = fighter.equipment
        ? EQUIPMENT[fighter.equipment].roundShield ?? 0
        : 0;
      if (roundShield > 0)
        fighter.shield = Math.min(
          rules.shieldCap,
          fighter.shield + roundShield,
        );
    }
    drawCards(player, 1, rules.handLimit);
    player.ended = false;
    player.summons = 0;
    player.supportPlayed = false;
    player.manaGiftUsed = false;
    player.freeSwitch = false;
  }
  next.turn = next.firstNext;
  next.hasActed = false;
  next.log.unshift(
    `Round ${next.round} begins. Living characters gain an orb.`,
  );
  for (const side of ["you", "enemy"] as const)
    runPassiveEvents(next, side, "round-start", undefined, rules, classes);
  runPassiveEvents(
    next,
    next.turn,
    "turn-start",
    undefined,
    rules,
    classes,
    activeFighter(next, next.turn)?.key,
  );
  return next;
}

function takeAction(
  current: MatchState,
  side: SideId,
  command: string,
  targetKey: string | undefined,
  rules: GameRules,
  classes: ClassDefinition[],
  cards: CardDefinition[],
): MatchState {
  if (current.winner || current.turn !== side || current.sides[side].ended)
    return current;
  const state = structuredClone(current);
  if (command !== "end") state.lastEnded = undefined;
  const player = state.sides[side];
  const other: SideId = side === "you" ? "enemy" : "you";
  const user = activeFighter(state, side);
  const definition = user && classes.find((item) => item.id === user.classId);
  const finish = () => {
    state.hasActed = true;
    state.lockedSwitch[side] = false;
    if (state.sides[other].fighters.every((fighter) => fighter.ko)) {
      state.winner = side;
      return state;
    }
    if (state.sides[side].ended && state.sides[other].ended)
      return startRound(state, rules, classes);
    const nextTurn = state.sides[other].ended ? side : other;
    if (nextTurn !== state.turn) {
      state.turn = nextTurn;
      runPassiveEvents(
        state,
        nextTurn,
        "turn-start",
        undefined,
        rules,
        classes,
        activeFighter(state, nextTurn)?.key,
      );
    }
    return state;
  };
  if (command === "end") {
    if (!state.sides[other].ended) state.firstNext = side;
    player.ended = true;
    state.lastEnded = side;
    state.log.unshift(
      `${side === "you" ? "You" : "The rival"} end their turn.`,
    );
    if (state.sides[other].ended) return startRound(state, rules, classes);
    return finish();
  }
  if (!user || !definition) return current;
  if (command === "summon") {
    if (player.summons >= rules.maxSummonsPerRound) return current;
    user.orbs = Math.min(rules.orbCap, user.orbs + 1);
    player.summons += 1;
    state.log.unshift(`${classById(user.classId).name} gains an orb.`);
    return finish();
  }
  if (command === "signature" || command === "conjure") {
    const conjure = command === "conjure";
    const abilityReduction = getEventBuffAmount(
      state,
      side,
      "ability-cost",
      user.key,
    );
    const cost = conjure
      ? Math.max(0, definition.conjureCost - abilityReduction)
      : Math.max(
          0,
          definition.signatureCost +
            (state.costTax[side] ? 1 : 0) -
            abilityReduction,
        );
    if (conjure ? user.pips < cost : user.orbs < cost) return current;
    if (conjure) user.pips = 0;
    else {
      user.orbs -= cost;
      state.costTax[side] = false;
    }
    const events = conjure
      ? definition.conjureEvents
      : definition.signatureEvents;
    if (events?.length)
      executeEventCommands(
        state,
        side,
        user.key,
        targetKey,
        events,
        rules,
        classes,
        conjure ? definition.conjure : definition.signature,
      );
    else
      applyEffect(
        state,
        side,
        conjure ? definition.conjureEffect : definition.signatureEffect,
        conjure ? definition.conjureValues : definition.signatureValues,
        conjure ? definition.conjure : definition.signature,
        rules,
        classes,
        targetKey,
      );
    if (!conjure) user.pips = Math.min(rules.conjureCost, user.pips + 1);
    return finish();
  }
  if (command === "switch") {
    const next = player.fighters.find(
      (fighter) => fighter.key === targetKey && !fighter.ko,
    );
    if (
      !next ||
      next === user ||
      state.lockedSwitch[side] ||
      (!player.freeSwitch &&
        user.orbs <
          Math.max(
            0,
            1 -
              getEventBuffAmount(
                state,
                side,
                "switch-cost",
                user.key,
              ),
          ))
    )
      return current;
    if (!player.freeSwitch)
      user.orbs -= Math.max(
        0,
        1 -
          getEventBuffAmount(state, side, "switch-cost", user.key),
      );
    player.freeSwitch = false;
    player.activeKey = next.key;
    runPassiveEvents(
      state,
      side,
      "switch",
      next.key,
      rules,
      classes,
      next.key,
    );
    state.log.unshift(
      `${side === "you" ? "You" : "The rival"} switch to ${classById(next.classId).name}.`,
    );
    return finish();
  }
  if (command.startsWith("card:")) {
    const cardId = command.slice(5);
    const card = cards.find((item) => item.id === cardId);
    const handIndex = player.hand.indexOf(cardId);
    if (!card || handIndex < 0) return current;
    const ability = card.kind === "ability";
    const healing = card.effect === "heal";
    const cost = getCardCost(state, side, card, user, classes);
    if (
      user.orbs < cost ||
      (ability &&
        card.classId !== definition.id &&
        definition.id !== "savant") ||
      (card.kind === "support" && !healing && player.supportPlayed) ||
      (card.id === "mana-gift" && player.manaGiftUsed)
    )
      return current;
    user.orbs -= cost;
    player.hand.splice(handIndex, 1);
    player.discard.push(cardId);
    if (card.events?.length)
      executeEventCommands(
        state,
        side,
        user.key,
        targetKey,
        card.events,
        rules,
        classes,
        card.name,
      );
    else
      applyEffect(
        state,
        side,
        card.effect,
        card.values,
        card.name,
        rules,
        classes,
        targetKey,
        card.id,
      );
    runPassiveEvents(
      state,
      side,
      "card-played",
      targetKey,
      rules,
      classes,
      user.key,
    );
    if (ability) {
      user.pips = Math.min(rules.conjureCost, user.pips + 1);
      state.costTax[side] = false;
    }
    if (card.kind === "support" && !healing) player.supportPlayed = true;
    if (card.id === "mana-gift") player.manaGiftUsed = true;
    if (ability || healing) return finish();
    state.log.unshift(`${card.name} played.`);
  }
  return state;
}

export function usePlaytest() {
  const [view, setViewState] = useState<ViewId>("start");
  const [rules, setRules] = useState<GameRules>(DEFAULT_RULES);
  const [classes, setClasses] = useState<ClassDefinition[]>(CLASS_DEFINITIONS);
  const [cards, setCards] = useState<CardDefinition[]>(CARD_DEFINITIONS);
  const [youTeam, setYouTeam] = useState<ClassId[]>([
    "savant",
    "infuser",
    "shaper",
  ]);
  const [enemyTeam, setEnemyTeam] = useState<ClassId[]>([
    "summoner",
    "encoder",
    "shaper",
  ]);
  const [youStartingClass, setYouStartingClass] = useState<ClassId | null>(
    null,
  );
  const [enemyStartingClass, setEnemyStartingClass] = useState<ClassId | null>(
    null,
  );
  const [deckList, setDeckList] = useState<string[]>(() =>
    buildDeck(["savant", "infuser", "shaper"], CARD_DEFINITIONS),
  );
  const [aiDifficulty, setAiDifficulty] = useState<AiDifficulty>("normal");
  const [aiPersonality, setAiPersonality] =
    useState<AiPersonality>("balanced");
  const [match, setMatch] = useState<MatchState | null>(null);
  const [targetKey, setTargetKey] = useState<string>();
  const [mulliganMode, setMulliganMode] = useState(false);
  const [mulliganSelection, setMulliganSelection] = useState<number[]>([]);
  const [motion, setMotion] = useState<MoveAnimation | null>(null);
  const [cardPreview, setCardPreview] = useState<{
    side: SideId;
    card: CardDefinition;
    cost: number;
  } | null>(null);
  const [messageVisible, setMessageVisible] = useState(true);
  const [simulation, setSimulation] = useState<MatchupSummary | null>(null);
  const [runs, setRuns] = useState(100);
  const [loaded, setLoaded] = useState(false);
  const motionTimers = useRef<number[]>([]);
  const you = match?.sides.you;
  const enemy = match?.sides.enemy;
  const active = match ? activeFighter(match, "you") : undefined;
  const activeDefinition =
    active && classes.find((item) => item.id === active.classId);
  const selectedEnemy =
    match?.sides.enemy.fighters.find(
      (fighter) => fighter.key === targetKey && !fighter.ko,
    );
  const deck = deckList;
  const announcement = match?.log[0] ?? "ready";

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const saved = window.localStorage.getItem("zr-tcg-tuning-v1");
        if (saved) {
          const parsed = JSON.parse(saved) as {
            rules?: GameRules;
            classes?: ClassDefinition[];
            cards?: CardDefinition[];
            deck?: string[];
            youTeam?: ClassId[];
            enemyTeam?: ClassId[];
            aiDifficulty?: AiDifficulty;
            aiPersonality?: AiPersonality;
          };
          if (parsed.rules) setRules({ ...DEFAULT_RULES, ...parsed.rules });
          if (parsed.classes?.length)
            setClasses(
              parsed.classes.map((savedClass) => {
                const defaults = CLASS_DEFINITIONS.find(
                  (item) => item.id === savedClass.id,
                );
                return {
                  ...defaults,
                  ...savedClass,
                  hp: defaults?.hp ?? savedClass.hp,
                  passiveEvents:
                    savedClass.passiveEvents ?? defaults?.passiveEvents,
                  signatureEvents:
                    savedClass.signatureEvents ?? defaults?.signatureEvents,
                  conjureEvents:
                    savedClass.conjureEvents ?? defaults?.conjureEvents,
                };
              }),
            );
          if (parsed.cards?.length)
            setCards(
              parsed.cards.map((savedCard) => {
                const defaults = CARD_DEFINITIONS.find(
                  (item) => item.id === savedCard.id,
                );
                return {
                  ...defaults,
                  ...savedCard,
                  events: savedCard.events ?? defaults?.events,
                };
              }),
            );
          if (parsed.deck) setDeckList(parsed.deck);
          if (parsed.youTeam?.length) setYouTeam(parsed.youTeam);
          if (parsed.enemyTeam?.length) setEnemyTeam(parsed.enemyTeam);
          if (parsed.aiDifficulty) setAiDifficulty(parsed.aiDifficulty);
          if (parsed.aiPersonality) setAiPersonality(parsed.aiPersonality);
        }
      } catch {
        window.localStorage.removeItem("zr-tcg-tuning-v1");
      }
      setLoaded(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (loaded)
      window.localStorage.setItem(
        "zr-tcg-tuning-v1",
        JSON.stringify({
          rules,
          classes,
          cards,
          deck: deckList,
          youTeam,
          enemyTeam,
          aiDifficulty,
          aiPersonality,
        }),
      );
  }, [
    rules,
    classes,
    cards,
    deckList,
    youTeam,
    enemyTeam,
    aiDifficulty,
    aiPersonality,
    loaded,
  ]);

  useEffect(() => {
    const show = window.setTimeout(() => setMessageVisible(true), 0);
    const hide = window.setTimeout(() => setMessageVisible(false), 3100);
    return () => {
      window.clearTimeout(show);
      window.clearTimeout(hide);
    };
  }, [announcement]);

  useEffect(
    () => () =>
      motionTimers.current.forEach((timer) => window.clearTimeout(timer)),
    [],
  );

  useEffect(() => () => stopBattleMusic(), []);

  const setView = useCallback((nextView: ViewId) => {
    if (nextView === "arena") startBattleMusic();
    else stopBattleMusic();
    setViewState(nextView);
  }, []);

  useEffect(() => {
    const events = match?.combatEvents;
    if (!events?.length) return;
    const expiresAt = Math.min(...events.map((event) => event.expiresAt));
    const timer = window.setTimeout(() => {
      setMatch((current) => {
        if (!current) return current;
        const remaining = current.combatEvents.filter(
          (event) => event.expiresAt > Date.now(),
        );
        return remaining.length === current.combatEvents.length
          ? current
          : { ...current, combatEvents: remaining };
      });
    }, Math.max(0, expiresAt - Date.now()));
    return () => window.clearTimeout(timer);
  }, [match?.combatEvents]);

  const playedCombatEvents = useRef(new Set<string>());
  useEffect(() => {
    for (const event of match?.combatEvents ?? []) {
      if (playedCombatEvents.current.has(event.id)) continue;
      playedCombatEvents.current.add(event.id);
      playSound(event.kind === "heal" ? "recovery" : "hit");
    }
  }, [match?.combatEvents]);

  const runAction = useCallback(
    (side: SideId, command: string, selectedTarget?: string) => {
      if (
        !match ||
        match.turn !== side ||
        match.winner ||
        motion ||
        match.recoveryOptions?.side === side
      ) return;
      motionTimers.current.forEach((timer) => window.clearTimeout(timer));
      motionTimers.current = [];
      const actor = activeFighter(match, side);
      const other: SideId = side === "you" ? "enemy" : "you";
      const classDefinition =
        actor && classes.find((item) => item.id === actor.classId);
      const playedCard = command.startsWith("card:")
        ? cards.find((card) => card.id === command.slice(5))
        : undefined;
      if (playedCard)
        playSound(playedCard.kind === "ability" ? "spell" : "card");
      else if (command === "signature") playSound("signature");
      else if (command === "conjure") playSound("conjure");
      else if (command === "summon") playSound("orb");
      else if (command === "switch") playSound("cursorAlt");
      else if (command === "end") playSound("confirm");
      const targetMode = playedCard
        ? getCardTargetMode(playedCard)
        : undefined;
      const targetKey =
        selectedTarget ??
        (targetMode === "none" || targetMode === "all"
          ? undefined
          : targetMode === "self"
            ? actor?.key
            : activeFighter(match, other)?.key);
      const previewDelay = playedCard ? 2000 : 0;
      setCardPreview(
        playedCard
          ? {
              side,
              card: playedCard,
              cost:
                actor && match
                  ? getCardCost(match, side, playedCard, actor, classes)
                  : playedCard.cost,
            }
          : null,
      );
      let effect: EffectId | undefined;
      if (command === "signature" && classDefinition)
        effect = classDefinition.signatureEffect;
      if (command === "conjure" && classDefinition)
        effect = classDefinition.conjureEffect;
      if (command.startsWith("card:"))
        effect = cards.find((card) => card.id === command.slice(5))?.effect;
      const actionCommands =
        playedCard?.events ??
        (command === "signature"
          ? classDefinition?.signatureEvents
          : command === "conjure"
            ? classDefinition?.conjureEvents
            : undefined);
      const visual: MoveAnimation["visual"] =
        command === "conjure"
          ? "conjure"
          : command === "summon"
            ? "summon"
            : (effect !== undefined && DAMAGE_EFFECTS.has(effect)) ||
                (actionCommands && commandsDealDamage(actionCommands))
              ? "attack"
              : undefined;
      const whole = effect === "damage-all" || effect === "damage-shield";
      const cardName = command.startsWith("card:")
        ? playedCard?.name
        : undefined;
      const moveName =
        command === "signature"
          ? classDefinition?.signature
          : command === "conjure"
            ? classDefinition?.conjure
            : command === "summon"
              ? "Summon orb"
              : command === "switch"
                ? "Switch"
                : command === "end"
                  ? "End turn"
                  : cardName;
      const label = `${side === "you" ? "Player" : "Enemy"} · ${moveName ?? "Action"}`;
      setMotion({
        phase: "setup",
        side,
        actorKey: actor?.key ?? "",
        targetKey,
        whole,
        command,
        label,
        visual,
      });
      const later = (delay: number, callback: () => void) =>
        motionTimers.current.push(window.setTimeout(callback, delay));
      if (playedCard)
        later(previewDelay, () => setCardPreview(null));
      if (
        playedCard?.effect === "shield" ||
        playedCard?.effect === "damage-shield" ||
        playedCard?.effect === "damage-barrier"
      )
        later(previewDelay + 560, () => playSound("shield"));
      if (playedCard?.effect === "draw")
        later(previewDelay + 560, () => playSound("draw"));
      if (
        playedCard?.effect === "orb-transfer" ||
        playedCard?.effect === "conjure-pip"
      )
        later(previewDelay + 560, () => playSound("boost"));
      later(previewDelay + 210, () =>
        setMotion((current) => current && { ...current, phase: "whole" }),
      );
      later(previewDelay + 430, () => {
        setMotion((current) => current && { ...current, phase: "target" });
        if (whole)
          setMatch((current) =>
            current
              ? takeAction(
                  current,
                  side,
                  command,
                  selectedTarget,
                  rules,
                  classes,
                  cards,
                )
              : current,
          );
      });
      later(previewDelay + 560, () => {
        if (!whole)
          setMatch((current) =>
            current
              ? takeAction(
                  current,
                  side,
                  command,
                  selectedTarget,
                  rules,
                  classes,
                  cards,
                )
              : current,
          );
        setMotion((current) => current && { ...current, phase: "follow" });
      });
      later(previewDelay + 780, () =>
        setMotion((current) => current && { ...current, phase: "finish" }),
      );
      later(previewDelay + 1080, () => setMotion(null));
    },
    [match, motion, rules, classes, cards],
  );

  useEffect(() => {
    if (
      !match ||
      motion ||
      match.turn !== "enemy" ||
      match.winner ||
      match.sides.enemy.ended
    )
      return;
    const timer = window.setTimeout(() => {
      const choice = chooseAiAction(
        match,
        rules,
        classes,
        cards,
        aiDifficulty,
        aiPersonality,
      );
      runAction("enemy", choice.command, choice.targetKey);
    }, 650);
    return () => window.clearTimeout(timer);
  }, [
    match,
    motion,
    rules,
    classes,
    cards,
    aiDifficulty,
    aiPersonality,
    runAction,
  ]);

  const prepareBattle = useCallback(() => {
    if (
      youTeam.length !== rules.teamSize ||
      enemyTeam.length !== rules.teamSize ||
      deckList.length !== rules.deckSize
    )
      return;
    const enemyStarter = chooseAiStartingClass(
      enemyTeam,
      classes,
      aiDifficulty,
      aiPersonality,
    );
    playSound("decision");
    setMatch(null);
    setYouStartingClass(null);
    setEnemyStartingClass(enemyStarter);
    setMulliganMode(false);
    setMulliganSelection([]);
    setTargetKey(undefined);
    setMotion(null);
    setCardPreview(null);
    setView("arena");
  }, [
    youTeam,
    enemyTeam,
    deckList.length,
    rules,
    classes,
    aiDifficulty,
    aiPersonality,
    setView,
  ]);

  const begin = useCallback(() => {
    if (
      youTeam.length !== rules.teamSize ||
      enemyTeam.length !== rules.teamSize ||
      !youStartingClass ||
      !enemyStartingClass ||
      !youTeam.includes(youStartingClass) ||
      !enemyTeam.includes(enemyStartingClass) ||
      deckList.length !== rules.deckSize
    )
      return;
    playSound("battleStart");
    setMatch(
      createMatch(
        youTeam,
        enemyTeam,
        youStartingClass,
        enemyStartingClass,
        deckList,
        buildDeck(enemyTeam, cards),
        rules,
        classes,
      ),
    );
    setMulliganMode(false);
    setMulliganSelection([]);
    setTargetKey(undefined);
    setMotion(null);
    setCardPreview(null);
    setView("arena");
  }, [
    youTeam,
    enemyTeam,
    youStartingClass,
    enemyStartingClass,
    deckList,
    rules,
    classes,
    cards,
    setView,
  ]);
  const act = useCallback(
    (command: string, target = targetKey) => runAction("you", command, target),
    [runAction, targetKey],
  );
  const playCard = useCallback(
    (index: number, target?: string) => {
      if (!match || !you) return;
      if (mulliganMode) {
        setMulliganSelection((current) =>
          current.includes(index)
            ? current.filter((value) => value !== index)
            : [...current, index],
        );
        return;
      }
      const id = you.hand[index];
      if (id) runAction("you", `card:${id}`, target);
    },
    [match, you, mulliganMode, runAction],
  );
  const toggleClass = useCallback(
    (side: SideId, id: ClassId) => {
      playSound("cursor");
      const current = side === "you" ? youTeam : enemyTeam;
      const next = current.includes(id)
        ? current.length > 1
          ? current.filter((value) => value !== id)
          : current
        : current.length < rules.teamSize
          ? [...current, id]
          : [current[1], current[2], id];
      if (side === "you") {
        setYouTeam(next);
        if (youStartingClass && !next.includes(youStartingClass))
          setYouStartingClass(null);
        setDeckList((currentDeck) =>
          currentDeck.filter((cardId) => {
            const card = cards.find((item) => item.id === cardId);
            return (
              card?.kind !== "ability" ||
              (card.classId && next.includes(card.classId))
            );
          }),
        );
      } else {
        setEnemyTeam(next);
        if (enemyStartingClass && !next.includes(enemyStartingClass))
          setEnemyStartingClass(null);
      }
      setSimulation(null);
    },
    [
      youTeam,
      enemyTeam,
      youStartingClass,
      enemyStartingClass,
      rules.teamSize,
      cards,
    ],
  );
  const setStartingClass = useCallback(
    (side: SideId, id: ClassId | null) => {
      const team = side === "you" ? youTeam : enemyTeam;
      if (id && !team.includes(id)) return;
      if (id) playSound("select");
      if (side === "you") setYouStartingClass(id);
      else setEnemyStartingClass(id);
    },
    [youTeam, enemyTeam],
  );
  const addCardToDeck = useCallback(
    (id: string) => {
      const card = cards.find((item) => item.id === id);
      if (
        !card ||
        (card.kind === "ability" &&
          (!card.classId || !youTeam.includes(card.classId)))
      )
        return;
      setDeckList((current) =>
        current.length < rules.deckSize &&
        current.filter((cardId) => cardId === id).length < 2
          ? [...current, id]
          : current,
      );
    },
    [cards, youTeam, rules.deckSize],
  );
  const removeCardFromDeck = useCallback((id: string) => {
    setDeckList((current) => {
      const index = current.lastIndexOf(id);
      if (index < 0) return current;
      return [...current.slice(0, index), ...current.slice(index + 1)];
    });
  }, []);
  const setClassValue = useCallback(
    (
      id: ClassId,
      field:
        | "hp"
        | "signatureCost"
        | "conjureCost"
        | "signatureDamage"
        | "conjureDamage",
      value: number,
    ) => {
      setClasses((current) =>
        current.map((item) =>
          item.id !== id
            ? item
            : field === "hp" ||
                field === "signatureCost" ||
                field === "conjureCost"
              ? {
                  ...item,
                  [field]: value,
                  ...(field === "conjureCost"
                    ? { conjureValues: { ...item.conjureValues, cost: value } }
                    : {}),
                }
              : {
                  ...item,
                  [field === "signatureDamage"
                    ? "signatureValues"
                    : "conjureValues"]: {
                    ...item[
                      field === "signatureDamage"
                        ? "signatureValues"
                        : "conjureValues"
                    ],
                    amount: value,
                  },
                },
        ),
      );
    },
    [],
  );
  const setCardValue = useCallback(
    (id: string, key: "cost" | "amount", value: number) =>
      setCards((current) =>
        current.map((item) =>
          item.id === id
            ? key === "cost"
              ? { ...item, cost: value }
              : { ...item, values: { ...item.values, amount: value } }
            : item,
        ),
      ),
    [],
  );
  const setRule = useCallback(
    (key: keyof GameRules, value: number) =>
      setRules((current) => ({ ...current, [key]: value })),
    [],
  );
  const reset = useCallback(() => {
    setRules(DEFAULT_RULES);
    setClasses(CLASS_DEFINITIONS);
    setCards(CARD_DEFINITIONS);
    setDeckList(buildDeck(youTeam, CARD_DEFINITIONS));
  }, [youTeam]);
  const mulligan = useCallback(() => {
    if (
      !match ||
      !you ||
      match.mulliganUsed ||
      match.hasActed ||
      !mulliganSelection.length
    )
      return;
    setMatch((current) => {
      if (!current) return current;
      const next = structuredClone(current);
      const selected = mulliganSelection
        .map((index) => next.sides.you.hand[index])
        .filter((id): id is string => Boolean(id));
      next.sides.you.hand = next.sides.you.hand.filter(
        (_, index) => !mulliganSelection.includes(index),
      );
      next.sides.you.deck = shuffled([...next.sides.you.deck, ...selected]);
      next.sides.you.hand.push(
        ...next.sides.you.deck.splice(0, selected.length),
      );
      next.mulliganUsed = true;
      next.log.unshift(
        `${selected.length} card${selected.length === 1 ? "" : "s"} redrawn.`,
      );
      return next;
    });
    setMulliganMode(false);
    setMulliganSelection([]);
  }, [match, you, mulliganSelection]);

  const chooseRecovery = useCallback((cardId: string) => {
    setMatch((current) => {
      if (!current?.recoveryOptions) return current;
      const next = structuredClone(current);
      const { side, cardIds } = next.recoveryOptions!;
      if (!cardIds.includes(cardId)) return current;
      const player = next.sides[side];
      const discardIndex = player.discard.indexOf(cardId);
      if (discardIndex >= 0) player.discard.splice(discardIndex, 1);
      player.hand.push(cardId);
      if (player.hand.length > rules.handLimit)
        player.discard.push(...player.hand.splice(rules.handLimit));
      next.recoveryOptions = undefined;
      next.log.unshift(`Memory Retrieval: ${cards.find((card) => card.id === cardId)?.name ?? "a card"} added to hand.`);
      return next;
    });
  }, [cards, rules.handLimit]);

  const abilityCostReduction =
    match && active
      ? getEventBuffAmount(match, "you", "ability-cost", active.key)
      : 0;
  const signatureCost = activeDefinition
    ? Math.max(
        0,
        activeDefinition.signatureCost +
          (match?.costTax.you ? 1 : 0) -
          abilityCostReduction,
      )
    : 0;
  const conjureCost = activeDefinition
    ? Math.max(0, activeDefinition.conjureCost - abilityCostReduction)
    : 0;
  const switchCost =
    match && active
      ? Math.max(
          0,
          1 - getEventBuffAmount(match, "you", "switch-cost", active.key),
        )
      : 1;
  const actions: ActionItem[] = [
    {
      id: "signature",
      label: "Signature",
      detail: activeDefinition
        ? `${activeDefinition.signature} · ${signatureCost} orbs`
        : "Class move",
      icon: "✳",
      name: activeDefinition?.signature ?? "Signature",
      description: activeDefinition
        ? `${activeDefinition.signatureEffect.replaceAll("-", " ")}. Base strength: ${activeDefinition.signatureValues.amount}.`
        : "Use the active character's signature ability.",
      cost: `${signatureCost} orbs`,
      disabled:
        !match ||
        match.turn !== "you" ||
        !activeDefinition ||
        !active ||
        active.orbs < signatureCost ||
        Boolean(match.winner) ||
        Boolean(motion),
      onUse: () => act("signature"),
    },
    {
      id: "conjure",
      label: "Conjure",
      detail: activeDefinition
        ? `${activeDefinition.conjure} · ${active?.pips ?? 0}/${conjureCost}`
        : "Build pips",
      icon: "✧",
      name: activeDefinition?.conjure ?? "Conjure",
      description: activeDefinition
        ? `${activeDefinition.conjureEffect.replaceAll("-", " ")}. Base strength: ${activeDefinition.conjureValues.amount}.`
        : "Use the active character's conjure ability.",
      cost: `${conjureCost} pips · ${active?.pips ?? 0} available`,
      disabled:
        !match ||
        match.turn !== "you" ||
        !activeDefinition ||
        (active?.pips ?? 0) < conjureCost ||
        Boolean(match.winner) ||
        Boolean(motion),
      onUse: () => act("conjure"),
    },
    {
      id: "summon",
      label: "Summon orb",
      detail: `${you?.summons ?? 0}/${rules.maxSummonsPerRound}`,
      icon: "◉",
      name: "Summon orb",
      description: "Add one orb to your active character. Uses your action.",
      cost: `${Math.max(0, rules.maxSummonsPerRound - (you?.summons ?? 0))} summons left this round`,
      disabled:
        !match ||
        match.turn !== "you" ||
        (you?.summons ?? 0) >= rules.maxSummonsPerRound ||
        Boolean(match.winner) ||
        Boolean(motion),
      onUse: () => act("summon"),
    },
    {
      id: "switch",
      label: "Switch",
      detail: match?.lockedSwitch.you
        ? "Locked"
        : you?.freeSwitch || switchCost === 0
          ? "Free"
          : `${switchCost} orb${switchCost === 1 ? "" : "s"}`,
      icon: "⇄",
      name: "Switch character",
      description: "Make the selected living benched character active.",
      cost: match?.lockedSwitch.you
        ? "Unavailable · switching is locked"
        : you?.freeSwitch || switchCost === 0
          ? "Free"
          : `${switchCost} orb${switchCost === 1 ? "" : "s"}`,
      hidden: !you?.fighters.some(
        (fighter) =>
          fighter.key === targetKey &&
          !fighter.ko &&
          fighter.key !== you.activeKey,
      ),
      disabled:
        !match ||
        match.turn !== "you" ||
        match.lockedSwitch.you ||
        !you?.fighters.some(
          (fighter) => !fighter.ko && fighter.key !== you.activeKey,
        ) ||
        (!you?.freeSwitch && (active?.orbs ?? 0) < switchCost) ||
        Boolean(match.winner) ||
        Boolean(motion),
      onUse: () => {
        const next =
          you?.fighters.find(
            (fighter) =>
              fighter.key === targetKey &&
              !fighter.ko &&
              fighter.key !== you.activeKey,
          );
        if (next) act("switch", next.key);
      },
    },
  ];
  const message =
    motion?.label ??
    (match?.winner
      ? `${match.winner === "you" ? "VICTORY" : match.winner === "enemy" ? "DEFEAT" : "DRAW"} · ${match.round} ROUNDS`
      : match
        ? match.log[0]
        : youStartingClass && enemyStartingClass
          ? `You start with ${classById(youStartingClass).name}; the AI starts with ${classById(enemyStartingClass).name}.`
          : `Choose your starting character. The AI starts with ${enemyStartingClass ? classById(enemyStartingClass).name : "a character"}.`);

  return {
    view,
    setView,
    rules,
    classes,
    cards,
    youTeam,
    enemyTeam,
    youStartingClass,
    enemyStartingClass,
    aiDifficulty,
    aiPersonality,
    match,
    you,
    enemy,
    active,
    selectedEnemy,
    targetKey,
    setTargetKey,
    motion,
    cardPreview,
    messageVisible,
    message,
    mulliganMode,
    mulliganSelection,
    simulation,
    runs,
    loaded,
    deck,
    actions,
    prepareBattle,
    begin,
    act,
    playCard,
    chooseRecovery,
    mulligan,
    toggleClass,
    setStartingClass,
    addCardToDeck,
    removeCardFromDeck,
    setAiDifficulty,
    setAiPersonality,
    setMulliganMode,
    setMulliganSelection,
    setClassValue,
    setCardValue,
    setRule,
    reset,
    setSimulation,
    setRuns,
  };
}

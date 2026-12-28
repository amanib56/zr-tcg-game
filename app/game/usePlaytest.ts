"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CARD_DEFINITIONS,
  CLASS_DEFINITIONS,
  DEFAULT_RULES,
  classById,
} from "./registry";
import { buildDeck, type MatchupSummary } from "./engine";
import type {
  CardDefinition,
  ClassDefinition,
  ClassId,
  EffectId,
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

function shuffled<T>(items: T[]): T[] {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(Math.random() * (index + 1));
    [result[index], result[swap]] = [result[swap], result[index]];
  }
  return result;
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
  rules: GameRules,
  classes: ClassDefinition[],
  cards: CardDefinition[],
): MatchState {
  const makeSide = (team: ClassId[], side: SideId) => {
    const fighters = team.map((classId, index) => {
      const definition = classes.find((item) => item.id === classId)!;
      return {
        key: `${side}-${classId}-${index}`,
        classId,
        hp: definition.hp,
        orbs: Math.min(
          rules.orbCap,
          rules.startingOrbs +
            1 +
            (classId === "summoner" ? definition.passiveValues.amount : 0),
        ),
        shield: 0,
        pips: 0,
        ko: false,
      };
    });
    const drawPile = shuffled(buildDeck(team, cards));
    return {
      fighters,
      activeKey: fighters[0]?.key ?? "",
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
    you: makeSide(youTeam, "you"),
    enemy: makeSide(enemyTeam, "enemy"),
  };
  const second = first === "you" ? "enemy" : "you";
  if (sides[second].fighters[0])
    sides[second].fighters[0].orbs = Math.min(
      rules.orbCap,
      sides[second].fighters[0].orbs + rules.secondPlayerOrbBonus,
    );
  return {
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
  };
}

function dealDamage(
  state: MatchState,
  side: SideId,
  fighter: Fighter,
  amount: number,
  aoe: boolean,
  classes: ClassDefinition[],
) {
  const reduction =
    aoe && fighter.classId === "shaper"
      ? (classes.find((item) => item.id === "shaper")?.passiveValues.amount ??
        1)
      : 0;
  let damage = Math.max(0, amount - reduction);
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
    dealDamage(state, other, fighter, amount, aoe, classes);
    state.log.unshift(
      `${label} · ${classById(fighter.classId).name} takes ${amount} damage.`,
    );
  };
  const draw = (count: number) => own.hand.push(...own.deck.splice(0, count));
  switch (effect) {
    case "damage-draw":
      damage(
        opponent,
        values.amount + elementalBonus + (user?.equipment === "sword" ? 1 : 0),
      );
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
      if (recipient)
        recipient.hp = Math.min(
          classes.find((item) => item.id === recipient.classId)?.hp ??
            recipient.hp,
          recipient.hp + values.amount,
        );
      state.log.unshift(`${label} restores ${values.amount} health.`);
      break;
    }
    case "draw":
      draw(values.amount);
      state.log.unshift(`${label}: draw ${values.amount}.`);
      break;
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
  for (const side of ["you", "enemy"] as const) {
    const player = next.sides[side];
    for (const fighter of player.fighters) {
      if (fighter.ko) continue;
      fighter.orbs = Math.min(
        rules.orbCap,
        fighter.orbs +
          1 +
          (fighter.classId === "summoner"
            ? (classes.find((item) => item.id === "summoner")?.passiveValues
                .amount ?? 1)
            : 0),
      );
      if (fighter.equipment === "shield")
        fighter.shield = Math.min(rules.shieldCap, fighter.shield + 1);
    }
    player.hand.push(...player.deck.splice(0, 1));
    if (player.hand.length > rules.handLimit)
      player.discard.push(
        ...player.hand.splice(0, player.hand.length - rules.handLimit),
      );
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
    state.turn = state.sides[other].ended ? side : other;
    return state;
  };
  if (command === "end") {
    if (!state.sides[other].ended) state.firstNext = side;
    player.ended = true;
    state.log.unshift(
      `${side === "you" ? "You" : "The rival"} end their turn.`,
    );
    if (state.sides[other].ended) return startRound(state, rules, classes);
    return finish();
  }
  if (!user || !definition) return current;
  if (command === "summon") {
    const recipient =
      player.fighters.find(
        (fighter) => fighter.key === targetKey && !fighter.ko,
      ) ?? user;
    if (player.summons >= rules.maxSummonsPerRound) return current;
    recipient.orbs = Math.min(rules.orbCap, recipient.orbs + 1);
    player.summons += 1;
    state.log.unshift(`${classById(recipient.classId).name} gains an orb.`);
    return finish();
  }
  if (command === "signature" || command === "conjure") {
    const conjure = command === "conjure";
    const cost = conjure
      ? definition.conjureCost
      : definition.signatureCost + (state.costTax[side] ? 1 : 0);
    if (conjure ? user.pips < cost : user.orbs < cost) return current;
    if (conjure) user.pips = 0;
    else {
      user.orbs -= cost;
      state.costTax[side] = false;
    }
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
      (!player.freeSwitch && user.orbs < 1)
    )
      return current;
    if (!player.freeSwitch) user.orbs -= 1;
    player.freeSwitch = false;
    player.activeKey = next.key;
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
    const tax = ability && state.costTax[side] ? 1 : 0;
    const savantCost =
      ability && definition.id === "savant" && card.classId !== definition.id
        ? definition.passiveValues.amount
        : 0;
    const encoderDiscount =
      card.kind === "support" &&
      !player.supportPlayed &&
      definition.id === "encoder"
        ? definition.passiveValues.amount
        : 0;
    const cost = Math.max(0, card.cost + tax + savantCost - encoderDiscount);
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
  const [view, setView] = useState<ViewId>("arena");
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
  const [match, setMatch] = useState<MatchState | null>(null);
  const [targetKey, setTargetKey] = useState<string>();
  const [mulliganMode, setMulliganMode] = useState(false);
  const [mulliganSelection, setMulliganSelection] = useState<number[]>([]);
  const [motion, setMotion] = useState<MoveAnimation | null>(null);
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
    ) ?? (match ? activeFighter(match, "enemy") : undefined);
  const deck = useMemo(() => buildDeck(youTeam, cards), [youTeam, cards]);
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
          };
          if (parsed.rules) setRules({ ...DEFAULT_RULES, ...parsed.rules });
          if (parsed.classes?.length) setClasses(parsed.classes);
          if (parsed.cards?.length) setCards(parsed.cards);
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
        JSON.stringify({ rules, classes, cards }),
      );
  }, [rules, classes, cards, loaded]);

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

  const runAction = useCallback(
    (side: SideId, command: string, selectedTarget?: string) => {
      if (!match || match.turn !== side || match.winner || motion) return;
      motionTimers.current.forEach((timer) => window.clearTimeout(timer));
      motionTimers.current = [];
      const actor = activeFighter(match, side);
      const other: SideId = side === "you" ? "enemy" : "you";
      const targetKey = selectedTarget ?? activeFighter(match, other)?.key;
      const classDefinition =
        actor && classes.find((item) => item.id === actor.classId);
      let effect: EffectId | undefined;
      if (command === "signature" && classDefinition)
        effect = classDefinition.signatureEffect;
      if (command === "conjure" && classDefinition)
        effect = classDefinition.conjureEffect;
      if (command.startsWith("card:"))
        effect = cards.find((card) => card.id === command.slice(5))?.effect;
      const whole = effect === "damage-all" || effect === "damage-shield";
      const cardName = command.startsWith("card:")
        ? cards.find((card) => card.id === command.slice(5))?.name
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
      });
      const later = (delay: number, callback: () => void) =>
        motionTimers.current.push(window.setTimeout(callback, delay));
      later(210, () =>
        setMotion((current) => current && { ...current, phase: "whole" }),
      );
      later(430, () => {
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
      later(560, () => {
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
      later(780, () =>
        setMotion((current) => current && { ...current, phase: "finish" }),
      );
      later(1080, () => setMotion(null));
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
      const fighter = activeFighter(match, "enemy");
      const definition =
        fighter && classes.find((item) => item.id === fighter.classId);
      if (!fighter || !definition) return runAction("enemy", "end");
      if (fighter.pips >= definition.conjureCost)
        return runAction("enemy", "conjure", activeFighter(match, "you")?.key);
      if (
        fighter.orbs >=
        definition.signatureCost + (match.costTax.enemy ? 1 : 0)
      )
        return runAction(
          "enemy",
          "signature",
          activeFighter(match, "you")?.key,
        );
      if (
        match.sides.enemy.summons < rules.maxSummonsPerRound &&
        fighter.orbs < rules.orbCap
      )
        return runAction("enemy", "summon", fighter.key);
      return runAction("enemy", "end");
    }, 650);
    return () => window.clearTimeout(timer);
  }, [match, motion, rules, classes, runAction]);

  const begin = useCallback(() => {
    setMatch(createMatch(youTeam, enemyTeam, rules, classes, cards));
    setMulliganMode(false);
    setMulliganSelection([]);
    setTargetKey(undefined);
    setMotion(null);
    setView("arena");
  }, [youTeam, enemyTeam, rules, classes, cards]);
  const act = useCallback(
    (command: string, target = targetKey) => runAction("you", command, target),
    [runAction, targetKey],
  );
  const playCard = useCallback(
    (index: number) => {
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
      if (id) act(`card:${id}`);
    },
    [match, you, mulliganMode, act],
  );
  const toggleClass = useCallback(
    (side: SideId, id: ClassId) => {
      const setter = side === "you" ? setYouTeam : setEnemyTeam;
      setter((current) =>
        current.includes(id)
          ? current.length > 1
            ? current.filter((value) => value !== id)
            : current
          : current.length < rules.teamSize
            ? [...current, id]
            : [current[1], current[2], id],
      );
      setSimulation(null);
    },
    [rules.teamSize],
  );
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
  }, []);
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

  const actions: ActionItem[] = [
    {
      id: "signature",
      label: "Signature",
      detail: activeDefinition
        ? `${activeDefinition.signature} · ${activeDefinition.signatureCost} orbs`
        : "Class move",
      icon: "✳",
      disabled:
        !match ||
        match.turn !== "you" ||
        !activeDefinition ||
        !active ||
        active.orbs <
          activeDefinition.signatureCost + (match.costTax.you ? 1 : 0) ||
        Boolean(match.winner) ||
        Boolean(motion),
      onUse: () => act("signature"),
    },
    {
      id: "conjure",
      label: "Conjure",
      detail: activeDefinition
        ? `${activeDefinition.conjure} · ${active?.pips ?? 0}/${activeDefinition.conjureCost}`
        : "Build pips",
      icon: "✧",
      disabled:
        !match ||
        match.turn !== "you" ||
        !activeDefinition ||
        (active?.pips ?? 0) < activeDefinition.conjureCost ||
        Boolean(match.winner) ||
        Boolean(motion),
      onUse: () => act("conjure"),
    },
    {
      id: "summon",
      label: "Summon orb",
      detail: `${you?.summons ?? 0}/${rules.maxSummonsPerRound}`,
      icon: "◉",
      disabled:
        !match ||
        match.turn !== "you" ||
        (you?.summons ?? 0) >= rules.maxSummonsPerRound ||
        Boolean(match.winner) ||
        Boolean(motion),
      onUse: () =>
        act(
          "summon",
          you?.fighters.some(
            (fighter) => fighter.key === targetKey && !fighter.ko,
          )
            ? targetKey
            : active?.key,
        ),
    },
    {
      id: "switch",
      label: "Switch",
      detail: match?.lockedSwitch.you
        ? "Locked"
        : you?.freeSwitch
          ? "Free"
          : "1 orb",
      icon: "⇄",
      disabled:
        !match ||
        match.turn !== "you" ||
        match.lockedSwitch.you ||
        !you?.fighters.some(
          (fighter) => !fighter.ko && fighter.key !== you.activeKey,
        ) ||
        (!you?.freeSwitch && (active?.orbs ?? 0) < 1) ||
        Boolean(match.winner) ||
        Boolean(motion),
      onUse: () => {
        const next =
          you?.fighters.find(
            (fighter) =>
              fighter.key === targetKey &&
              !fighter.ko &&
              fighter.key !== you.activeKey,
          ) ??
          you?.fighters.find(
            (fighter) => !fighter.ko && fighter.key !== you.activeKey,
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
        : "The field is set. Choose your three classes, then begin the duel.");

  return {
    view,
    setView,
    rules,
    classes,
    cards,
    youTeam,
    enemyTeam,
    match,
    you,
    enemy,
    active,
    selectedEnemy,
    targetKey,
    setTargetKey,
    motion,
    messageVisible,
    message,
    mulliganMode,
    mulliganSelection,
    simulation,
    runs,
    loaded,
    deck,
    actions,
    begin,
    act,
    playCard,
    mulligan,
    toggleClass,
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

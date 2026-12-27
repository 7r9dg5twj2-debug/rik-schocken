import { compareHands } from "./engine.js";

export function pickTillQuote() {
  return "";
}

export function canJoinAtMoment(player, state) {
  if (!player || player.isHuman || state.phase !== "playing") return false;
  if (player.deckel > 0 || player.hasJoinedThisGame) return false;

  const justEmptiedCenter =
    state.half !== 3 &&
    Boolean(state.justEmptiedPool) &&
    state.centerDeckel === 0 &&
    state.players.filter((p) => p.deckel > 0).length >= 2;

  const isFinaleStartBeforeFirstLift =
    state.half === 3 &&
    Boolean(state.isFirstCycleOfHalf) &&
    (state.finishCounter ?? 0) === 0 &&
    state.players.every((p) => !p.cupLifted && !p.revealed);

  if (!justEmptiedCenter && !isFinaleStartBeforeFirstLift) return false;

  return Math.random() < 0.05;
}


function getKnownTableStats(state, self) {
  const finished = state.players.filter((p) => p !== self && p.finished && p.rollsUsed > 0 && p.hand);
  if (!finished.length) {
    return { best: null, worst: null, count: 0, hasSchockAus: false };
  }
  const sorted = [...finished].sort(compareHands);
  return {
    best: sorted[sorted.length - 1],
    worst: sorted[0],
    count: finished.length,
    hasSchockAus: finished.some((p) => p.hand?.isSchockAus && !p.overRolled)
  };
}

function countSixes(dice = []) {
  return dice.filter((d) => d === 6).length;
}

function countOnes(dice = []) {
  return dice.filter((d) => d === 1).length;
}

function hasHeldDice(player) {
  return Array.isArray(player.held) && player.held.some(Boolean);
}

function isDoof(hand) {
  return Boolean(hand?.label && /DOOF/i.test(hand.label));
}

function isSmallStreetHand(dice = [], hand = {}) {
  if (hand.isSmallStreet) return true;
  if (hand.label && /kleine\s*straß/i.test(hand.label)) return true;
  const sorted = [...dice].sort((a, b) => a - b);
  return sorted.length === 3 && sorted[0] === 1 && sorted[1] === 2 && sorted[2] === 3;
}

function shouldTurnSixes(player, state, limit) {
  if (!player || player.finished || player.turnedSixes) return false;
  if (player.rollsUsed < 1 || player.rollsUsed >= 3 || player.rollsUsed >= limit) return false;

  const freeSixes = (player.dice || []).filter((d, i) => d === 6 && !player.held?.[i]).length;
  if (freeSixes < 2) return false;

  const hand = player.hand || {};
  if (hand.isSchockAus || hand.isJenny || hand.isStreet) return false;

  const table = getKnownTableStats(state, player);
  if (table.worst && compareHands(player, table.worst) > 0 && (hand.rank ?? 0) >= 4300) {
    return false;
  }
  return true;
}



function updateHoldForNextRoll(player) {
  if (!Array.isArray(player.dice) || player.dice.length !== 3) return;
  const nextHeld = Array.isArray(player.held) ? [...player.held] : [false, false, false];
  const ones = countOnes(player.dice);
  const hand = player.hand || {};

  // Kleine Straße (1-2-3): Einsen draußen lassen, nur die anderen Würfel neu werfen
  if (isSmallStreetHand(player.dice, hand) && ones >= 1) {
    player.dice.forEach((v, i) => {
      if (v === 1) nextHeld[i] = true;
    });
    player.held = nextHeld;
    player.hadHeldOne = true;
    return;
  }

  // Schock Doof (1-1-2): beide Einsen halten, mit dem dritten Würfel weiter
  if (isDoof(hand) && ones === 2) {
    player.dice.forEach((v, i) => {
      if (v === 1) nextHeld[i] = true;
    });
    player.held = nextHeld;
    player.hadHeldOne = true;
    return;
  }

  // Einzelne oder doppelte Einsen rauslegen, wenn kein starkes Blatt vorliegt
  if (!hand.isSchockAus && !hand.isJenny && !hand.isStreet && ones >= 1 && ones <= 2) {
    player.dice.forEach((v, i) => {
      if (v === 1) nextHeld[i] = true;
    });
    player.hadHeldOne = true;
  }

  player.held = nextHeld;
}


export function decideAiAction(player, state, actions) {
  const idx = state.players.indexOf(player);
  const turnPos = state.turnOrder.indexOf(idx);
  const totalTurns = state.turnOrder.length || state.players.length;
  const isFirstInRound = turnPos === 0;
  const remainingPlayers = Math.max(0, totalTurns - turnPos - 1);
  const limit = state.firstPlayerSetMax ? state.maxRollsAllowed : 3;

  if (player.mustRollAfterTurn) {
    updateHoldForNextRoll(player);
    actions.roll(player);
    return { done: false };
  }


  if (player.rollsUsed >= limit) {
    actions.stay(player, false);
    return { done: true };
  }

  const hand = player.hand || {};
  const table = getKnownTableStats(state, player);

  // 1. Optional 6-6 / 666 drehen (nur nach Wurf 1 oder 2)
  if (shouldTurnSixes(player, state, limit)) {
    actions.turnSixes(player);
    return { done: false };
  }

  // 2. Schock Aus sofort halten
  if (hand.isSchockAus && !player.overRolled) {
    actions.stay(player, true);
    return { done: true };
  }

  // 3. Schock Doof -> 1-1 halten und weiterwürfeln
  if (isDoof(hand) && player.rollsUsed < limit) {
    updateHoldForNextRoll(player);
    actions.roll(player);
    return { done: false };
  }

  // 4. Wer Deckel hat und einen Schock hält, spielt bei knapper Mitte eher auf Schock Aus
  if (hand.isSchock && player.deckel > 0 && state.centerDeckel <= 2 && player.rollsUsed < limit) {
    const safeHighShock = hand.deckel >= 6 && player.deckel <= 2 && remainingPlayers <= 1;
    if (!safeHighShock) {
      updateHoldForNextRoll(player);
      actions.roll(player);
      return { done: false };
    }
  }

  // 5. Stehenlassen-Prüfung (Ziel: nicht den niedrigsten Wurf haben)
  const canStay = player.rollsUsed >= 1 && !hasHeldDice(player);
  if (canStay) {
    const beatsWorst = table.worst ? compareHands(player, table.worst) > 0 : false;
   const isStrong = Boolean(
  hand.isSchockAus ||
  hand.isJenny ||
  (hand.isStreet && !hand.isSmallStreet) ||
  (hand.isSchock && hand.deckel >= 5)
);

    // Als Starter im 1. Wurf nicht vorschnell das Limit drücken
    if (isFirstInRound && player.rollsUsed === 1 && !hand.isSchockAus && !hand.isJenny) {
      updateHoldForNextRoll(player);
      actions.roll(player);
      return { done: false };
    }

    // Im 2. Wurf bei Hausnummern mit offenem 3. Wurf eher weiterziehen
    if (player.rollsUsed === 2 && limit === 3 && !isStrong && !beatsWorst) {
      updateHoldForNextRoll(player);
      actions.roll(player);
      return { done: false };
    }

    if (isStrong || (beatsWorst && remainingPlayers <= 2 && (hand.rank ?? 0) >= 4200)) {
      actions.stay(player, true);
      return { done: true };
    }
  }

  updateHoldForNextRoll(player);
  actions.roll(player);
  return { done: false };
}

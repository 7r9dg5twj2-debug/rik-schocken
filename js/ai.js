import { evaluateHand } from "./engine.js";
import { TILL_QUOTES } from "./config.js";

export function canJoinAtMoment(player, state) {
  if (player.hasJoinedThisGame) return false;
  const isFinaleStart = state.half === 3 && state.isFirstCycleOfHalf;
  const justDistributedAll = state.justEmptiedPool;
  if (!isFinaleStart && !justDistributedAll) return false;

  if (player.style === "eugen" && Math.random() < 0.25) return true;
  if (player.style === "martin" && state.players.some((x) => x.name === "Till") && Math.random() < 0.15) return true;
  return false;
}

export function pickTillQuote() {
  return TILL_QUOTES[Math.floor(Math.random() * TILL_QUOTES.length)];
}

export function canTurnSixesNow(player, state) {
  const limit = state.firstPlayerSetMax ? state.maxRollsAllowed : 3;
  // Im 3. Wurf verboten; nach dem Drehen muss mindestens 1 Wurf übrig bleiben
  if (player.rollsUsed < 1 || player.rollsUsed >= 3) return false;
  if (player.rollsUsed >= limit) return false;
  if (player.turnedSixes) return false;
  return player.dice.filter((d) => d === 6).length >= 2;
}

function countTableSignals(state, self) {
  let wundertueten = 0;
  let singleRikPlayers = 0;
  state.players.forEach((p) => {
    if (p === self) return;
    if (p.stayedFull && p.dice.length === 0) wundertueten++;
    const ones = p.dice.filter((d) => d === 1).length;
    if (ones === 1) singleRikPlayers++;
  });
  return { wundertueten, singleRikPlayers };
}

export function decideAiAction(player, state, actions) {
  const limit = state.firstPlayerSetMax ? state.maxRollsAllowed : 3;

  if (player.rollsUsed === 0) {
    actions.roll(player);
    return { done: false };
  }

  const h = evaluateHand(player.dice);
  const isFirst = !state.firstPlayerSetMax;
  const ones = player.dice.filter((x) => x === 1).length;
  const manyCoastersInCenter = state.centerDeckel >= 7;
  const { wundertueten, singleRikPlayers } = countTableSignals(state, player);

  // Martin wird von Till abgelenkt: Fehler b (zu oft würfeln)
  if (
    player.style === "martin" &&
    state.firstPlayerSetMax &&
    player.rollsUsed === state.maxRollsAllowed &&
    state.players.some((x) => x.name === "Till") &&
    Math.random() < 0.2
  ) {
    actions.roll(player);
    return { done: true };
  }

  if (h.isSchockAus) {
    actions.stay(player);
    return { done: true };
  }

  // 662 im 1. oder 2. Wurf: optional stehen lassen, wenn viele Wundertüten oder 1er-Riks im Spiel sind
  const sortedDice = [...player.dice].sort((a, b) => a - b);
  const is662 = sortedDice[0] === 2 && sortedDice[1] === 6 && sortedDice[2] === 6;
  if (is662 && (player.rollsUsed === 1 || player.rollsUsed === 2) && player.rollsUsed < limit) {
    const bluffChance = 0.14 + Math.min(0.35, wundertueten * 0.08 + singleRikPlayers * 0.06);
    if (Math.random() < bluffChance) {
      actions.stay(player);
      return { done: true };
    }
  }

  // Optionales Drehen von Sechsen (nur wenn noch >= 1 Wurf übrig und nicht 662-Bluff)
  if (canTurnSixesNow(player, state)) {
    const wantsTurn =
      player.style === "eugen"
        ? Math.random() < 0.55
        : (player.rollsUsed === 1 ? Math.random() < 0.2 : Math.random() < 0.32);
    if (wantsTurn && !(is662 && Math.random() < 0.5)) {
      actions.turnSixes(player);
      actions.roll(player);
      return { done: player.finished };
    }
  }

  // Schock 2, 3, 4 werden beim Verteilen quasi nie stehen gelassen
  if (h.isSchock && h.schockVal <= 4 && player.rollsUsed < limit) {
    if (Math.random() < 0.96) {
      player.held = player.dice.map((d) => d === 1);
      actions.roll(player);
      return { done: false };
    }
  }

  // In großer Runde: Schock 5/6 im 1. kaum, im 2. selten stehen lassen
  if (h.isSchock && (h.schockVal === 5 || h.schockVal === 6) && manyCoastersInCenter && player.rollsUsed < limit) {
    const keepChance = player.rollsUsed === 1 ? 0.04 : (player.style === "maxi" ? 0.25 : 0.12);
    if (Math.random() > keepChance) {
      player.held = player.dice.map((d) => d === 1);
      actions.roll(player);
      return { done: false };
    }
  }

  if ((player.style === "chris" || player.style === "tim") && isFirst && player.rollsUsed === 1 && ones === 0 && h.rank >= 1500) {
    actions.stay(player);
    return { done: true };
  }

  const fives = player.dice.filter((d) => d === 5).length;
  if (player.style === "volker" && fives >= 2 && Math.random() < 0.5) {
    player.comment = "Two Five Never Loose!";
    actions.stay(player);
    return { done: true };
  }

  // Fokus: nicht den niedrigsten Wurf haben (ab Straße/guter Hausnummer im letzten Wurf eher halten)
  const safeEnoughToHold = h.rank >= 2000 || (h.rank >= 1540 && player.rollsUsed === limit - 1 && Math.random() < 0.55);
  if (player.rollsUsed < limit && !safeEnoughToHold) {
    player.held = player.dice.map((d) => d === 1);
    actions.roll(player);
    return { done: false };
  }

  actions.stay(player);
  return { done: true };
}

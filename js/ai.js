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

export function decideAiAction(player, state, actions) {
  const limit = state.firstPlayerSetMax ? state.maxRollsAllowed : 3;

  if (player.rollsUsed === 0) {
    actions.roll(player);
    return { done: false };
  }

  const sixCount = player.dice.filter((d) => d === 6).length;
  if (player.rollsUsed <= 2 && sixCount >= 2 && !player.turnedSixes) {
    actions.turnSixes(player);
  }

  const h = evaluateHand(player.dice);
  const isFirst = !state.firstPlayerSetMax;
  const ones = player.dice.filter((x) => x === 1).length;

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

  if (h.isSchockAus) { actions.stay(player); return { done: true }; }

  // Schock Doof (2) im 2. Wurf nicht stehen lassen
  if (h.isSchock && h.schockVal === 2 && player.rollsUsed === 2 && limit >= 3) {
    player.held = player.dice.map((d) => d === 1);
    actions.roll(player);
    return { done: false };
  }

  if ((player.style === "chris" || player.style === "tim") && isFirst && player.rollsUsed === 1 && ones === 0 && h.rank >= 1500) {
    actions.stay(player); return { done: true };
  }
  if (player.style === "maxi" && h.isSchock && h.schockVal >= 5) {
    actions.stay(player); return { done: true };
  }
  // Volker: "Two Five Never Loose" = 5-5-x
  const fives = player.dice.filter((d) => d === 5).length;
  if (player.style === "volker" && fives >= 2 && Math.random() < 0.5) {
    player.comment = "Two Five Never Loose!";
    actions.stay(player); return { done: true };
  }
  if (player.style === "eugen" && player.rollsUsed < limit) {
    player.held = player.dice.map((d) => d === 1);
    actions.roll(player);
    return { done: false };
  }

  if (player.rollsUsed < limit && h.rank < 2000) {
    player.held = player.dice.map((d) => d === 1);
    actions.roll(player);
    return { done: false };
  }

  actions.stay(player);
  return { done: true };
}

import { evaluateHand } from "./engine.js";

export function shouldJoinWithoutDeckel(player, allPlayers) {
  if (player.style === "eugen" && Math.random() < 0.45) return true;
  if (player.style === "martin" && allPlayers.some((x) => x.name === "Till") && Math.random() < 0.30) return true;
  return false;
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

  // Till lenkt Martin ab: Fehler b (zu oft würfeln)
  if (
    player.style === "martin" &&
    state.firstPlayerSetMax &&
    player.rollsUsed === state.maxRollsAllowed &&
    state.players.some((x) => x.name === "Till") &&
    Math.random() < 0.22
  ) {
    actions.roll(player);
    return { done: true };
  }

  if (h.isSchockAus) { actions.stay(player); return { done: true }; }
  if ((player.style === "chris" || player.style === "tim") && isFirst && player.rollsUsed === 1 && ones === 0 && h.rank >= 1500) {
    actions.stay(player); return { done: true };
  }
  if (player.style === "maxi" && h.isSchock && h.schockVal >= 5) {
    actions.stay(player); return { done: true };
  }
  if (player.style === "volker" && player.dice.includes(2) && player.dice.includes(5) && Math.random() < 0.5) {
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

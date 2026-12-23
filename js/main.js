import { ROSTER, STORAGE_KEY, PENALTY_EURO, KB_THRESHOLD } from "./config.js";
import { randDie, evaluateHand, compareHands, capDeckel } from "./engine.js";
import { canJoinAtMoment, pickTillQuote, decideAiAction } from "./ai.js";
import { renderAll, renderSetup, setBanner, showFx, updateDockButtons, openPassModal, openRoundModal, openScoreModal } from "./ui.js";

const $ = (id) => document.getElementById(id);

const state = {
  players: [], centerDeckel: 13, half: 1, halfLosers: [], finalists: [],
  half1LoserIdx: null, isFirstCycleOfHalf: true, justEmptiedPool: false,
  roundStarterIdx: 0, turnOrder: [], turnCursor: 0, maxRollsAllowed: 3,
  firstPlayerSetMax: false, finishCounter: 0, eligibleSet: new Set(),
  phase: "setup", stats: {}
};

function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function loadStats() {
  try { const raw = localStorage.getItem(STORAGE_KEY); if (raw) state.stats = JSON.parse(raw); } catch (_) {}
  ROSTER.forEach((p) => { if (!state.stats[p.name]) state.stats[p.name] = { euro: 0, kb: 0, roundsLost: 0 }; });
}
function saveStats() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state.stats)); } catch (_) {}
}

function startGameFromSetup() {
  const chosen = [];
  document.querySelectorAll(".setup-check").forEach((chk) => {
    if (!chk.checked) return;
    const idx = Number(chk.dataset.idx);
    const type = document.querySelector(`.setup-type[data-idx="${idx}"]`).value;
    chosen.push({
      ...ROSTER[idx], isHuman: type === "human", deckel: 0, dice: [], held: [false, false, false],
      rollsUsed: 0, finished: false, stayedFull: false, joinedVoluntarily: false, hasJoinedThisGame: false,
      overRolled: false, turnedSixes: false, mustRollAfterTurn: false, flippingSix: false, shaking: false,
      hand: null, finishOrder: 0, revealed: false, peekRevealed: false, comment: ""
    });
  });
  if (chosen.length < 2) return alert("Bitte mindestens 2 Spieler auswählen.");

  state.players = shuffleArray(chosen);
  state.half = 1; state.halfLosers = []; state.finalists = [];
  state.half1LoserIdx = null; state.isFirstCycleOfHalf = true; state.justEmptiedPool = false;
  state.roundStarterIdx = 0; state.centerDeckel = 13;
  $("setupModal").classList.remove("open");
  startNewThrowCycle(true);
}

function getEligibleIndices() {
  const pool = state.half === 3 ? state.finalists : state.players.map((_, i) => i);
  return state.centerDeckel > 0 ? pool : pool.filter((i) => state.players[i].deckel > 0);
}

function startNewThrowCycle(resetBanner = false) {
  state.phase = "playing"; state.firstPlayerSetMax = false; state.maxRollsAllowed = 3; state.finishCounter = 0;
  state.players.forEach((p) => Object.assign(p, {
    dice: [], held: [false, false, false], rollsUsed: 0, finished: false, stayedFull: false,
    joinedVoluntarily: false, overRolled: false, turnedSixes: false, mustRollAfterTurn: false,
    flippingSix: false, shaking: false, hand: null, finishOrder: 0, revealed: false, peekRevealed: false, comment: ""
  }));

  const n = state.players.length;
  state.turnOrder = Array.from({ length: n }, (_, step) => (state.roundStarterIdx + step) % n);
  state.turnCursor = 0;
  state.eligibleSet = new Set(getEligibleIndices());
  if (resetBanner) setBanner(state.half === 3 ? "FINALE startet!" : `${state.half}. Hälfte startet!`);
  syncUi();
  advanceTurn();
}

function syncUi() {
  const idx = state.turnOrder[state.turnCursor];
  const p = state.players[idx];
  renderAll(state, { onHoldToggle: syncUi });
  updateDockButtons(p, state.eligibleSet.has(idx), state);
}

function triggerTillCommentIfPresent() {
  const till = state.players.find((x) => x.name === "Till");
  if (till && Math.random() < 0.55) {
    till.comment = pickTillQuote();
    setTimeout(() => { till.comment = ""; syncUi(); }, 2400);
  }
}

function advanceTurn() {
  if (state.turnCursor >= state.turnOrder.length) return startRevealSequence();
  const idx = state.turnOrder[state.turnCursor];
  const p = state.players[idx];

  if (state.half === 3 && !state.finalists.includes(idx)) {
    p.finished = true; p.revealed = true; state.turnCursor++; return advanceTurn();
  }

  const mustPlay = state.eligibleSet.has(idx);
  if (!mustPlay) {
    if (!p.isHuman && canJoinAtMoment(p, state)) {
      p.joinedVoluntarily = true; p.hasJoinedThisGame = true;
      p.comment = p.style === "eugen" ? "Ich geh mit!" : "Huch, ich würfel mit!";
      runAi(p);
      return;
    }
    p.finished = true; p.revealed = true; state.turnCursor++;
    setTimeout(advanceTurn, 160);
    return;
  }

  if (p.name === "Martin") triggerTillCommentIfPresent();

  if (p.isHuman) {
    if (state.players.filter((x) => x.isHuman).length > 1) openPassModal(p.name);
    syncUi();
  } else {
    runAi(p);
  }
}

function rollDice(p) {
  p.shaking = true;
  p.mustRollAfterTurn = false;
  p.dice = p.rollsUsed === 0 ? [randDie(), randDie(), randDie()] : p.dice.map((v, i) => (p.held[i] ? v : randDie()));
  if (p.rollsUsed === 0) p.held = [false, false, false];
  p.rollsUsed++;
  p.hand = evaluateHand(p.dice);
  syncUi();
  setTimeout(() => { p.shaking = false; syncUi(); }, 450);

  if (state.firstPlayerSetMax && p.rollsUsed > state.maxRollsAllowed) {
    p.overRolled = true; p.comment = "Zu oft gewürfelt!";
    return finishTurn(p);
  }
  if (p.rollsUsed >= (state.firstPlayerSetMax ? state.maxRollsAllowed : 3)) finishTurn(p);
}

function turnSixes(p) {
  const limit = state.firstPlayerSetMax ? state.maxRollsAllowed : 3;
  if (p.rollsUsed < 1 || p.rollsUsed >= 3 || p.rollsUsed >= limit || p.turnedSixes) return;
  const sixes = p.dice.map((v, i) => (v === 6 ? i : -1)).filter((i) => i >= 0);
  if (sixes.length >= 2) {
    p.dice[sixes[0]] = 1; p.held[sixes[0]] = true;
    if (sixes.length === 3) { p.dice[sixes[1]] = 1; p.held[sixes[1]] = true; p.comment = "3×6 → 2×RiK!"; }
    else p.comment = "2×6 → RiK!";
    p.turnedSixes = true; p.mustRollAfterTurn = true; p.flippingSix = true; p.hand = evaluateHand(p.dice);
    showFx("6 → RiK!", `${p.name} muss noch einmal würfeln!`, "normal");
    syncUi();
    setTimeout(() => { p.flippingSix = false; syncUi(); }, 950);
  }
}

function finishTurn(p, stayedFull = false) {
  if (p.rollsUsed === 0 || p.mustRollAfterTurn) return;
  p.stayedFull = stayedFull; p.hand = evaluateHand(p.dice); p.finished = true; p.finishOrder = ++state.finishCounter;
  const isFirstPlayer = !state.firstPlayerSetMax && state.eligibleSet.has(state.players.indexOf(p));
  if (isFirstPlayer) {
    state.firstPlayerSetMax = true; state.maxRollsAllowed = p.rollsUsed;
  }

  if (p.hand.isSchockAus && p.rollsUsed === 1 && !p.overRolled) {
    const st = state.stats[p.name];
    st.kb++;
    if (st.kb >= KB_THRESHOLD) { st.kb = 0; st.euro += PENALTY_EURO; p.comment = "3. Klassenbuch = 5€!"; }
    else p.comment = `Klassenbuch (${st.kb}/${KB_THRESHOLD})!`;
    const chris = state.players.find((x) => x.name === "Chris");
    if (chris && chris !== p) {
      chris.comment = "Haha, Klassenbucheintrag!";
      setTimeout(() => { chris.comment = ""; syncUi(); }, 2800);
    }
    saveStats();
  }

  if (p.hand.isSmallStreet && stayedFull && p.rollsUsed === 1 && !p.overRolled) {
    const others = state.players.filter((x) => x !== p);
    if (others.length > 0) {
      const speaker = others[Math.floor(Math.random() * others.length)];
      speaker.comment = "kleine Straße – großer Schock";
      setTimeout(() => { speaker.comment = ""; syncUi(); }, 3000);
    }
  }

  state.turnCursor++;
  syncUi();
  setTimeout(advanceTurn, 320);
}

function runAi(p) {
  const actions = { roll: rollDice, turnSixes, stay: (pl) => finishTurn(pl, true) };
  const tick = () => {
    if (p.finished) return;
    const res = decideAiAction(p, state, actions);
    if (!res.done) setTimeout(tick, 520);
  };
  setTimeout(tick, 450);
}

function startRevealSequence() {
  state.phase = "revealing";
  const list = state.turnOrder.map((i) => state.players[i]).filter((p) => p.rollsUsed > 0);
  let i = 0;
  const next = () => {
    if (i >= list.length) return setTimeout(resolveRound, 700);
    const p = list[i];
    const delay = i === 0 ? (p.name === "Chris" ? 100 : 450) : p.revealDelay;
    setTimeout(() => {
      p.revealed = true;
      const isWundertuete = p.stayedFull && p.dice.length === 0;
      if (!p.isHuman && !isWundertuete) {
        p.peekRevealed = true;
        setTimeout(() => { p.peekRevealed = false; syncUi(); }, 2000);
      }
      if (p.hand?.isSchockAus && !p.overRolled) showFx("SCHOCK AUS!", `${p.name} räumt ab!`, "aus");
      else if (p.hand?.isSchock && !p.overRolled) showFx(p.hand.label, p.name, "normal");
      else if (p.hand?.isSmallStreet && !p.overRolled) showFx("KLEINE STRASSE", "großer Schock!", "normal");
      syncUi(); i++; next();
    }, delay);
  };
  next();
}

function resolveRound() {
  const active = state.players.filter((p) => p.rollsUsed > 0);
  if (active.length < 2) return startNewThrowCycle(false);
  const sorted = [...active].sort(compareHands);
  const lowest = sorted[0], highest = sorted[sorted.length - 1];
  let details = `Höchster: <b>${highest.name}</b> (${highest.hand.label})<br/>Niedrigster: <b>${lowest.name}</b> (${lowest.overRolled ? "Zu oft gewürfelt" : lowest.hand.label})<br/>`;

  state.justEmptiedPool = false;

  if (highest.hand.isSchockAus && !highest.overRolled) {
    return handleHalfLoss(lowest, details + `<br/><b>${highest.name} hat Schock Aus!</b>`);
  }

  let give = highest.hand.deckel;
  if (state.centerDeckel > 0) {
    give = capDeckel(give, state.centerDeckel);
    state.centerDeckel -= give; lowest.deckel += give;
    if (state.centerDeckel === 0) state.justEmptiedPool = true;
    details += `<br/>${lowest.name} bekommt <b>${give} Deckel</b> aus der Mitte.`;
  } else {
    const giver = [...sorted].reverse().find((p) => p.deckel > 0 && p !== lowest);
    if (giver) {
      give = capDeckel(give, giver.deckel);
      giver.deckel -= give; lowest.deckel += give;
      details += `<br/>${giver.name} gibt <b>${give} Deckel</b> an ${lowest.name}.`;
    }
  }

  state.isFirstCycleOfHalf = false;
  state.roundStarterIdx = state.players.indexOf(lowest);
  const loser = state.players.find((p) => p.deckel >= 13);
  if (loser) return handleHalfLoss(loser, details);
  openRoundModal("Durchgang beendet", details, () => startNewThrowCycle(false));
}

function handleHalfLoss(loser, details) {
  const idx = state.players.indexOf(loser);
  let title = "";
  if (state.half === 1) {
    state.halfLosers.push(idx); state.half1LoserIdx = idx; state.half = 2; state.isFirstCycleOfHalf = true;
    title = `1. Hälfte verloren: ${loser.name} (roter Deckel)`;
  } else if (state.half === 2) {
    state.halfLosers.push(idx);
    if (state.halfLosers[0] === state.halfLosers[1]) {
      state.stats[loser.name].euro += PENALTY_EURO; state.stats[loser.name].roundsLost++; saveStats();
      title = `BLATTSCHUSS! ${loser.name} (${PENALTY_EURO} €)`;
      showFx("BLATTSCHUSS!", `${loser.name} zahlt ${PENALTY_EURO} €`, "finale");
      state.half = 1; state.halfLosers = []; state.finalists = []; state.half1LoserIdx = null;
      state.isFirstCycleOfHalf = true; state.roundStarterIdx = idx;
    } else {
      state.half = 3; state.finalists = [...state.halfLosers]; state.isFirstCycleOfHalf = true;
      state.roundStarterIdx = state.half1LoserIdx;
      title = `2. Hälfte verloren: ${loser.name} – Finale!`;
    }
  } else {
    state.stats[loser.name].euro += PENALTY_EURO; state.stats[loser.name].roundsLost++; saveStats();
    title = `FINALE verloren: ${loser.name} (${PENALTY_EURO} €)`;
    showFx("FINALE VERLOREN!", `${loser.name} zahlt ${PENALTY_EURO} €`, "finale");
    state.half = 1; state.halfLosers = []; state.finalists = []; state.half1LoserIdx = null;
    state.isFirstCycleOfHalf = true; state.roundStarterIdx = idx;
  }
  state.centerDeckel = 13;
  state.players.forEach((p) => { p.deckel = 0; p.hasJoinedThisGame = false; });
  openRoundModal(title, details, () => startNewThrowCycle(true));
}

$("btnNewGame").onclick = () => $("setupModal").classList.add("open");
$("btnPassReady").onclick = () => $("passModal").classList.remove("open");
$("btnScore").onclick = () => openScoreModal(state.stats);
$("btnCloseScore").onclick = () => $("scoreModal").classList.remove("open");
$("btnRoll").onclick = () => { const p = state.players[state.turnOrder[state.turnCursor]]; if (p?.isHuman) rollDice(p); };
$("btnTurnSixes").onclick = () => { const p = state.players[state.turnOrder[state.turnCursor]]; if (p?.isHuman) turnSixes(p); };
$("btnStay").onclick = () => { const p = state.players[state.turnOrder[state.turnCursor]]; if (p?.isHuman && !p.mustRollAfterTurn) finishTurn(p, true); };
$("btnJoin").onclick = () => { const p = state.players[state.turnOrder[state.turnCursor]]; if (p) { p.joinedVoluntarily = true; rollDice(p); } };
$("btnSkipTurn").onclick = () => { const p = state.players[state.turnOrder[state.turnCursor]]; if (p) { p.finished = true; p.revealed = true; state.turnCursor++; advanceTurn(); } };

loadStats();
renderSetup(startGameFromSetup);

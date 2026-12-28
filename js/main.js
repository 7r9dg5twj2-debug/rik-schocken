import {
  ROSTER,
  ENABLE_PLAYER_QUOTES,
  PLAYER_QUOTE_MAP,
  PLAYER_QUOTES,
  STORAGE_KEY,
  PENALTY_EURO,
  KB_THRESHOLD
} from "./config.js";

import { randDie, evaluateHand, compareHands, capDeckel } from "./engine.js";
import { canJoinAtMoment, decideAiAction } from "./ai.js";

import {
  renderAll, renderSetup, setBanner, showFx, resetFxQueue, flyComment, flyDeckel,
  spawnSeatFireworks, spawnSadFart, updateDockButtons, openPassModal, openScoreModal
} from "./ui.js";

const $ = (id) => document.getElementById(id);
const COMMENT_MS = 5000;
const LOCAL_SHOCK_MS = 1500;
const SHAKE_MS = 1000;
const RETRACT_DELAY_MS = 2000;
const AI_THINK_MS = 1250;
const AI_STEP_MS = 1400;
const AFTER_ROLL2_VIEW_MS = 1500;

const state = {
  players: [], centerDeckel: 13, half: 1, halfLosers: [], finalists: [],
  half1LoserIdx: null, isFirstCycleOfHalf: true, justEmptiedPool: false,
  roundStarterIdx: 0, turnOrder: [], turnCursor: 0, maxRollsAllowed: 3,
  firstPlayerSetMax: false, finishCounter: 0, eligibleSet: new Set(),
  bestSeatIdx: null, worstSeatIdx: null, cycleCount: 0,
  phase: "setup", stats: {}, log: [], throwLog: [], throwLogSeq: 0
};

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function addLog(entry) {
  const phaseLabel = state.half === 3 ? "FINALE" : `H${state.half}`;
  state.log.push(`[${phaseLabel} #${Math.max(state.cycleCount, 1)}] ${entry}`);
  if (state.log.length > 200) state.log.shift();
}

function formatDiceSnapshot(p) {
  if (!p.dice || !p.dice.length) return "";
  const parts = p.dice.map((v, i) => (p.held?.[i] ? `${v}*` : `${v}`));
  return `${parts.join("-")} (${p.hand?.label || ""})`;
}

function formatHeldValues(p) {
  if (!p.dice || !p.held) return "";
  const vals = p.dice.filter((_, i) => p.held[i]);
  return vals.length ? vals.join(",") : "–";
}

function recordThrowLog(p, action) {
  const idx = state.players.indexOf(p);
  const pos = `${state.turnCursor + 1}/${state.turnOrder.length || state.players.length}`;
  const player1 = state.players[0];
  const allDeckel = state.players.map((pl, i) => `${i === 0 ? "S1:" : ""}${pl.name}=${pl.deckel}`).join(", ");
  const snap = formatDiceSnapshot(p);
  const heldVals = formatHeldValues(p);

  let entry = state.throwLog.find((x) => x._cycle === state.cycleCount && x._playerIdx === idx && !x._closed);
  if (!entry) {
    entry = {
      id: ++state.throwLogSeq,
      _cycle: state.cycleCount,
      _playerIdx: idx,
      _closed: false,
      _heldParts: [],
      player: p.name,
      position: pos,
      roll1: "",
      roll2: "",
      roll3: "",
      heldOut: "–",
      player1Deckel: player1 ? player1.deckel : 0,
      centerDeckel: state.centerDeckel,
      allDeckel,
      action,
      comment: ""
    };
    state.throwLog.push(entry);
    if (state.throwLog.length > 400) state.throwLog.shift();
  }

  if (p.rollsUsed === 1 && !entry.roll1) entry.roll1 = snap;
  else if (p.rollsUsed === 2 && !entry.roll2) entry.roll2 = snap;
  else if (p.rollsUsed >= 3) entry.roll3 = snap;

  if (heldVals !== "–") {
    const tag = `W${p.rollsUsed}:${heldVals}`;
    if (!entry._heldParts.includes(tag)) entry._heldParts.push(tag);
    entry.heldOut = entry._heldParts.join("; ");
  }

  entry.player1Deckel = player1 ? player1.deckel : 0;
  entry.centerDeckel = state.centerDeckel;
  entry.allDeckel = allDeckel;
  entry.action = action;
  if (action === "stehen gelassen" || action === "fertig" || action === "zu oft") {
    entry._closed = true;
  }
}

let cycleSeq = 0;
let activeAiTimer = null;

function clearAiLoop() {
  if (activeAiTimer) {
    clearTimeout(activeAiTimer);
    activeAiTimer = null;
  }
  state.players.forEach((p) => {
    if (p._aiWatchdog) {
      clearTimeout(p._aiWatchdog);
      p._aiWatchdog = null;
    }
  });
}

function clearPlayerTimers() {
  state.players.forEach((p) => {
    if (p._commentTimer) clearTimeout(p._commentTimer);
    if (p._shockTimer) clearTimeout(p._shockTimer);
    if (p._aiWatchdog) clearTimeout(p._aiWatchdog);
  });
}

function setComment(player, text, duration = COMMENT_MS) {
  if (!player) return;
  player.comment = text;
  if (player._commentTimer) clearTimeout(player._commentTimer);
  syncUi();
  player._commentTimer = setTimeout(() => {
    player.comment = "";
    syncUi();
  }, duration);
}

function triggerLocalShockFx(player, text) {
  player.shockFxText = text;
  if (player._shockTimer) clearTimeout(player._shockTimer);
  syncUi();
  player._shockTimer = setTimeout(() => {
    player.shockFxText = "";
    syncUi();
  }, LOCAL_SHOCK_MS);
}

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
  clearPlayerTimers();
  clearAiLoop(); 
  resetFxQueue();

  const chosen = [];
  document.querySelectorAll(".setup-check").forEach((chk) => {
    if (!chk.checked) return;
    const idx = Number(chk.dataset.idx);
    const type = document.querySelector(`.setup-type[data-idx="${idx}"]`).value;
    chosen.push({
      ...ROSTER[idx], isHuman: type === "human", deckel: 0, dice: [], held: [false, false, false],
      hadHeldOne: false, heldAtEdge: false, rollsUsed: 0, finished: false, stayedFull: false,
      joinedVoluntarily: false, hasJoinedThisGame: false, overRolled: false, turnedSixes: false,
      mustRollAfterTurn: false, cupShifted90: false, shaking: false, hand: null, finishOrder: 0,
      revealed: false, cupLifted: false, comment: "", shockFxText: "", _busy: false
    });
  });
  if (chosen.length < 2) return alert("Bitte mindestens 2 Spieler auswählen.");

  state.players = shuffleArray(chosen);
  state.half = 1; state.halfLosers = []; state.finalists = [];
  state.half1LoserIdx = null; state.isFirstCycleOfHalf = true; state.justEmptiedPool = false;
  state.bestSeatIdx = null; state.worstSeatIdx = null; state.cycleCount = 0;
  state.roundStarterIdx = 0; state.centerDeckel = 13; state.log = []; state.throwLog = []; state.throwLogSeq = 0;
  addLog(`Spiel gestartet mit ${state.players.map((p) => p.name).join(", ")}.`);
  $("setupModal").classList.remove("open");
  startNewThrowCycle(false);
}

function getEligibleIndices() {
  const pool = state.half === 3 ? state.finalists : state.players.map((_, i) => i);
  return state.centerDeckel > 0 ? pool : pool.filter((i) => state.players[i].deckel > 0);
}

async function startNewThrowCycle(resetBanner = false) {
  const mySeq = ++cycleSeq;
  clearPlayerTimers();
  clearAiLoop();
  state.cycleCount++;
  state.phase = "playing"; state.firstPlayerSetMax = false; state.maxRollsAllowed = 3; state.finishCounter = 0;
  state.bestSeatIdx = null; state.worstSeatIdx = null;
  state.eligibleSet = new Set(getEligibleIndices());

  state.players.forEach((p, idx) => {
    const mustPlay = state.eligibleSet.has(idx) && (state.half !== 3 || state.finalists.includes(idx));
    const dice = mustPlay ? [randDie(), randDie(), randDie()] : [];
    Object.assign(p, {
      dice,
      held: [false, false, false],
      hadHeldOne: false,
      heldAtEdge: false,
      rollsUsed: mustPlay ? 1 : 0,
      finished: !mustPlay,
      stayedFull: false,
      joinedVoluntarily: false,
      overRolled: false,
      turnedSixes: false,
      mustRollAfterTurn: false,
      cupShifted90: false,
      shaking: mustPlay,
      hand: mustPlay ? evaluateHand(dice) : null,
      finishOrder: 0,
      revealed: false,
      cupLifted: false,
      comment: "",
      shockFxText: "",
      _busy: false
    });
  });

  const n = state.players.length;
  const safeStart = state.half === 3 && state.finalists.length > 0
    ? (state.finalists.includes(state.roundStarterIdx) ? state.roundStarterIdx : state.finalists[0])
    : (state.roundStarterIdx % n);
  state.turnOrder = Array.from({ length: n }, (_, step) => (safeStart + step) % n);
  state.turnCursor = 0;
  if (resetBanner) setBanner("");
  syncUi();

  await delay(SHAKE_MS);
  if (mySeq !== cycleSeq) return;
  state.players.forEach((p) => { p.shaking = false; });
  syncUi();
  advanceTurn(mySeq);
}

function syncUi() {
  const idx = state.turnOrder[state.turnCursor];
  const p = state.players[idx];
  renderAll(state, {
    onHoldToggle: syncUi,
    onHoldChange: (pl) => {
      if (pl.dice.some((v, i) => v === 1 && pl.held[i])) pl.hadHeldOne = true;
      recordThrowLog(pl, `Wurf ${pl.rollsUsed} (gehalten)`);
      syncUi();
    }
  });
  updateDockButtons(p, state.eligibleSet.has(idx) && !p?._busy, state);
}

function triggerRandomPlayerComment(activePlayer, category = "general", chance = 0.25) {
  if (!ENABLE_PLAYER_QUOTES) return;

  const candidates = state.players.filter((p) => p !== activePlayer && !p.comment);
  if (!candidates.length || Math.random() >= chance) return;

  const speaker = candidates[Math.floor(Math.random() * candidates.length)];
  const personalList = PLAYER_QUOTE_MAP?.[speaker.name];
  const fallbackPool = PLAYER_QUOTES?.[category] || PLAYER_QUOTES?.general || [];
  const pool = (Array.isArray(personalList) && personalList.length > 0) ? personalList : fallbackPool;
  if (!pool.length) return;

  const quote = pool[Math.floor(Math.random() * pool.length)];
  if (quote) setComment(speaker, quote);
}



async function advanceTurn(expectedSeq = cycleSeq) {
  if (expectedSeq !== cycleSeq) return;
  clearAiLoop();

  if (!state.turnOrder.length || state.turnCursor >= state.turnOrder.length) return startRevealSequence();
  const idx = state.turnOrder[state.turnCursor];
  const p = state.players[idx];
  if (!p) {
    state.turnCursor++;
    return advanceTurn(expectedSeq);
  }

  if (state.half === 3 && !state.finalists.includes(idx)) {
    p.finished = true; p.revealed = true; state.turnCursor++; return advanceTurn(expectedSeq);
  }

  const mustPlay = state.eligibleSet.has(idx);
  if (!mustPlay) {
    if (state.phase === "playing" && !p.isHuman && canJoinAtMoment(p, state)) {
      p.joinedVoluntarily = true; p.hasJoinedThisGame = true;
      p.finished = false;
      p.dice = [randDie(), randDie(), randDie()];
      p.held = [false, false, false];
      p.hadHeldOne = false;
      p.heldAtEdge = false;
      p.rollsUsed = 1;
      p.hand = evaluateHand(p.dice);
      recordThrowLog(p, "freiwillig eingestiegen");
      addLog(`${p.name} steigt freiwillig ein.`);
      p.cupLifted = true;
      p.cupShifted90 = true;
      syncUi();
      runAi(p, expectedSeq);
      return;
    }
    p.finished = true; p.revealed = true; state.turnCursor++;
    await delay(280);
    return advanceTurn(expectedSeq);
  }

  if (p.rollsUsed === 1 && p.dice.length === 3) {
    recordThrowLog(p, "Wurf 1 (Start)");
    p.cupLifted = true;
    p.cupShifted90 = true;
    syncUi();
  }

  if (p.isHuman) {
    if (state.players.filter((x) => x.isHuman).length > 1) openPassModal(p.name);
    syncUi();
  } else {
    runAi(p, expectedSeq);
  }
}


async function rollDice(p) {
  if (p.finished || p._busy) return;
  p._busy = true;
  p.mustRollAfterTurn = false;
  syncUi();



  const limit = state.firstPlayerSetMax ? state.maxRollsAllowed : 3;
  const prevHeld = p.rollsUsed === 0 ? [false, false, false] : [...p.held];
  const prevHand = p.hand;

  // Vor Wurf 2 oder 3: 2 Sekunden warten, dann Würfel in den Becher schieben & gehaltene an Rand
  if (p.rollsUsed >= 1) {
   if (p.rollsUsed === 2) await delay(AFTER_ROLL2_VIEW_MS);    
    p.cupLifted = false;
    p.cupShifted90 = false;
    p.heldAtEdge = prevHeld.some(Boolean);
    syncUi();
    await delay(RETRACT_DELAY_MS);
  }

  // 1 Sekunde schütteln
  p.shaking = true;
  p.mustRollAfterTurn = false;
  syncUi();
  await delay(SHAKE_MS);

    p.dice = p.rollsUsed === 0
    ? [randDie(), randDie(), randDie()]
    : p.dice.map((v, i) => (prevHeld[i] ? v : randDie()));

  if (p.rollsUsed === 0) {
    p.held = [false, false, false];
    p.hadHeldOne = false;
    p.heldAtEdge = false;
  } else if (prevHeld.some((h, i) => h && p.dice[i] === 1)) {
    p.hadHeldOne = true;
  }

  p.rollsUsed++;
  p.turnedSixes = false;
  p.hand = evaluateHand(p.dice, { held: p.held, hadHeldOne: p.hadHeldOne, prevHand });
  p.shaking = false;

  // Im 3. Wurf erst abstellen und warten, bis alle in der Runde fertig sind
  const isThirdRoll = p.rollsUsed >= 3;
  p.cupLifted = !isThirdRoll;
  p.cupShifted90 = !isThirdRoll;

  recordThrowLog(p, `Wurf ${p.rollsUsed}`);
  if (p.hand?.isSchock || p.hand?.isJenny) {
    triggerRandomPlayerComment(p, "highRoll", 0.3);
  } else if (p.hand?.rank && p.hand.rank < 1300) {
    triggerRandomPlayerComment(p, "lowRoll", 0.22);
  } else {
    triggerRandomPlayerComment(p, "general", 0.15);
  }
  p._busy = false;
  syncUi();

  if (state.firstPlayerSetMax && p.rollsUsed > state.maxRollsAllowed) {
    p.overRolled = true; setComment(p, "Zu oft gewürfelt!");
    return finishTurn(p);
  }
  if (p.rollsUsed >= limit) finishTurn(p);
}

function turnSixes(p) {
  if (p.finished || p._busy || p.turnedSixes) return;
  const limit = state.firstPlayerSetMax ? state.maxRollsAllowed : 3;
  if (p.rollsUsed < 1 || p.rollsUsed >= 3 || p.rollsUsed >= limit) return;

  const sixes = p.dice
    .map((v, i) => (v === 6 && !p.held?.[i] ? i : -1))
    .filter((i) => i >= 0);

  if (sixes.length >= 2) {
    p.dice[sixes[0]] = 1;
    p.held[sixes[0]] = true;

    if (sixes.length >= 3) {
      p.dice[sixes[1]] = 1;
      p.held[sixes[1]] = true;
    }

    p.hadHeldOne = true;
    p.heldAtEdge = true;
    p.turnedSixes = true;
    p.mustRollAfterTurn = true;
    p.cupLifted = true;
    p.cupShifted90 = true;
    p.hand = evaluateHand(p.dice, { held: p.held, hadHeldOne: true, prevHand: p.hand });
    recordThrowLog(p, sixes.length >= 3 ? "Dreimal 6 ist zweimal RiK" : "6 und 6 ist einmal RiK");
    triggerLocalShockFx(p,sixes.length >= 3 ? "Dreimal 6\nist zweimal RiK" : "6 und 6\nist einmal RiK"
    );


    syncUi();
  }
}




async function finishTurn(p, stayedFull = false) {
  if (p.finished || p.rollsUsed === 0 || p.mustRollAfterTurn) return;
  if (p._aiWatchdog) { clearTimeout(p._aiWatchdog); p._aiWatchdog = null; }

  const limit = state.firstPlayerSetMax ? state.maxRollsAllowed : 3;
  const couldStillRoll = p.rollsUsed < limit && (p.rollsUsed === 1 || p.rollsUsed === 2);

    p.stayedFull = stayedFull;
  p.hand = evaluateHand(p.dice, { held: p.held, hadHeldOne: p.hadHeldOne, prevHand: p.hand });
  p.finished = true;
  p.cupLifted = stayedFull && p.rollsUsed < 3;
  p.cupShifted90 = stayedFull && p.rollsUsed < 3;
  if (stayedFull && p.rollsUsed < 3) {
    p.heldAtEdge = false;
    p.revealed = true;
   }
  p.finishOrder = ++state.finishCounter;


  const actionLabel = p.overRolled ? "zu oft" : (stayedFull ? "stehen gelassen" : "fertig");
  recordThrowLog(p, actionLabel);

  const isFirstPlayer = !state.firstPlayerSetMax && state.eligibleSet.has(state.players.indexOf(p));
  if (isFirstPlayer) {
    state.firstPlayerSetMax = true; state.maxRollsAllowed = p.rollsUsed;
  }

  if (p.hand.isSchockAus && p.rollsUsed === 1 && !p.overRolled) {
    const st = state.stats[p.name];
    st.kb++;
    if (st.kb >= KB_THRESHOLD) {
      st.kb = 0; st.euro += PENALTY_EURO;
      setComment(p, "3. Klassenbuch = 5€!");
      addLog(`${p.name}: 3. Klassenbuch → ${PENALTY_EURO} € Strafe.`);
    } else {
      setComment(p, `Klassenbuch (${st.kb}/${KB_THRESHOLD})!`);
      addLog(`${p.name}: Schock Aus im 1. Wurf → Klassenbuch ${st.kb}/${KB_THRESHOLD}.`);
    }
    const chris = state.players.find((x) => x.name === "Chris");
    if (chris && chris !== p) setComment(chris, "Haha, Klassenbucheintrag!");
    saveStats();
  }

  if (p.hand.isSmallStreet && stayedFull && couldStillRoll && !p.overRolled) {
    const targetIdx = state.players.indexOf(p);
    const others = state.players.map((x, idx) => ({ x, idx })).filter(({ x }) => x !== p);
    if (others.length > 0) {
      const speaker = others[Math.floor(Math.random() * others.length)];
      flyComment(speaker.idx, targetIdx, state.players.length, `Ey ${p.name}, kleine Straße, großer SCHOCK!!!`, COMMENT_MS);
    }
  }
if (p.hand?.isStreet && !p.hand.isSmallStreet) {
    triggerRandomPlayerComment(p, "street", 0.35);
  }

  state.turnCursor++;
  syncUi();
  await delay(p.rollsUsed === 2 ? AFTER_ROLL2_VIEW_MS : 650);
    advanceTurn(cycleSeq);
}

function runAi(p, expectedSeq = cycleSeq) {
  clearAiLoop();
  const actions = { roll: rollDice, turnSixes, stay: (pl) => finishTurn(pl, true) };

  const armWatchdog = () => {
    if (p._aiWatchdog) clearTimeout(p._aiWatchdog);
    p._aiWatchdog = setTimeout(() => {
      const current = state.players[state.turnOrder[state.turnCursor]];
      if (expectedSeq === cycleSeq && current === p && !p.finished && state.phase === "playing") {
        p._busy = false;
        p.mustRollAfterTurn = false;
        addLog(`Watchdog: ${p.name} Zug automatisch beendet.`);
        finishTurn(p, true);
      }
    }, 35000);
  };

  armWatchdog();

  const tick = () => {
    const current = state.players[state.turnOrder[state.turnCursor]];
    if (expectedSeq !== cycleSeq || current !== p || p.finished || state.phase !== "playing") {
      return;
    }
    armWatchdog();
    if (p._busy) {
      activeAiTimer = setTimeout(tick, 300);
      return;
    }
    const res = decideAiAction(p, state, actions);
    if (!res.done) {
      activeAiTimer = setTimeout(tick, AI_STEP_MS);
    }
  };

  activeAiTimer = setTimeout(tick, AI_THINK_MS);
}

function formatShockBannerText(label = "") {
  const clean = String(label).replace(/!/g, "").trim();
  const numMap = {
    "2": "ZWEI",
    "3": "DREI",
    "4": "VIER",
    "5": "FÜNF",
    "6": "SECHS",
    "DOOF": "DOOF"
  };
  const match = clean.match(/^SCHOCK\s+(.+)$/i);
  if (!match) return clean;
  const token = match[1].trim().toUpperCase();
  return `SCHOCK\n${numMap[token] || token}`;
}

async function startRevealSequence() {
  state.phase = "revealing";
  const list = state.turnOrder
    .map((i) => state.players[i])
    .filter((p) => p && p.rollsUsed > 0 && (state.half !== 3 || state.finalists.includes(state.players.indexOf(p))));

  for (const p of list) {
    p.cupLifted = true;
    p.cupShifted90 = true;
    p.heldAtEdge = false;
    p.revealed = true;
        if (p.hand?.isSchockAus && !p.overRolled) {
      triggerLocalShockFx(p, "SCHOCK\nAUS!");
    } else if (p.hand?.isSchock && !p.overRolled) {
      triggerLocalShockFx(p, formatShockBannerText(p.hand.label));
    }

    syncUi();
    await delay(900);
  }
  await delay(700);
  resolveRound();
}


function findSameHandLaterPlayer(active, lowest) {
  if (!lowest || lowest.overRolled) return null;

  const tiedLowest = active
    .filter((p) => !p.overRolled && compareHands(p, lowest) === 0)
    .sort((a, b) => (a.finishOrder || 0) - (b.finishOrder || 0));

  if (tiedLowest.length < 2) return null;

  return {
    earlier: tiedLowest[0],
    previous: tiedLowest[tiedLowest.length - 2],
    later: tiedLowest[tiedLowest.length - 1],
    count: tiedLowest.length
  };
}


function resolveRound() {
  const active = state.players.filter((p, idx) => p.rollsUsed > 0 && (state.half !== 3 || state.finalists.includes(idx)));
  if (active.length < 2) return startNewThrowCycle(false);
  const sorted = [...active].sort((a, b) => {
    const diff = compareHands(a, b);
    if (diff !== 0) return diff;
    return (b.finishOrder || 0) - (a.finishOrder || 0);
  });
  const lowest = sorted[0], highest = sorted[sorted.length - 1];


  const bestIdx = state.players.indexOf(highest);
  const worstIdx = state.players.indexOf(lowest);
  state.bestSeatIdx = bestIdx;
  state.worstSeatIdx = worstIdx;

  const samePair = findSameHandLaterPlayer(active, lowest);
  if (samePair) {
    const fromIdx = state.players.indexOf(samePair.previous);
    const toIdx = state.players.indexOf(samePair.later);
    flyComment(fromIdx, toIdx, state.players.length, "Mit ist Shit 💩", COMMENT_MS);
    addLog(
      `Mit ist Shit: ${samePair.later.name} (gleichauf mit ${samePair.earlier.name}, ${samePair.count}× tiefster Wurf).`
    );
  }

 
  state.justEmptiedPool = false;

  if (highest.hand.isSchockAus && !highest.overRolled) {
    addLog(`Schock Aus durch ${highest.name} → ${lowest.name} verliert Hälfte.`);
    syncUi();
    spawnSeatFireworks(bestIdx);
    spawnSadFart(worstIdx);
    return handleHalfLoss(lowest);
  }

  let give = highest.hand.deckel;
  const targetTray = $(`deckel-tray-${worstIdx}`);
  if (state.centerDeckel > 0) {
    give = capDeckel(give, state.centerDeckel);
    flyDeckel($("deckelTower"), targetTray, give, false);
    state.centerDeckel -= give; lowest.deckel += give;
    if (state.centerDeckel === 0) state.justEmptiedPool = true;
    addLog(`${highest.name} (${highest.hand.label}) → ${lowest.name} +${give} Deckel aus Mitte.`);
  } else {
    const giver = [...sorted].reverse().find((p) => p.deckel > 0 && p !== lowest);
    if (giver) {
      const giverIdx = state.players.indexOf(giver);
      give = capDeckel(give, giver.deckel);
      flyDeckel($(`deckel-tray-${giverIdx}`), targetTray, give, state.half1LoserIdx === giverIdx && state.half === 2);
      giver.deckel -= give; lowest.deckel += give;
      addLog(`${giver.name} gibt ${give} Deckel an ${lowest.name}.`);
    }
  }

  syncUi();
  spawnSeatFireworks(bestIdx);
  spawnSadFart(worstIdx);

  state.isFirstCycleOfHalf = false;
  state.roundStarterIdx = state.players.indexOf(lowest);
  const loser = state.players.find((p) => p.deckel >= 13);
  if (loser) return handleHalfLoss(loser);
  setTimeout(() => startNewThrowCycle(false), 1800);
}

function handleHalfLoss(loser) {
  const idx = state.players.indexOf(loser);
  if (state.half === 1) {
    state.halfLosers.push(idx); state.half1LoserIdx = idx; state.half = 2; state.isFirstCycleOfHalf = true;
    state.roundStarterIdx = idx;
    addLog(`1. Hälfte verloren: ${loser.name} (roter Extra-Deckel).`);
  } else if (state.half === 2) {
    state.halfLosers.push(idx);
    if (state.halfLosers[0] === state.halfLosers[1]) {
      state.stats[loser.name].euro += PENALTY_EURO; state.stats[loser.name].roundsLost++; saveStats();
      showFx("BLATTSCHUSS!", `${loser.name} zahlt ${PENALTY_EURO} €`, "finale");
      addLog(`BLATTSCHUSS! ${loser.name} zahlt ${PENALTY_EURO} €.`);
      state.half = 1; state.halfLosers = []; state.finalists = []; state.half1LoserIdx = null;
      state.isFirstCycleOfHalf = true; state.roundStarterIdx = idx;
    } else {
      state.half = 3; state.finalists = [...state.halfLosers]; state.isFirstCycleOfHalf = true;
      state.roundStarterIdx = state.half1LoserIdx;
      addLog(`2. Hälfte verloren: ${loser.name} → FINALE.`);
    }
  } else {
    state.stats[loser.name].euro += PENALTY_EURO; state.stats[loser.name].roundsLost++; saveStats();
    showFx("FINALE VERLOREN!", `${loser.name} zahlt ${PENALTY_EURO} €`, "finale");
    addLog(`FINALE verloren: ${loser.name} zahlt ${PENALTY_EURO} €.`);
    state.half = 1; state.halfLosers = []; state.finalists = []; state.half1LoserIdx = null;
    state.isFirstCycleOfHalf = true; state.roundStarterIdx = idx;
  }
  state.centerDeckel = 13;
  state.players.forEach((p) => { p.deckel = 0; p.hasJoinedThisGame = false; });
  setTimeout(() => startNewThrowCycle(false), 2200);
}

$("btnNewGame").onclick = () => $("setupModal").classList.add("open");
$("btnPassReady").onclick = () => $("passModal").classList.remove("open");
$("btnScore").onclick = () => openScoreModal(state.stats, state.log, state.throwLog);
$("btnCloseScore").onclick = () => $("scoreModal").classList.remove("open");
$("btnRoll").onclick = () => { const p = state.players[state.turnOrder[state.turnCursor]]; if (p?.isHuman) rollDice(p); };
$("btnTurnSixes").onclick = () => { const p = state.players[state.turnOrder[state.turnCursor]]; if (p?.isHuman) turnSixes(p); };
$("btnStay").onclick = () => { const p = state.players[state.turnOrder[state.turnCursor]]; if (p?.isHuman && !p.mustRollAfterTurn) finishTurn(p, true); };
$("btnJoin").onclick = () => {
  if (state.half === 3) return;
  const p = state.players[state.turnOrder[state.turnCursor]];
  if (p) { p.joinedVoluntarily = true; rollDice(p); }
};
$("btnSkipTurn").onclick = () => {
  const p = state.players[state.turnOrder[state.turnCursor]];
  if (p) {
    clearAiLoop();
    p.finished = true;
    p.revealed = true;
    state.turnCursor++;
    advanceTurn(cycleSeq);
  }
};


loadStats();
renderSetup(startGameFromSetup);

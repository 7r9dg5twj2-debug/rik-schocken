import { ROSTER } from "./config.js";

const $ = (id) => document.getElementById(id);

export function setBanner(msg) {
  $("tableBanner").textContent = msg;
}

export function showFx(text, sub = "", mode = "normal") {
  const ov = $("fxOverlay"), tx = $("fxText"), sb = $("fxSub");
  tx.textContent = text;
  sb.textContent = sub;
  ov.classList.remove("hidden", "anim-normal", "anim-aus", "anim-finale");
  void ov.offsetWidth;
  const cls = mode === "aus" ? "anim-aus" : mode === "finale" ? "anim-finale" : "anim-normal";
  const dur = mode === "aus" ? 4200 : mode === "finale" ? 2200 : 1800;
  ov.classList.add(cls);
  setTimeout(() => ov.classList.add("hidden"), dur);
}

export function renderSetup(onStart) {
  const list = $("setupList");
  list.innerHTML = "";
  ROSTER.forEach((p, idx) => {
    const row = document.createElement("div");
    row.className = "setup-row";
    row.innerHTML = `
      <label><input type="checkbox" class="setup-check" data-idx="${idx}" checked /><span>${p.name}</span></label>
      <select class="setup-type" data-idx="${idx}">
        <option value="human" ${idx === 0 ? "selected" : ""}>Mensch</option>
        <option value="ai" ${idx !== 0 ? "selected" : ""}>KI</option>
      </select>
    `;
    list.appendChild(row);
  });
  $("btnStartGame").onclick = onStart;
}

function createDieElement(val, opts = {}) {
  const d = document.createElement("div");
  d.className =
    "die" +
    (opts.mini ? " mini" : "") +
    (opts.held ? " held" : "") +
    (opts.onCup ? " on-cup" : "") +
    (opts.flipRik ? " flip-rik" : "");
  if (val === 1) {
    const img = document.createElement("img");
    img.src = "assets/rik-logo.png";
    img.alt = "RiK";
    img.className = "die-img";
    img.onerror = () => {
      img.remove();
      d.innerHTML = `<span class="die-rik">RiK</span>`;
    };
    d.appendChild(img);
  } else {
    d.textContent = val;
  }
  if (opts.onClick) d.onclick = opts.onClick;
  return d;
}

function renderTower(container, count, hasRed = false) {
  container.innerHTML = "";
  const discs = Math.min(count, 13);
  for (let i = 0; i < discs; i++) {
    const disc = document.createElement("div");
    disc.className = "deckel-disc" + (hasRed && i === discs - 1 ? " red" : "");
    container.appendChild(disc);
  }
}

export function renderAll(state, callbacks) {
  $("phasePill").textContent = state.half === 3 ? "FINALE" : `${state.half}. Hälfte`;
  $("centerDeckelCount").textContent = state.centerDeckel;
  $("poolPill").innerHTML = `Mitte: <strong>${state.centerDeckel}</strong> Deckel`;
  $("maxRollsPill").innerHTML = `Würfe: <strong>${state.firstPlayerSetMax ? state.maxRollsAllowed : "–"} / 3</strong>`;
  renderTower($("deckelTower"), state.centerDeckel, false);

  const layer = $("seatsLayer");
  layer.innerHTML = "";
  const n = state.players.length;
  const activeIdx = state.turnOrder[state.turnCursor];

  state.players.forEach((p, i) => {
    const angle = (Math.PI * 2 * i) / n - Math.PI / 2;
    const x = 50 + Math.cos(angle) * 44;
    const y = 50 + Math.sin(angle) * 42;

    const inFinale = state.half !== 3 || state.finalists.includes(i);
    const isActiveInCycle = inFinale && (state.eligibleSet.has(i) || p.joinedVoluntarily);

    const seat = document.createElement("div");
    seat.className =
      "seat" +
      (i === activeIdx && state.phase === "playing" ? " active-turn" : "") +
      (!isActiveInCycle ? " inactive" : "");
    seat.style.left = `${x}%`;
    seat.style.top = `${y}%`;

    if (p.comment) {
      const cm = document.createElement("div");
      cm.className = "seat-comment";
      cm.textContent = p.comment;
      seat.appendChild(cm);
    }

    const cupRow = document.createElement("div");
    cupRow.className = "seat-cup-row";

    const cup = document.createElement("div");
    cup.className = "golden-cup" + (p.revealed ? " lifted" : "") + (p.shaking ? " shaking" : "");
    const badge = document.createElement("img");
    badge.src = "assets/badge-names.png";
    badge.alt = "RiK Badge";
    badge.className = "cup-badge-img";
    badge.onerror = () => {
      badge.remove();
      cup.innerHTML = `<div class="cup-rik-badge">RiK</div>`;
    };
    cup.appendChild(badge);
    cupRow.appendChild(cup);

    const diceMini = document.createElement("div");
    diceMini.className = "seat-dice-mini";
    const isWundertuete = p.stayedFull && p.dice.length === 0;
    if (!isWundertuete) {
      p.dice.forEach((v, idx) => {
        const showBecauseReveal = p.revealed && (!p.isHuman ? p.peekRevealed : true);
        if (showBecauseReveal || p.stayedFull || (v === 1 && p.held[idx])) {
          diceMini.appendChild(
            createDieElement(v, {
              mini: true,
              onCup: v === 1 && p.rikStyle === "cup",
              flipRik: p.flippingSix && v === 1
            })
          );
        }
      });
    }
    cupRow.appendChild(diceMini);
    seat.appendChild(cupRow);

    const card = document.createElement("div");
    card.className = "seat-card";
    const towerId = `tower-${i}`;
    card.innerHTML = `
      <div class="seat-name">${p.name} <span class="seat-tag">${p.isHuman ? "M" : "KI"}</span></div>
      <div class="seat-meta">
        <span class="seat-tower-mini" id="${towerId}"></span>
        <span>${p.deckel} Deckel · W${p.rollsUsed}</span>
      </div>
    `;
    seat.appendChild(card);
    layer.appendChild(seat);

    const hasRed = state.half1LoserIdx === i && state.half >= 2;
    renderTower(document.getElementById(towerId), p.deckel, hasRed);
  });

  const p = state.players[activeIdx];
  const area = $("myDiceArea");
  area.innerHTML = "";
  if (p && p.isHuman && p.dice.length > 0) {
    p.dice.forEach((v, idx) => {
      const canHold = v === 1 && !p.finished && p.rollsUsed < (state.firstPlayerSetMax ? state.maxRollsAllowed : 3);
      area.appendChild(createDieElement(v, {
        held: p.held[idx],
        flipRik: p.flippingSix && v === 1,
        onClick: () => {
          if (!canHold) return;
          p.held[idx] = !p.held[idx];
          callbacks.onHoldToggle();
        }
      }));
    });
  }
}

export function updateDockButtons(p, mustPlay, state) {
  const btnRoll = $("btnRoll"), btnTurnSixes = $("btnTurnSixes"), btnStay = $("btnStay");
  const btnJoin = $("btnJoin"), btnSkip = $("btnSkipTurn");

  btnJoin.classList.add("hidden");
  btnSkip.classList.add("hidden");

  if (!p || !p.isHuman || state.phase !== "playing" || !mustPlay) {
    btnRoll.disabled = btnTurnSixes.disabled = btnStay.disabled = true;
    return;
  }

  $("activePlayerLabel").textContent = p.name;
  const limit = state.firstPlayerSetMax ? state.maxRollsAllowed : 3;
  btnRoll.disabled = p.finished || p.rollsUsed >= limit;
  btnStay.disabled = p.finished || p.rollsUsed === 0;
  const sixCount = p.dice.filter((d) => d === 6).length;
  btnTurnSixes.disabled = !(p.rollsUsed >= 1 && p.rollsUsed <= 2 && sixCount >= 2 && !p.turnedSixes);
  $("hintLabel").textContent = p.rollsUsed === 0
    ? `Erster Wurf (max. ${limit})`
    : `Wurf ${p.rollsUsed}/${limit} – Klicke RiK zum Stehenlassen.`;
}

export function openPassModal(name) {
  $("passText").textContent = `${name} ist am Zug. Gerät übergeben.`;
  $("passModal").classList.add("open");
}

export function openRoundModal(title, html, onContinue) {
  $("roundModalTitle").textContent = title;
  $("roundModalText").textContent = "";
  $("roundModalDetails").innerHTML = html;
  $("roundModal").classList.add("open");
  $("btnRoundContinue").onclick = () => {
    $("roundModal").classList.remove("open");
    onContinue();
  };
}

export function openScoreModal(stats) {
  let html = `<table class="score-table"><thead><tr><th>Spieler</th><th>Kasse (€)</th><th>Klassenbuch</th><th>Niederlagen</th></tr></thead><tbody>`;
  ROSTER.forEach((r) => {
    const s = stats[r.name] || { euro: 0, kb: 0, roundsLost: 0 };
    html += `<tr><td><strong>${r.name}</strong></td><td>${s.euro} €</td><td>${s.kb} / 3</td><td>${s.roundsLost}</td></tr>`;
  });
  html += `</tbody></table>`;
  $("scoreTableWrap").innerHTML = html;
  $("scoreModal").classList.add("open");
}

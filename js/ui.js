import { ROSTER } from "./config.js";

const $ = (id) => document.getElementById(id);

export function setBanner(msg) {
  $("tableBanner").textContent = msg;
}

export function showFx(text, sub = "", isShockAus = false) {
  const ov = $("fxOverlay"), tx = $("fxText"), sb = $("fxSub");
  tx.textContent = text;
  sb.textContent = sub;
  ov.classList.remove("hidden", "anim-normal", "anim-aus");
  void ov.offsetWidth;
  ov.classList.add(isShockAus ? "anim-aus" : "anim-normal");
  setTimeout(() => ov.classList.add("hidden"), isShockAus ? 3000 : 1000);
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
  d.className = "die" + (opts.mini ? " mini" : "") + (opts.held ? " held" : "") + (opts.onCup ? " on-cup" : "");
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

export function renderAll(state, callbacks) {
  $("phasePill").textContent = state.half === 3 ? "FINALE" : `${state.half}. Hälfte`;
  $("centerDeckelCount").textContent = state.centerDeckel;
  $("poolPill").innerHTML = `Mitte: <strong>${state.centerDeckel}</strong> Deckel`;
  $("maxRollsPill").innerHTML = `Würfe: <strong>${state.firstPlayerSetMax ? state.maxRollsAllowed : "–"} / 3</strong>`;

  const layer = $("seatsLayer");
  layer.innerHTML = "";
  const n = state.players.length;
  const activeIdx = state.turnOrder[state.turnCursor];

  state.players.forEach((p, i) => {
    const angle = (Math.PI * 2 * i) / n - Math.PI / 2;
    const x = 50 + Math.cos(angle) * 44;
    const y = 50 + Math.sin(angle) * 42;

    const seat = document.createElement("div");
    seat.className = "seat" + (i === activeIdx && state.phase === "playing" ? " active-turn" : "");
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
    cup.className = "golden-cup" + (p.revealed ? " lifted" : "");
    const badge = document.createElement("img");
    badge.src = "assets/rik-logo.png";
    badge.alt = "RiK";
    badge.className = "cup-badge-img";
    badge.onerror = () => {
      badge.remove();
      cup.innerHTML = `<div class="cup-rik-badge">RiK</div>`;
    };
    cup.appendChild(badge);
    cupRow.appendChild(cup);

    const diceMini = document.createElement("div");
    diceMini.className = "seat-dice-mini";
    p.dice.forEach((v, idx) => {
      if (p.revealed || p.stayedFull || (v === 1 && p.held[idx])) {
        diceMini.appendChild(createDieElement(v, { mini: true, onCup: v === 1 && p.rikStyle === "cup" }));
      }
    });
    cupRow.appendChild(diceMini);
    seat.appendChild(cupRow);

    const card = document.createElement("div");
    card.className = "seat-card";
    card.innerHTML = `
      <div class="seat-name">${p.name} <span class="seat-tag">${p.isHuman ? "M" : "KI"}</span></div>
      <div class="seat-meta">Deckel: ${p.deckel} · Würfe: ${p.rollsUsed}</div>
    `;
    seat.appendChild(card);
    layer.appendChild(seat);
  });

  const p = state.players[activeIdx];
  const area = $("myDiceArea");
  area.innerHTML = "";
  if (p && p.isHuman && p.dice.length > 0) {
    p.dice.forEach((v, idx) => {
      const canHold = v === 1 && !p.finished && p.rollsUsed < (state.firstPlayerSetMax ? state.maxRollsAllowed : 3);
      area.appendChild(createDieElement(v, {
        held: p.held[idx],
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

  if (!p || !p.isHuman || state.phase !== "playing") {
    btnRoll.disabled = btnTurnSixes.disabled = btnStay.disabled = true;
    btnJoin.classList.add("hidden"); btnSkip.classList.add("hidden");
    return;
  }

  $("activePlayerLabel").textContent = p.name;
  if (!mustPlay && !p.joinedVoluntarily && p.rollsUsed === 0) {
    $("hintLabel").textContent = "Du hast keine Deckel. Aussetzen oder mitwürfeln?";
    btnJoin.classList.remove("hidden"); btnSkip.classList.remove("hidden");
    btnRoll.disabled = btnTurnSixes.disabled = btnStay.disabled = true;
    return;
  }

  btnJoin.classList.add("hidden"); btnSkip.classList.add("hidden");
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

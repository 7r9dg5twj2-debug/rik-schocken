import { ROSTER } from "./config.js";

const $ = (id) => document.getElementById(id);

let fxTimer = null;
let fxQueue = [];
let fxBusy = false;
let lastFxKey = "";
let lastFxAt = 0;

export function initIntro(durationMs = 2600) {
  const ov = $("introOverlay");
  if (!ov) return;
  ov.classList.remove("done");

  let done = false;
  const hide = () => {
    if (done) return;
    done = true;
    ov.classList.add("done");
  };

  ov.addEventListener("click", hide, { once: true });
  setTimeout(hide, durationMs);
}


export function resetFxQueue() {
  fxQueue = [];
  fxBusy = false;
  lastFxKey = "";
  lastFxAt = 0;
  if (fxTimer) {
    clearTimeout(fxTimer);
    fxTimer = null;
  }
  const ov = $("fxOverlay");
  if (ov) ov.classList.add("hidden");
}

export function seatCoords(index, total) {
  const angle = (Math.PI * 2 * index) / Math.max(total, 1) - Math.PI / 2;
  const rx = 38;
  const ry = 38;
  const deg = (angle * 180) / Math.PI + 90;
  return [50 + Math.cos(angle) * rx, 50 + Math.sin(angle) * ry, deg];
}

export function spawnSeatFireworks(seatIdx) {
  const seat = document.querySelector(`.seat[data-seat-idx="${seatIdx}"]`);
  if (!seat) return;
  const colors = ["#fff1a8", "#ff6b00", "#ffd166", "#2f9e5b", "#5ac8fa"];
  for (let i = 0; i < 16; i++) {
    const angle = (Math.PI * 2 * i) / 16;
    const dist = 30 + Math.random() * 22;
    const sp = document.createElement("div");
    sp.className = "seat-spark";
    sp.style.left = "50%";
    sp.style.top = "50%";
    sp.style.background = colors[i % colors.length];
    sp.style.setProperty("--dx", `${Math.cos(angle) * dist}px`);
    sp.style.setProperty("--dy", `${Math.sin(angle) * dist}px`);
    seat.appendChild(sp);
    setTimeout(() => sp.remove(), 950);
  }
}

export function spawnSadFart(seatIdx) {
  const seat = document.querySelector(`.seat[data-seat-idx="${seatIdx}"]`);
  if (!seat) return;
  const cloud = document.createElement("div");
  cloud.className = "seat-fart-cloud";
  cloud.textContent = "💨 pff...";
  seat.appendChild(cloud);
  setTimeout(() => cloud.remove(), 1850);
}

export function flyDeckel(fromEl, toEl, count = 1, isRed = false) {
  if (!fromEl || !toEl) return;
  const fRect = fromEl.getBoundingClientRect();
  const tRect = toEl.getBoundingClientRect();
  const fx = fRect.left + fRect.width / 2;
  const fy = fRect.top + fRect.height / 2;
  const tx = tRect.left + tRect.width / 2;
  const ty = tRect.top + tRect.height / 2;

  const discs = Math.min(Math.max(count, 1), 6);
  for (let i = 0; i < discs; i++) {
    setTimeout(() => {
      const el = document.createElement("div");
      el.className = "flying-deckel" + (isRed ? " red" : "");
      el.style.left = `${fx}px`;
      el.style.top = `${fy}px`;
      document.body.appendChild(el);
      requestAnimationFrame(() => requestAnimationFrame(() => {
        el.style.left = `${tx}px`;
        el.style.top = `${ty}px`;
      }));
      setTimeout(() => {
        el.style.opacity = "0";
        setTimeout(() => el.remove(), 250);
      }, 680);
    }, i * 100);
  }
}

export function flyComment(fromIdx, toIdx, totalPlayers, text, holdMs = 4200) {
  const layer = $("flyingCommentLayer");
  if (!layer) return;

  const fromCoaster = document.querySelector(`.seat[data-seat-idx="${fromIdx}"] .cork-coaster`);
  const toCoaster = document.querySelector(`.seat[data-seat-idx="${toIdx}"] .cork-coaster`);

  const layerRect = layer.getBoundingClientRect();
  let fx, fy, tx, ty;

  if (fromCoaster && toCoaster) {
    const fRect = fromCoaster.getBoundingClientRect();
    const tRect = toCoaster.getBoundingClientRect();
    fx = fRect.left + fRect.width / 2 - layerRect.left;
    fy = fRect.top + fRect.height / 2 - layerRect.top;
    tx = tRect.left + tRect.width / 2 - layerRect.left;
    ty = tRect.top + tRect.height / 2 - layerRect.top;
  } else {
    const [fpX, fpY] = seatCoords(fromIdx, totalPlayers);
    const [tpX, tpY] = seatCoords(toIdx, totalPlayers);
    fx = (fpX / 100) * layerRect.width;
    fy = (fpY / 100) * layerRect.height;
    tx = (tpX / 100) * layerRect.width;
    ty = (tpY / 100) * layerRect.height;
  }

  const bubble = document.createElement("div");
  bubble.className = "flying-bubble";
  bubble.textContent = text;
  bubble.style.left = `${fx}px`;
  bubble.style.top = `${fy}px`;
  layer.appendChild(bubble);

  requestAnimationFrame(() => requestAnimationFrame(() => {
    bubble.style.left = `${tx}px`;
    bubble.style.top = `${ty}px`;
  }));

  setTimeout(() => {
    bubble.style.opacity = "0";
    setTimeout(() => bubble.remove(), 400);
  }, holdMs);
}


function drainFxQueue() {
  if (fxBusy || fxQueue.length === 0) return;
  fxBusy = true;
  const { text, sub, mode } = fxQueue.shift();
  const ov = $("fxOverlay"), tx = $("fxText"), sb = $("fxSub");
  if (tx) tx.textContent = text;
  if (sb) sb.textContent = sub;
  if (ov) {
    ov.classList.remove("hidden");
    const dur = mode === "aus" ? 2800 : 1700;
    fxTimer = setTimeout(() => {
      ov.classList.add("hidden");
      fxBusy = false;
      drainFxQueue();
    }, dur);
  } else {
    fxBusy = false;
  }
}

export function setBanner(msg) {
  const el = $("tableBanner");
  if (el) el.textContent = msg;
}

export function showFx(text, sub = "", mode = "normal") {
  const now = performance.now();
  const key = `${text}|${sub}|${mode}`;
  if (key === lastFxKey && now - lastFxAt < 1800) return;
  lastFxKey = key;
  lastFxAt = now;
  fxQueue.push({ text, sub, mode });
  drainFxQueue();
}

export function renderSetup(onStart) {
  initIntro();
  const list = $("setupList");
  if (!list) return;
  list.innerHTML = "";
  ROSTER.forEach((p, idx) => {
    const row = document.createElement("div");
    row.className = "setup-row";
    row.innerHTML = `
      <label><input type="checkbox" class="setup-check" data-idx="${idx}" checked /><span>${p.name}</span></label>
      <select class="setup-type" data-idx="${idx}">
        <option value="human">Mensch</option>
        <option value="ai" selected>KI</option>
      </select>
    `;
    list.appendChild(row);
  });
  const btn = $("btnStartGame");
  if (btn) btn.onclick = onStart;
}

function createDieElement(val, opts = {}) {
  const d = document.createElement("div");
  d.className = "die" + (opts.mini ? " mini" : "") + (opts.held ? " held" : "");
  if (val === 1) {
    const img = document.createElement("img");
    img.src = "assets/rik-logo.png";
    img.alt = "RiK";
    img.className = "die-img";
    img.onerror = () => {
      img.remove();
      d.textContent = "1";
    };
    d.appendChild(img);
  } else {
    d.textContent = val;
  }
  if (opts.onClick) d.onclick = opts.onClick;
  return d;
}

function renderDeckelCircles(container, count, hasRed = false) {
  if (!container) return;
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
    $("poolPill").innerHTML = `Mitte: <strong>${state.centerDeckel}</strong> Deckel`;
  $("maxRollsPill").innerHTML = `Würfe: <strong>${state.firstPlayerSetMax ? state.maxRollsAllowed : "–"} / 3</strong>`;
  renderDeckelCircles($("deckelTower"), state.centerDeckel, false);

  // Roter Deckel für die 1. Hälfte liegt in Hälfte 1 mit in der Mitte
  const tower = $("deckelTower");
  if (tower && state.half === 1) {
    const redCenter = document.createElement("div");
    redCenter.className = "center-h1-red-deckel";
    redCenter.title = "H1-Deckel";
    tower.appendChild(redCenter);
  }


  const layer = $("seatsLayer");
  layer.innerHTML = "";
  const n = state.players.length;
  const activeIdx = state.turnOrder[state.turnCursor];

  state.players.forEach((p, i) => {
    const [x, y, deg] = seatCoords(i, n);
    const inFinale = state.half !== 3 || state.finalists.includes(i);
    const isActiveInCycle = inFinale && (state.eligibleSet.has(i) || p.joinedVoluntarily);

    const seat = document.createElement("div");
    seat.className =
      "seat" +
      (i === activeIdx && state.phase === "playing" ? " active-turn" : "") +
      (!isActiveInCycle ? " inactive" : "");
    seat.dataset.seatIdx = String(i);
    seat.style.left = `${x}%`;
    seat.style.top = `${y}%`;
    seat.style.setProperty("--seat-angle", `${deg}deg`);

     if (p.comment) {
      const cm = document.createElement("div");
      cm.className = "seat-comment";
      cm.textContent = p.comment;
      seat.appendChild(cm);
    }

    const coaster = document.createElement("div");
    coaster.className = "cork-coaster";

    const diceMini = document.createElement("div");
    diceMini.className = "seat-dice-mini" + (p.heldAtEdge ? " held-edge" : "");

    p.dice.forEach((v, idx) => {
      const showAll = p.revealed || p.cupLifted || p.stayedFull;
      const showOutside = Boolean(p.held[idx]);
      if (showAll || showOutside) {
        diceMini.appendChild(createDieElement(v, { mini: true, held: Boolean(p.held[idx]) }));
      }
    });

    const isCupShifted = Boolean(p.cupLifted || p.cupShifted90);
    const cup = document.createElement("div");
    cup.className =
      "golden-cup" +
      (isCupShifted ? " lifted shifted-90" : "") +
      (p.shaking ? " shaking" : "");

        const tray = document.createElement("div");
    tray.className = "seat-deckel-tray";
    tray.id = `deckel-tray-${i}`;

    coaster.appendChild(diceMini);
    coaster.appendChild(tray);
    coaster.appendChild(cup);

    if (p.shockFxText) {
      const fx = document.createElement("div");
      fx.className = "seat-shock-fx";
      fx.textContent = p.shockFxText;
      coaster.appendChild(fx);
    }
    seat.appendChild(coaster);

             const showRedOnSeat = state.half === 2 && state.half1LoserIdx === i;

    const card = document.createElement("div");
    card.className = "seat-card";
    card.innerHTML = `
      <div class="seat-name-wrap">
        <img src="assets/names/${p.slug}.png" alt="${p.name}" class="seat-name-img" onerror="this.replaceWith(Object.assign(document.createElement('span'),{textContent:'${p.name}'}))" />
        <span class="seat-tag">${p.isHuman ? "M" : "KI"}</span>
      </div>
      <div class="seat-meta">${p.deckel} Deckel · W${p.rollsUsed}</div>
    `;
    if (showRedOnSeat) {
      const redBadge = document.createElement("span");
      redBadge.className = "seat-h1-red-deckel";
      redBadge.title = "Verlierer der 1. Hälfte";
      redBadge.textContent = "H1";
      card.appendChild(redBadge);
    }
    seat.appendChild(card);
    layer.appendChild(seat);

    renderDeckelCircles(tray, p.deckel, false);


  });

  const p = state.players[activeIdx];
  const area = $("myDiceArea");
  area.innerHTML = "";
  if (p && p.isHuman && p.dice.length > 0 && (p.cupLifted || p.stayedFull)) {
    p.dice.forEach((v, idx) => {
      const canHold = v === 1 && !p.finished && p.rollsUsed < (state.firstPlayerSetMax ? state.maxRollsAllowed : 3);
      area.appendChild(createDieElement(v, {
        held: p.held[idx],
        onClick: () => {
          if (!canHold) return;
          p.held[idx] = !p.held[idx];
          if (callbacks?.onHoldChange) callbacks.onHoldChange(p);
          else callbacks?.onHoldToggle?.();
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
  btnTurnSixes.disabled = !(
    p.rollsUsed >= 1 &&
    p.rollsUsed < 3 &&
    p.rollsUsed < limit &&
    sixCount >= 2 &&
    !p.turnedSixes
  );

  $("hintLabel").textContent = `Wurf ${p.rollsUsed}/${limit} – 1er rauslegen oder stehen lassen.`;
}

export function openPassModal(name) {
  $("passText").textContent = `${name} ist am Zug. Gerät übergeben.`;
  $("passModal").classList.add("open");
}

function escapeCsv(val) {
  return `"${String(val ?? "").replace(/"/g, '""')}"`;
}

export function openScoreModal(stats, log = [], throwLog = [], onExportCsv = null) {
  let html = `<table class="score-table"><thead><tr><th>Spieler</th><th>Kasse (€)</th><th>Klassenbuch</th><th>Niederlagen</th></tr></thead><tbody>`;
  ROSTER.forEach((r) => {
    const s = stats[r.name] || { euro: 0, kb: 0, roundsLost: 0 };
    html += `<tr><td><strong>${r.name}</strong></td><td>${s.euro} €</td><td>${s.kb} / 3</td><td>${s.roundsLost}</td></tr>`;
  });
  html += `</tbody></table>`;

  const rows = [...throwLog].reverse().slice(0, 80);
  const tableHtml = `
    <div style="margin-top:12px; max-height:240px; overflow:auto;">
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
        <strong>Zug-Logbuch</strong>
        <button id="btnExportThrowCsv" class="btn small gold" type="button">CSV exportieren</button>
      </div>
      <table class="score-table" style="font-size:0.74rem;">
        <thead>
          <tr>
            <th>Spieler</th><th>Pos</th><th>Wurf 1</th><th>Wurf 2</th><th>Wurf 3</th>
            <th>Draußen gelassen</th><th>Deckel S1</th><th>Mitte</th><th>Alle Deckel</th><th>Aktion</th><th>Kommentar</th>
          </tr>
        </thead>
        <tbody>
          ${rows.length ? rows.map((entry) => `
            <tr>
              <td>${entry.player}</td><td>${entry.position}</td>
              <td>${entry.roll1 || "–"}</td><td>${entry.roll2 || "–"}</td><td>${entry.roll3 || "–"}</td>
              <td>${entry.heldOut || "–"}</td><td>${entry.player1Deckel}</td><td>${entry.centerDeckel}</td>
              <td>${entry.allDeckel}</td><td>${entry.action}</td>
              <td><input type="text" class="throw-comment-input" data-id="${entry.id}" value="${(entry.comment || "").replace(/"/g, "&quot;")}" style="width:130px;" /></td>
            </tr>
          `).join("") : `<tr><td colspan="11">Noch keine Einträge.</td></tr>`}
        </tbody>
      </table>
    </div>
  `;

  const entries = [...log].reverse().slice(0, 25);
  const logHtml = `<div style="margin-top:10px; font-size:0.8rem;"><strong>Ereignis-Logbuch</strong><br/>${entries.map((e) => `• ${e}`).join("<br/>")}</div>`;
  $("scoreTableWrap").innerHTML = html + tableHtml + logHtml;

  document.querySelectorAll(".throw-comment-input").forEach((inp) => {
    inp.addEventListener("input", (e) => {
      const id = Number(e.target.dataset.id);
      const item = throwLog.find((x) => x.id === id);
      if (item) item.comment = e.target.value;
    });
  });

  const btnCsv = $("btnExportThrowCsv");
  if (btnCsv) {
    btnCsv.onclick = () => {
      const header = ["Spieler", "Position", "Wurf 1", "Wurf 2", "Wurf 3", "Draußen gelassen", "Deckel Spieler 1", "Deckel Mitte", "Alle Deckel", "Aktion", "Kommentar"];
      const lines = [header.map(escapeCsv).join(";")];
      throwLog.forEach((entry) => {
        lines.push([
          entry.player, entry.position, entry.roll1, entry.roll2, entry.roll3, entry.heldOut,
          entry.player1Deckel, entry.centerDeckel, entry.allDeckel, entry.action, entry.comment
        ].map(escapeCsv).join(";"));
      });
      const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "schocken-logbuch.csv";
      a.click();
      URL.revokeObjectURL(url);
      if (onExportCsv) onExportCsv();
    };
  }

  $("scoreModal").classList.add("open");
}

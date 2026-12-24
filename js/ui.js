import { ROSTER } from "./config.js";

const $ = (id) => document.getElementById(id);

let fxTimer = null;
let fxQueue = [];
let fxBusy = false;
let lastFxKey = "";
let lastFxAt = 0;

export function initIntro(durationMs = 3450) {
  const ov = $("introOverlay");
  if (!ov) return;
  const hide = () => ov.classList.add("done");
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
  const rx = 46;
  const ry = 46;
  return [50 + Math.cos(angle) * rx, 50 + Math.sin(angle) * ry];
}

export function spawnSeatFireworks(seatIdx) {
  const seat = document.querySelector(`.seat[data-seat-idx="${seatIdx}"]`);
  if (!seat) return;
  const colors = ["#fff1a8", "#ff6b00", "#ffd166", "#2f9e5b", "#5ac8fa"];
  for (let i = 0; i < 18; i++) {
    const angle = (Math.PI * 2 * i) / 18;
    const dist = 36 + Math.random() * 28;
    const sp = document.createElement("div");
    sp.className = "seat-spark";
    sp.style.left = "50%";
    sp.style.top = "35%";
    sp.style.background = colors[i % colors.length];
    sp.style.setProperty("--dx", `${Math.cos(angle) * dist}px`);
    sp.style.setProperty("--dy", `${Math.sin(angle) * dist}px`);
    seat.appendChild(sp);
    setTimeout(() => sp.remove(), 980);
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
      el.style.left = `${fx + (Math.random() - 0.5) * 14}px`;
      el.style.top = `${fy + (Math.random() - 0.5) * 14}px`;
      document.body.appendChild(el);

      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          el.style.left = `${tx + (Math.random() - 0.5) * 18}px`;
          el.style.top = `${ty + (Math.random() - 0.5) * 12}px`;
        });
      });

      setTimeout(() => {
        el.style.opacity = "0";
        setTimeout(() => el.remove(), 260);
      }, 720);
    }, i * 110);
  }
}

export function flyComment(fromIdx, toIdx, totalPlayers, text, holdMs = 5000) {
  const layer = $("flyingCommentLayer");
  if (!layer) return;
  const [fx, fy] = seatCoords(fromIdx, totalPlayers);
  const [tx, ty] = seatCoords(toIdx, totalPlayers);

  const bubble = document.createElement("div");
  bubble.className = "flying-bubble";
  bubble.textContent = text;
  bubble.style.left = `${fx}%`;
  bubble.style.top = `${fy}%`;
  layer.appendChild(bubble);

  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      bubble.style.left = `${tx}%`;
      bubble.style.top = `${ty - 7}%`;
    });
  });

  setTimeout(() => {
    bubble.style.opacity = "0";
    setTimeout(() => bubble.remove(), 420);
  }, holdMs);
}

function runFireworks(durationMs = 4200) {
  const canvas = $("fxFireworks");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;

  const colors = ["#fff1a8", "#ff6b00", "#ffd166", "#ff3b30", "#4cd964", "#5ac8fa"];
  const sparks = [];
  const start = performance.now();

  function burst() {
    const cx = canvas.width * (0.2 + Math.random() * 0.6);
    const cy = canvas.height * (0.2 + Math.random() * 0.45);
    for (let i = 0; i < 34; i++) {
      const angle = (Math.PI * 2 * i) / 34 + Math.random() * 0.2;
      const speed = 2 + Math.random() * 5.5;
      sparks.push({
        x: cx, y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 1,
        color: colors[Math.floor(Math.random() * colors.length)]
      });
    }
  }

  burst();
  const burstTimer = setInterval(() => {
    if (performance.now() - start > durationMs - 600) {
      clearInterval(burstTimer);
      return;
    }
    burst();
  }, 480);

  function frame(now) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.x += s.vx;
      s.y += s.vy;
      s.vy += 0.08;
      s.life -= 0.022;
      if (s.life <= 0) {
        sparks.splice(i, 1);
        continue;
      }
      ctx.globalAlpha = Math.max(0, s.life);
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(s.x, s.y, 3.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (now - start < durationMs) requestAnimationFrame(frame);
    else ctx.clearRect(0, 0, canvas.width, canvas.height);
  }
  requestAnimationFrame(frame);
}

function drainFxQueue() {
  if (fxBusy || fxQueue.length === 0) return;
  fxBusy = true;
  const { text, sub, mode } = fxQueue.shift();

  const ov = $("fxOverlay"), tx = $("fxText"), sb = $("fxSub");
  tx.textContent = text;
  sb.textContent = sub;
  ov.classList.remove("hidden", "anim-normal", "anim-aus", "anim-finale");
  void ov.offsetWidth;
  const cls = mode === "aus" ? "anim-aus" : mode === "finale" ? "anim-finale" : "anim-normal";
  const dur = mode === "aus" ? 4200 : mode === "finale" ? 2400 : 1800;
  ov.classList.add(cls);
  if (mode === "aus") runFireworks(dur);

  fxTimer = setTimeout(() => {
    ov.classList.add("hidden");
    fxBusy = false;
    drainFxQueue();
  }, dur);
}

export function setBanner(msg) {
  $("tableBanner").textContent = msg;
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
  $("centerDeckelCount").textContent = state.centerDeckel;
  $("poolPill").innerHTML = `Mitte: <strong>${state.centerDeckel}</strong> Deckel`;
  $("maxRollsPill").innerHTML = `Würfe: <strong>${state.firstPlayerSetMax ? state.maxRollsAllowed : "–"} / 3</strong>`;
  renderDeckelCircles($("deckelTower"), state.centerDeckel, false);

  const layer = $("seatsLayer");
  layer.innerHTML = "";
  const n = state.players.length;
  const activeIdx = state.turnOrder[state.turnCursor];

  state.players.forEach((p, i) => {
    const [x, y] = seatCoords(i, n);
    const inFinale = state.half !== 3 || state.finalists.includes(i);
    const isActiveInCycle = inFinale && (state.eligibleSet.has(i) || p.joinedVoluntarily);

    const seat = document.createElement("div");
    seat.className =
      "seat" +
      (i === activeIdx && state.phase === "playing" ? " active-turn" : "") +
      (state.bestSeatIdx === i ? " seat-best" : "") +
      (state.worstSeatIdx === i ? " seat-worst" : "") +
      (!isActiveInCycle ? " inactive" : "");
    seat.dataset.seatIdx = String(i);
    seat.style.left = `${x}%`;
    seat.style.top = `${y}%`;

    if (p.shockFxText) {
      const fx = document.createElement("div");
      fx.className = "seat-shock-fx";
      fx.textContent = p.shockFxText;
      seat.appendChild(fx);
    }

    if (p.comment) {
      const cm = document.createElement("div");
      cm.className = "seat-comment";
      cm.textContent = p.comment;
      seat.appendChild(cm);
    }

    const playZone = document.createElement("div");
    playZone.className = "seat-play-zone";

    if (state.half1LoserIdx === i && state.half === 2) {
      const redCoaster = document.createElement("div");
      redCoaster.className = "red-extra-coaster";
      redCoaster.title = "Verlierer der 1. Hälfte";
      redCoaster.textContent = "H1";
      playZone.appendChild(redCoaster);
    }

    const isCupUp = p.revealed || p.cupLifted;
    const cup = document.createElement("div");
    cup.className = "golden-cup round" + (isCupUp ? " lifted" : "") + (p.shaking ? " shaking" : "");
    cup.innerHTML = `<div class="cup-rik-badge">RiK</div>`;
    playZone.appendChild(cup);

    const coaster = document.createElement("div");
    coaster.className = "cork-coaster";
    const diceMini = document.createElement("div");
    diceMini.className = "seat-dice-mini";

    p.dice.forEach((v, idx) => {
      const showAll = p.revealed || p.cupLifted || p.stayedFull;
      const showOutside = Boolean(p.held[idx]);
      if (showAll || showOutside) {
        diceMini.appendChild(
          createDieElement(v, {
            mini: true,
            held: Boolean(p.held[idx]),
            onCup: v === 1 && p.rikStyle === "cup",
            flipRik: p.flippingSix && v === 1
          })
        );
      }
    });

    coaster.appendChild(diceMini);
    playZone.appendChild(coaster);
    seat.appendChild(playZone);

    const tray = document.createElement("div");
    tray.className = "seat-deckel-tray";
    tray.id = `deckel-tray-${i}`;
    seat.appendChild(tray);

    const card = document.createElement("div");
    card.className = "seat-card";
    card.innerHTML = `
      <div class="seat-name-wrap">
        <img src="assets/names/${p.slug}.png" alt="${p.name}" class="seat-name-img" onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:'seat-name-fallback',textContent:'${p.name}'}))" />
        <span class="seat-tag">${p.isHuman ? "M" : "KI"}</span>
      </div>
      <div class="seat-meta">
        <span>${p.deckel} Deckel · W${p.rollsUsed}</span>
      </div>
    `;
    seat.appendChild(card);
    layer.appendChild(seat);

    renderDeckelCircles(tray, p.deckel, state.half1LoserIdx === i && state.half === 2);
  });

  const p = state.players[activeIdx];
  const area = $("myDiceArea");
  area.innerHTML = "";
  if (p && p.isHuman && p.dice.length > 0 && (p.cupLifted || p.stayedFull)) {
    p.dice.forEach((v, idx) => {
      const canHold = v === 1 && !p.finished && p.rollsUsed < (state.firstPlayerSetMax ? state.maxRollsAllowed : 3);
      area.appendChild(createDieElement(v, {
        held: p.held[idx],
        flipRik: p.flippingSix && v === 1,
        onClick: () => {
          if (!canHold) return;
          p.held[idx] = !p.held[idx];
          if (callbacks?.onHoldChange) callbacks.onHoldChange(p);
          else callbacks.onHoldToggle();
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
  const canTurnSixes = p.rollsUsed >= 1 && p.rollsUsed < 3 && p.rollsUsed < limit && sixCount >= 2 && !p.turnedSixes;
  btnTurnSixes.disabled = !canTurnSixes;

  $("hintLabel").textContent = p.mustRollAfterTurn
    ? "6en zu RiK gedreht – du MUSST noch einmal würfeln!"
    : p.rollsUsed <= 1
      ? `1. Wurf liegt verdeckt – 1 draußen lassen blockiert Hausnummern (max. ${limit})`
      : `Wurf ${p.rollsUsed}/${limit} – RiK rauslegen oder stehen lassen.`;
}

export function openPassModal(name) {
  $("passText").textContent = `${name} ist am Zug. Gerät übergeben.`;
  $("passModal").classList.add("open");
}

function escapeCsv(val) {
  const s = String(val ?? "").replace(/"/g, '""');
  return `"${s}"`;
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
    <div class="round-details" style="margin-top:14px; max-height:260px; overflow:auto;">
      <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:6px;">
        <strong>Zug-Logbuch (Stehenlassen-Analyse)</strong>
        <button id="btnExportThrowCsv" class="btn small gold" type="button">CSV exportieren</button>
      </div>
      <table class="score-table" style="font-size:0.75rem; color:#fbf6ec;">
        <thead>
          <tr>
            <th style="color:#fff1a8;">Spieler</th>
            <th style="color:#fff1a8;">Pos</th>
            <th style="color:#fff1a8;">Wurf 1</th>
            <th style="color:#fff1a8;">Wurf 2</th>
            <th style="color:#fff1a8;">Wurf 3</th>
            <th style="color:#fff1a8;">Draußen gelassen</th>
            <th style="color:#fff1a8;">Deckel S1</th>
            <th style="color:#fff1a8;">Mitte</th>
            <th style="color:#fff1a8;">Alle Deckel</th>
            <th style="color:#fff1a8;">Aktion</th>
            <th style="color:#fff1a8;">Kommentar</th>
          </tr>
        </thead>
        <tbody>
          ${rows.length ? rows.map((entry) => `
            <tr>
              <td>${entry.player}</td>
              <td>${entry.position}</td>
              <td>${entry.roll1 || "–"}</td>
              <td>${entry.roll2 || "–"}</td>
              <td>${entry.roll3 || "–"}</td>
              <td>${entry.heldOut || "–"}</td>
              <td>${entry.player1Deckel}</td>
              <td>${entry.centerDeckel}</td>
              <td>${entry.allDeckel}</td>
              <td>${entry.action}</td>
              <td>
                <input type="text" class="throw-comment-input" data-id="${entry.id}" value="${(entry.comment || "").replace(/"/g, "&quot;")}" placeholder="Warum unzufrieden?" style="width:140px; padding:2px 5px; border-radius:4px; border:1px solid #6b4728; background:#fffaf0; color:#1b120b; font-size:0.74rem;" />
              </td>
            </tr>
          `).join("") : `<tr><td colspan="11">Noch keine Würfe protokolliert.</td></tr>`}
        </tbody>
      </table>
    </div>
  `;

  const entries = [...log].reverse().slice(0, 30);
  const logHtml = entries.length
    ? `<div class="round-details" style="margin-top:10px;"><strong>Ereignis-Logbuch</strong><br/>${entries.map((e) => `• ${e}`).join("<br/>")}</div>`
    : `<div class="round-details" style="margin-top:10px;"><strong>Ereignis-Logbuch</strong><br/>Noch keine Einträge.</div>`;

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

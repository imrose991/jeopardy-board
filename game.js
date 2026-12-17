/* game.js: the host screens (setup, board, clue, final, fast money). No need to edit for questions. */
const $app = document.getElementById("app");
const SAVE_KEY = "jeopardy-save-v1";
let S = { screen: "setup", players: [], round: 0, used: [], turn: 0, cur: null, final: {}, room: "" };

try { const saved = localStorage.getItem(SAVE_KEY); if (saved) S = Object.assign(S, JSON.parse(saved)); } catch (e) {}
function save() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) {} }
function go(screen) { S.screen = screen; save(); render(); }
function esc(t) { return String(t ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])); }
function scoreHTML(highlight = true) {
  return `<div class="scores">${S.players.map((p, i) => `
    <div class="pl ${S.screen === "clue" ? (i === B.by ? "turn hit" : "") : (highlight && i === S.turn ? "turn" : "")}"><div class="e">${p.emoji}${p.token ? `<i class="dot ${conns[p.token] ? "on" : ""}"></i>` : ""}</div><div class="n">${esc(p.name)}</div>
    <div class="s ${p.score < 0 ? "neg" : ""}">${p.score < 0 ? "-" : ""}$${Math.abs(p.score)}</div></div>`).join("")}</div>`;
}
function award(i, amt) { S.players[i].score += amt; save(); }

/* ---------- Setup ---------- */
let draft = S.players.length ? S.players.map(p => ({ name: p.name, emoji: p.emoji, token: p.token })) : [];
function renderSetup() {
  const fa = document.activeElement, fi = fa && fa.tagName === "INPUT" ? fa.dataset.i : null, fs = fi !== null && fa ? fa.selectionStart : 0;
  let joinBox;
  if (typeof Peer === "undefined") joinBox = "Phone buzzers unavailable: couldn't load the connection library (check your internet).";
  else if (!peerOpen) joinBox = "Setting up phone join…";
  else if (location.protocol === "file:") joinBox = "To let phones join, this page must be hosted online (GitHub Pages, Netlify…) or served on your Wi-Fi, not opened as a local file.";
  else joinBox = `Scan to join on your phone${window.qrcode ? `<img id="qr" alt="QR code to join">` : "<br>"}<div class="url">${esc(joinURL())}</div>`;
  $app.innerHTML = `<div class="center"><h1 class="title">${esc(CONFIG.title)}</h1><p>${esc(CONFIG.subtitle)}</p>
    <div class="join">${joinBox}</div>
    <div id="rows">${draft.map((d, i) => `<div class="setup-row">
      <button class="ghost av" data-i="${i}" title="Change avatar">${d.emoji}</button>
      <input data-i="${i}" placeholder="Player ${i + 1} name" value="${esc(d.name)}" maxlength="16">
      ${d.token ? `<span title="Joined on phone">📱</span>` : ""}
      <button class="ghost" data-rm="${i}" aria-label="Remove player">✕</button></div>`).join("")}</div>
    <div class="row" style="margin-top:16px"><button class="ghost" id="add">+ Add player here (no phone)</button><button id="start">Start game</button></div></div>`;
  const qr = document.getElementById("qr");
  if (qr) { try { const q = qrcode(0, "M"); q.addData(joinURL()); q.make(); qr.src = q.createDataURL(5, 2); } catch (e) { qr.remove(); } }
  $app.querySelectorAll("input").forEach(el => el.oninput = () => draft[el.dataset.i].name = el.value);
  if (fi !== null) { const el = $app.querySelector(`input[data-i="${fi}"]`); if (el) { el.focus(); try { el.setSelectionRange(fs, fs); } catch (e) {} } }
  $app.querySelectorAll(".av").forEach(el => el.onclick = () => {
    const d = draft[el.dataset.i]; const k = CONFIG.avatars.indexOf(d.emoji);
    d.emoji = CONFIG.avatars[(k + 1) % CONFIG.avatars.length]; el.textContent = d.emoji;
  });
  $app.querySelectorAll("[data-rm]").forEach(el => el.onclick = () => { draft.splice(el.dataset.rm, 1); renderSetup(); });
  document.getElementById("add").onclick = () => { draft.push({ name: "", emoji: nextEmoji() }); renderSetup(); };
  document.getElementById("start").onclick = () => {
    if (!draft.length) return alert("Add at least one player first.");
    const ps = draft.map((d, i) => ({ name: d.name.trim() || `Player ${i + 1}`, emoji: d.emoji, score: 0, token: d.token }));
    S = { screen: "board", players: ps, round: 0, used: [], turn: 0, cur: null, final: {}, room: roomCode };
    go("board");
  };
}

/* ---------- Board ---------- */
function renderBoard() {
  const r = CONFIG.rounds[S.round];
  const vals = r.values || CONFIG.values, rows = vals.length;
  let tiles = r.categories.map(c => `<div class="cat">${esc(c.name)}</div>`).join("");
  for (let row = 0; row < rows; row++) for (let col = 0; col < r.categories.length; col++) {
    const key = `${S.round}-${col}-${row}`, used = S.used.includes(key);
    tiles += `<button class="tile ${used ? "used" : ""}" data-col="${col}" data-row="${row}" ${used ? "disabled" : ""}>$${vals[row]}</button>`;
  }
  const total = r.categories.length * rows;
  const done = S.used.filter(k => k.startsWith(S.round + "-")).length >= total;
  const last = S.round >= CONFIG.rounds.length - 1;
  $app.innerHTML = `<div class="bw"><div class="hd"><h2>${esc(r.name)}</h2>${scoreHTML()}</div>
    <div class="board" style="grid-template-columns:repeat(${r.categories.length},1fr);grid-template-rows:auto repeat(${rows},1fr)">${tiles}</div>
    <div class="row ft">
      <button class="ghost" id="skip">${last ? (CONFIG.final ? "Skip to Final" : "Finish game") : "Skip to next round"}</button>
      ${done ? `<button id="next">${last ? (CONFIG.final ? "Go to Final" : "See results") : "Next round"}</button>` : ""}
      <button class="ghost" id="jl">📱 Join link</button><button class="ghost" id="reset">New game</button></div></div>`;
  $app.querySelectorAll(".tile:not(.used)").forEach(el => el.onclick = () => {
    const col = +el.dataset.col, row = +el.dataset.row;
    const c = r.categories[col].clues[row] || ["", ""];
    const opts = c[2] || {};
    S.cur = { col, row, cat: r.categories[col].name, q: c[0], a: c[1], img: opts.img || "", dd: !!opts.dd, points: vals[row], wager: null, who: S.turn, reveal: false };
    B = { open: !S.cur.dd, by: null };
    go("clue");
    broadcast();
  });
  const advance = () => { if (!last) { S.round++; S.turn = S.turn; go("board"); } else go(CONFIG.final ? "final" : "end"); };
  document.getElementById("skip").onclick = advance;
  if (done) document.getElementById("next").onclick = advance;
  document.getElementById("reset").onclick = resetGame;
  document.getElementById("jl").onclick = () => prompt("Phones open this link to join:", joinURL());
}
function resetGame() { if (confirm("Start a new game? Scores will be cleared.")) { draft = S.players.map(p => ({ name: p.name, emoji: p.emoji, token: p.token })); S = { screen: "setup", players: [], round: 0, used: [], turn: 0, cur: null, final: {}, room: roomCode }; B = { open: false, by: null }; broadcast(); go("setup"); } }

/* ---------- Clue ---------- */
function buzzHTML() {
  const w = B.by !== null ? S.players[B.by] : null;
  return `<div class="buzz ${w ? "hit" : ""}">${w ? `🔔 ${w.emoji} ${esc(w.name)} buzzed first!` : B.open ? "Buzzers open, waiting…" : ""}</div>`;
}
function renderClue() {
  const c = S.cur;
  const needWager = c.dd && c.wager === null;
  let body;
  if (needWager) {
    body = `<div class="dd">DAILY DOUBLE</div><p>${esc(c.cat)}</p>
      <div class="row"><select id="who">${S.players.map((p, i) => `<option value="${i}" ${i === c.who ? "selected" : ""}>${p.emoji} ${esc(p.name)}</option>`).join("")}</select>
      <input id="wager" type="number" min="0" placeholder="Wager" style="width:120px"><button id="lock">Lock in wager</button></div>`;
  } else {
    const pts = c.dd ? c.wager : c.points;
    const q = c.q ? esc(c.q) : `<span class="empty">(no clue written yet)</span>`;
    body = `${c.dd ? `<div class="dd">DAILY DOUBLE</div>` : buzzHTML()}${c.img ? `<img src="${esc(c.img)}" alt="">` : ""}<div class="q">${q}</div>
      <div class="ans" ${c.reveal ? "" : 'hidden'} id="ans">${c.a ? esc(c.a) : "(no answer written yet)"}</div>
      <div class="row" style="margin-top:20px"><button id="rev">${c.reveal ? "Hide answer" : "Reveal answer"}</button>${c.dd ? "" : `<button class="ghost" id="rb">Reset buzzers</button>`}</div>
      <h3 style="margin-top:22px">${c.dd ? `Wager $${pts}` : `$${pts}`}</h3>
      ${(c.dd ? [S.players[c.who]] : S.players).map((p, k) => { const i = c.dd ? c.who : k; return `<div class="award ${i === B.by && !c.dd ? "hit" : ""}"><span style="min-width:110px;text-align:left">${p.emoji} ${esc(p.name)}</span>
        <button class="good" data-i="${i}" data-s="1">Correct +$${pts}</button><button class="bad" data-i="${i}" data-s="-1">Wrong −$${pts}</button></div>`; }).join("")}`;
  }
  $app.innerHTML = `<h2 class="center">${esc(c.cat)} · $${c.points}</h2>${scoreHTML(false)}<div class="clue">${body}</div>
    <div class="row"><button class="ghost" id="back">Back to board</button><button id="done">Done, mark used</button></div>`;
  if (needWager) {
    document.getElementById("lock").onclick = () => {
      const w = parseInt(document.getElementById("wager").value);
      if (isNaN(w) || w < 0) return alert("Enter a wager of 0 or more.");
      c.wager = w; c.who = +document.getElementById("who").value; save(); renderClue();
    };
  } else {
    document.getElementById("rev").onclick = () => { c.reveal = !c.reveal; save(); renderClue(); };
    const rb = document.getElementById("rb"); if (rb) rb.onclick = () => { B = { open: true, by: null }; broadcast(); renderClue(); };
    $app.querySelectorAll(".award button").forEach(b => b.onclick = () => {
      award(+b.dataset.i, +b.dataset.s * (c.dd ? c.wager : c.points));
      if (+b.dataset.s === 1) S.turn = +b.dataset.i;
      save(); renderClue();
    });
  }
  document.getElementById("back").onclick = () => { B = { open: false, by: null }; broadcast(); go("board"); };
  document.getElementById("done").onclick = () => { S.used.push(`${S.round}-${c.col}-${c.row}`); S.cur = null; B = { open: false, by: null }; broadcast(); go("board"); };
}

/* ---------- Final ---------- */
let timerId = null;
function renderFinal() {
  const f = CONFIG.final;
  $app.innerHTML = `<h1 class="title center" style="font-size:clamp(36px,6vw,64px);margin:10px 0">Final round</h1>
    <p class="center" style="font-family:var(--head);font-size:24px">${esc(f.category)}</p>
    <div class="clue"><div class="q">${f.clue ? esc(f.clue) : `<span class="empty">(no final clue written yet)</span>`}</div>
      <div class="timer" id="t">${f.seconds}</div>
      <div class="row"><button id="go">Start timer</button><button class="ghost" id="rev">Show / hide answer</button></div>
      <div class="ans" id="ans" hidden>${esc(f.answer) || "(no answer written yet)"}</div></div>
    ${S.players.map((p, i) => `<div class="fm"><div class="row"><span style="min-width:130px">${p.emoji} ${esc(p.name)} · <b id="fs${i}">$${p.score}</b></span>
      Wager <input type="number" min="0" id="w${i}" style="width:100px">
      <button class="good" data-i="${i}" data-s="1">Correct</button><button class="bad" data-i="${i}" data-s="-1">Wrong</button></div></div>`).join("")}
    <div class="row"><button id="next">${CONFIG.fastMoney && CONFIG.fastMoney.length ? "Go to Fast Money" : "See results"}</button></div>`;
  document.getElementById("rev").onclick = () => { const a = document.getElementById("ans"); a.hidden = !a.hidden; };
  document.getElementById("go").onclick = () => {
    clearInterval(timerId); let t = f.seconds; const el = document.getElementById("t");
    timerId = setInterval(() => { t--; el.textContent = t > 0 ? t : "Time's up!"; if (t <= 0) clearInterval(timerId); }, 1000);
  };
  $app.querySelectorAll(".fm button").forEach(b => b.onclick = () => {
    const i = +b.dataset.i; if (S.final[i]) return;
    const w = Math.max(0, parseInt(document.getElementById("w" + i).value) || 0);
    award(i, +b.dataset.s * w); S.final[i] = true; save();
    document.getElementById("fs" + i).textContent = "$" + S.players[i].score;
    b.parentElement.querySelectorAll("button").forEach(x => x.disabled = true);
  });
  document.getElementById("next").onclick = () => { clearInterval(timerId); go(CONFIG.fastMoney && CONFIG.fastMoney.length ? "fast" : "end"); };
}

/* ---------- Fast Money ---------- */
function renderFast() {
  const top = [...S.players].sort((a, b) => b.score - a.score).slice(0, 2);
  $app.innerHTML = `<h1 class="title center" style="font-size:clamp(36px,6vw,64px);margin:10px 0">Fast Money</h1>
    <p class="center">Closest total to the real answers wins. Playing: ${top.map(p => p.emoji + " " + esc(p.name)).join(" vs ")}</p>
    ${CONFIG.fastMoney.map((q, i) => `<div class="fm"><div><b>Q${i + 1}.</b> ${q[0] ? esc(q[0]) : `<span class="empty">(no question yet)</span>`}</div>
      <div class="row" style="margin-top:8px">${top.map((p, k) => `${p.emoji}<input type="number" step="any" id="f${k}-${i}">`).join("")}
      <button class="ghost" data-a="${i}">Show answer</button><b id="fa${i}"></b></div></div>`).join("")}
    <div class="row"><button id="calc">Calculate winner</button><button class="ghost" id="end">See results</button></div><h2 class="center" id="res"></h2>`;
  $app.querySelectorAll("[data-a]").forEach(b => b.onclick = () => document.getElementById("fa" + b.dataset.a).textContent = "Answer: " + CONFIG.fastMoney[b.dataset.a][1]);
  document.getElementById("calc").onclick = () => {
    const d = top.map((_, k) => CONFIG.fastMoney.reduce((s, q, i) => s + Math.abs((parseFloat(document.getElementById(`f${k}-${i}`).value) || 0) - q[1]), 0));
    document.getElementById("res").textContent = top.length < 2 ? "Need at least two players." : d[0] === d[1] ? "It's a tie!" : `🏆 ${top[d[0] < d[1] ? 0 : 1].name} wins by ${Math.round(Math.abs(d[0] - d[1]) * 100) / 100}`;
  };
  document.getElementById("end").onclick = () => go("end");
}

/* ---------- End ---------- */
function renderEnd() {
  const sorted = [...S.players].sort((a, b) => b.score - a.score);
  $app.innerHTML = `<div class="center"><h1 class="title">${sorted[0] ? sorted[0].emoji + " " + esc(sorted[0].name) + " wins!" : "Game over"}</h1>
    ${sorted.map((p, i) => `<p style="font-family:var(--head);font-size:26px">${i + 1}. ${p.emoji} ${esc(p.name)} — ${p.score < 0 ? "-" : ""}$${Math.abs(p.score)}</p>`).join("")}
    <button id="again">Play again</button></div>`;
  document.getElementById("again").onclick = resetGame;
}

function render() {
  const fn = { setup: renderSetup, board: renderBoard, clue: renderClue, final: renderFinal, fast: renderFast, end: renderEnd }[S.screen] || renderSetup;
  if (S.screen !== "setup" && !S.players.length) S.screen = "setup";
  (S.screen === "setup" ? renderSetup : fn)();
}
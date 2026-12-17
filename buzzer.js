/* buzzer.js: phone buzzers (PeerJS). Host side first, then the phone screen. Starts the game at the bottom. */
/* ---------- Phone buzzers (PeerJS: phones connect straight to this page) ---------- */
// Extra STUN/TURN servers help phones on mobile data or strict networks connect.
const PEER_OPTS = { config: { iceServers: [
  { urls: "stun:stun.l.google.com:19302" }, { urls: "stun:stun1.l.google.com:19302" },
  { urls: "turn:openrelay.metered.ca:80", username: "openrelayproject", credential: "openrelayproject" },
  { urls: "turn:openrelay.metered.ca:443", username: "openrelayproject", credential: "openrelayproject" },
  { urls: "turn:openrelay.metered.ca:443?transport=tcp", username: "openrelayproject", credential: "openrelayproject" },
] } };
const JOIN = new URLSearchParams(location.search).get("join");
const conns = {};
let B = { open: false, by: null }, roomCode = S.room || "", peerOpen = false;
function idxOf(t) { return S.players.findIndex(p => p.token === t); }
function nextEmoji() { const used = [...draft, ...S.players].map(p => p.emoji); return CONFIG.avatars.find(a => !used.includes(a)) || CONFIG.avatars[used.length % CONFIG.avatars.length]; }
function stateFor(t) {
  const by = B.by !== null ? S.players[B.by] : null;
  return { t: "s", phase: by ? "locked" : (S.screen === "clue" && B.open ? "open" : "closed"), by: by ? by.name : "", me: !!by && by.token === t };
}
function send(t) { (conns[t] || []).forEach(c => { if (c.open) { try { c.send(stateFor(t)); } catch (e) {} } }); }
function broadcast() { Object.keys(conns).forEach(send); }
function refreshUI() { if (S.screen === "setup") renderSetup(); else render(); }
function beep() { try { const a = new (window.AudioContext || window.webkitAudioContext)(), o = a.createOscillator(), g = a.createGain(); o.connect(g); g.connect(a.destination); o.frequency.value = 880; g.gain.setValueAtTime(.2, a.currentTime); g.gain.exponentialRampToValueAtTime(.001, a.currentTime + .4); o.start(); o.stop(a.currentTime + .4); } catch (e) {} }
function onJoin(token, name, conn) {
  conns[token] = (conns[token] || []).filter(c => c.open);
  if (!conns[token].includes(conn)) conns[token].push(conn);
  if (idxOf(token) < 0) {
    if (S.screen === "setup") { const d = draft.find(d => d.token === token); if (d) d.name = name; else draft.push({ name, emoji: nextEmoji(), token }); }
    else { S.players.push({ name, emoji: nextEmoji(), score: 0, token }); save(); }
  }
  send(token); refreshUI();
}
function onBuzz(token) {
  if (S.screen === "clue" && B.open && B.by === null) {
    const i = idxOf(token); if (i < 0) return;
    B = { open: false, by: i }; beep(); broadcast(); renderClue();
  } else send(token);
}
function startHost() {
  if (typeof Peer === "undefined") return;
  roomCode = roomCode || Math.random().toString(36).slice(2, 6).toUpperCase();
  const peer = new Peer("jeo-" + roomCode, PEER_OPTS);
  peer.on("open", () => { peerOpen = true; S.room = roomCode; save(); if (S.screen === "setup") renderSetup(); });
  peer.on("disconnected", () => { try { peer.reconnect(); } catch (e) {} });
  peer.on("error", e => { if (e.type === "unavailable-id") { roomCode = ""; setTimeout(startHost, 800); } });
  peer.on("connection", conn => {
    let token = null;
    conn.on("data", m => {
      if (!m) return;
      if (m.t === "join") { token = String(m.token).slice(0, 40); onJoin(token, String(m.name || "Player").trim().slice(0, 16) || "Player", conn); }
      else if (m.t === "buzz" && token) onBuzz(token);
      else if (m.t === "sync" && token) send(token);
    });
    conn.on("close", () => { if (!token || !conns[token]) return; conns[token] = conns[token].filter(c => c !== conn && c.open); if (!conns[token].length) delete conns[token]; refreshUI(); });
  });
}
function joinURL() { return location.href.split("#")[0].split("?")[0] + "?join=" + roomCode; }

/* ---------- Phone screen (opened via ?join=CODE) ---------- */
function phoneMain() {
  document.body.classList.add("phone");
  const K = "jeo-phone-" + JOIN; let tok = "", name = "";
  try { tok = localStorage.getItem(K + "-t") || ""; name = localStorage.getItem(K + "-n") || ""; } catch (e) {}
  if (!tok) { tok = Math.random().toString(36).slice(2) + Date.now().toString(36); try { localStorage.setItem(K + "-t", tok); } catch (e) {} }
  let conn = null, st = { phase: "lobby" }, status = "Connecting…", timer = null, slow = null, built = "";
  if (typeof Peer === "undefined") { $app.innerHTML = "<p>Couldn't load the connection library. Check your internet and reload.</p>"; return; }
  const peer = new Peer(PEER_OPTS);
  const retry = () => { clearTimeout(timer); timer = setTimeout(connect, 2500); };
  function connect() {
    if (conn && (conn.open || conn._pending)) return;
    if (peer.disconnected && !peer.destroyed) { try { peer.reconnect(); } catch (e) {} }
    if (!peer.id) return;
    const c = conn = peer.connect("jeo-" + JOIN, { reliable: true });
    c._pending = true;
    clearTimeout(slow);
    slow = setTimeout(() => {
      if (conn === c && !c.open) { c._pending = false; status = "Still trying… is the host's page open? Try Wi-Fi instead of mobile data (or the reverse), and turn off any VPN."; draw(); try { c.close(); } catch (e) {} retry(); }
    }, 10000);
    c.on("open", () => { c._pending = false; clearTimeout(slow); status = ""; if (name) c.send({ t: "join", token: tok, name }); draw(); });
    c.on("data", m => { if (m && m.t === "s") { st = m; draw(); } });
    const lost = () => { c._pending = false; if (conn !== c) return; status = "Reconnecting…"; draw(); retry(); };
    c.on("close", lost); c.on("error", lost);
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) return;
    if (conn && conn.open) { try { conn.send({ t: "sync" }); } catch (e) {} } else { clearTimeout(timer); connect(); }
  });
  peer.on("open", connect);
  setTimeout(() => { if (!peer.id) { status = "Can't reach the connection server. Try another network or turn off any VPN."; draw(); } }, 8000);
  peer.on("error", e => { status = e.type === "peer-unavailable" ? "Can't find the game. Is the host page open?" : "Connection problem, retrying…"; draw(); retry(); });
  function draw() {
    if (!name) {
      if (built !== "form") {
        built = "form";
        $app.innerHTML = `<h1 class="title" style="margin:0;font-size:48px">Join game</h1><input id="nm" placeholder="Your name" maxlength="16" autocomplete="off" style="font-size:20px;text-align:center"><button id="jn" style="font-size:20px">Join</button><div class="pst" id="ps"></div>`;
        const go1 = () => {
          const v = document.getElementById("nm").value.trim(); if (!v) return;
          name = v; try { localStorage.setItem(K + "-n", name); } catch (e) {}
          if (conn && conn.open) conn.send({ t: "join", token: tok, name });
          built = ""; draw();
        };
        document.getElementById("jn").onclick = go1;
        document.getElementById("nm").onkeydown = e => { if (e.key === "Enter") go1(); };
      }
      document.getElementById("ps").textContent = status; return;
    }
    built = "buzz";
    let cls = "", label = "Wait for the next question";
    if (st.phase === "open") { cls = "open"; label = "BUZZ!"; }
    else if (st.phase === "pending") { cls = "me"; label = "Sent…"; }
    else if (st.phase === "locked") { if (st.me) { cls = "me"; label = "You buzzed!"; } else { cls = "lost"; label = st.by + " buzzed first"; } }
    $app.innerHTML = `<div class="pst">${esc(name)}${status ? " · " + esc(status) : ""}</div><button class="bz ${cls}" id="bz">${esc(label)}</button>`;
    document.getElementById("bz").onpointerdown = () => {
      if (st.phase === "open" && conn && conn.open) { conn.send({ t: "buzz" }); st = { t: "s", phase: "pending" }; try { navigator.vibrate(60); } catch (e) {} draw(); }
    };
  }
  draw();
}

if (JOIN) phoneMain(); else { render(); startHost(); }
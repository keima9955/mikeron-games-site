/* 詰めトリテ: pages (#, #1…, #rules, #about), play, answers, and progress kept in this browser */
{
const $ = i => document.getElementById(i), SUIT = { S: "♠", H: "♥", D: "♦", C: "♣" }, KEY = "tsume-torite", N = PROBLEMS.length;
const calm = matchMedia("(prefers-reduced-motion:reduce)").matches, WAIT = calm ? 120 : 480, HOLD = calm ? 700 : 1000;

/* ---- progress ---- */
let done = {};
const read = () => { try { done = JSON.parse(localStorage.getItem(KEY))?.done || {}; } catch { done = {}; } };
const mark = id => { read(); done[id] = 1; try { localStorage.setItem(KEY, JSON.stringify({ done })); } catch { } };
const firstOpen = () => { const i = PROBLEMS.findIndex(p => !done[p.id]); return i < 0 ? 0 : i; };

/* ---- drawing helpers ---- */
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
const isRed = c => c[0] === "H" || c[0] === "D" || c[0] === "♥" || c[0] === "♦";
const name = c => SUIT[c[0]] + c.slice(1);
const face = (b, c) => { b.classList.add("tcard"); if (isRed(c)) b.classList.add("r"); b.append(el("i", "", SUIT[c[0]]), el("span", c.length > 2 ? "ten" : "", c.slice(1))); b.setAttribute("aria-label", name(c)); return b; };
const seat = (p, small) => el("span", "no" + (p & 1 ? " b" : "") + (small ? " s" : ""), p + 1);
/* text in which ①–④ and ♠A become coloured numbers and cards; closing marks stay with them at a line end */
const rich = s => { const f = document.createDocumentFragment(); let i = 0;
  for (const m of s.matchAll(/([①②③④])|([♠♥♦♣](?:10|[2-9AKQJ])?)([、。）]?)/g)) {
    f.append(s.slice(i, m.index)); i = m.index + m[0].length;
    if (m[1]) f.append(seat("①②③④".indexOf(m[1]), true));
    else { const o = el("span", "nb"); o.append(el("span", isRed(m[2]) ? "rd" : "", m[2]), m[3]); f.append(o); } }
  f.append(s.slice(i)); return f; };
const setRich = (e, s) => { e.replaceChildren(rich(s || "")); e.hidden = !s; };

/* ---- one problem ---- */
let no = 0, P, E, st, past, open = false, busy = false, timer = 0, skip = null;
const later = (f, ms) => { skip = f; timer = setTimeout(() => { skip = null; f(); }, ms); };
const stop = () => { clearTimeout(timer); skip = null; busy = false; };

/* with the box 相手の別の手 checked, ②④ make one different, equally strong play on the way */
const other = () => P.other && $("other").checked ? P.other : null;
function load(i) { no = i; P = PROBLEMS[i]; E = new Engine(P.hands, P.trump); open = false; $("other").checked = false; begin(); }
function begin() { past = []; reset({ s: E.start(), p: [] }); }
function reset(z) { stop(); st = z; draw(); step(); }

function draw() {
  const s = st.s, over = E.over(s) && !busy, turn = busy || over ? -1 : E.seat(s), legal = turn >= 0 && !(turn & 1) ? E.legal(s) : [];
  const had = document.activeElement?.closest?.(".hand") != null;
  for (let p = 0; p < 4; p++) {
    const hand = $("h" + p), on = turn === p; hand.style.setProperty("--n", P.hands[p].length);
    hand.replaceChildren(...P.hands[p].filter(c => s.rem >> E.id.get(c) & 1).map(c => {
      const b = face(el("button"), c), k = E.id.get(c); b.type = "button"; b.disabled = turn !== p || !legal.includes(k); b.onclick = () => choose(k); return b; }));
    hand.classList.toggle("turn", on); $("n" + p).classList.toggle("turn", on);
  }
  if (had) document.querySelector(".turn .tcard:not(:disabled)")?.focus();
  const t = busy ? s.done : { cards: s.t, leader: s.leader };
  $("trick").replaceChildren(...t.cards.map((c, i) => { const p = t.leader + i & 3, b = face(el("div", "p" + p), E.cards[c].c); if (busy && t.win === p) b.classList.add("win"); return b; }));
  if (turn >= 0) $("trick").append(el("div", "slot p" + turn));      /* where the next card will go */
  $("no").textContent = "Q" + (no + 1);
  setRich($("trump"), P.trump ? "切り札：" + SUIT[P.trump] : "切り札なし");
  for (const w of [0, 1]) $("w" + w).replaceChildren(seat(w, true), seat(w + 2, true), el("b", "", s.won[w]));
  const full = over && s.won[0] >= P.best;
  $("msg").textContent = over ? full ? "お見事！ これが最大です。" : "まだまだ取れるよ" : "";
  $("otherbox").hidden = !P.other || !done[P.id];
  $("undo").disabled = !past.length; $("again").classList.toggle("main", over && !full);
  $("after").hidden = !full; $("after").textContent = no + 1 < N ? "次の問題" : "問題一覧へ"; $("after").href = no + 1 < N ? "#" + (no + 2) : "#";
  for (const [b, i] of [["prev", no - 1], ["next", no + 1]]) { const ok = i >= 0 && i < N; $(b).setAttribute("aria-disabled", !ok); if (ok) $(b).href = "#" + (i + 1); else $(b).removeAttribute("href"); }
  answer();
}
const lone = s => E.cards.filter((x, i) => x.p === E.seat(s) && s.rem >> i & 1).length === 1;
/* a last card is no choice, so undo never stops there: it goes back to the turn with two cards left */
function choose(c) { if (busy) return; clearTimeout(timer); if (!lone(st.s)) past.push(st); go(c); }
function go(c) {
  const s = E.play(st.s, c); st = { s, p: [...st.p, E.cards[c].c] };
  if (!s.done) { draw(); step(); return; }
  busy = true; draw();
  later(() => { busy = false; if (E.over(s) && s.won[0] >= P.best) { mark(P.id); open = true; } draw(); step(); }, HOLD);
}
function step() {                                /* ②④ answer; a last card plays itself */
  const s = st.s; if (E.over(s) || busy) return; const p = E.seat(s);
  if (p & 1) later(() => go(E.reply(s, P.line, st.p, other())), WAIT);
  else if (lone(s)) later(() => go(E.legal(s)[0]), WAIT);
}
function answer() {
  $("ans").hidden = !open; $("show").textContent = open ? "答えを隠す" : "答えを見る"; $("show").setAttribute("aria-expanded", open); if (!open) return;
  $("name").textContent = P.name; setRich($("law"), P.law); setRich($("why"), P.why); setRich($("fail"), P.fail); setRich($("credit"), P.credit);
  let line = P.line; const o = other(); if (o) {   /* the same table for the other play, by best play from there on */
    line = [...P.line.slice(0, o.at), o.card]; let m = E.start(); for (const c of line) m = E.play(m, E.id.get(c));
    while (!E.over(m)) { const B = E.equals(m), k = P.line.map(c => E.id.get(c)).find(c => B.includes(c)), c = E.seat(m) & 1 ? E.natural(m, B) : k; line.push(E.cards[c].c); m = E.play(m, c); } }
  $("how").textContent = o ? "手順（相手の別の手）" : "手順";
  let n = E.start(), row = [], rows = [];
  for (const c of line) { row.push([E.seat(n), c]); n = E.play(n, E.id.get(c)); if (n.done) { const li = el("li"); for (const [p, x] of row) { const o = el("span", isRed(x) ? "rd" : "", name(x)); if (p === n.done.win) o.classList.add("w"); const h = el("span"); h.append(seat(p, true), " ", o); li.append(h); } rows.push(li); row = []; } }
  $("line").replaceChildren(...rows);
}
$("again").onclick = begin;
$("other").onchange = () => { open = false; begin(); };
$("undo").onclick = () => { if (past.length) reset(past.pop()); };
$("show").onclick = () => { open = !open; answer(); if (open) $("ans").scrollIntoView({ block: "nearest", behavior: calm ? "auto" : "smooth" }); };
$("table").onclick = e => { if (skip && busy && !e.target.closest("button:not(:disabled)")) { const f = skip; clearTimeout(timer); skip = null; f(); } };   /* tap to go on */

/* ---- other pages ---- */
function home() {
  const k = PROBLEMS.filter(p => done[p.id]).length, i = firstOpen();
  $("go").textContent = k === 0 ? "はじめる" : k < N ? "続きから" : "もう一度"; $("go").href = "#" + (i + 1);
  $("count").textContent = k + "/" + N + "問 正解";
  $("grid").replaceChildren(...PROBLEMS.map((p, i) => { const a = el("a", done[p.id] ? "ok" : "", i + 1); a.href = "#" + (i + 1); a.setAttribute("aria-label", "問題" + (i + 1) + (done[p.id] ? "（正解）" : "")); return a; }));
}
/* the fixed pages use the same coloured numbers and cards in their text */
for (const e of document.querySelectorAll(".text :is(p, h2, h3), .top p")) for (const t of [...e.childNodes]) if (t.nodeType === 3) t.replaceWith(rich(t.data));
$("demo").append(...["S7", "SK", "S2", "S3"].map((c, i) => face(el("div", "d" + i), c)));
const example = (id, cards, win, text) => $(id).append(...cards.map((c, p) => { const o = el("div", "one"); const f = face(el("div"), c); if (p === win) f.classList.add("win"); o.append(f, seat(p)); return o; }), Object.assign(el("p"), { }));
example("ex1", ["D9", "DQ", "D4", "SA"], 1); $("ex1").lastChild.append(rich("①が♦9を出した。♦の中で一番強い♦Qを出した②の勝ち。♠Aは♦ではないので勝てない。"));
example("ex2", ["DA", "D6", "S3", "D10"], 2); $("ex2").lastChild.append(rich("切り札が♠のとき。③は♦を持っていないので♠3で切った。♦Aにも勝って、③の勝ち。"));

function route() {
  const h = location.hash.slice(1), k = /^\d+$/.test(h) ? +h : 0, page = k >= 1 && k <= N ? "play" : h === "rules" || h === "about" ? h : "home";
  stop(); read();
  for (const p of ["home", "play", "rules", "about"]) $("page-" + p).hidden = p !== page;
  document.title = (page === "play" ? "Q" + k + "｜" : page === "rules" ? "遊び方｜" : page === "about" ? "参考文献｜" : "") + "詰めトリテ | ミケロンゲームズ";
  if (page === "play") load(k - 1); else if (page === "home") home(); else $("start").href = "#" + (firstOpen() + 1);
  /* on a phone a problem starts at its own first line; the site header is just above */
  scrollTo({ top: page === "play" && innerWidth < 720 ? $("page-play").getBoundingClientRect().top + scrollY : 0, behavior: "instant" });
}
addEventListener("hashchange", route); route();
}

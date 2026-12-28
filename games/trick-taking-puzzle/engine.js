/* Exact play engine for small endings (up to 5 cards per hand).
   Seats 0..3 = ①②③④ clockwise; ①③ are the player's side.  A card is "S10", "HA", ...; trump is "S","H","D","C" or "". */
const RANKS = ["2","3","4","5","6","7","8","9","10","J","Q","K","A"], SUITS = ["S","H","D","C"];
class Engine {
  constructor(hands, trump) {
    const all = [];
    hands.forEach((h, p) => h.forEach(c => all.push({ c, s: SUITS.indexOf(c[0]), r: RANKS.indexOf(c.slice(1)), p })));
    all.sort((a, b) => a.s - b.s || a.r - b.r);
    this.cards = all; this.id = new Map(all.map((x, i) => [x.c, i])); this.tr = SUITS.indexOf(trump);
    this.sm = [0, 0, 0, 0]; this.om = [0, 0, 0, 0];
    all.forEach((x, i) => { this.sm[x.s] |= 1 << i; this.om[x.p] |= 1 << i; });
    this.full = 2 ** all.length - 1; this.memo = new Int8Array(4 * 2 ** all.length).fill(-1);
  }
  start() { return { rem: this.full, leader: 0, t: [], won: [0, 0] }; }
  seat(n) { return (n.leader + n.t.length) & 3; }
  over(n) { return !n.rem && !n.t.length; }
  beats(a, b) { const x = this.cards[a], y = this.cards[b]; return x.s === y.s ? x.r > y.r : x.s === this.tr; }
  winner(t) { let w = 0; for (let i = 1; i < t.length; i++) if (this.beats(t[i], t[w])) w = i; return w; }
  legal(n) {                                   // every legal card
    let h = n.rem & this.om[this.seat(n)];
    if (n.t.length) { const f = h & this.sm[this.cards[n.t[0]].s]; if (f) h = f; }
    const o = []; for (let i = 0; i < this.cards.length; i++) if (h >> i & 1) o.push(i); return o;
  }
  reps(n) {                                    // one card per group of equal cards
    const L = new Set(this.legal(n)); let live = n.rem; n.t.forEach(c => live |= 1 << c);
    const o = []; let last = false, su = -1;
    for (let i = 0; i < this.cards.length; i++) { if (!(live >> i & 1)) continue; if (this.cards[i].s !== su) { su = this.cards[i].s; last = false; } if (L.has(i)) { if (!last) o.push(i); last = true; } else last = false; }
    return o;
  }
  play(n, c) {                                 // the state after card c; `done` holds the finished trick
    const t = [...n.t, c], m = { rem: n.rem & ~(1 << c), leader: n.leader, t, won: [...n.won] };
    if (t.length === 4) { const w = (n.leader + this.winner(t)) & 3; m.leader = w; m.t = []; m.won[w & 1]++; m.done = { cards: t, leader: n.leader, win: w }; }
    return m;
  }
  future(n) {                                  // tricks still to come for ①③ with best play by all
    if (this.over(n)) return 0;
    const k = n.t.length ? -1 : n.rem * 4 + n.leader; if (k >= 0 && this.memo[k] >= 0) return this.memo[k];
    const me = !(this.seat(n) & 1); let b = me ? -1 : 99;
    for (const c of this.reps(n)) { const v = this.after(n, c); if (me ? v > b : v < b) b = v; }
    if (k >= 0) this.memo[k] = b; return b;
  }
  after(n, c) { const m = this.play(n, c); return m.won[0] - n.won[0] + this.future(m); }
  best(n) { const me = !(this.seat(n) & 1), v = this.reps(n).map(c => [c, this.after(n, c)]), b = me ? Math.max(...v.map(x => x[1])) : Math.min(...v.map(x => x[1])); return v.filter(x => x[1] === b).map(x => x[0]); }
  /* every legal card that is as strong as the best one (reps() keeps only one of touching cards) */
  equals(n) { const f = this.future(n); return this.legal(n).filter(c => this.after(n, c) === f); }
  top(n, c) { return !this.cards.some((x, i) => x.s === this.cards[c].s && x.r > this.cards[c].r && (n.rem >> i & 1 || n.t.includes(i))); }     // nobody holds a higher card of the suit
  /* The card a person would play among equally strong ones: win as cheaply as possible, else the lowest card; ruff low, but
     never above partner; throw low cards, keeping sure winners, their guards and trumps; lead a sure winner, else a low card. */
  natural(n, cards) {
    const C = this.cards, p = this.seat(n), tr = this.tr, k = n.t.length, led = k ? C[n.t[0]].s : -1, w = k ? n.t[this.winner(n.t)] : -1, ours = k > 0 && C[w].p === (p + 2 & 3);
    const beatenLater = c => { for (let j = k + 1; j < 4; j++) { const q = n.leader + j & 3; if (!((q - p) & 1)) continue; let h = n.rem & this.om[q]; const l = k ? led : C[c].s, f = h & this.sm[l]; if (f) h = f; for (let i = 0; i < C.length; i++) if (h >> i & 1 && this.beats(i, c)) return true; } return false; };
    const own = s => C.filter((x, i) => x.p === p && x.s === s && n.rem >> i & 1).length;
    const cost = c => { const r = C[c].r, s = C[c].s, trump = s === tr;
      if (!k) return this.top(n, c) && !beatenLater(c) ? -50 - r : (trump ? 30 : 0) + r;
      const win = this.beats(c, w), safe = ours && !beatenLater(w);
      if (s === led) return win && !safe && (k === 3 || k === 2 && !beatenLater(c)) ? -50 + r : r;
      if (trump) return win && !ours ? -50 + r : 60 + r;
      return r + (this.top(n, c) ? 30 : 0) + (r >= 9 ? 10 : 0) + (own(s) === 2 && C.some((x, i) => x.p === p && x.s === s && i !== c && x.r >= 9 && n.rem >> i & 1 && !this.top(n, i)) ? 3 : 0); };
    return cards.map(c => [cost(c), c]).sort((a, b) => a[0] - b[0])[0][1];
  }
  /* ②④ never give a trick away; among equally strong cards they follow the prepared line, else play the natural one.
     `other` = {at, card}: a different, equally strong play to make at that turn. */
  reply(n, line, played, other) {
    const B = this.equals(n), k = played.length;
    if (other && k === other.at) { const c = this.id.get(other.card); if (B.includes(c)) return c; }
    if (line && played.every((c, i) => c === line[i])) { const c = this.id.get(line[k]); if (B.includes(c)) return c; }
    return this.natural(n, B);
  }
}
if (typeof module !== "undefined") module.exports = { Engine };

/* Fuenzer Bot launch film. One canvas, one long branch, one sloth.
   Everything is a function of t. World units = px at zoom 1; the branch runs along y = 0. */
const root = document.getElementById('film');
const W = +root.dataset.width, H = +root.dataset.height, TALL = H > W;
const L = (wide, tall) => (TALL ? tall : wide);
const V = OM.vars();
const cv = document.getElementById('c'); cv.width = W; cv.height = H;
const main = cv.getContext('2d'); let g = main;
const BEAT = .48, BAR = 1.92, b = (n) => n * BAR, END = b(26);

/* ---------- maths ---------- */
const cl = (x, a = 0, z = 1) => Math.min(z, Math.max(a, x));
const mix = (a, z, k) => a + (z - a) * k;
const E = {
  lin: (x) => x, out: (x) => 1 - (1 - x) ** 3, out5: (x) => 1 - (1 - x) ** 5, in: (x) => x ** 3,
  io: (x) => (x < .5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2), sine: (x) => .5 - Math.cos(Math.PI * x) / 2,
  back: (x) => 1 + 2.4 * (x - 1) ** 3 + 1.4 * (x - 1) ** 2,
  spring: (x) => (x >= 1 ? 1 : 1 - Math.exp(-6.5 * x) * Math.cos(11 * x)),
};
const sg = (t, a, d, e = 'out') => E[e](cl((t - a) / d));
/* keys: [[t, v | [v…], ease], …] — ease is how the value arrives at that key */
const key = (t, ks) => {
  if (t <= ks[0][0]) return ks[0][1];
  for (let i = 1; i < ks.length; i++) if (t < ks[i][0]) {
    const [a, u] = ks[i - 1], [z, v, e = 'io'] = ks[i], k = E[e]((t - a) / (z - a));
    return Array.isArray(u) ? u.map((q, j) => mix(q, v[j], k)) : mix(u, v, k);
  }
  return ks[ks.length - 1][1];
};
const rnd = OM.random(11);
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mixc = (a, z, k) => `rgb(${hex(a).map((v, i) => Math.round(mix(v, hex(z)[i], k))).join()})`;

/* ---------- brand ---------- */
const C = { navy: '#020B1F', logoNavy: '#000D24', azure: '#1E90FF', cyan: '#2EE6E6', ink: '#04122E', pale: '#EDF0FF', dawn: '#FFB688' };
const SANS = '"Instrument Sans", "Noto Color Emoji", sans-serif', MONO = '"Source Code Pro", monospace';
const logo = new Image(); logo.src = 'assets/images/logo.png';

/* ---------- drawing helpers ---------- */
function rr(x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }
function tx(s, x, y, size, color, { w = 500, a = 'left', f = SANS, ls = 0, base = 'alphabetic' } = {}) {
  g.font = `${w} ${size}px ${f}`; g.textAlign = a; g.textBaseline = base; g.fillStyle = color; g.letterSpacing = `${ls}px`;
  g.fillText(s, x, y); const m = g.measureText(s).width; g.letterSpacing = '0px'; return m;
}
function tw(s, size, w = 500, f = SANS, ls = 0) { g.font = `${w} ${size}px ${f}`; g.letterSpacing = `${ls}px`; const m = g.measureText(s).width; g.letterSpacing = '0px'; return m; }
function at(x, y, r, s, fn) { g.save(); g.translate(x, y); g.rotate(r); g.scale(s, s); fn(); g.restore(); }
function al(a, fn) { if (a <= .003) return; g.save(); g.globalAlpha *= cl(a); fn(); g.restore(); }
function shadow(c, blur, y) { g.shadowColor = c; g.shadowBlur = blur; g.shadowOffsetY = y; }
function noShadow() { g.shadowColor = 'transparent'; g.shadowBlur = 0; g.shadowOffsetY = 0; }

/* A title: words rise out of their own line, one after another. Leaves the same way. */
function title(t, lines, x, y, size, color, { from, to = 1e9, a = 'left', gap = 1.02, step = .09, dur = .75, w = 700 } = {}) {
  if (t < from || t > to + .5) return;
  const ls = -size * .038; let n = 0;
  lines.forEach((line, li) => {
    const full = tw(line, size, w, SANS, ls); let cx = a === 'center' ? x - full / 2 : a === 'right' ? x - full : x;
    const yy = y + li * size * gap;
    g.save(); g.beginPath(); g.rect(cx - size, yy - size * .98, full + size * 2, size * 1.26); g.clip();
    line.split(' ').forEach((word) => {
      const k = sg(t, from + n * step, dur, 'out5'), o = sg(t, to + n * .03, .4, 'in');
      tx(word, cx, yy + (1 - k) * size * 1.3 - o * size * 1.4, size, color, { w, ls });
      cx += tw(word + ' ', size, w, SANS, ls); n++;
    });
    g.restore();
  });
}

/* ---------- platforms ---------- */
const PL = ['whatsapp', 'telegram', 'discord', 'slack'];
const HEX = { whatsapp: '#25D366', telegram: '#26A5E4', discord: '#5865F2' };
const P2 = {}; for (const k of ['whatsapp', 'telegram', 'discord']) P2[k] = new Path2D(LOGOS[k]);
P2.slack = LOGOS.slack.map(([d, c]) => [new Path2D(d), c]);
function mark(k, x, y, s) {
  g.save(); g.translate(x - s / 2, y - s / 2); g.scale(s / 24, s / 24);
  if (k === 'slack') P2.slack.forEach(([p, c]) => { g.fillStyle = c; g.fill(p); });
  else { g.fillStyle = HEX[k]; g.fill(P2[k]); }
  g.restore();
}
/* chat bubble looks, sampled from assets/images/screenshot-*.png */
const SK = {
  whatsapp: { in: '#1F272A', out: '#134D37', fg: '#E9EDEF', dim: '#8FA0A6', bg: '#0B1114', r: 26 },
  telegram: { in: '#222E3A', out: '#4E63D9', fg: '#FFFFFF', dim: '#7F93A6', bg: '#0E1621', r: 34 },
  discord: { in: '#383A40', out: '#383A40', fg: '#F2F3F5', dim: '#A5A8AE', bg: '#313338', r: 18 },
  slack: { in: '#FFFFFF', out: '#FFFFFF', fg: '#1D1C1D', dim: '#6B6A6B', bg: '#FFFFFF', r: 20 },
};
function avatar(x, y, s, round) { g.save(); rr(x, y, s, s, round ? s / 2 : s * .2); g.clip(); g.drawImage(logo, 130, 130, 764, 764, x, y, s, s); g.restore(); }
/* top-left at x,y. lines: strings or [[text, weight|'mono', color?], …] */
function rich(line, x, y, size, color) {
  if (typeof line === 'string') line = [[line]];
  for (const [s, w = 500, c = color] of line) x += w === 'mono' ? tx(s, x, y, size * .92, c, { w: 600, f: MONO }) : tx(s, x, y, size, c, { w });
  return x;
}
function richW(line, size) { if (typeof line === 'string') line = [[line]]; return line.reduce((q, [s, w = 500]) => q + (w === 'mono' ? tw(s, size * .92, 600, MONO) : tw(s, size, w)), 0); }
function bubble(k, side, lines, size, { w, pad = .62, lh = 1.36, shade = true } = {}) {
  const s = SK[k], px = size * pad * 1.25, py = size * pad;
  const ww = w || Math.max(...lines.map((l) => richW(l, size))) + px * 2, hh = lines.length * size * lh + py * 2 - size * .2;
  if (shade) shadow('rgba(2,11,31,.35)', 30, 12);
  g.fillStyle = s[side]; rr(0, 0, ww, hh, [side === 'in' ? 6 : s.r, side === 'out' ? 6 : s.r, s.r, s.r]); g.fill(); noShadow();
  lines.forEach((l, i) => rich(l, px, py + size * .9 + i * size * lh, size, s.fg));
  return [ww, hh];
}

/* ---------- the branch ---------- */
const by = (x) => 20 * Math.sin(x / 330) + 11 * Math.sin(x / 137 + 1);
const LEAVES = Array.from({ length: 150 }, (_, i) => ({ x: -2600 + i * 118 + rnd() * 60, up: rnd() > .45, s: .6 + rnd() * .7, r: rnd() - .5, c: rnd() }));
function branch(t, x0, x1) {
  const path = (dy) => { g.beginPath(); for (let x = x0; x <= x1 + 40; x += 40) g.lineTo(x, by(x) + dy); };
  g.lineCap = 'round'; g.lineJoin = 'round';
  for (const l of LEAVES) if (l.x > x0 - 90 && l.x < x1 + 90) {
    const y = by(l.x), sw = Math.sin(t * 1.3 + l.x) * .07;
    at(l.x, y, (l.up ? -.5 : 2.5) + l.r * .8 + sw, l.s, () => {
      g.fillStyle = mixc('#0B4FA8', '#0FA6B8', l.c); g.strokeStyle = C.ink; g.lineWidth = 6;
      g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(28, -14, 74, -14, 96, 0); g.bezierCurveTo(74, 34, 22, 34, 0, 0); g.stroke(); g.fill();
    });
  }
  path(0); g.strokeStyle = C.ink; g.lineWidth = 50; g.stroke();
  const gr = g.createLinearGradient(x0, 0, x1, 0); gr.addColorStop(0, '#0B4FA8'); gr.addColorStop(.5, '#0E6FC4'); gr.addColorStop(1, '#0B4FA8');
  path(0); g.strokeStyle = gr; g.lineWidth = 36; g.stroke();
  path(-9); g.strokeStyle = 'rgba(46,230,230,.55)'; g.lineWidth = 6; g.stroke();
}

/* ---------- the sloth ---------- */
const FUR = Array.from({ length: 16 }, (_, i) => [i / 15, rnd()]);
function limb(S, Hn, bend, wd, far) {
  const dx = Hn.x - S[0], dy = Hn.y - S[1], d = Math.hypot(dx, dy) || 1, nx = -dy / d, ny = dx / d;
  const c1 = [S[0] + dx * .3 + nx * bend, S[1] + dy * .3 + ny * bend], c2 = [S[0] + dx * .72 + nx * bend * .8, S[1] + dy * .72 + ny * bend * .8];
  const p = () => { g.beginPath(); g.moveTo(...S); g.bezierCurveTo(...c1, ...c2, Hn.x, Hn.y); };
  const an = Hn.rot ?? Math.atan2(Hn.y - c2[1], Hn.x - c2[0]);
  // claws first, so the paw sits on them
  at(Hn.x, Hn.y, an, wd / 62, () => {
    g.lineCap = 'round'; const cur = Hn.curl ?? 1;
    for (const pass of [0, 1]) for (const i of [-1, 0, 1]) {
      g.beginPath(); g.moveTo(14, i * 20); g.quadraticCurveTo(66, i * 20 - 4 * cur, 66, i * 20 + 34 * cur * (1 - .1 * i));
      g.strokeStyle = pass ? (far ? '#A9CBE8' : '#F2FBFF') : C.ink; g.lineWidth = pass ? 12 : 24; g.stroke();
    }
  });
  g.lineCap = 'round';
  p(); g.strokeStyle = C.ink; g.lineWidth = wd + 14; g.stroke();
  const gr = g.createLinearGradient(S[0], S[1], Hn.x, Hn.y);
  if (far) { gr.addColorStop(0, '#0A5FC0'); gr.addColorStop(1, '#1488C9'); } else { gr.addColorStop(0, '#1786F5'); gr.addColorStop(1, '#2CD6E8'); }
  p(); g.strokeStyle = gr; g.lineWidth = wd; g.stroke();
}
function head(s) {
  at(s.hx, s.hy, s.hr || 0, s.hs || 1, () => {
    const gr = g.createLinearGradient(-150, -40, 150, 40); gr.addColorStop(0, '#0A93FF'); gr.addColorStop(.55, '#1FC0F6'); gr.addColorStop(1, '#3BE8E4');
    // ear bars, from the logo
    for (const q of [-1, 1]) { rr(q * 172 - 15, -78, 30, 118, 15); g.fillStyle = C.ink; g.lineWidth = 14; g.strokeStyle = C.ink; g.stroke(); g.fillStyle = q < 0 ? '#0A93FF' : '#3BE8E4'; g.fill(); }
    // tuft
    g.lineCap = 'round'; for (const pass of [0, 1]) for (const [a, z] of [[-26, -46], [0, -4], [24, 34]]) { g.beginPath(); g.moveTo(a, -112); g.quadraticCurveTo(a, -140, z, -160); g.strokeStyle = pass ? '#1FB4F8' : C.ink; g.lineWidth = pass ? 17 : 31; g.stroke(); }
    g.beginPath(); g.ellipse(0, 0, 156, 130, 0, 0, 7); g.lineWidth = 14; g.strokeStyle = C.ink; g.stroke(); g.fillStyle = gr; g.fill();
    // visor
    rr(-124, -76, 248, 160, 76); g.fillStyle = C.logoNavy; g.fill();
    const lx = (s.look?.[0] || 0) * 12, ly = (s.look?.[1] || 0) * 9, lid = s.lid ?? .32;
    g.save(); rr(-124, -76, 248, 160, 76); g.clip();
    for (const q of [-1, 1]) {
      // the sloth's eye patch
      g.save(); g.translate(q * 58 + lx * .5, 2 + ly * .5); g.rotate(q * .62); g.beginPath(); g.ellipse(q * 14, 0, 62, 34, 0, 0, 7); g.fillStyle = '#0C4C9C'; g.fill(); g.restore();
      const ex = q * 54 + lx, ey = -4 + ly;
      g.save(); g.beginPath(); g.arc(ex, ey, 25, 0, 7); g.clip();
      g.fillStyle = '#00E8FF'; g.fillRect(ex - 30, ey - 30, 60, 60);
      g.fillStyle = '#0C4C9C'; g.beginPath(); g.ellipse(ex, ey - 62 + lid * 56 + 6, 60, 34, q * .12, 0, 7); g.fill(); g.restore();
      if (lid > .9) { g.beginPath(); g.arc(ex, ey - 6, 22, .35, Math.PI - .35); g.strokeStyle = '#00E8FF'; g.lineWidth = 7; g.stroke(); }
    }
    g.beginPath(); g.ellipse(lx * .8, 24 + ly, 15, 10, 0, 0, 7); g.fillStyle = '#2EE6E6'; g.fill();
    const sm = s.smile ?? 1; g.beginPath(); g.moveTo(-30 + lx * .7, 45 + ly); g.quadraticCurveTo(lx * .7, 45 + 27 * sm + ly, 30 + lx * .7, 45 + ly); g.strokeStyle = '#13D3F2'; g.lineWidth = 9; g.stroke();
    g.restore();
    // the butler's bow tie
    at(0, 140, 0, 1, () => {
      g.lineJoin = 'round'; for (const pass of [0, 1]) { for (const q of [-1, 1]) { g.beginPath(); g.moveTo(0, 0); g.lineTo(q * 48, -26); g.lineTo(q * 48, 26); g.closePath(); g.strokeStyle = pass ? C.pale : C.ink; g.lineWidth = pass ? 8 : 24; g.stroke(); if (pass) { g.fillStyle = C.pale; g.fill(); } } }
      g.beginPath(); g.arc(0, 0, 13, 0, 7); g.fillStyle = '#9CC9F5'; g.fill();
    });
  });
}
/* s: {x,y,ang, hx,hy,hr, arms:[near,far], legs:[near,far], bends:[…]} — ang 0 = hammock (head left, belly up) */
function sloth(s) {
  const ca = Math.cos(s.ang), sa = Math.sin(s.ang), P = (x, y) => [s.x + x * ca - y * sa, s.y + x * sa + y * ca];
  const B = s.bends || [40, 30, -40, -30], wd = 64;
  if (s.legs[1]) limb(P(170, -50), s.legs[1], B[3], wd, true);
  if (s.arms[1]) limb(P(-120, -50), s.arms[1], B[1], wd, true);
  at(s.x, s.y, s.ang, 1, () => {
    const br = 1 + (s.breath || 0) * .025;
    const body = () => { g.beginPath(); g.moveTo(-235, -30); g.bezierCurveTo(-200, -105 * br, 180, -120 * br, 245, -40); g.bezierCurveTo(300, 60, 170, 165 * br, 10, 168 * br); g.bezierCurveTo(-150, 168 * br, -275, 60, -235, -30); };
    body(); g.strokeStyle = C.ink; g.lineWidth = 14; g.lineJoin = 'round'; g.stroke();
    const gr = g.createLinearGradient(-240, 0, 260, 60); gr.addColorStop(0, '#1786F5'); gr.addColorStop(1, '#27CDE9'); g.fillStyle = gr; g.fill();
    g.save(); body(); g.clip();
    g.beginPath(); g.ellipse(10, -80, 190, 78, 0, 0, 7); g.fillStyle = 'rgba(214,247,255,.42)'; g.fill();
    g.lineCap = 'round'; for (const [k, r] of FUR) { const a = mix(2.75, .25, k), x = Math.cos(a) * 205, y = Math.sin(a) * 122 + 6; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 14, y + 20, x + 34 + r * 10, y + 22 + r * 12); g.strokeStyle = 'rgba(4,50,120,.45)'; g.lineWidth = 9; g.stroke(); }
    g.restore();
  });
  if (s.legs[0]) limb(P(205, -10), s.legs[0], B[2], wd, false);
  if (s.headFirst !== false) head(s);
  if (s.arms[0]) limb(P(-165, -5), s.arms[0], B[0], wd, false);
  if (s.headFirst === false) head(s);
}
const blink = (t, ...at_) => { let l = 0; for (const q of at_) l = Math.max(l, 1 - Math.abs(t - q) / .13); return cl(l); };
const lidAt = (t, base, ...bs) => mix(base, 1, blink(t, ...bs));

/* ---------- places along the branch ---------- */
const XB = 3600, XC = 7600, XD = 11600;
const TOK = L([-600, -200, 200, 600], [-420, -140, 140, 420]), TS = L(1, .82);
const tokIn = [0, 1, 2, 3].map((i) => b(4) + .1 + i * .1);
function token(t, i) {
  const x = TOK[i], k = sg(t, tokIn[i], .7, 'back'); if (t < tokIn[i]) return;
  const sw = Math.sin(t * 1.5 + i * 1.7) * .03 + Math.exp(-3 * Math.max(0, t - grab[i])) * Math.sin((t - grab[i]) * 14) * (t > grab[i] ? .13 : 0);
  at(x, by(x), sw, TS, () => {
    g.strokeStyle = C.ink; g.lineWidth = 16; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 60 * k); g.stroke(); g.strokeStyle = '#5FA9E8'; g.lineWidth = 7; g.stroke();
    g.translate(0, 122 * k); g.scale(k, k);
    g.beginPath(); g.arc(0, 106, 26, 0, 7); g.strokeStyle = C.ink; g.lineWidth = 24; g.stroke(); g.strokeStyle = '#D8E8FF'; g.lineWidth = 11; g.stroke();
    rr(-80, -80, 160, 160, 44); g.lineWidth = 12; g.strokeStyle = C.ink; g.stroke(); g.fillStyle = '#fff'; g.fill();
    mark(PL[i], 0, 0, 100);
    const q = b(6) + i * BEAT * .5, n = sg(t, q, .3, 'back'), d = sg(t, q + BEAT, .25, 'back');
    if (t > q && t < b(20)) at(76, -72, 0, n * (t > q + BEAT ? .75 + .25 * d : 1), () => { const ok = t > q + BEAT; g.beginPath(); g.arc(0, 0, 40, 0, 7); g.lineWidth = 12; g.strokeStyle = C.ink; g.stroke(); g.fillStyle = ok ? '#2EE6A8' : '#FF5449'; g.fill(); tx(ok ? '✓' : String([3, 12, 7, 9][i]), 0, 17, 46, ok ? '#021F15' : '#fff', { w: 700, a: 'center' }); });
  });
}
const ring = (t, i) => ({ x: TOK[i], y: by(TOK[i]) + (122 + 122) * TS });
const grab = [b(4.5), b(4.75), b(5), b(5.25)].map((x) => x);

/* ---------- 1 · the rush ---------- */
const HX = L(272, 0), HOOKY = 1560, FREEZE = b(2);
const SAY = ['who has the invoice??', 'standup moved to 10', '@everyone', 'call me back', '+47 messages', 'lunch?', 'ping', 'see thread', 'any update?', 'URGENT', 'who broke prod', 'link please', 'ok ok ok', 'did you see this', 'reminder!!', '99+', 'can you check?', 'new poll', 're: re: re: budget', 'typing…', 'where are you', 'meeting in 5', 'pls review', 'good morning all'];
const sprites = [];
function makeSprites() {
  if (sprites.length && sprites.ok) return; sprites.length = 0; sprites.ok = document.fonts.check('500 46px "Instrument Sans"'); const keep = g;
  SAY.forEach((s, i) => { const c = document.createElement('canvas'); c.width = 720; c.height = 150; g = c.getContext('2d'); g.translate(20, 14); const k = PL[i % 4]; const [w, h] = bubble(k, i % 3 ? 'in' : 'out', [s], 46, { shade: false }); c._w = w; c._h = h; sprites.push(c); });
  g = keep;
}
const DROPS = Array.from({ length: L(230, 190) }, (_, i) => { const z = (i / L(230, 190)); return { x: (rnd() - .5) * L(3600, 2300), y: rnd() * 3700, z, v: 620 + z * 1150, s: .5 + z * 1.0, i: Math.floor(rnd() * SAY.length), r: (rnd() - .5) * .16 }; });
const warp = (t) => { if (t < FREEZE) return t + .16 * t * t; const u = t - FREEZE, w0 = FREEZE + .16 * FREEZE ** 2; return w0 + 2.2 * .07 * (1 - Math.exp(-u / .07)) + u * .012; };
function drops(t, front) {
  const w = warp(t), vis = 1 - sg(t, b(3.9), .8, 'sine'), calm = sg(t, FREEZE, .8);
  if (vis <= 0) return;
  for (const d of DROPS) {
    if ((d.z > .72) !== front) continue;
    const y = -700 + ((d.y + d.v * w) % 3700), sp = sprites[d.i], stretch = t < FREEZE ? 1 + d.z * .10 * (1 + .32 * t) : 1;
    g.save(); g.globalAlpha = vis * mix(.30 + d.z * .62, .08 + d.z * .16, calm); g.translate(d.x + Math.sin(t * .7 + d.x) * 6 * calm, y); g.rotate(d.r); g.scale(d.s, d.s * stretch);
    g.drawImage(sp, -sp._w / 2 - 20, -sp._h / 2 - 14); g.restore();
  }
}
function heroBubble(t) {
  if (t > b(4.6)) return; const f = FREEZE;
  const y = t < f ? HOOKY - (f - t) * 2600 : HOOKY + Math.exp(-(t - f) * 3.6) * Math.sin((t - f) * 13) * 46;
  if (y < 400) return;
  const drop = sg(t, b(4), .8, 'in') * 900, r = t < f ? -.1 : Math.exp(-(t - f) * 1.6) * Math.sin((t - f) * 6.5 + .5) * .2;
  al(1 - sg(t, b(4.2), .5), () => at(HX, y + drop, r, 1, () => { const s = 62; const w = tw('you there??', s) + s * 1.55; g.translate(-w / 2, 26); bubble('whatsapp', 'in', ['you there??'], s); }));
}
/* camera poses: [t, [x, y, zoom, roll], ease] */
const CAM = L([
  [0, [0, 1560, 1, -.045]], [FREEZE, [0, 1560, 1.12, -.02], 'lin'], [FREEZE + 1.8, [430, 825, .57, 0], 'io'], [b(4) - .1, [430, 815, .59, 0], 'lin'],
  [b(4) + 1.4, [0, 440, .96, 0], 'io'], [b(7) - .35, [0, 430, 1.02, 0], 'lin'],
  [b(7) + 1.05, [XB + 40, 440, .92, 0], 'io'], [b(9) - .1, [XB + 40, 430, .96, 0], 'lin'], [b(9) + .7, [XB + 95, 470, .96, 0], 'io'], [b(11) - .45, [XB + 105, 474, 1, 0], 'lin'],
  [b(11) + .65, [XC, 450, .98, 0], 'io'], [b(14) - .01, [XC, 450, 1.04, 0], 'lin'],
  [b(14), [XC, 450, 1.04, 0], 'lin'], [b(15) - .001, [XD - 60, 460, .92, 0], 'io'], [b(16), [XD - 60, 460, .95, 0], 'lin'], [b(17), [XD + 330, 500, 1.62, .02], 'io'], [b(17) + .34, [XD + 330, 500, 1.64, .02], 'lin'], [b(17) + .86, [XD - 610, 690, 2, -.03], 'io'], [b(17.8), [XD - 610, 690, 2.08, -.03], 'lin'],
  [b(18.2), [XD - 10, 470, .95, 0], 'io'], [b(19.6), [XD - 10, 470, .98, 0], 'lin'], [b(20), [XD + 20, 480, 1.02, 0], 'io'], [b(20.95), [XD + 20, 480, 1.05, 0], 'lin'],
  [b(21.4), [XD / 2, 560, .4, 0], 'io'], [b(22.5), [650, 400, .66, 0], 'io'], [END, [650, 400, .68, 0], 'lin'],
], [
  [0, [0, 1940, 1, -.045]], [FREEZE, [0, 1900, 1.06, -.02], 'lin'], [FREEZE + 1.8, [0, 1100, .72, 0], 'io'], [b(4) - .1, [0, 1090, .74, 0], 'lin'],
  [b(4) + 1.4, [0, 480, .92, 0], 'io'], [b(7) - .35, [0, 470, .96, 0], 'lin'],
  [b(7) + 1.05, [XB, 640, .9, 0], 'io'], [b(9) - .1, [XB, 640, .92, 0], 'lin'], [b(9) + .7, [XB, 740, .92, 0], 'io'], [b(11) - .45, [XB, 745, .94, 0], 'lin'],
  [b(11) + .65, [XC, 650, .84, 0], 'io'], [b(14) - .01, [XC, 660, .86, 0], 'lin'],
  [b(14), [XC, 660, .86, 0], 'lin'], [b(15) - .001, [XD, 690, .86, 0], 'io'], [b(16), [XD, 690, .88, 0], 'lin'], [b(17), [XD, 1080, 1.4, .02], 'io'], [b(17) + .34, [XD, 1080, 1.42, .02], 'lin'], [b(17) + .86, [XD - 230, 560, 2.05, -.03], 'io'], [b(17.8), [XD - 230, 560, 2.13, -.03], 'lin'],
  [b(18.2), [XD, 595, .86, 0], 'io'], [b(19.6), [XD, 598, .88, 0], 'lin'], [b(20), [XD, 860, 1, 0], 'io'], [b(20.95), [XD, 860, 1.03, 0], 'lin'],
  [b(21.35), [XD * .55, 560, .42, 0], 'io'], [b(22.2), [0, 770, .84, 0], 'io'], [END, [0, 770, .86, 0], 'lin'],
]);

/* ---------- sloth poses ---------- */
const VERT = -Math.PI / 2;
function slothA(t) {              // reveal, then the four chats, then the end
  const end = t > b(20);
  const p = end ? 1 : sg(t, b(4) + .15, 1.9, 'io'), sway = Math.sin(t * 1.5) * mix(7, 26, p);
  const reach = key(t, [[1.3, 260], [3.55, -46, 'sine'], [FREEZE, -46, 'lin']]);   // slow arm, fast rain
  const jerk = t > FREEZE ? Math.exp(-(t - FREEZE) * 3.6) * Math.sin((t - FREEZE) * 13) * 46 : 0;
  const cx = mix(0, L(60, 40), p) + sway * .5, cy = mix(430, L(510, 470), p) + Math.sin(t * 3 + .6) * mix(5, 11, p);
  const go = (i, from) => { const k = end ? 1 : sg(t, grab[i] - .62, .62, 'io'), r = ring(t, i); const lift = Math.sin(k * Math.PI) * 60; return { x: mix(from.x, r.x, k), y: mix(from.y, r.y, k) + lift, rot: mix(from.rot, L([-2.2, -1.7, -1.4, -.9], [-2.1, -1.7, -1.4, -1])[i], k), curl: 1 }; };
  const a0 = { x: HX + sway * .3, y: HOOKY + (t < FREEZE ? -reach : 46) + jerk - 20, rot: Math.PI / 2 };
  a0.y = t < FREEZE ? HOOKY - 26 - reach - 46 : HOOKY - 26 + jerk;
  const a1 = { x: -150 + sway, y: 1120 + sway, rot: Math.PI / 2 + .1 };
  const l0 = { x: 70, y: by(70) + 6, rot: -Math.PI / 2 }, l1 = { x: -70, y: by(-70) + 6, rot: -Math.PI / 2 };
  const turn = end ? 1 : sg(t, b(2.75), 1.15, 'io');
  const sleepy = end ? sg(t, b(25), 1.2, 'sine') : 0;
  const s = {
    x: cx, y: cy, ang: mix(VERT, .075 * Math.sin(t * 1.5 + .5), p),
    hx: cx + mix(0, L(-330, -270), p), hy: cy + mix(330, L(30, 60), p) + Math.sin(t * 1.5 + 1) * 5, hr: mix(Math.PI, 0, turn) + Math.sin(t * 1.1) * .03 - (end ? sleepy * .12 : .05 * p), hs: L(1, .95),
    lid: Math.max(sleepy, lidAt(t, .34, b(3.45), b(5.9), b(6.4), b(22.9), b(23.7))), look: [end ? key(t, [[b(23.9), 0], [b(24.05), -.2]]) : t > b(6) ? key(t, [[b(6), -1], [b(6.9), 1]]) : key(t, [[b(3), 0], [b(4), 0], [b(4.4), -.6], [b(5.6), .7], [b(5.9), 0]]), end ? key(t, [[b(23.8), 0], [b(24), .9], [b(24.6), .9], [b(24.8), 0]]) : t > b(6) ? -.8 : key(t, [[b(3), 0], [b(4.2), -.7], [b(5.6), -.7], [b(5.9), .1]])],
    smile: 1.1, breath: Math.sin(t * 1.5),
    arms: [go(0, a0), go(1, a1)], legs: [go(3, l0), go(2, l1)],
    bends: [mix(40, L(60, 60), p), mix(-60, -40, p), mix(30, L(-50, -50), p), mix(-30, 40, p)], headFirst: false,
  };
  return s;
}
function slothB(t) {              // the night's noise lands on its belly
  const cx = XB + L(-440, -10), cy = L(520, 470) + Math.sin(t * 1.5) * 6 + pileY(t) * 34;
  const hold = sg(t, b(9) - .1, .75, 'io'), cardTop = cardB(t);
  const hug = { x: cx + 40, y: cy - 190, rot: .5 };
  return {
    x: cx, y: cy, ang: 0, hx: cx + L(-330, -290), hy: cy + 20 + Math.sin(t * 1.5 + 1) * 5, hr: -.06 + key(t, [[b(9), 0], [b(9.4), .1]]), hs: L(1, .95),
    lid: lidAt(t, .45, b(8.1), b(10.2)) , look: [key(t, [[b(8.8), .5], [b(9.2), .9]]), key(t, [[b(8.8), -.7], [b(9.2), L(.1, .9)]])], breath: Math.sin(t * 1.5), headFirst: false,
    arms: [{ x: mix(hug.x, cardTop[0], hold), y: mix(hug.y, cardTop[1], hold), rot: mix(-.4, L(.35, 1.5), hold) }, { x: XB + L(-700, -260), y: by(XB + L(-700, -260)) + 8, rot: -1.5 }],
    legs: [{ x: XB + L(-190, 260), y: by(XB + L(-190, 260)) + 8, rot: -1.3 }, { x: XB + L(-300, 150), y: by(XB + L(-300, 150)) + 8, rot: -1.5 }],
    bends: [mix(-120, L(-90, 80), hold), 40, -40, -30],
  };
}
const pileY = (t) => sg(t, b(7.6), 2.2, 'sine') * (1 - sg(t, b(9), .35, 'spring'));
const CB = L({ x: XB + 95, y: 225, w: 930 }, { x: XB - 520, y: 860, w: 1040 });
const cardB = (t) => { const k = sg(t, b(9), .85, 'spring'); return [CB.x + L(-48, 250), CB.y + L(96, -44) + (1 - k) * -160]; };

/* ---------- 3 · morning: many into one ---------- */
const NOISE = Array.from({ length: 54 }, (_, i) => ({ a: rnd() * 6.283, r: Math.sqrt(rnd()), i: Math.floor(rnd() * SAY.length), s: .42 + rnd() * .34, at: b(7.35) + (i / 54) * 2.35, x: (rnd() - .5) * 1500, rot: (rnd() - .5) * .9 }));
function pile(t) {
  const cx = XB + L(-440, -10) + 30, cy = L(520, 470) - 150 + pileY(t) * 34, suck = sg(t, b(9) - .34, .36, 'in');
  for (const n of NOISE) {
    if (t < n.at) continue; const k = sg(t, n.at, .62, 'in'), sp = sprites[n.i], land = Math.exp(-Math.max(0, t - n.at - .62) * 9) * 14;
    const px = cx + Math.cos(n.a) * n.r * 330, py = cy - Math.abs(Math.sin(n.a)) * n.r * 210 + 20;
    const x = mix(cx + n.x, px, k), y = mix(-900, py, k) + (k >= 1 ? land : 0);
    al(1 - cl((suck - .75) * 4), () => at(mix(x, cx + 60, suck), mix(y, cy - 60, suck), n.rot * (1 - suck), n.s * (1 - suck * .85), () => g.drawImage(sp, -sp._w / 2 - 20, -sp._h / 2 - 14)));
  }
}
function clock(t) {
  const a = b(7.45), z = L(330, 300); if (t < a || t > b(9) + .3) return; const m = Math.round(mix(167, 480, E.out(cl((t - a) / (b(9) - .3 - a))))), s = String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
  al(sg(t, a, .4) * (1 - sg(t, b(9) - .1, .25)), () => at(L(XB + 480, XB), L(560, 1170), 0, 1 + sg(t, b(9) - .5, .5) * .06, () => { [...s].forEach((ch, i) => tx(ch, [-1.05, -.43, 0, .43, 1.05][i] * z, 0, z, '#08224F', { w: 700, a: 'center' })); }));
}
const WAVE = Array.from({ length: L(46, 46) }, (_, i) => .22 + .78 * Math.abs(Math.sin(i * .9) * Math.cos(i * .37 + 1)) * (.55 + rnd() * .45));
function briefing(t) {
  const k = sg(t, b(9), .85, 'spring'); if (t < b(9)) return; const s = SK.telegram, z = L(42, 43), w = CB.w, h = L(572, 610);
  const sw = Math.exp(-(t - b(9)) * 1.8) * Math.sin((t - b(9)) * 5) * .06 + Math.sin(t * 1.1) * .006;
  at(CB.x + L(70, 250), CB.y + (1 - k) * -160, sw, mix(.2, 1, cl(k, 0, 1.2)), () => {
    g.translate(-L(70, 250), 0);
    shadow('rgba(4,30,80,.35)', 60, 26); g.fillStyle = s.in; rr(0, 0, w, h, 38); g.fill(); noShadow();
    let y = L(74, 90); const x = L(48, 56), lh = z * 1.4;
    avatar(x, y - z * 1.15, z * 1.6, true); tx('Fuenzer Bot', x + z * 2, y, z, '#6FB9F2', { w: 700 }); tx('08:00', w - x, y, z * .9, s.dim, { a: 'right' }); y += lh * 1.35;
    const show = (i, fn) => al(sg(t, b(9) + .25 + i * .16, .4), fn);
    show(0, () => tx('🦥 MORNING SLOTH BRIEFING', x, y, z * 1.02, '#fff', { w: 700 })); y += lh * 1.18;
    show(1, () => { rich([['Sloth TL;DR ', 700]], x, y, z, '#fff'); }); y += lh;
    show(1, () => tx(L('The release moved to Friday. One blocker', 'The release moved to Friday. One'), x, y, z, '#DCE6EF')); y += lh;
    show(2, () => tx(L('left: the login button is broken on mobile.', 'blocker left: login is broken on mobile.'), x, y, z, '#DCE6EF')); y += L(52, 62);
    // voice note: a waveform, no words
    show(3, () => {
      const R = L(48, 58), p = cl((t - b(9.45)) / 3.1); g.beginPath(); g.arc(x + R, y + R, R, 0, 7); g.fillStyle = '#5B9FD6'; g.fill();
      g.fillStyle = '#fff'; if (t < b(9.45)) { g.beginPath(); g.moveTo(x + R * .74, y + R * .56); g.lineTo(x + R * 1.52, y + R); g.lineTo(x + R * .74, y + R * 1.44); g.fill(); } else { rr(x + R * .66, y + R * .6, R * .24, R * .8, 4); g.fill(); rr(x + R * 1.1, y + R * .6, R * .24, R * .8, 4); g.fill(); }
      const x0 = x + R * 2 + 30, bw = (w - x - x0) / WAVE.length;
      WAVE.forEach((v, i) => { const on = i / WAVE.length < p, live = t > b(9.45) ? 1 + .35 * Math.sin(t * 13 + i * 1.3) * Math.exp(-Math.abs(i / WAVE.length - p) * 7) : 1, hh = R * 1.7 * v * live * sg(t, b(9.2) + i * .012, .35, 'back'); rr(x0 + i * bw, y + R - hh / 2, bw * .56, Math.max(5, hh), 5); g.fillStyle = on ? '#2EE6E6' : '#4C6478'; g.fill(); });
    });
  });
}

/* ---------- 4 · just talk ---------- */
const TK = b(11) + .55, PL1 = b(12), PL2 = b(12.5), RP = b(13);
const CC = L({ x: XC - 420, y: 90, s: 62 }, { x: XC - 540, y: 730, s: 60 });
const SAID = L([['log ', 0], ['$15 for lunch', 1], [' and ', 0]], [['log ', 0], ['$15 for lunch', 1], [' and ', 0]]);
const SAID2 = [['remind me in 30m', 2], [' to check', 0]], SAID3 = [['the oven', 0]];
const LEAF = L([{ x: XC - 215, y: 520 }, { x: XC + 330, y: 520 }], [{ x: XC - 275, y: 1200 }, { x: XC + 275, y: 1200 }]);
const phrase = {};
function said(t) {
  if (t < b(11) + .2) return; const z = CC.s, rows = [SAID, SAID2.concat(L([[' the oven', 0]], []))].concat(L([], [SAID3]));
  const all = rows.map((r) => r.map((q) => q[0]).join('')), total = all.join('').length, shown = Math.floor(cl((t - TK) / 1.15) * total);
  const px = 52, py = 40, lh = z * 1.42, w = Math.max(...rows.map((r) => r.reduce((q, [s]) => q + tw(s, z, 600), 0))) + px * 2, h = rows.length * lh + py * 2 - 14;
  const k = sg(t, b(11) + .2, .6, 'back');
  at(CC.x + w, CC.y, 0, k, () => {
    g.translate(-w, 0); shadow('rgba(4,40,90,.28)', 50, 22); g.fillStyle = SK.whatsapp.out; rr(0, 0, w, h, [40, 8, 40, 40]); g.fill(); noShadow();
    let n = 0; rows.forEach((r, ri) => { let x = px; const y = py + z * .98 + ri * lh; r.forEach(([s, id]) => {
      const vis = s.slice(0, Math.max(0, shown - n)); n += s.length; const pt = id === 1 ? PL1 : PL2;
      phrase[id] = phrase[id] || {}; if (id) phrase[id] = { x: CC.x + x, y: CC.y + y, w: tw(s, z, 600) };
      if (id && t > pt - .3) { al(sg(t, pt - .3, .2), () => { g.fillStyle = 'rgba(46,230,230,.22)'; rr(x - 10, y - z * .92, tw(s, z, 600) + 20, z * 1.24, 14); g.fill(); g.setLineDash([10, 9]); g.strokeStyle = 'rgba(46,230,230,.8)'; g.lineWidth = 3; g.stroke(); }); }
      if (!(id && t > pt)) tx(vis, x, y, z, '#F1FFF8', { w: 600 }); else al(.35, () => tx(s, x, y, z, '#F1FFF8', { w: 600 }));
      x += tw(s, z, 600); }); });
  });
}
const IC = [
  () => { g.lineWidth = 9; g.strokeStyle = '#0066CC'; rr(-34, -40, 68, 80, 10); g.stroke(); g.lineCap = 'round'; for (const y of [-16, 4, 22]) { g.beginPath(); g.moveTo(-16, y); g.lineTo(y === 22 ? 4 : 16, y); g.stroke(); } },
  (t) => { g.lineWidth = 9; g.strokeStyle = '#0066CC'; g.lineCap = 'round'; g.beginPath(); g.arc(0, 0, 40, 0, 7); g.stroke(); const a = (t - PL2) * 2.2; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.sin(a) * 27, -Math.cos(a) * 27); g.moveTo(0, 0); g.lineTo(16, 8); g.stroke(); },
];
function leaves(t) {
  [[PL1, 1, ['$15', 'lunch', 'record_expense']], [PL2, 2, ['30m', 'check the oven', 'set_reminder']]].forEach(([pt, id, [big, small, tool]], i) => {
    if (t < pt || !phrase[id]) return; const k = sg(t, pt, .62, 'io'), m = sg(t, pt + .42, .55, 'spring'), q = phrase[id], l = LEAF[i], w = L(500, 510), h = L(230, 250);
    const x = mix(q.x + q.w / 2, l.x, k), y = mix(q.y - 20, l.y, k) + Math.sin(k * Math.PI) * -30;
    if (m <= 0.02) at(x, y, Math.sin(k * 3) * .08, 1, () => tx(id === 1 ? '$15 for lunch' : 'remind me in 30m', 0, 20, CC.s, '#0B6B4B', { w: 700, a: 'center' }));
    else at(l.x, l.y, Math.exp(-(t - pt - .42) * 2.2) * Math.sin((t - pt - .42) * 8) * .09, mix(.5, 1, m), () => {
      shadow('rgba(4,40,90,.22)', 44, 18); g.fillStyle = '#fff'; rr(-w / 2, -h / 2, w, h, 36); g.fill(); noShadow();
      at(-w / 2 + 82, -14, 0, 1, () => IC[i](t));
      tx(big, -w / 2 + 156, -10, 84, '#08162F', { w: 700, ls: -3 }); tx(small, -w / 2 + 158, 40, 38, '#46546E');
      tx('✓', w / 2 - 58, -26, 50, '#0AA06E', { w: 700, a: 'center' }); tx(tool, -w / 2 + 158, 86, 28, '#0066CC', { w: 600, f: MONO });
    });
  });
}
const REPLY = L(["All done. $15 for lunch is logged,", "and I'll nudge you about the oven in 30m. 🦥"], ["All done. $15 for lunch is logged,", "and I'll nudge you about the", "oven in 30m. 🦥"]);
function reply(t) {
  if (t < RP) return; const k = sg(t, RP, .6, 'back');
  at(L(XC - 420, XC - 540), L(690, 1360), 0, k, () => bubble('whatsapp', 'in', REPLY, L(50, 55), {}));
}
function slothC(t) {
  const q1 = phrase[1] || { x: XC, y: 200, w: 300 }, q2 = phrase[2] || q1, bob = Math.sin(t * 1.5) * 6;
  const rest = L({ x: XC - 560, y: 800 }, { x: XC + 330, y: 660 });
  const p1 = { x: q1.x + q1.w / 2, y: q1.y - 60 }, p2 = { x: q2.x + q2.w / 2, y: q2.y - 60 };
  const h = key(t, [[b(11.6), [rest.x, rest.y]], [PL1, [p1.x, p1.y], 'io'], [PL1 + .5, [LEAF[0].x, LEAF[0].y - 100], 'io'], [PL1 + .62, [LEAF[0].x, LEAF[0].y - 100]], [PL2 + .02, [p2.x, p2.y], 'io'], [PL2 + .5, [LEAF[1].x, LEAF[1].y - 100], 'io'], [PL2 + .8, [LEAF[1].x, LEAF[1].y - 100]], [RP + .5, [rest.x, rest.y], 'io']]);
  if (TALL) { const cx = XC + 20, cy = 470 + bob; return { x: cx, y: cy, ang: 0, hx: cx - 290, hy: cy + 30, hr: -.05, hs: .95, lid: lidAt(t, .34, b(11.7), b(13.5)), look: [.3, t < RP + .4 ? .9 : 0], breath: Math.sin(t * 1.5), headFirst: false, arms: [{ x: h[0], y: h[1], rot: 1.5 }, { x: XC - 230, y: by(XC - 230) + 8, rot: -1.5 }], legs: [{ x: XC + 270, y: by(XC + 270) + 8, rot: -1.3 }, { x: XC + 160, y: by(XC + 160) + 8, rot: -1.5 }], bends: [90, 40, -40, -30] }; }
  const cx = XC - 730, cy = 400 + bob;
  return { x: cx, y: cy, ang: VERT, hx: cx + 6, hy: cy + 320, hr: .06 * Math.sin(t), lid: lidAt(t, .34, b(11.7), b(13.5)), look: [t < RP + .4 ? .9 : 0, t < RP + .4 ? -.3 : 0], breath: Math.sin(t * 1.5), headFirst: false,
    arms: [{ x: h[0], y: h[1], rot: Math.atan2(h[1] - 560, h[0] - cx) }, { x: cx - 120, y: 800 + bob, rot: 1.7 }], legs: [{ x: cx + 64, y: by(cx + 64) + 6, rot: -1.57 }, { x: cx - 64, y: by(cx - 64) + 6, rot: -1.57 }], bends: [-60, 40, 25, -25] };
}
/* one beat each: the same answer in all four apps */
function burst(t) {
  const i = Math.floor((t - b(14)) / BEAT), u = (t - b(14)) / BEAT - i; if (i < 0 || i > 3) return false;
  const k = PL[i], s = SK[k], z = L(82, 72), push = 1 + .05 * E.out(u);
  g.fillStyle = s.bg; g.fillRect(0, 0, W, H);
  g.save(); g.translate(W / 2, H / 2); g.scale(push, push); g.translate(-W / 2, -H / 2);
  const drop = mix(-90, 0, sg(u, 0, .5, 'spring')), ty = L(300, 480) + drop;
  limb([W / 2 + L(150, 90), -160], { x: W / 2, y: ty - 158, rot: 1.62 }, -40, 78, false);
  at(W / 2, ty, Math.sin(u * 9) * .05 * (1 - u), 1, () => { shadow('rgba(0,0,0,.25)', 40, 14); rr(-110, -110, 220, 220, 60); g.fillStyle = '#fff'; g.fill(); noShadow(); mark(k, 0, 0, 138); });
  const lines = L(['$15 for lunch is logged. Oven, 30m. 🦥'], ['$15 for lunch is logged.', 'Oven, 30m. 🦥']), wmax = Math.max(...lines.map((l) => tw(l, z, 600)));
  const flat = k === 'discord' || k === 'slack', x0 = W / 2 - wmax / 2 - (flat ? L(80, 0) : 0), y0 = L(500, 840);
  if (flat) {
    const ax = L(x0 - 20, x0), ay = L(y0 - 8, y0 - 150), tx0 = L(ax + 160, x0); avatar(ax, ay, 124, k === 'discord');
    const ny = L(y0 + 34, y0 - 74), nx = L(tx0, ax + 154), nw = tx('Fuenzer Bot', nx, ny, 44, s.fg, { w: 700 });
    rr(nx + nw + 18, ny - 34, 86, 44, 9); g.fillStyle = k === 'discord' ? '#5865F2' : '#E4E4E4'; g.fill(); tx('APP', nx + nw + 61, ny - 2, 28, k === 'discord' ? '#fff' : '#555', { w: 600, a: 'center' });
    lines.forEach((l, j) => tx(l, tx0, L(y0 + 120, y0 + 60) + j * z * 1.35, z, s.fg));
  } else {
    const h = lines.length * z * 1.35 + 76; g.fillStyle = s.in; rr(x0 - 54, y0 - 20, wmax + 108, h, [10, 44, 44, 44]); g.fill();
    lines.forEach((l, j) => tx(l, x0, y0 + 26 + z * .95 + j * z * 1.35, z, s.fg));
  }
  g.restore();
  const say = V.t5b.split(' '), zz = L(158, 172), ls = -zz * .04, sp = zz * .24, vis = say.slice(0, i + 1), col = k === 'slack' ? '#1D1C1D' : '#fff';
  const rows = L([say], [say.slice(0, 2), say.slice(2)]); let n = 0;
  rows.forEach((ws, ri) => { const full = ws.reduce((q, w) => q + tw(w, zz, 700, SANS, ls), 0) + sp * (ws.length - 1); let x = W / 2 - full / 2;
    ws.forEach((w) => { const ww = tw(w, zz, 700, SANS, ls); if (n < vis.length) at(x + ww / 2, L(975, 1480) + ri * zz * 1.02, 0, n === i ? mix(1.25, 1, sg(u, 0, .4, 'out5')) : 1, () => tx(w, 0, 0, zz, col, { w: 700, a: 'center', ls })); x += ww + sp; n++; }); });
  return true;
}

/* ---------- 5 · it asks first ---------- */
const STOP = b(17), ASK = b(17.85), PRESS = b(19.75), RUN = b(20);
const PLATE = L({ x: XD + 640, y: 500, w: 520, h: 430 }, { x: XD, y: 1340, w: 860, h: 430 });
const slackHead = (x, y, z, who, bot) => { if (bot) avatar(x, y, z * 1.7, false); else { rr(x, y, z * 1.7, z * 1.7, z * .34); g.fillStyle = '#C9D6EA'; g.fill(); } const nx = x + z * 2.15, w = tx(who, nx, y + z * 1.12, z, '#1D1C1D', { w: 700 }); if (bot) { rr(nx + w + 16, y + z * .32, z * 2, z * 1.02, 8); g.fillStyle = '#E4E4E4'; g.fill(); tx('APP', nx + w + 16 + z, y + z * 1.07, z * .68, '#555', { w: 600, a: 'center' }); } };
function askMsg(t) {
  const k = sg(t, b(15) + .02, .55, 'back'), out = sg(t, b(16.35), .4, 'in'); if (t < b(15) || out >= 1) return; const z = L(46, 50), x = L(XD - 440, XD - 530), y = L(110, 840), w = L(850, 1060);
  const lines = L(['create a GitHub issue:', 'login button broken on mobile'], ['create a GitHub issue:', 'login button broken on mobile']);
  al(1 - out, () => at(x + 60, y - out * 120, 0, k, () => { g.translate(-60, 0); shadow('rgba(2,11,31,.4)', 50, 20); g.fillStyle = '#fff'; rr(0, 0, w, z * 5.1, 30); g.fill(); noShadow(); slackHead(40, 34, z * .86, 'You'); let n = Math.floor(cl((t - b(15) - .3) / 1) * lines.join('').length); lines.forEach((l, i) => { tx(l.slice(0, Math.max(0, n)), 40 + z * 1.85, 34 + z * 2.35 + i * z * 1.32, z, '#1D1C1D', { w: 500 }); n -= l.length; }); }));
}
function plate(t) {
  if (t < b(14.5)) return; const { x, y, w, h } = PLATE, hit = t - RUN, sw = Math.sin(t * 1.2) * .012 + (hit > 0 ? Math.exp(-hit * 2.4) * Math.sin(hit * 10) * .13 : 0);
  const dim = L(0, sg(t, ASK, .4) * (1 - sg(t, PRESS + .1, .3))), done = sg(t, RUN, .5, 'spring');
  al(1 - dim * .9, () => at(x, by(x), sw, 1, () => {
    const top = y - h / 2 - by(x); g.strokeStyle = C.ink; g.lineWidth = 16; for (const q of [-1, 1]) { g.beginPath(); g.moveTo(q * 60, 0); g.lineTo(q * w * .36, top); g.stroke(); } g.strokeStyle = '#5FA9E8'; g.lineWidth = 7; for (const q of [-1, 1]) { g.beginPath(); g.moveTo(q * 60, 0); g.lineTo(q * w * .36, top); g.stroke(); }
    g.translate(0, top); if (hit > 0) { g.translate(0, h / 2); const s = 1 + Math.exp(-hit * 5) * .1; g.scale(s, s); g.translate(0, -h / 2); }
    shadow('rgba(2,11,31,.5)', 60, 24); g.fillStyle = '#0D1117'; rr(-w / 2, 0, w, h, 34); g.fill(); noShadow(); g.strokeStyle = '#30363D'; g.lineWidth = 3; g.stroke();
    tx('GitHub', -w / 2 + 40, 72, 44, '#E6EDF3', { w: 700 }); tx('Issues', w / 2 - 40, 72, 36, '#8B949E', { a: 'right' });
    g.fillStyle = '#30363D'; g.fillRect(-w / 2, 104, w, 3);
    if (hit <= 0) { [0, 1, 2].forEach((i) => { g.fillStyle = '#1B222B'; rr(-w / 2 + 40, 142 + i * 88, w - 80 - i * 50, 60, 14); g.fill(); }); }
    else { al(done, () => { g.fillStyle = '#12261E'; rr(-w / 2 + 28, 136, w - 56, L(196, 180), 20); g.fill(); g.strokeStyle = '#3FB950'; g.lineWidth = 6; g.beginPath(); g.arc(-w / 2 + 78, 186, 20, 0, 7); g.stroke(); g.beginPath(); g.arc(-w / 2 + 78, 186, 5, 0, 7); g.fillStyle = '#3FB950'; g.fill();
      const ls = L(['login button', 'broken on mobile'], ['login button broken', 'on mobile']); ls.forEach((l, i) => tx(l, -w / 2 + 116, 202 + i * 56, L(44, 52), '#E6EDF3', { w: 700 })); tx('Open', -w / 2 + 116, L(308, 306), 32, '#3FB950', { w: 600 }); });
      al(done * .6, () => { g.fillStyle = '#1B222B'; rr(-w / 2 + 40, L(358, 346), w - 130, 40, 12); g.fill(); }); }
  }));
  if (hit > 0 && hit < .9) for (const d of [0, .12]) { const u = cl((hit - d) / .7); if (u > 0) { const p = contact; g.beginPath(); g.arc(p[0], p[1], 30 + 560 * E.out(u), 0, 7); g.strokeStyle = `rgba(46,230,230,${(1 - u) * .9})`; g.lineWidth = 16 * (1 - u); g.stroke(); } }
}
const contact = L([PLATE.x - PLATE.w / 2 - 34, PLATE.y + 20], [PLATE.x + 60, PLATE.y - PLATE.h / 2 - 34]);
const AC = L({ x: XD - 330, y: 96, w: 860, z: 41 }, { x: XD - 545, y: 860, w: 1090, z: 49 });
function approval(t) {
  if (t < ASK || t > RUN + .4) return; const k = sg(t, ASK, .75, 'spring'), out = sg(t, PRESS + .16, .4, 'in'), { x, y, w, z } = AC, lh = z * 1.42, h = z * 13.2;
  const sw = Math.exp(-(t - ASK) * 2) * Math.sin((t - ASK) * 7) * .05;
  at(x + L(90, 700), y - (1 - k) * 1100 - out * L(1500, 2600), sw + out * .25, 1, () => {
    g.translate(-L(90, 700), 0); shadow('rgba(2,11,31,.55)', 80, 34); g.fillStyle = '#fff'; rr(0, 0, w, h, 34); g.fill(); noShadow();
    const px = 48; let yy = 40; slackHead(px, yy, z * .9, 'Fuenzer Bot', true); yy += z * 3.0;
    tx('🛡️ Confirm this action', px, yy, z * 1.18, '#1D1C1D', { w: 700 }); yy += lh * 1.12;
    tx('GitHub: Create an issue', px, yy, z, '#1D1C1D'); yy += lh;
    rich([['Action: ', 700], ['POST github.issue.create', 'mono', '#0066CC']], px, yy, z, '#1D1C1D'); yy += lh;
    rich([['title: ', 700], ['login button broken on mobile']], px, yy, z, '#1D1C1D'); yy += lh * 1.05;
    tx('Run it? This request expires in 5 minutes.', px, yy, z * .86, '#5E5D60'); yy += z * .75;
    const pr = sg(t, PRESS, .1) * (1 - sg(t, PRESS + .1, .15)), bh = z * 2.1, b1 = z * 4.6, b2 = z * 5.7;
    at(px + b1 / 2, yy + bh / 2, 0, 1 - pr * .1, () => { rr(-b1 / 2, -bh / 2, b1, bh, 16); g.fillStyle = t > PRESS ? '#04593F' : '#007A5A'; g.fill(); tx('✅ Run', 0, z * .36, z, '#fff', { w: 700, a: 'center' }); });
    rr(px + b1 + 24, yy, b2, bh, 16); g.strokeStyle = '#BBB'; g.lineWidth = 3; g.stroke(); tx('❌ Cancel', px + b1 + 24 + b2 / 2, yy + bh / 2 + z * .36, z, '#1D1C1D', { w: 700, a: 'center' });
    // your finger
    const f = sg(t, b(19.1), .9, 'io'); if (f > 0) { const fx = mix(w * .9, px + b1 / 2 + 40, f), fy = mix(h + 300, yy + bh / 2 + 14, f), R = 44 - pr * 12; g.beginPath(); g.arc(fx, fy, R, 0, 7); g.fillStyle = 'rgba(30,144,255,.38)'; g.fill(); g.lineWidth = 6; g.strokeStyle = '#1E90FF'; g.stroke(); if (t > PRESS) { const u = cl((t - PRESS) / .4); g.beginPath(); g.arc(fx, fy, R + 90 * u, 0, 7); g.strokeStyle = `rgba(30,144,255,${1 - u})`; g.stroke(); } }
  });
}
function slothD(t) {
  const bob = t > b(16) && t < ASK ? 0 : Math.sin(t * 1.5) * 6, tremble = t > STOP && t < STOP + .9 ? Math.sin(t * 46) * 2.2 * (1 - (t - STOP) / .9) : 0;
  const near = L([contact[0] - 74, contact[1]], [contact[0], contact[1] - 74]), rest = L([XD - 440, 560], [XD + 330, 660]), hold = L([AC.x - 44, AC.y + 96], [AC.x + 700, AC.y - 46]);
  const h = key(t, [[b(15.35), rest], [STOP, near, 'sine'], [ASK - .02, near], [ASK + .55, hold, 'io'], [PRESS + .1, hold], [RUN, contact, 'in'], [RUN + .25, contact], [RUN + 1.0, L([near[0] - 60, near[1] + 30], [near[0], near[1] - 60]), 'io']]);
  const stare = sg(t, STOP + .62, .3, 'io') * (1 - sg(t, PRESS + .05, .2)), lid = Math.max(lidAt(t, mix(.34, -.12, stare), STOP + 1.28, b(18.5), b(19.3)), 0);
  const look = [mix(L(.95, .1), 0, stare), mix(L(-.1, .95), 0, stare)], happy = sg(t, RUN, .3);
  if (TALL) { const cx = XD + 20, cy = 470 + bob; return { x: cx, y: cy, ang: 0, hx: cx - 290, hy: cy + 30 + stare * 10, hr: mix(-.12, .08, stare) - happy * .1, hs: .95 + stare * .04, lid, look, smile: 1 + happy * .5, breath: Math.sin(t * 1.5), headFirst: false, arms: [{ x: h[0] + tremble, y: h[1], rot: 1.5, curl: mix(1, .5, stare) }, { x: XD - 230, y: by(XD - 230) + 8, rot: -1.5 }], legs: [{ x: XD + 270, y: by(XD + 270) + 8, rot: -1.3 }, { x: XD + 160, y: by(XD + 160) + 8, rot: -1.5 }], bends: [60, 40, -40, -30] }; }
  const cx = XD - 730, cy = 400 + bob;
  return { x: cx, y: cy, ang: VERT, hx: cx + 6, hy: cy + 320, hr: mix(-.1, .1, stare) - happy * .1, hs: 1 + stare * .04, lid, look, smile: 1 + happy * .5, breath: Math.sin(t * 1.5), headFirst: true,
    arms: [{ x: h[0] + tremble, y: h[1], rot: Math.atan2(h[1] - 600, h[0] - cx - 300), curl: .8 }, { x: cx - 120, y: 800 + bob, rot: 1.7 }], legs: [{ x: cx + 64, y: by(cx + 64) + 6, rot: -1.57 }, { x: cx - 64, y: by(cx - 64) + 6, rot: -1.57 }], bends: [30, 40, 25, -25] };
}

/* ---------- sky: one day along the branch ---------- */
const SKY = [[-2000, '#020B1F', '#07245C'], [900, '#020B1F', '#0A2E70'], [2300, '#5FA8E8', '#FFC9A6'], [XB, '#CFE6FF', '#FFE1CC'], [XB + 1700, '#D4EAFF', '#F4F8FF'], [XC, '#CDE7FF', '#F2F8FF'], [XC + 1500, '#8CC4F5', '#E3F1FF'], [XD - 1500, '#0A3F92', '#12A0C4'], [XD, '#062463', '#0E77B4'], [XD + 1600, '#041A48', '#0A4C8C']];
function sky(t, cam) {
  let x = cam[0], i = 1; while (i < SKY.length - 1 && SKY[i][0] < x) i++; const [a, z] = [SKY[i - 1], SKY[i]], k = cl((x - a[0]) / (z[0] - a[0])), fin = sg(t, b(20.92), .55, 'sine');
  const gr = g.createLinearGradient(0, 0, 0, H), top = mixc(a[1], z[1], k), bot = mixc(a[2], z[2], k); gr.addColorStop(0, top); gr.addColorStop(1, bot); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  // sun over the morning
  const sun = 1 - cl(Math.abs(x - XB) / 2600); if (sun > 0) { const sx = W * .5 + (XB + L(-380, 0) - cam[0]) * .35, sy = L(640, 1050) - sun * L(160, 250); al(sun, () => { g.beginPath(); g.arc(sx, sy, L(420, 480), 0, 7); g.fillStyle = 'rgba(255,214,184,.85)'; g.fill(); g.beginPath(); g.arc(sx, sy, L(300, 350), 0, 7); g.fillStyle = 'rgba(255,190,146,.8)'; g.fill(); }); }
  // the site's dot grid, drifting slower than the branch
  const dark = x < 1500 || x > XC + 2200, gap = 64, ox = -(cam[0] * .25) % gap, oy = -(cam[1] * .25) % gap; g.fillStyle = dark ? 'rgba(130,180,255,.16)' : 'rgba(0,70,160,.10)'; for (let gx = ox - gap; gx < W + gap; gx += gap) for (let gy = oy - gap; gy < H + gap; gy += gap) g.fillRect(gx, gy, 4, 4);
  if (fin > 0) al(fin, () => { g.fillStyle = C.logoNavy; g.fillRect(0, 0, W, H); });
}
/* big soft leaves close to the lens: depth, and the whip between places */
const NEAR = Array.from({ length: 26 }, (_, i) => ({ x: -1500 + i * 640 + rnd() * 200, top: i % 2 === 0, s: 3.2 + rnd() * 2, r: rnd() }));
function foreground(t, cam) {
  const c2 = key(t + .04, CAM), sp = cl((Math.abs(c2[0] - cam[0]) - 12) / 50); if (sp <= 0 || (t > b(15) && t < b(20.9))) return;
  g.save(); g.globalAlpha = sp; g.filter = 'blur(9px)';
  for (const n of NEAR) { const sx = W / 2 + (n.x - cam[0]) * cam[2] * 1.7; if (sx < -700 || sx > W + 700) continue; const mid = cl(1 - Math.abs(sx - W / 2) / (W * .62)); if (t < b(4) + .8 || t > b(20.9)) continue;
    const y = n.top ? -70 - mid * 260 : H + 80 + mid * 300; at(sx, y, (n.top ? .9 : -2.1) + n.r * .6 + Math.sin(t + n.x) * .03, n.s * L(1, .9), () => { g.fillStyle = 'rgba(3,38,96,.8)'; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(28, -14, 74, -14, 96, 0); g.bezierCurveTo(74, 34, 22, 34, 0, 0); g.fill(); }); }
  g.restore();
}

/* the flight home: real commands from src/commands/catalog.js, tilted like the project banner */
const CMDS = ['/balance', '/weather', '/translate', '/summarize', '/book', '/remind', '/chart', '/prayer', '/paper', '/lang', '/record', '/download', '/integrations', '/history', '/short', '/ping'];
const FLY = Array.from({ length: 46 }, (_, i) => ({ c: CMDS[i % CMDS.length], x: 900 + i * 222 + rnd() * 90, y: [-420, 1010, -720, 1330, 1650, -1020][i % 6] + rnd() * 160, r: (rnd() - .5) * .55, s: 96 + rnd() * 74 }));
function fly(t) { const a = sg(t, b(20.95), .35) * (1 - sg(t, b(22.05), .45)); if (a <= 0) return; al(a, () => FLY.forEach((q, i) => at(q.x, q.y, q.r, 1, () => tx(q.c, 0, 0, q.s, i % 3 ? '#EDF0FF' : C.cyan, { w: 700, a: 'center', ls: -3 })))); }

/* ---------- end card ---------- */
function endCard(t) {
  const a = b(22.35); if (t < a) return; const x = L(1075, W / 2), al_ = L('left', 'center'), k = sg(t, a, .7, 'back');
  const s = L(210, 250), lx = L(x, W / 2 - s / 2), ly = L(196, 1000);
  at(lx + s / 2, ly + s / 2, 0, k, () => { g.save(); rr(-s / 2, -s / 2, s, s, s * .22); g.clip(); g.drawImage(logo, -s / 2, -s / 2, s, s); g.restore(); rr(-s / 2, -s / 2, s, s, s * .22); g.strokeStyle = 'rgba(120,180,255,.35)'; g.lineWidth = 3; g.stroke(); });
  title(t, ['Fuenzer Bot'], x, L(545, 1410), L(144, 166), '#fff', { from: a + .18, a: al_ });
  title(t, [V.t7], x, L(624, 1496), L(48, 58), '#9FC4EE', { from: a + .5, a: al_, w: 500, step: .05 });
  al(sg(t, b(23), .5), () => {
    const cmd = 'npx fuenzer-bot', z = L(42, 48), n = Math.floor(cl((t - b(23)) / .8) * cmd.length), w = tw('$ ' + cmd, z, 600, MONO) + 84, bx = L(x, W / 2 - w / 2), y = L(672, 1548), h = L(88, 100);
    rr(bx, y, w, h, 20); g.fillStyle = '#0D1B36'; g.fill(); g.strokeStyle = '#2B4A7A'; g.lineWidth = 2; g.stroke(); const q = tx('$ ', bx + 40, y + h * .65, z, C.cyan, { w: 600, f: MONO }); const m = tx(cmd.slice(0, n), bx + 40 + q, y + h * .65, z, '#fff', { w: 600, f: MONO }); if (Math.floor(t * 2.08) % 2 === 0) { g.fillStyle = C.cyan; g.fillRect(bx + 44 + q + m, y + h * .28, 4, h * .46); }
  });
  const u = (s_, y, from, c, z) => al(sg(t, from, .5), () => tx(s_, x, y + (1 - sg(t, from, .6)) * 24, z, c, { w: 600, a: al_, ls: -.5 }));
  u('bot.fuenzer.web.id', L(838, 1722), b(23.5), C.cyan, L(48, 56)); u('github.com/Yogs4R/fuenzer-bot', L(900, 1790), b(23.75), '#EDF0FF', L(42, 48));
}

/* the question from the first shot, now with someone to ask */
function answered(t) {
  const z = L(44, 40), q = b(23.85), a = b(24.5), x = L(150, 150), y = L(800, 64); if (t < q) return;
  const w = L(640, W - 300), ask = 'you there??', aw = tw(ask, z) + z * 1.55;
  at(x + w, y, 0, sg(t, q, .5, 'back'), () => { g.translate(-aw, 0); bubble('whatsapp', 'out', [ask], z); });
  if (t > a) at(x, y + L(84, 98), 0, sg(t, a, .5, 'back'), () => bubble('whatsapp', 'in', ['still here 🦥'], z));
}

/* ---------- frame ---------- */
function frame(t) {
  g = main; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; makeSprites();
  if (t >= b(14) && t < b(15) && burst(t)) return;
  const cam = key(t, CAM), hit = t > RUN ? Math.exp(-(t - RUN) * 9) * Math.sin((t - RUN) * 60) * 9 : 0, fz = t > FREEZE ? Math.exp(-(t - FREEZE) * 8) * Math.sin((t - FREEZE) * 55) * 14 : 0;
  sky(t, cam);
  const rush = t < b(2) + .5;
  g.save(); g.translate(W / 2, H / 2 + hit + fz); g.scale(cam[2], cam[2]); g.rotate(cam[3]); g.translate(-cam[0], -cam[1]);
  const hw = (W / 2) / cam[2] + 200, x0 = cam[0] - hw, x1 = cam[0] + hw, near = (x, r = 1500) => Math.abs(cam[0] - x) < hw + r;
  if (t < b(5)) { drops(t, false); drops(t, true); }
  g.restore();
  if (rush) hookTitle(t);
  g.save(); g.translate(W / 2, H / 2 + hit + fz); g.scale(cam[2], cam[2]); g.rotate(cam[3]); g.translate(-cam[0], -cam[1]);
  if (cam[1] - H / 2 / cam[2] < 200) branch(t, Math.floor(x0 / 40) * 40, x1);
  const flight = t > b(20.9); fly(t);
  if (near(0)) { for (let i = 0; i < 4; i++) token(t, i); heroBubble(t); sloth(slothA(t)); }
  if (near(XB) && t > 10 && !(flight && t > b(22.4))) { sloth({ ...slothB(t) }); clock(t); pile(t); briefing(t); if (t > b(9)) limbOver(slothB(t)); }
  if (near(XC) && t > 18 && !(flight && t > b(22.4))) { said(t); leaves(t); reply(t); sloth(slothC(t)); }
  if (near(XD) && t > b(14)) { plate(t); askMsg(t); if (L(true, false)) sloth(slothD(t)); approval(t); if (TALL || t > ASK + .3) { const s = slothD(t); TALL ? sloth(s) : limbOver(s); } }
  g.restore();
  foreground(t, cam); titles(t); endCard(t); answered(t);
}
/* redraw just the near arm, so a paw can hold something in front of the body */
function limbOver(s) { const ca = Math.cos(s.ang), sa = Math.sin(s.ang); limb([s.x + -165 * ca + 5 * sa, s.y + -165 * sa - 5 * ca], s.arms[0], (s.bends || [40])[0], 64, false); }
function hookTitle(t) {
  const lines = L([V.t1.split(' '), V.t1b.split(' ')], [V.t1.split(' ').slice(0, 2), V.t1.split(' ').slice(2).concat(V.t1b.split(' ')[0]), V.t1b.split(' ').slice(1)]), size = L(206, 204), ls = -size * .045; let n = 0;
  const ys = L([330, 900], [1010, 1220, 1430]), o = sg(t, FREEZE + .05, .42, 'in'), when = [0, 0, b(.5), b(1), b(1) + BEAT];
  lines.forEach((ws, li) => { const sp = size * .24, full = ws.reduce((q, w) => q + tw(w, size, 700, SANS, ls), 0) + sp * (ws.length - 1); let x = W / 2 - full / 2;
    ws.forEach((w) => { const ww = tw(w, size, 700, SANS, ls), st = when[n++], k = st === 0 ? 1 : sg(t, st, .2, 'out'), jit = Math.sin(t * 38 + n) * 2.4 * cl(t / 3.8) * (t < FREEZE ? 1 : 0); if (t >= st) al(k * (1 - o), () => at(x + ww / 2, ys[li] + jit + o * 260, 0, mix(1.5, 1, k), () => { shadow('rgba(2,11,31,.9)', 50, 0); tx(w, 0, 0, size, '#fff', { w: 700, a: 'center', ls }); noShadow(); })); x += ww + sp; }); });
}
function titles(t) {
  const sp = (s) => s.split('|');
  title(t, sp(V.t2), L(1010, W / 2), L(500, 1590), L(158, 186), '#fff', { from: b(2.9), to: b(3.9), a: L('left', 'center'), step: .13 });
  title(t, L([sp(V.t3).join(' ')], sp(V.t3)), W / 2, L(1000, 1420), L(130, 154), '#fff', { from: b(5.5), to: b(6.75), a: 'center', step: .16 });
  title(t, [V.t4], L(110, W / 2), L(985, 1660), L(124, 128), '#08224F', { from: b(7.7), to: b(8.75), a: L('left', 'center') });
  title(t, [V.t4b], L(110, W / 2), L(1010, 1780), L(104, 102), '#08224F', { from: b(9.15), to: b(10.7), a: L('left', 'center') });
  title(t, [V.t5], L(1090, W / 2), L(860, 290), L(230, 200), '#08224F', { from: b(11.15), to: L(b(11.95), b(13.9)), a: 'center' });
  title(t, [V.t6], L(640, W / 2), L(925, 236), L(150, 150), '#fff', { from: b(18.1), to: b(19.7), a: L('left', 'center'), step: .12 });
  title(t, [V.t6b], L(646, W / 2), L(1000, 322), L(50, 53), '#BFE3FF', { from: b(18.4), to: b(19.7), a: L('left', 'center'), w: 500, step: .04, gap: 1.2 });
}

/* ---------- timeline and sound ---------- */
const tl = gsap.timeline({ paused: true });
[['rush', 0], ['sloth', 2], ['four-chats', 4], ['briefing', 7], ['just-talk', 11], ['same-answer', 14], ['request', 15], ['asks-first', 17], ['run', 20], ['end', 22]].forEach(([n, q]) => tl.addLabel('scene:' + n, b(q)));
tl.to({}, { duration: END }, 0);
const S = OM.sfx;
// rush: notifications, thicker and thicker, then nothing
for (let i = 0, t = .12; t < FREEZE - .2; i++) { S(i % 3 ? 'pop' : 'tick', t, { gain: .32 + t * .06, pan: ((i * 37) % 100) / 60 - .83, note: 1 + ((i * 3) % 7) }); t += .3 - t * .05; }
S('reverse', FREEZE, { dur: 1.1, gain: .7 }); S('thud', FREEZE, { gain: 1 });
S('slide', b(2.75) + .3, { dur: .9, gain: .35 }); S('boing', b(3.45), { gain: .45 });
S('whoosh', b(4) + .7, { gain: .55 }); grab.forEach((q, i) => S('thud', q, { gain: .75, pan: -.6 + i * .4 }));
S('whoosh', b(7) + .4, { gain: .7 }); NOISE.forEach((n, i) => { if (i % 3 === 0) S('pop', n.at + .62, { gain: .3, note: 1 + (i % 6), pan: -.4 }); });
S('reverse', b(9), { dur: .7, gain: .5 }); S('chime', b(9), { gain: .7 });
S('whoosh', b(11) + .1, { gain: .7 }); S('type', TK, { dur: 1.15, gain: .5 });
S('pop', PL1, { gain: .7, note: 3 }); S('paper', PL1 + .5, { gain: .6, pan: -.3 }); S('pop', PL2, { gain: .7, note: 5 }); S('paper', PL2 + .5, { gain: .6, pan: .3 }); S('ding', RP, { gain: .5, note: 5 });
for (let i = 0; i < 4; i++) S('hit', b(14) + i * BEAT, { gain: .7 });
S('pop', b(15) + .1, { gain: .7, note: 2 }); S('type', b(15) + .3, { dur: 1, gain: .45 }); S('riser', STOP, { dur: 1.7, gain: .6 }); S('click', STOP, { gain: .5 }); S('whip', STOP + .6, { gain: .4 }); S('boing', STOP + 1.28, { gain: .35 });
S('paper', ASK + .22, { gain: .8 }); S('click', PRESS, { gain: 1 }); S('whip', PRESS + .3, { gain: .5 }); S('impact', RUN, { gain: .8 }); S('sparkle', RUN + .3, { gain: .5 });
S('whoosh', b(21.4), { gain: .8, dur: 1.2 }); S('chime', b(22.35) + .1, { gain: .6 }); S('type', b(23), { dur: .8, gain: .4 }); S('tick', b(23.5), { gain: .5 }); S('tick', b(23.75), { gain: .5 }); S('pop', b(23.95), { gain: .6, note: 2 }); S('ding', b(24.5), { gain: .6, note: 5 });
for (let i = 0; i < 4; i++) { S('pop', b(6) + i * BEAT * .5, { gain: .5, note: 1 + i, pan: -.6 + i * .4 }); S('tick', b(6) + i * BEAT * .5 + BEAT, { gain: .6, pan: -.6 + i * .4 }); }

window.__timelines = window.__timelines || {}; window.__timelines.film = tl;
OM.clock(tl, frame, END);
Promise.all([document.fonts.load('700 40px "Instrument Sans"'), document.fonts.load('500 40px "Instrument Sans"'), document.fonts.load('600 40px "Source Code Pro"'), logo.decode().catch(() => 0)]).then(() => { sprites.ok = false; frame(tl.time()); });

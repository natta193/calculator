'use strict';
// The calculator's case, keys and storage. The calculator itself runs in worker.js.
const $ = id => document.getElementById(id), box = $('pad'), cs = $('case'), lc = $('lcd'), P2 = Math.PI * 2;
const css = c => { c = c >>> 0; return 'rgba(' + (c >> 16 & 255) + ',' + (c >> 8 & 255) + ',' + (c & 255) + ',' + (c >>> 24) / 255 + ')'; };
const say = s => { const t = $('toast'); t.textContent = s; t.style.opacity = 1; clearTimeout(say.t); say.t = setTimeout(() => t.style.opacity = 0, 2200); };

// ---- storage: everything stays in this browser ----
let db = null;
const open = () => new Promise(ok => { try { const r = indexedDB.open('cg100', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => ok(r.result); r.onerror = () => ok(null); } catch (e) { ok(null); } });
const put = (k, v) => { if (!db) return; const t = db.transaction('kv', 'readwrite'); if (v === null) t.objectStore('kv').delete(k); else t.objectStore('kv').put(v, k); t.onabort = () => say('This browser is out of storage space'); };
const readAll = () => new Promise(ok => { const m = new Map(); if (!db) return ok(m); const r = db.transaction('kv').objectStore('kv').openCursor(); r.onsuccess = () => { const c = r.result; if (c) { m.set(c.key, c.value); c.continue(); } else ok(m); }; r.onerror = () => ok(m); });

// ---- the display ----
const files = new Map(), pics = new Map(); let last = null, lastS = '0|';
// the FX-991EX, when it is in front: its case comes from the worker as a drawing with the places of its keys
let ex = false, skin = null;
function dress(d, s) { if (!ex) return; const [n, ks, ty] = s.split('|'), v = n.split(',').map(Number); skin = { d, menu: [v[4], v[5]], keys: ks.split(';').map(q => { const [k, ...p] = q.split(','), [x, y, w, h, r] = p.map(Number); return { k, x, y, w, h, r }; }), typed: Object.fromEntries(ty.split(';').map(q => { const [a, b] = q.split('='); return [a, b.split('+')]; })) }; menuR = skin.menu; size(cs, 0, 0, W, H); size(lc, v[0], v[1], v[2], v[3]); lc.style.borderRadius = v[2] * .012 + 'px'; drawCase(); show(); }
function drawEx() { g = cs.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); if (!skin) { g.fillStyle = '#101112'; g.fillRect(0, 0, W, H); return; } replay(g, skin.d, [], 0); g.setLineDash([]); g.fillStyle = '#0004'; const on = new Set(down.values()); for (const b of skin.keys) if (on.has(b.k)) { g.beginPath(); const q = Math.min(b.r, b.w / 2, b.h / 2), { x, y, w, h } = b; g.moveTo(x + q, y); g.arcTo(x + w, y, x + w, y + h, q); g.arcTo(x + w, y + h, x, y + h, q); g.arcTo(x, y + h, x, y, q); g.arcTo(x, y, x + w, y, q); g.fill(); } }
function picture(name) { const s = files.get(name); if (s === undefined) return null; if (s.startsWith('cap')) { const [a, ...n] = s.split('|'); return { d: a.split(' ').slice(1).map(Number), n }; }
  let p = pics.get(name); if (!p || p.s !== s) { p = { s, i: new Image() }; p.i.onload = show; p.i.src = s; pics.set(name, p); } return p.i.complete && p.i.naturalWidth ? { i: p.i } : null; }
function replay(g, d, names, depth) { let i = 0; const n = d.length, path = () => { const m = d[i++]; g.beginPath(); g.moveTo(d[i], d[i + 1]); for (let k = 2; k < m; k += 2) g.lineTo(d[i + k], d[i + k + 1]); i += m; };
  while (i < n) switch (d[i++]) {
    case 1: g.fillStyle = css(d[i + 4]); g.fillRect(d[i], d[i + 1], d[i + 2], d[i + 3]); i += 5; break;
    case 2: { g.lineWidth = d[i]; g.strokeStyle = css(d[i + 1]); const c = d[i + 2], h = d[i + 3]; i += 4; g.lineJoin = 'round'; g.lineCap = h ? 'butt' : 'round'; g.setLineDash(h === 1 ? [1.2, 2.2] : h === 2 ? [4, 3] : []); path(); if (c) g.closePath(); g.stroke(); break; }
    case 3: g.fillStyle = css(d[i++]); path(); g.fill(); break;
    case 4: { const [x, y, w, h, r, c, s] = d.slice(i, i + 7); i += 7; const q = Math.max(0, Math.min(r, w / 2, h / 2)); g.beginPath(); g.moveTo(x + q, y); g.arcTo(x + w, y, x + w, y + h, q); g.arcTo(x + w, y + h, x, y + h, q); g.arcTo(x, y + h, x, y, q); g.arcTo(x, y, x + w, y, q); g.closePath(); if (s > 0) { g.setLineDash([]); g.lineWidth = s; g.strokeStyle = css(c); g.stroke(); } else { g.fillStyle = css(c); g.fill(); } break; }
    case 5: g.save(); g.beginPath(); g.rect(d[i], d[i + 1], d[i + 2], d[i + 3]); g.clip(); i += 4; break;
    case 6: g.restore(); break;
    case 7: { const p = depth < 2 ? picture(names[d[i]]) : null, x = d[i + 1], y = d[i + 2], w = d[i + 3], h = d[i + 4], a = Math.max(0, Math.min(1, d[i + 5])); i += 6; if (!p) break; const t = document.createElement('canvas'); t.width = 768; t.height = 432; const q = t.getContext('2d'); if (p.i) q.drawImage(p.i, 0, 0, 768, 432); else { q.scale(2, 2); replay(q, p.d, p.n, depth + 1); } g.save(); g.globalAlpha = a; g.drawImage(t, 0, 48, 768, 384, x, y, w, h); g.restore(); break; }
    case 8: { const w = d[i], h = d[i + 1], x = d[i + 2], y = d[i + 3], W = d[i + 4], H = d[i + 5]; i += 6; const t = document.createElement('canvas'); t.width = w; t.height = h; const q = t.getContext('2d'), m = q.createImageData(w, h); for (let k = 0; k < w * h; k++) { const c = d[i + k]; m.data[4 * k] = c >> 16 & 255; m.data[4 * k + 1] = c >> 8 & 255; m.data[4 * k + 2] = c & 255; m.data[4 * k + 3] = c >>> 24; } i += w * h; q.putImageData(m, 0, 0); g.drawImage(t, x, y, W, H); break; }
    default: return; } }
const capture = name => { const p = picture(name), t = document.createElement('canvas'); t.width = 384; t.height = 216; const g = t.getContext('2d'); if (p && p.i) g.drawImage(p.i, 0, 0, 384, 216); else if (p) replay(g, p.d, p.n, 0); return t; };
function show() { const g = lc.getContext('2d'); if (ex) { g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#DCE8E0'; g.fillRect(0, 0, lc.width, lc.height); if (!last || !skin) return; g.setTransform(lc.width / 211.2, 0, 0, lc.height / 85.1, 0, 0); g.save(); replay(g, last, [], 0); g.restore(); return; } g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#fff'; g.fillRect(0, 0, lc.width, lc.height); if (!last) return; g.setTransform(lc.width / 384, 0, 0, lc.height / 216, 0, 0); g.save(); const names = lastS.split('|'); replay(g, last, names.slice(1), 0); g.restore();
  if (busy) { g.setTransform(lc.width / 384, 0, 0, lc.height / 216, 0, 0); g.fillStyle = '#000'; g.fillRect(354, 2, 26, 20); g.fillStyle = '#F25A00'; g.fillRect(358, 5, 18, 14); g.fillStyle = '#fff'; for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(362 + 5 * i, 12, 1.4, 0, P2); g.fill(); } }
  if (names[0] !== border) { border = names[0]; drawCase(); } }

// ---- the case: key positions measured on the real keypad ----
const B = []; { const c6 = [362, 427, 491.5, 556, 620.5, 685], c5 = [367.5, 445.5, 523.5, 601.5, 679.5], a = (k, x, y, s, r = 19.5) => B.push({ k, x, y, r, s, big: r > 22 });
  a('ON', c6[0], 455, 0); a('HOME', c6[1], 455, 0); a('TABL', c6[2], 455, 0); a('UP', c6[3], 455, 0); a('TABR', c6[4], 455, 0); a('PGUP', c6[5], 457, 0, 21); a('PGDN', c6[5], 508, 0, 21);
  a('SETTINGS', c6[0], 509.5, 0); a('BACK', c6[1], 509.5, 0); a('LEFT', c6[2], 509.5, 0); a('OK', c6[3], 509.5, 0, 21); a('RIGHT', c6[4], 509.5, 0); a('DOWN', c6[3], 564, 0);
  a('SHIFT', c6[0], 575, 2); a('ALPHA', c6[1], 575, 3); a('VARIABLE', c6[2], 575, 1); a('CATALOG', c6[4], 575, 1); a('TOOLS', c6[5], 575, 1);
  ['XT', 'FRAC', 'SQRT', 'POW', 'SQ', 'EXP'].forEach((q, i) => a(q, c6[i], 629, 1)); ['COMMA', 'SIN', 'COS', 'TAN', 'LP', 'RP'].forEach((q, i) => a(q, c6[i], 683, 1));
  [['N7', 'N8', 'N9', 'DEL', 'AC'], ['N4', 'N5', 'N6', 'MUL', 'DIV'], ['N1', 'N2', 'N3', 'ADD', 'SUB'], ['N0', 'DOT', 'SCI', 'FORMAT', 'EXE']].forEach((l, r) => l.forEach((q, i) => a(q, c5[i], 743 + 65 * r, 1, 25))); }
const by = Object.fromEntries(B.map(b => [b.k, b])), AL = { XT: 'A', FRAC: 'B', SQRT: 'C', POW: 'D', SQ: 'E', EXP: 'F', COMMA: 'G', SIN: 'H', COS: 'I', TAN: 'J', LP: 'K', RP: 'L', N7: 'M', N8: 'N', N9: 'O', N4: 'P', N5: 'Q', N6: 'R', MUL: 'S', DIV: 'T', N1: 'U', N2: 'V', N3: 'W', ADD: 'X', SUB: 'Y', N0: 'Z', DOT: '␣', SCI: '”', FORMAT: 'Ans' };
const SH = { XT: '→', SQ: 'log', EXP: 'ln', COMMA: ':', SIN: 'sin⁻¹', COS: 'cos⁻¹', TAN: 'tan⁻¹', LP: '=', N7: 'π', N8: '∠', N9: 'i', DEL: 'INS', N4: '[', N5: ']', N1: 'r', N2: 'θ', ADD: '° ’ ”', SUB: '(−)', EXE: '≈' };
const GREEN = '#4DBE9A', ORANGE = '#E8862E'; let W = 0, H = 0, dpr = 1, k = 1, L = {}, border = '0', menuR = [0, 0], g = null; const down = new Map();
const size = (c, x, y, w, h) => { c.style.left = x + 'px'; c.style.top = y + 'px'; c.style.width = w + 'px'; c.style.height = h + 'px'; c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); };
function place() { dpr = window.devicePixelRatio || 1; const r = box.getBoundingClientRect(); W = r.width; H = r.height; if (W <= 0 || H <= 0) return; if (ex) { drawCase(); post('size', '' + W, '' + H); return; } lc.style.borderRadius = ''; let want;
  if (W > H * 1.15) { const lw = Math.min(W * .56, (H - 60) * 384 / 216), lh = lw * 216 / 384; L = { x: 20, y: (H - lh) / 2, w: lw - 20, h: (lw - 20) * 216 / 384 }; want = [L.x + L.w + 16, 4, W - 6, H - 4]; }
  else { const cw = Math.min(W, H / 1.62), x0 = (W - cw) / 2, lw = cw * .955; L = { x: x0 + (cw - lw) / 2, y: cw * .075, w: lw, h: lw * 216 / 384 }; want = [x0, L.y + L.h + cw * .035, x0 + cw, H - cw * .01]; }
  const sx = (want[2] - want[0]) / 393, sy = (want[3] - want[1]) / 548; k = Math.min(sx, sy); const ky = Math.min(sy, k * 1.3), kx = Math.min(sx, k * 1.25), ox = (want[0] + want[2]) / 2 - 523.5 * kx, oy = (want[1] + want[3]) / 2 - 694 * ky;
  for (const b of B) { b.cx = ox + b.x * kx; b.cy = oy + b.y * ky; b.rr = b.r * k; }
  size(cs, 0, 0, W, H); size(lc, L.x, L.y, L.w, L.h); drawCase(); show(); }
const COND = .86; // every device draws the same narrow lettering from its own sans-serif
function text(s, x, y, z, c, o = {}) { g.save(); g.translate(x, y); if (!o.serif) g.scale(COND, 1); g.font = (o.serif ? 'italic ' : o.bold ? '700 ' : '400 ') + z + 'px ' + (o.serif ? 'Georgia, "Times New Roman", serif' : 'Roboto, "Helvetica Neue", Helvetica, Arial, sans-serif'); g.fillStyle = c; g.textAlign = o.al || 'center'; g.textBaseline = 'alphabetic'; g.fillText(s, 0, 0); g.restore(); }
const st = (w, c) => { g.lineWidth = w * k; g.strokeStyle = c; g.lineCap = g.lineJoin = 'round'; }, disc = (x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, P2); g.fill(); };
const poly = (x, y, q, fill) => { g.beginPath(); g.moveTo(x + q[0] * k, y + q[1] * k); for (let i = 2; i < q.length; i += 2) g.lineTo(x + q[i] * k, y + q[i + 1] * k); if (fill) { g.fillStyle = fill; g.fill(); } else g.stroke(); };
const sq = (x, y, w, c, fill) => { if (fill) { g.fillStyle = c; g.fillRect(x - w * k / 2, y - w * k / 2, w * k, w * k); } else { st(1.3, c); g.strokeRect(x - w * k / 2, y - w * k / 2, w * k, w * k); } };
const arc = (x, y, rx, ry, a, s) => { g.beginPath(); g.ellipse(x, y, rx, ry, 0, a * Math.PI / 180, (a + s) * Math.PI / 180); g.stroke(); }, rr = (x, y, w, h, r, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.fill(); };
function drawCase() { if (ex) { drawEx(); return; } g = cs.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.fillStyle = '#262728'; g.fillRect(0, 0, W, H); const pd = L.w * .022, up = W <= H * 1.15; g.fillStyle = '#000'; if (up) g.fillRect(0, 0, W, L.y + L.h + pd * 1.2); else g.fillRect(0, 0, L.x + L.w + pd, H);
  const h = L.w * .034, y = L.y - pd, x = L.x + pd; text('fx-CG100', L.x + L.w - pd, y, h, '#B9BCBE', { bold: 1, al: 'right' }); g.fillStyle = '#B9BCBE'; for (let i = 0; i < 3; i++) g.fillRect(x, y - h * (.12 + .28 * i), h, h * .1); text('MENU', x + h * 1.35, y, h, '#B9BCBE', { bold: 1, al: 'left' }); menuR = [x + L.w * .3, L.y];
  if (+border) { const e = L.w / 384 * 6; g.fillStyle = css(+border); g.fillRect(L.x - e, L.y, L.w + 2 * e, L.h + e); }
  const { PGUP: a, PGDN: z, UP: u, LEFT: l, RIGHT: r, DOWN: d } = by; for (const b of [u, l, r, d]) disc(b.cx, b.cy, 26 * k, '#101112'); g.fillRect(l.cx, l.cy - 6 * k, r.cx - l.cx, 12 * k); g.fillRect(u.cx - 6 * k, u.cy, 12 * k, d.cy - u.cy);
  const px = a.cx - 21.5 * k, py = a.cy - 23 * k, ph = z.cy - a.cy + 46 * k; rr(px, py, 43 * k, ph, 21 * k, '#3A3C3E'); rr(px + 1.3 * k, py + 1.3 * k, 40.4 * k, ph - 2.6 * k, 20 * k, '#1C1D1E'); const on = new Set(down.values()); for (const b of B) key(b, on.has(b.k)); }
/** a word on a round key, shrunk until it keeps clear of the edge */
function word(s, n, x, y, z, c) { g.font = '700 ' + z + 'px Roboto, "Helvetica Neue", Helvetica, Arial, sans-serif'; z *= Math.min(1, by[n].rr * 1.4 / (g.measureText(s).width * COND)); text(s, x, y + z * .36, z, c, { bold: 1 }); }
function key(b, on) { const { cx: x, cy: y, rr: r } = b; if (b.k !== 'PGUP' && b.k !== 'PGDN') { disc(x, y + 1.6 * k, r + 1.2 * k, '#0E0F10'); let [a, z] = [['#3B3D3F', '#242526'], ['#E4E5E7', '#C6C8CB'], ['#5CCBA8', '#3FA886'], ['#F0943A', '#D67722']][b.s]; if (on) [a, z] = [z, a]; const q = g.createLinearGradient(x, y - r, x, y + r); q.addColorStop(0, a); q.addColorStop(1, z); disc(x, y, on ? r * .95 : r, q); } else if (on) disc(x, y, r, '#ffffff33');
  face(b.k, x, y, ['#C4C7CA', '#222426', '#1E7A5E', '#2A1A08'][b.s]); legends(b, x, y, r); }
function face(n, x, y, i) { const t = (s, z) => text(s, x, y + z * k * .36, z * k, i), S = { serif: 1 }, BD = { bold: 1 }; switch (n) {
  case 'ON': case 'OK': t(n, 18); break; case 'AC': t(n, 24); break; case 'EXE': t(n, 21); break;
  case 'HOME': st(1.8, i); poly(x, y, [-9, 0, 0, -9, 9, 0, 7, 0, 7, 8, -7, 8, -7, 0, -9, 0]); break;
  case 'TABL': case 'TABR': { const s = n === 'TABL' ? 1 : -1; st(2, i); poly(x, y, [-9 * s, -7, -9 * s, 7]); poly(x, y, [9 * s, 0, -5 * s, 0]); poly(x, y, [0, -5, -5 * s, 0, 0, 5]); break; }
  case 'UP': st(2.4, i); poly(x, y, [-6.5, 5, 0, -5, 6.5, 5]); break; case 'DOWN': st(2.4, i); poly(x, y, [-6.5, -5, 0, 5, 6.5, -5]); break; case 'LEFT': st(2.4, i); poly(x, y, [5, -6, -6, 0, 5, 6]); break; case 'RIGHT': st(2.4, i); poly(x, y, [-5, -6, 6, 0, -5, 6]); break;
  case 'PGUP': st(2.2, i); poly(x, y, [-8, 0, 0, -8, 8, 0]); poly(x, y, [-8, 9, 0, 1, 8, 9]); break; case 'PGDN': st(2.2, i); poly(x, y, [-8, 0, 0, 8, 8, 0]); poly(x, y, [-8, -9, 0, -1, 8, -9]); break;
  case 'SETTINGS': st(2, i); for (const j of [-1, 0, 1]) poly(x, y, [-10, j * 6, 10, j * 6]); [4, -4, 4].forEach((q, j) => disc(x + q * k, y + (j - 1) * 6 * k, 2.7 * k, i)); break;
  case 'BACK': st(2.2, i); g.beginPath(); g.moveTo(x - 8 * k, y - 3 * k); g.lineTo(x + 4 * k, y - 3 * k); g.bezierCurveTo(x + 11 * k, y - 3 * k, x + 11 * k, y + 7 * k, x + 4 * k, y + 7 * k); g.lineTo(x - 5 * k, y + 7 * k); g.stroke(); poly(x, y, [-3.5, -8, -8.5, -3, -3.5, 2]); break;
  case 'SHIFT': st(1.7, i); poly(x, y, [-8, 1, 0, -9, 8, 1, 4, 1, 4, 9, -4, 9, -4, 1, -8, 1]); break; case 'ALPHA': word('ALPHA', n, x, y, 12.5 * k, i); break;
  case 'VARIABLE': st(1.7, i); poly(x, y, [0, -8, 12, -8, 12, 8, 0, 8]); poly(x, y, [0, -8, 0, -4]); poly(x, y, [0, 8, 0, 4]); poly(x, y, [1, 0, -12, 0]); poly(x, y, [-8.5, -3.5, -12, 0, -8.5, 3.5]); text('x', x + 6.5 * k, y + 4.5 * k, 15 * k, i, S); break;
  case 'CATALOG': st(1.7, i); poly(x, y, [0, -5, -10, -8, -10, 5, 0, 8, 10, 5, 10, -8, 0, -5, 0, 8]); break; case 'TOOLS': st(1.7, i); for (const j of [-1, 0, 1]) { g.beginPath(); g.arc(x + 8.5 * j * k, y, 2.8 * k, 0, P2); g.stroke(); } break;
  case 'XT': text('x', x, y + .5 * k, 19 * k, i, S); text('θ,T,Y', x, y + 12 * k, 11.5 * k, i, BD); break;
  case 'FRAC': sq(x, y - 6.5 * k, 6.5, i, 1); st(1.8, i); poly(x, y, [-9, 0, 9, 0]); sq(x, y + 6.5 * k, 5.5, i); break;
  case 'SQRT': st(1.9, i); poly(x, y, [-10, 1, -8, 0, -5, 7, 0, -7.5, 10, -7.5]); sq(x + 5 * k, y + 1.8 * k, 8, i, 1); break;
  case 'POW': sq(x - 3 * k, y + 2.5 * k, 9, i, 1); sq(x + 6.5 * k, y - 6.5 * k, 5, i); break; case 'SQ': sq(x - 3 * k, y + 2.5 * k, 9, i, 1); text('2', x + 6.8 * k, y - 1.5 * k, 13 * k, i, BD); break;
  case 'EXP': text('e', x - 4 * k, y + 7 * k, 22 * k, i, S); sq(x + 7 * k, y - 4 * k, 8, i, 1); break;
  case 'COMMA': t(',', 26); break; case 'SIN': case 'COS': case 'TAN': t(n.toLowerCase(), 18); break; case 'LP': t('(', 21); break; case 'RP': t(')', 21); break;
  case 'DEL': poly(x, y, [-13, 0, -6, -8, 11, -8, 11, 8, -6, 8, -13, 0], i); st(2, '#D6D8DA'); poly(x, y, [-2, -3.6, 5.2, 3.6]); poly(x, y, [-2, 3.6, 5.2, -3.6]); break;
  case 'MUL': st(2.3, i); poly(x, y, [-6.5, -6.5, 6.5, 6.5]); poly(x, y, [-6.5, 6.5, 6.5, -6.5]); break; case 'DIV': st(2.3, i); poly(x, y, [-9, 0, 9, 0]); disc(x, y - 7 * k, 2 * k, i); disc(x, y + 7 * k, 2 * k, i); break;
  case 'ADD': st(2.3, i); poly(x, y, [-9, 0, 9, 0]); poly(x, y, [0, -9, 0, 9]); break; case 'SUB': st(2.3, i); poly(x, y, [-9, 0, 9, 0]); break; case 'DOT': disc(x, y + 7 * k, 2.4 * k, i); break;
  case 'SCI': text('×10', x - 3 * k, y + 8 * k, 22 * k, i); sq(x + 14.5 * k, y - 9 * k, 5, i, 1); break;
  case 'FORMAT': word('FORMAT', n, x, y, 13 * k, i); st(1.6, i); arc(x, y, 14 * k, 15 * k, 215, 100); arc(x, y, 14 * k, 15 * k, 35, 100); poly(x, y, [6.5, -14.5, 10.5, -10, 5.5, -8.5]); poly(x, y, [-6.5, 14.5, -10.5, 10, -5.5, 8.5]); break;
  default: t(n.slice(1), 30); } }
function legends(b, x, y, r) { const n = b.k, yy = y - r - (b.big ? 2 : 1.5) * k, lx = x - r * .98, z = 12.5 * k, BD = { bold: 1 }, ax = x + r * .92; if (['HOME', 'SETTINGS', 'VARIABLE', 'CATALOG', 'TOOLS'].includes(n)) { const small = n === 'SETTINGS'; text(n, x, y - r - (small ? 3.2 : 4.5) * k, (small ? 9 : 12) * k, '#E3E5E6', BD); } if (n === 'SHIFT') text('SHIFT', x, y - r - 4.5 * k, 12 * k, GREEN, BD); if (n === 'ALPHA') text('A-LOCK', x, y - r - 4.5 * k, 12 * k, GREEN, BD);
  if (n === 'DOT') { st(1.4, ORANGE); poly(ax, yy, [-4, -3, -4, 0, 4, 0, 4, -3]); } else if (AL[n]) text(AL[n], ax, yy, z, ORANGE); const s = SH[n]; if (s) text(s, lx, yy, s.length > 1 ? z : z * 1.08, GREEN, 'πirθ'.includes(s) ? { serif: 1 } : {}); const q = yy - 4 * k, G = GREEN; switch (n) {
  case 'AC': { const x0 = x - 37 * k, y0 = y - r - 14.5 * k; rr(x0, y0, 38 * k, 19 * k, 5 * k, G); text('OFF', x0 + 19 * k, y0 + 14.5 * k, 14 * k, '#14181A', BD); break; }
  case 'FRAC': sq(lx - 5 * k, q, 5, G, 1); sq(lx + 4 * k, q - 4 * k, 4, G, 1); st(1.2, G); poly(lx, q, [-1, 0, 9, 0]); sq(lx + 4 * k, q + 4 * k, 3.4, G); break;
  case 'SQRT': sq(lx - 6 * k, q - 3 * k, 4, G, 1); st(1.3, G); poly(lx, q, [-4, 0, -2.5, 0, -.5, 5, 2, -5, 9, -5]); sq(lx + 5.5 * k, q + 1.5 * k, 4.5, G); break;
  case 'POW': text('log', lx - 5 * k, yy, z, G); sq(lx + 6 * k, yy - 1.5 * k, 4, G, 1); st(1.2, G); g.strokeRect(lx + 9.5 * k, yy - 9 * k, 4.5 * k, 9 * k); break;
  case 'N0': st(1.3, G); g.setLineDash([2.4 * k, 2.4 * k]); g.strokeRect(lx - 6 * k, q - 5 * k, 12 * k, 10 * k); g.setLineDash([]); poly(lx, q, [0, -1, 7, 2, 3, 6, 0, -1], G); break;
  case 'DOT': g.fillStyle = G; g.fillRect(lx - 6 * k, q - 6 * k, 8 * k, 9 * k); g.fillStyle = '#262728'; g.fillRect(lx - 3.6 * k, q - 3.4 * k, 9.6 * k, 9.8 * k); g.fillStyle = G; g.fillRect(lx - 2.6 * k, q - 2.4 * k, 7.6 * k, 8 * k); break;
  case 'SCI': st(1.2, G); g.strokeRect(lx - 4.5 * k, q - 2.5 * k, 9 * k, 6 * k); g.beginPath(); g.arc(lx, q + .5 * k, 1.8 * k, 0, P2); g.stroke(); poly(lx, q, [-7, -3, -7, -6, -4, -6]); poly(lx, q, [7, -3, 7, -6, 4, -6]); poly(lx, q, [-7, 4, -7, 7, -4, 7]); poly(lx, q, [7, 4, 7, 7, 4, 7]); break;
  case 'FORMAT': st(1.4, G); arc(lx, q, 5 * k, 5 * k, 200, 130); arc(lx, q, 5 * k, 5 * k, 20, 130); poly(lx, q, [5.5, -6, 4.5, -2, 1, -3]); poly(lx, q, [-5.5, 6, -4.5, 2, -1, 3]); break; } }

// ---- the calculator in its worker ----
let w = null, pending = 0, busy = false, busyT = 0, killT = 0, saveT = 0, ready = false, queue = [], state = '', stateX = '';
const post = (a, b, c) => { if (ready || ['file', 'start', 'ex', 'which'].includes(a)) w.postMessage([a, b || '', c || '']); else queue.push([a, b || '', c || '']); };
function start() { ready = false; w = new Worker('worker.js'); w.onmessage = e => heard(...e.data); w.onerror = e => { say('The calculator stopped: ' + (e.message || 'could not load')); }; for (const [n, s] of files) post('file', n, s); if (stateX) post('ex', stateX); post('which', ex ? 'ex' : 'cg'); post('start', state); if (ex) post('size', '' + W, '' + H); }
function heard(t, a, b) { switch (t) {
  case 'draw': last = a; lastS = b; show(); break; case 'ready': ready = true; queue.splice(0).forEach(q => w.postMessage(q)); break; case 'done': pending = Math.max(0, pending - 1); clearTimeout(killT); soon(); keep(700); break; case 'dirty': keep(1500); break;
  case 'case': dress(a, b); break; case 'which': for (const i of [...down.keys()]) lift(i); ex = a === 'ex'; skin = null; last = null; border = '0'; put('which', a); document.title = ex ? 'fx-991EX' : 'CG100'; place(); break;
  case 'state': if (b === 'ex') { stateX = a; put('ex', a); } else { state = a; put('state', a); } break; case 'write': files.set(a, b); put('f:' + a, b); break; case 'delete': files.delete(a); put('f:' + a, null); break; case 'menu': menu(a.split('\n').filter(x => x)); break; case 'say': say(a); break;
  case 'import': $('list').replaceChildren(); pickFile(); break; case 'export': send(a, b); break; case 'lab': motion(a === '1'); break; } }
function keep(ms) { if (saveT) return; saveT = setTimeout(() => { saveT = 0; post('save'); }, ms); }
function soon() { clearTimeout(busyT); if (pending > 0) busyT = setTimeout(() => { busy = true; show(); }, 350); else if (busy) { busy = false; show(); } }
function press(n) { if (busy && n === 'AC') { const c = navigator.serviceWorker && navigator.serviceWorker.controller; if (c) c.postMessage('stop'); clearTimeout(killT); killT = setTimeout(restart, c ? 2500 : 300); return; } if (busy && pending > 2) return; pending++; post('key', n); soon(); }
/** last resort when a calculation cannot be stopped: start again from the last saved memory */
function restart() { if (!pending) return; w.terminate(); pending = 0; queue = []; busy = false; start(); say('Break'); }

// ---- touch, mouse and keyboard ----
const REP = new Set(['UP', 'DOWN', 'LEFT', 'RIGHT', 'DEL', 'PGUP', 'PGDN']); let rep = null, repT = 0;
const hit = (x, y) => { let b = null, m = 1e9; if (ex) { if (!skin) return null; for (const q of skin.keys) { const d = Math.hypot(Math.max(0, Math.abs(x - q.x - q.w / 2) - q.w / 2), Math.max(0, Math.abs(y - q.y - q.h / 2) - q.h / 2)); if (d < m) { m = d; b = q; } } return m < skin.keys[8].h * .36 ? b.k : null; } for (const q of B) { const d = Math.hypot(q.cx - x, q.cy - y) - q.rr; if (d < m) { m = d; b = q; } } return Math.hypot(b.cx - x, b.cy - y) < b.rr * 1.45 ? b.k : null; };
const repeat = () => { if (rep) { if (pending < 2) press(rep); repT = setTimeout(repeat, 90); } };
function hold(id, n) { down.set(id, n); post('hold', n); press(n); drawCase(); clearTimeout(repT); rep = null; if (REP.has(n)) { rep = n; repT = setTimeout(repeat, 420); } }
function lift(id) { const q = down.get(id); if (q === undefined) return; down.delete(id); if (!down.size) post('hold', ''); if (q === rep) { rep = null; clearTimeout(repT); } drawCase(); }
cs.addEventListener('pointerdown', e => { e.preventDefault(); const r = cs.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; if (x < menuR[0] && y < menuR[1]) return; const n = hit(x, y); if (!n) return; try { cs.setPointerCapture(e.pointerId); } catch (_) { } if (navigator.vibrate) navigator.vibrate(8); hold(e.pointerId, n); });
cs.addEventListener('click', e => { const r = cs.getBoundingClientRect(); if (e.clientX - r.left < menuR[0] && e.clientY - r.top < menuR[1]) post('menu'); });
for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) cs.addEventListener(t, e => lift(e.pointerId)); for (const t of ['contextmenu', 'gesturestart', 'dblclick']) document.addEventListener(t, e => e.preventDefault()); cs.addEventListener('touchstart', e => e.preventDefault(), { passive: false });
cs.addEventListener('touchend', e => { const t = e.changedTouches[0], r = cs.getBoundingClientRect(); if (t.clientX - r.left < menuR[0] && t.clientY - r.top < menuR[1]) post('menu'); });
const KB = { ArrowUp: 'UP', ArrowDown: 'DOWN', ArrowLeft: 'LEFT', ArrowRight: 'RIGHT', Enter: 'EXE', Backspace: 'DEL', Escape: 'BACK', PageUp: 'PGUP', PageDown: 'PGDN', Home: 'HOME', '+': 'ADD', '-': 'SUB', '*': 'MUL', '/': 'DIV', '.': 'DOT', ',': 'COMMA', '(': 'LP', ')': 'RP', '^': 'POW', x: 'XT', X: 'XT' };
addEventListener('keydown', e => { if ($('sheet').classList.contains('on')) { if (e.key === 'Escape') close(); return; } if (e.ctrlKey || e.metaKey || e.altKey) return; const n = /^[0-9]$/.test(e.key) ? 'N' + e.key : KB[e.key]; if (!n) return; e.preventDefault(); if (ex) { const l = skin && skin.typed[n]; if (!l || e.repeat && (!REP.has(n) || pending > 1)) return; if (!e.repeat) down.set('k' + e.code, l[l.length - 1]); l.forEach(press); drawCase(); return; } if (e.repeat) { if (REP.has(n) && pending < 2) press(n); return; } down.set('k' + e.code, n); post('hold', n); press(n); drawCase(); });
addEventListener('keyup', e => lift('k' + e.code)); addEventListener('blur', () => { for (const i of [...down.keys()]) lift(i); });

// ---- the menu around the calculator ----
const close = () => $('sheet').classList.remove('on');
function menu(l) { if (!l.length) { close(); say('No files yet'); return; } $('list').replaceChildren(...l.map((s, i) => { const b = document.createElement('button'); b.role = 'menuitem'; b.textContent = (s[0] === '1' ? '✓  ' : s[0] === '0' ? '\u2003 ' : '') + s.slice(2) + (s[1] === '>' ? '  ›' : ''); b.onclick = () => { if (s[1] !== '>') close(); if (s.slice(2) === 'Import a file') { pickFile(); return; } if (s.slice(2) === 'CLAB data logger' && window.DeviceMotionEvent && DeviceMotionEvent.requestPermission) DeviceMotionEvent.requestPermission().catch(() => 0); post('pick', '' + i); }; return b; })); $('sheet').classList.add('on'); $('list').scrollTop = 0; $('list').firstChild.focus({ preventScroll: true }); }
$('sheet').addEventListener('click', e => { if (e.target === $('sheet')) close(); });
function pickFile() { const i = document.createElement('input'); i.type = 'file'; i.onchange = () => { const f = i.files[0]; if (!f) return; if (f.size > 8e6) { say('This file is too large'); return; } const r = new FileReader(), pic = /\.(png|bmp|g4p)$/i.test(f.name); r.onload = () => post('import', f.name, pic && r.result.startsWith('data:application') ? r.result.replace(/^data:[^;]*/, 'data:image/png') : r.result); if (pic) r.readAsDataURL(f); else r.readAsText(f); }; i.click(); }
function bmp(c) { const p = c.getContext('2d').getImageData(0, 0, 384, 216).data, b = new DataView(new ArrayBuffer(54 + 384 * 216 * 3)); b.setUint16(0, 0x424D); [[2, b.byteLength], [10, 54], [14, 40], [18, 384], [22, 216], [34, 384 * 216 * 3], [38, 2835], [42, 2835]].forEach(([o, v]) => b.setUint32(o, v, true)); b.setUint16(26, 1, true); b.setUint16(28, 24, true); let o = 54; for (let y = 215; y >= 0; y--) for (let x = 0; x < 384; x++) { const i = 4 * (y * 384 + x); b.setUint8(o++, p[i + 2]); b.setUint8(o++, p[i + 1]); b.setUint8(o++, p[i]); } return new Blob([b], { type: 'image/bmp' }); }
function send(path, s) { let n = path.split('/').pop(); const go = b => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = n; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 10000); }; if (/\.bmp$/i.test(n) && !s.startsWith('data:')) go(bmp(capture(path))); else if (/\.(png|bmp|g4p|g3p)$/i.test(n)) { if (s.startsWith('data:')) fetch(s).then(r => r.blob()).then(go); else capture(path).toBlob(go, 'image/png'); } else go(new Blob([s], { type: 'application/octet-stream' })); }
let moving = false, sent = 0; const moved = e => { const a = e.accelerationIncludingGravity, t = Date.now(); if (!a || a.x === null || t - sent < 20) return; sent = t; const s = /iPhone|iPad|Macintosh/.test(navigator.userAgent) ? 1 : -1; post('acc', [a.x * s, a.y * s, a.z * s].join(',')); };
function motion(on) { if (on === moving) return; moving = on; (on ? addEventListener : removeEventListener)('devicemotion', moved); }

// ---- start ----
setInterval(() => { if (ready && !document.hidden && !pending) w.postMessage(['tick', '', '']); }, 70);
document.addEventListener('visibilitychange', () => { if (document.hidden) { for (const i of [...down.keys()]) lift(i); post('save'); } }); addEventListener('pagehide', () => post('save')); addEventListener('resize', place); new ResizeObserver(place).observe(box);
(async () => { place(); db = await open(); const all = await readAll(); for (const [n, v] of all) if (n.startsWith('f:')) files.set(n.slice(2), v); state = all.get('state') || ''; stateX = all.get('ex') || ''; if (all.get('which') === 'ex') { ex = true; place(); }
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => 0);
  if ('serviceWorker' in navigator) try { await navigator.serviceWorker.register('sw.js'); if (!navigator.serviceWorker.controller) await Promise.race([new Promise(r => navigator.serviceWorker.addEventListener('controllerchange', r, { once: true })), new Promise(r => setTimeout(r, 4000))]); } catch (e) { }
  start(); })();

// Pintura y letras del Generador de árboles: cada dibujo se proyecta desde un plano pegado a la
// corteza o a la roca. Aquí se crean con el mismo formato que usan los proyectos .arbol y .roca.
export const LOOKS = ['Pintura', 'Tiza', 'Grabado'], FONTS = ['Rotulador', 'Pincel', 'Inscripción', 'Medieval'], MAX = 64;
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], sub = (a, b) => a.map((v, i) => v - b[i]), mad = (a, b, k) => a.map((v, i) => v + b[i] * k);
export const norm = (a, other = [0, 1, 0]) => { const l = Math.hypot(...a); return l > 1e-6 ? a.map((v) => v / l) : other; };
export const right = (m) => norm(cross(m.up, m.normal), [1, 0, 0]);
const flat = (m, at) => { const d = sub(at, m.pos); return [dot(d, right(m)), dot(d, m.up)]; };
export const place = (m, q) => mad(mad(m.pos, right(m), q[0]), m.up, q[1]);

function fresh(brush, at, normal) {
  const n = norm(normal, [0, 0, 1]), ref = Math.abs(n[1]) > 0.93 ? [0, 0, -1] : [0, 1, 0]; // de pie en las paredes; en lo plano, hacia el fondo
  return { look: brush.look, font: brush.font, size: brush.size, opacity: brush.opacity, color: [...brush.color], pos: [...at], normal: n, up: norm(mad(ref, n, -dot(ref, n))), text: '', lines: [] };
}
const turn = (v, axis, a) => { const c = Math.cos(a), s = Math.sin(a), k = cross(axis, v), d = dot(axis, v) * (1 - c); return v.map((x, i) => x * c + k[i] * s + axis[i] * d); };
export function addText(marks, brush, text, at, normal, degrees = 0) { if (marks.length >= MAX || !text.trim()) return marks; const m = fresh(brush, at, normal); m.up = turn(m.up, m.normal, (degrees * Math.PI) / 180); m.text = text.slice(0, 300); return [...marks, m]; }
export const spin = (m, degrees) => ({ ...m, up: norm(turn(m.up, m.normal, (degrees * Math.PI) / 180)) });
export function moveTo(m, at, normal) { const n = norm(normal, [0, 0, 1]), up = mad(m.up, n, -dot(m.up, n)); return { ...m, pos: [...at], normal: n, up: Math.hypot(...up) > 1e-3 ? norm(up) : fresh(m, at, n).up }; }
// Añade un punto al trazo; con `begin` empieza otro. Cambia de plano al doblar una esquina para no estirarse.
export function stroke(marks, brush, at, normal, begin) {
  const last = marks.at(-1), m = last && !last.text ? last : null, n = norm(normal, [0, 0, 1]), reach = Math.max(brush.size * 16, 0.5);
  const fits = m && m.look === brush.look && m.size === brush.size && m.opacity === brush.opacity && m.color.every((c, i) => c === brush.color[i]) && dot(m.normal, n) > 0.72 && Math.hypot(...sub(at, m.pos)) < reach;
  if (!fits) {
    if (marks.length >= MAX) return marks; const f = fresh(brush, at, n), line = [];
    if (m && !begin && m.lines.at(-1)?.length) line.push(flat(f, place(m, m.lines.at(-1).at(-1))));
    line.push([0, 0]); f.lines = [line]; return [...marks, f];
  }
  if (begin || !m.lines.length) m.lines.push([]); const l = m.lines.at(-1), q = flat(m, at), p = l.at(-1);
  if (!(p && Math.hypot(q[0] - p[0], q[1] - p[1]) < brush.size * 0.2) && l.length < 4000) l.push(q); return marks;
}
// Zona del plano que ocupa. El ancho del texto es aproximado: solo sirve para elegirlo y marcarlo.
export function box(m) {
  if (m.text) { const rows = m.text.split('\n'), w = Math.max(...rows.map((r) => r.length)) * m.size * 0.27 + m.size * 0.12, h = rows.length * m.size * 0.55 + m.size * 0.1; return [-w, -h, w, h]; }
  const p = m.lines.flat(), pad = m.size * 0.7; if (!p.length) return [-pad, -pad, pad, pad]; const x = p.map((q) => q[0]), y = p.map((q) => q[1]), lo = (l) => l.reduce((a, b) => Math.min(a, b)), hi = (l) => l.reduce((a, b) => Math.max(a, b)); return [lo(x) - pad, lo(y) - pad, hi(x) + pad, hi(y) + pad];
}
export function markAt(marks, at) {
  for (let i = marks.length - 1; i >= 0; i--) {
    const m = marks[i], q = flat(m, at), [x0, y0, x1, y1] = box(m); if (q[0] < x0 || q[0] > x1 || q[1] < y0 || q[1] > y1 || Math.abs(dot(sub(at, m.pos), m.normal)) > Math.max(x1 - x0, y1 - y0)) continue; if (m.text) return i;
    for (const l of m.lines) for (let k = 0; k < l.length; k++) { const a = l[k], b = l[Math.min(k + 1, l.length - 1)], dx = b[0] - a[0], dy = b[1] - a[1], t = Math.min(1, Math.max(0, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / Math.max(dx * dx + dy * dy, 1e-12))); if (Math.hypot(q[0] - a[0] - dx * t, q[1] - a[1] - dy * t) < m.size * 0.9) return i; }
  }
  return -1;
}

const f = (v) => String(+v.toFixed(5));
export const writeMark = (m) => `pintura = ${[m.look, m.font, f(m.size), f(m.opacity), ...[m.color, m.pos, m.normal, m.up].flat().map(f), `"${m.text.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/(["\\])/g, '\\$1')}"`, m.lines.length, ...m.lines.flatMap((l) => [l.length, ...l.flat().map(f)])].join(' ')}`;
export function readMark(line) {
  const g = /^pintura = ([^"]*)"((?:[^"\\]|\\.)*)"\s*(.*)$/.exec(line); if (!g) return null;
  const a = g[1].trim().split(/\s+/).map(Number), b = g[3].trim().split(/\s+/).map(Number), text = g[2].replace(/\\(.)/g, '$1').replace(/\\(.)/g, (_, c) => (c === 'n' ? '\n' : c)), lines = []; if (a.length < 16 || a.some(Number.isNaN)) return null;
  let k = 1; for (let i = 0; i < b[0]; i++) { const n = b[k++], l = []; for (let j = 0; j < n; j++, k += 2) l.push([b[k], b[k + 1]]); lines.push(l); }
  return { look: a[0], font: a[1], size: a[2], opacity: a[3], color: a.slice(4, 7), pos: a.slice(7, 10), normal: a.slice(10, 13), up: a.slice(13, 16), text, lines };
}

// ---------- proyectos ----------
// Un proyecto son líneas «clave = valor». Las que no son un número (ramas movidas a mano, pintura) se guardan aparte para no perderlas.
export const readValues = (text) => Object.fromEntries([...text.matchAll(/^([\w.]+) = (-?[\d.]+(?:e[+-]?\d+)?)\s*$/gim)].map(([, k, v]) => [k, Number(v)]));
export const readExtra = (text) => text.split(/\r?\n/).slice(1).filter((l) => /^[\w.]+ = /.test(l) && !/^[\w.]+ = -?[\d.]+(e[+-]?\d+)?\s*$/i.test(l) && !l.startsWith('pintura = '));
export const readPaint = (text) => text.split(/\r?\n/).filter((l) => l.startsWith('pintura = ')).map(readMark).filter(Boolean);
export const writeProject = (header, values, extra = [], paint = []) => `${[header, ...Object.entries(values).map(([k, v]) => `${k} = ${v}`), ...extra, ...paint.map(writeMark)].join('\n')}\n`;

// ---------- rocas al azar, como los botones del generador ----------
const sat = (v) => Math.min(1, Math.max(0, v)), sym = (r) => r() * 2 - 1, span = (r, a, b) => a + (b - a) * r();
export function randomShape(v, r = Math.random) {
  const p = { ...v, seed: Math.floor(r() * 1e6) }, vary = (k, x) => (p[k] *= 1 + x * sym(r));
  vary('width', 0.35); vary('height', 0.4); vary('depth', 0.35); vary('lumpSize', 0.5); vary('crackSize', 0.5); vary('strataSize', 0.4); vary('spread', 0.25);
  p.facets = Math.min(60, Math.max(4, Math.floor(p.facets * span(r, 0.6, 1.6)))); p.angular = sat(p.angular + 0.3 * sym(r)); p.lumps = Math.max(0, p.lumps + 0.3 * sym(r)); if (p.strata > 0) p.strata = sat(p.strata + 0.25 * sym(r));
  p.strataTilt = span(r, 0, 18); p.cracks = sat(p.cracks + 0.25 * sym(r)); p.lean += 5 * sym(r); p.count = Math.max(1, Math.floor(p.count * span(r, 0.7, 1.4))); return p;
}
export function randomLook(v, r = Math.random) {
  const p = { ...v, material: Math.floor(r() * 10) }, hue = r() * 6.283, s = span(r, 0.03, 0.2), lit = span(r, 0.34, 0.58), shade = (k, l, t) => ['r', 'g', 'b'].forEach((c, i) => (p[`${k}.${c}`] = sat(l * (1 + s * Math.cos(hue + t - i * 2.094)))));
  shade('darkColor', lit * 0.5, 0.7); shade('midColor', lit, 0); shade('lightColor', Math.min(lit * 1.5, 0.92), -0.4); if (p.style === 0) p.tint = r() < 0.6 ? 0 : span(r, 0.2, 0.8);
  p.moss = r() < 0.5 ? 0 : span(r, 0.2, 0.8); p.cover = r() < 0.8 ? 0 : span(r, 0.3, 0.7); p.edges = span(r, 0.1, 0.7); p.dirt = span(r, 0.1, 0.6); return p;
}

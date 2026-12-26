// Salas de un castillo ya montado: qué piezas pueden ir huecas, hacia dónde abren y qué muebles llevan.
import { DEF, itemSize, normalizeItem } from './catalog.js';
import { planDe } from './vanos.js';
import { salas, pasaje, ACCESOS } from './castillo.js';

const RAD = Math.PI / 180, HUECAS = new Set(['ctorre', 'chomenaje', 'cpalacio']), OBRA = new Set([...HUECAS, 'cpuerta', 'cmuralla']);
export const INTERIOR = ['Con muebles', 'Sin muebles', 'Macizo'];
/** De coordenadas del castillo a las de una pieza, y al revés. */
const aqui = (it, x, y) => { const c = Math.cos(it.rot * RAD), s = Math.sin(it.rot * RAD), a = x - it.x, b = y - it.y; return [a * c + b * s, b * c - a * s]; };
const alli = (it, x, y) => { const c = Math.cos(it.rot * RAD), s = Math.sin(it.rot * RAD); return [it.x + x * c - y * s, it.y + x * s + y * c]; };
/** ¿Pisa una pieza de obra el punto (x, y)? */
function pisa(o, x, y) {
  const [u, v] = aqui(o, x, y), p = o.p; if (o.type === 'cpuerta' && Math.abs(u) < pasaje(p) / 2) return false; if (o.type === 'ctorre') return p.forma === 'Cuadrada' ? Math.max(Math.abs(u), Math.abs(v)) < p.w / 2 : Math.hypot(u, v) < p.w / 2;
  return Math.abs(u) < p.w / 2 && Math.abs(v) < p.d / 2;
}
/** Puntos del hueco de la puerta y de su paso, por dentro y por fuera, y de la escalera. */
function claves(it, L) {
  const P = [], r = it.p.w / 2, w = L[0].puerta || 1, lado = ACCESOS.indexOf(it.p.acceso); for (const x of [-w / 2, 0, w / 2]) for (const y of [-1.5, -.7, 0, .8]) P.push(it.type === 'ctorre' ? [x, y - r] : lado > 0 ? [(lado === 1 ? 1 : -1) * (r - y), x] : [x, y - it.p.d / 2]);
  if (it.type === 'ctorre') { const q = r - Math.max(.6, r * .26) - .3; for (let a = -40; a <= 250; a += 24) P.push([Math.cos(a * RAD) * q, Math.sin(a * RAD) * q]); }
  else for (let x = 0; x < 6; x++) P.push([-L[0].w / 2 + .3 + x * Math.min(.9, L[0].w / 6.5), it.p.d / 2 - 1.4]); return P;
}
/** Vacía las piezas en las que caben salas, con la puerta hacia un lado libre. Las que tienen otra pieza dentro siguen macizas. */
export function vaciar(items) {
  const obra = items.filter(i => OBRA.has(i.type)), gate = obra.find(i => i.type === 'cpuerta'), cx = obra.reduce((s, i) => s + i.x, 0) / (obra.length || 1), cy = obra.reduce((s, i) => s + i.y, 0) / (obra.length || 1);
  for (const it of obra.filter(i => HUECAS.has(i.type)).sort((a, b) => b.p.w * (b.p.d || b.p.w) - a.p.w * (a.p.d || a.p.w))) {
    it.p.interior = true; const L = salas(it); const plan = planDe(it.type, it.p); if (!L.length || plan?.largo && L.length > 1 && plan.H / plan.largo > .92) { it.p.interior = false; continue; } // sin salas, o con una escalera que nadie subiría
    const vecinas = obra.filter(o => o !== it && o.z < it.z + it.p.h * .8 && o.z + o.p.h > it.z + .5 && Math.hypot(o.x - it.x, o.y - it.y) < (o.p.w + (o.p.d || 0) + it.p.w + (it.p.d || 0)) * .8), redonda = it.type === 'ctorre', W = redonda ? L[0].w * .72 : L[0].w / 2, D = redonda ? W : it.p.d / 2 - .7;
    let dentro = 0, n = 0; for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) { const u = (i / 4 - 1) * W, v = (j / 4 - 1) * D; if (redonda && Math.hypot(u, v) > W * 1.02) continue; n++; const q = alli(it, u, v); if (vecinas.some(o => pisa(o, ...q))) dentro++; }
    if (dentro / n > .24) { it.p.interior = false; continue; }
    const was = it.rot, paso = redonda ? it.p.forma === 'Redonda' ? 15 : it.p.forma === 'Octogonal' ? 45 : 90 : 180, meta = gate && Math.hypot(gate.x - it.x, gate.y - it.y) > it.p.w ? redonda ? [cx, cy] : [gate.x, gate.y] : [it.x, it.y - 9]; let best = null;
    for (const acceso of redonda ? [''] : ACCESOS) { if (!redonda) it.p.acceso = acceso; const K = claves(it, L), k = ACCESOS.indexOf(acceso); for (let g = 0; g < 360; g += paso) {
      it.rot = (was + g) % 360; if (K.some(([x, y]) => { const q = alli(it, x, y); return vecinas.some(o => pisa(o, ...q)); })) continue;
      const a = (it.rot - 90 + (k === 1 ? 90 : k === 2 ? -90 : 0)) * RAD, l = Math.hypot(meta[0] - it.x, meta[1] - it.y) || 1, s = (Math.cos(a) * (meta[0] - it.x) + Math.sin(a) * (meta[1] - it.y)) / l; if (!best || s > best.s + .01) best = { s, rot: it.rot, acceso };
    } }
    if (!redonda) it.p.acceso = best?.acceso || ACCESOS[0];
    it.rot = best ? best.rot : was; if (!best) it.p.interior = false;
  }
  for (const q of obra) if (q.type === 'cpuerta' && ['Madera', 'Rastrillo'].includes(q.p.hoja)) q.p.hoja = q.p.hoja === 'Madera' ? 'Madera abierta' : 'Rastrillo subido';
  return items;
}

/** Castillos guardados: si un edificio reparte ahora sus plantas de otra manera, los muebles bajan al suelo que tengan más cerca. */
export function asienta(items) {
  for (const it of items) if (it.type !== 'ctorre' && it.p?.interior) {
    const Z = salas(it).map(s => it.z + s.z); if (!Z.length) continue; const D = contenido(items, it).filter(i => DEF[i.type].mount === 'suelo'), mal = D.filter(i => !Z.some(z => Math.abs(z - i.z) < .06));
    for (const i of mal) { const z = Z.filter(v => v <= i.z + .06).at(-1) ?? Z[0], d = z - i.z, [ex] = itemSize(i); for (const o of items) if (o !== i && DEF[o.type].mount === 'encima' && o.z > i.z && o.z < i.z + 1.4 && Math.hypot(o.x - i.x, o.y - i.y) < ex) o.z += d; i.z = z; }
  }
}
/** Muebles de cada tipo de sala, por orden de importancia; `+` va al centro. */
const TIPOS = {
  'Gran salón': ['hogar', 'comedorlargo+', 'estandarte', 'estandarte', 'cofre', 'barril', 'antorcha', 'antorcha', 'candelabro'],
  Cocina: ['hogar', 'mesalarga+', 'barril', 'barril', 'pilapiedra', 'cajon', 'cubomadera', 'antorcha', 'candelabro'],
  Dormitorio: ['camadosel', 'cofre', 'hogar', 'alfombra+', 'estandarte', 'antorcha', 'antorcha'],
  Biblioteca: ['estanteria', 'estanteria', 'mesalarga+', 'estanteria', 'cofre', 'antorcha', 'candelabro'],
  Despensa: ['barril', 'cajon', 'barril', 'cajon', 'paja', 'barril', 'antorcha'],
  Alcoba: ['cama', 'cofre', 'barril', 'antorcha'],
  Vigía: ['cofre', 'barril', 'cajon', 'antorcha'],
};
const TALLA = { alfombra: { w: 2, d: 1.4 }, cama: { w: .9 }, estanteria: { w: 1.6, h: 2 } };
/** Muebles de todas las salas, ya en coordenadas del castillo. r: azar; hueco: cuántos caben aún. */
export function amueblar(items, newId, r, hueco, solo = null) {
  const out = []; let gran = false, cocina = false; for (const it of items) {
    if (!it.p?.interior || solo && it !== solo) continue; const L = salas(it), redonda = it.type === 'ctorre', S = L[0]; const vecinas = items.filter(o => o !== it && OBRA.has(o.type) && o.z < it.z + it.p.h && Math.hypot(o.x - it.x, o.y - it.y) < o.p.w + (o.p.d || 0) + it.p.w);
    for (const s of L) {
      const grande = s.w > 6 && s.d > 4.5; let tipo; if (redonda) tipo = s.planta === 0 ? 'Despensa' : s.planta === 1 || s.w > 4 ? 'Alcoba' : 'Vigía'; else if (!s.planta) { tipo = !gran && grande ? 'Gran salón' : !cocina ? 'Cocina' : 'Despensa'; gran ||= grande; if (tipo === 'Cocina') cocina = true; } else tipo = ['Dormitorio', 'Biblioteca', 'Dormitorio', 'Despensa'][(s.planta - 1) % 4];
      const puestos = [], escalera = s.planta < L.length - 1, choca = q => puestos.some(o => o.capa === q.capa && Math.abs(q.x - o.x) < q.ex + o.ex + .04 && Math.abs(q.y - o.y) < q.ey + o.ey + .04);
      const cabe = q => redonda ? [[1, 1], [1, -1], [-1, 1], [-1, -1]].every(([a, b]) => Math.hypot(q.x + a * q.ex, q.y + b * q.ey) < (it.p.forma === 'Redonda' ? S.w / 1.4 : S.w / 1.4 * .96)) : Math.abs(q.x) + q.ex <= s.w / 2 && Math.abs(q.y - s.y) + q.ey <= s.d / 2 + .001;
      const lado = redonda ? 0 : Math.max(0, ACCESOS.indexOf(it.p.acceso)), paso = q => !!s.puerta && (lado ? it.p.w / 2 - (lado === 1 ? q.x : -q.x) - q.ex < 2.4 && Math.abs(q.y) - q.ey < s.puerta / 2 + .15 : q.y - q.ey < (redonda ? -S.w / 2 + 1.9 : -it.p.d / 2 + 2.5) && Math.abs(q.x) - q.ex < s.puerta / 2 + .15);
      const ocupado = q => vecinas.some(o => [-1, 0, 1].some(a => [-1, 0, 1].some(b => pisa(o, ...alli(it, q.x + a * q.ex, q.y + b * q.ey))))), encarada = { 0: 180, 1: 90, 2: 270 }[lado];
      const poner = (raw, x, y, rot, z = s.z, capa = 0) => { const n = normalizeItem(raw, 0), [w, d, h] = itemSize(n), g = rot % 180 !== 0, q = { x, y, ex: (g ? d : w) / 2, ey: (g ? w : d) / 2, capa }; if (h > s.h - .05 || !cabe(q) || capa === 0 && paso(q) || ocupado(q) || choca(q) || !redonda && L.length > 1 && !capa && Math.abs(x) + q.ex > s.w / 2 - 1.4 && y + q.ey > s.y + s.d / 2 - .9) return false; if (hueco <= out.length) return false; puestos.push(q); n.id = newId(); [n.x, n.y] = alli(it, x, y).map(v => Math.round(v * 1000) / 1000); n.z = it.z + z; n.rot = Math.round(((it.rot + rot) % 360 + 360) % 360); out.push(n); return true; };
      for (const t of TIPOS[tipo]) {
        const centro = t.endsWith('+'), id = centro ? t.slice(0, -1) : t;
        if (id === 'candelabro') { if (s.h > 3) poner({ type: id }, 0, redonda ? 0 : s.y, 0, s.z + s.h - itemSize(normalizeItem({ type: id }, 0))[2] + .04, 2); continue; }
        if (id === 'comedorlargo') { const l = Math.min(3.4, s.w * .4), y = s.y - .1; if (poner({ type: 'mesalarga', p: { w: l } }, .5, y, 0)) for (const k of [-1, 1]) poner({ type: 'bancotosco', p: { w: l * .9 } }, .5, y + k * .72, 0); continue; }
        const raw = { type: id, p: TALLA[id] || {} }, [w, d, h] = itemSize(normalizeItem(raw, 0)), capa = id === 'antorcha' || id === 'estandarte' ? 1 : id === 'alfombra' ? 3 : 0;
        if (centro) { poner(raw, .3, redonda ? 0 : s.y, 0, s.z, capa); continue; }
        // contra la pared, mirando hacia dentro; en alto, donde no tape una ventana
        if (redonda) { if (capa) continue; for (let i = 0, a = r() * 360; i < 24; i++, a += 15) { const rot = Math.round(a / 90) * 90 % 360, R = S.w / 1.4 - Math.hypot(w, d) / 2 - .06; if (R < 0) break; if (poner(raw, Math.cos((rot + 90) * RAD) * R + (r() - .5) * .4, Math.sin((rot + 90) * RAD) * R + (r() - .5) * .4, rot)) break; } continue; }
        const lados = [180, 270, 90, 0].map(g => [r(), g]).sort((a, b) => a[0] - b[0]).map(q => q[1]); fin: for (const rot of lados) for (let i = 0, k = r(); i < 14; i++) {
          const largo = rot % 180 ? s.d : s.w, u = ((k + i * .618) % 1 - .5) * (largo - w - .1), f = (rot % 180 ? s.w : s.d) / 2 - d / 2 - .01, sentido = { 0: [0, 1], 180: [0, -1], 90: [-1, 0], 270: [1, 0] }[rot]; if (rot === 0 && L.length > 1 && capa) continue;
          if (capa) { const W = rot % 180 ? it.p.d - 1.4 : it.p.w, n = Math.max(1, Math.round((W - 1.4) / (it.type === 'chomenaje' && it.p.ventanas === 'Saeteras' ? 2.6 : 3))), v = rot % 180 ? u + s.y : u; let tapa = false; for (let j = 0; j < n; j++) if (Math.abs(v - (j + .5 - n / 2) * (W - 1) / n) < .62 + w / 2) tapa = true; if (tapa || s.puerta && rot === encarada && Math.abs(u + (rot % 180 ? s.y : 0)) < s.puerta / 2 + w) continue; }
          if (poner(raw, sentido[0] * f + (rot % 180 ? 0 : u), s.y + sentido[1] * f + (rot % 180 ? u : 0), rot, s.z + (capa ? id === 'antorcha' ? 1.55 : Math.max(.6, Math.min(1.5, s.h - h - .15)) : 0), capa)) break fin; }
      }
    }
  }
  return out;
}

/** Lo que hay dentro de una pieza hueca o en su azotea. */
export const contenido = (items, r) => !r.p?.interior ? [] : items.filter(i => { if (i === r || DEF[i.type].castillo) return false; const [u, v] = aqui(r, i.x, i.y); return i.z > r.z - .05 && i.z < r.z + r.p.h && (r.type === 'ctorre' ? Math.hypot(u, v) < r.p.w / 2 : Math.abs(u) < r.p.w / 2 && Math.abs(v) < r.p.d / 2); });
/** Sala en la que está un punto, con su altura: { it, s }. */
export function salaEn(items, x, y, z) {
  let best = null; for (const it of items) if (it.p?.interior && HUECAS.has(it.type)) { const [u, v] = aqui(it, x, y); for (const s of salas(it)) if (it.type === 'ctorre' ? Math.hypot(u, v) < s.w / 1.4 : Math.abs(u) < s.w / 2 && Math.abs(v - s.y) < s.d / 2 + .7) { const d = Math.abs(it.z + s.z - z); if (!best || d < best.d) best = { it, s, d }; } } return best;
}
/** Vacía, amuebla o vuelve macizo un castillo ya hecho, sin mover sus piezas. */
export function cambiarInterior(items, modo, newId, r, max) {
  const viejos = new Set(items.flatMap(i => contenido(items, i))), L = items.filter(i => !viejos.has(i)); if (modo === 'Macizo') { for (const i of L) if (i.p?.interior) i.p.interior = false; } else vaciar(L);
  return modo === 'Con muebles' ? [...L, ...amueblar(L, newId, r, max - L.length)] : L;
}
/** Sitio despejado de una sala para entrar a pie: { x, y, z, rumbo }. */
export function entrada(items, it, planta = 0) {
  const S = salas(it), s = S[Math.min(planta, S.length - 1)], L = contenido(items, it).filter(i => Math.abs(i.z - it.z - s.z) < .5 && !DEF[i.type].flat).map(i => [...aqui(it, i.x, i.y), Math.hypot(...itemSize(i).slice(0, 2)) / 2]), k = it.type === 'ctorre' ? .6 : .8; let best = null;
  for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) { const x = (i / 4 - 1) * (s.w / 2 - .5) * k, y = s.y + (j / 4 - 1) * (s.d / 2 - .5) * k, d = Math.min(1.3, ...L.map(([a, b, q]) => Math.hypot(a - x, b - y) - q)) + Math.hypot(x, y - s.y) * .02; if (!best || d > best.d) best = { d, x, y }; }
  const [x, y, z] = sitioDe(it, s, best.x, best.y), [a, b] = sitioDe(it, s); return { x, y, z, rumbo: Math.hypot(a - x, b - y) > .3 ? Math.atan2(-(a - x), b - y) : it.rot * RAD };
}
/** Delante de la puerta del castillo, o del edificio más grande, mirando hacia ella. */
export function llegada(items) {
  const g = items.find(i => i.type === 'cpuerta') || items.filter(i => salas(i).length).sort((a, b) => b.p.w - a.p.w)[0]; if (!g) return null; const k = ACCESOS.indexOf(g.p.acceso), D = (k > 0 ? g.p.w : g.p.d || g.p.w) / 2 + 2.2, [x, y] = k > 0 ? alli(g, (k === 1 ? 1 : -1) * D, 0) : alli(g, 0, -D); return { x, y, z: g.z, rumbo: Math.atan2(-(g.x - x), g.y - y) };
}
/** Plantas que tiene el edificio más alto. */
export const plantas = items => items.reduce((m, i) => Math.max(m, i.p?.interior ? salas(i).length : 0), 0);
export const sitioDe = (it, s, x = 0, y = s.y) => { const q = alli(it, x, y); return [q[0], q[1], it.z + s.z]; };

/** Contorno de una pieza, o el de sus salas si `dentro`. A las torres se les perdona un poco: su muro asomando en una sala queda bien; un tejado, no. */
function contorno(it, dentro) {
  const S = dentro ? salas(it)[0] : null, [w, d] = S ? [S.w, S.d] : itemSize(it), ox = S?.x || 0, oy = S?.y || 0, m = dentro ? -.06 : it.type === 'ctorre' || it.type === 'chomenaje' ? -.35 : 0;
  if (it.type === 'ctorre') { const r = (S ? Math.min(w, d) * .69 : w / 2) + m; return Array.from({ length: 16 }, (_, i) => alli(it, r * Math.cos(i * Math.PI / 8), r * Math.sin(i * Math.PI / 8))); }
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => alli(it, ox + x * (w / 2 + m), oy + y * (d / 2 + m)));
}
const chocan = (A, B) => ![A, B].some(P => P.some((p, i) => { const q = P[(i + 1) % P.length], e = [q[1] - p[1], p[0] - q[0]], pr = L => L.map(v => v[0] * e[0] + v[1] * e[1]), a = pr(A), b = pr(B); return Math.max(...a) <= Math.min(...b) || Math.max(...b) <= Math.min(...a); }));
/** ¿Se mete `g` en las salas de `h`? */
const invade = (g, h) => g.z < h.z + h.p.h * .9 && g.z + g.p.h > h.z + .5 && chocan(contorno(g), contorno(h, true));
/**
 * Los edificios macizos se construyen encajados unos en otros. Antes de vaciarlos, se acortan murallas y palacios
 * por el lado que toca, sin mover el otro extremo, y las torres se apartan. `mover(it, fn)` se lleva lo que tengan encima.
 */
export function despejar(items, mover) {
  const obra = items.filter(i => OBRA.has(i.type) && ['ctorre', 'chomenaje', 'cpalacio', 'cmuralla'].includes(i.type)), huecas = obra.filter(i => HUECAS.has(i.type)); huecas.forEach(i => { i.p.interior = true; });
  const mal = (a, b) => (a.p.interior && salas(a).length && invade(b, a)) || (b.p.interior && salas(b).length && invade(a, b)), area = i => i.p.w * (i.p.d || i.p.w);
  const recorta = (it, otra) => { // el recorte más corto que la libra, por cualquiera de sus lados
    const ejes = it.type === 'cmuralla' ? ['w'] : ['w', 'd'], [w, d] = [it.p.w, it.p.d], c = Math.cos(it.rot * RAD), s = Math.sin(it.rot * RAD), dx = otra.x - it.x, dy = otra.y - it.y, u = [dx * c + dy * s, -dx * s + dy * c]; let best = null;
    for (const e of ejes) { const k = e === 'w' ? 0 : 1, lado = Math.sign(u[k]) || 1, max = Math.min(4, it.p[e] * .4); for (let t = .1; t <= max && (!best || t < best.t); t += .1) { const q = { ...it, p: { ...it.p, [e]: it.p[e] - t } }, v = [0, 0]; v[k] = -lado * t / 2; [q.x, q.y] = alli(it, ...v); if (!mal(q, otra)) best = { t, q }; } }
    if (!best) return false; mover(it, i => { i.x = best.q.x; i.y = best.q.y; i.p.w = best.q.p.w; if (d) i.p.d = best.q.p.d; }); return true;
  };
  const aparta = (it, otra) => { const x = it.x, y = it.y, l = Math.hypot(x - otra.x, y - otra.y); if (l < .5) return; for (let t = .1; t <= 3; t += .1) { const q = { ...it, x: x + (x - otra.x) / l * t, y: y + (y - otra.y) / l * t }; if (!mal(q, otra)) return mover(it, i => { i.x = q.x; i.y = q.y; }); } };
  for (let v = 0; v < 2; v++) for (const [n, a] of obra.entries()) for (const b of obra.slice(n + 1)) {
    if (a.type === 'cmuralla' && b.type === 'cmuralla' || Math.hypot(a.x - b.x, a.y - b.y) > area(a) ** .5 + area(b) ** .5 + a.p.w + b.p.w || !mal(a, b)) continue;
    const L = [a, b].sort((p, q) => (q.type === 'cmuralla') - (p.type === 'cmuralla') || (q.type === 'cpalacio') - (p.type === 'cpalacio') || area(p) - area(q));
    if (['cmuralla', 'cpalacio'].includes(L[0].type) && recorta(...L)) continue; const t = L.filter(i => i.type === 'ctorre').sort((p, q) => area(p) - area(q))[0]; if (t) aparta(t, t === a ? b : a); else aparta(...L);
  }
  return items;
}

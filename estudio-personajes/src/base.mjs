// Cuerpos base: volúmenes sencillos en 3D que se dibujan como piezas 2D desde cualquier dirección.
import { BONES, cameraMatrix, vec3 } from './core.mjs';
export const STAGE = { w: 512, h: 640, cx: 256, ground: 560 };
export const RES = 2;

export const BODIES = {
  heroico: { name: 'Heroico', head: 40, thigh: 82, shin: 82, torso: 120, shoulder: 52, waist: 30, depth: 30, arm: 62, limb: 15 },
  normal: { name: 'Normal', head: 47, thigh: 68, shin: 68, torso: 104, shoulder: 42, waist: 29, depth: 28, arm: 53, limb: 14 },
  chibi: { name: 'Chibi', head: 78, thigh: 32, shin: 34, torso: 74, shoulder: 36, waist: 33, depth: 32, arm: 35, limb: 15 },
  robusto: { name: 'Robusto', head: 43, thigh: 58, shin: 60, torso: 122, shoulder: 62, waist: 52, depth: 42, arm: 58, limb: 21 },
  atletica: { name: 'Atlética', head: 43, thigh: 76, shin: 76, torso: 104, shoulder: 38, waist: 25, hips: 33, depth: 22, arm: 56, limb: 11.5 },
  curvas: { name: 'Con curvas', head: 45, thigh: 68, shin: 66, torso: 100, shoulder: 39, waist: 29, hips: 42, depth: 28, arm: 52, limb: 14 },
  nino: { name: 'Infantil', head: 54, thigh: 44, shin: 44, torso: 74, shoulder: 31, waist: 25, depth: 23, arm: 39, limb: 11.5 },
  mini: { name: 'Mini', head: 84, thigh: 16, shin: 22, torso: 50, shoulder: 32, waist: 31, depth: 27, arm: 25, limb: 14 },
  enano: { name: 'Enano', head: 53, thigh: 30, shin: 32, torso: 90, shoulder: 56, waist: 47, depth: 38, arm: 45, limb: 20 },
  gigante: { name: 'Gigante', head: 35, thigh: 76, shin: 76, torso: 148, shoulder: 78, waist: 52, depth: 44, arm: 80, limb: 25 },
  duende: { name: 'Duende', head: 60, thigh: 34, shin: 38, torso: 66, shoulder: 31, waist: 29, depth: 26, arm: 50, limb: 9.5 },
  esbelto: { name: 'Esbelto', head: 42, thigh: 84, shin: 86, torso: 108, shoulder: 34, waist: 22, depth: 22, arm: 60, limb: 10.5 },
};
// line: grosor del contorno; ink: su color; shadow: suave, dura, volumen o ninguna; map: cómo trata los colores.
export const STYLES = {
  epico: { name: 'Épico', line: 3.2, ink: '#120f18', shadow: 'dura' },
  contorno: { name: 'Contorno', line: 3.2, shadow: 'suave' },
  comic: { name: 'Cómic', line: 5, ink: '#15131c', shadow: 'dura' },
  plano: { name: 'Plano', line: 0, shadow: 'suave' },
  minimo: { name: 'Mínimo', line: 0, shadow: 'ninguna' },
  volumen: { name: 'Volumen', line: 0, shadow: 'volumen' },
  pastel: { name: 'Pastel', line: 2.4, shadow: 'suave', map: 'pastel' },
  oscuro: { name: 'Oscuro', line: 3.6, ink: '#0d0b14', shadow: 'dura', map: 'oscuro' },
  tinta: { name: 'Manga B/N', line: 3, ink: '#111111', shadow: 'dura', map: 'gris' },
  silueta: { name: 'Silueta', line: 0, shadow: 'ninguna', map: 'silueta' },
  maniqui: { name: 'Maniquí', line: 1.6, ink: '#7d8696', shadow: 'suave', map: 'maniqui' },
};
export const HAIRS = { corto: 'Corto', puntas: 'En puntas', largo: 'Largo', coleta: 'Coleta', mono: 'Moño', cresta: 'Cresta', rizado: 'Rizado', calvo: 'Sin pelo', melena: 'Melena salvaje', trenzas: 'Trenzas' };
export const ITEMS = { nada: 'Nada', espada: 'Espada', daga: 'Daga', hacha: 'Hacha', maza: 'Maza', martillo: 'Martillo', lanza: 'Lanza', baston: 'Bastón', horca: 'Horca', azada: 'Azada', mandoble: 'Mandoble', espadaMaldita: 'Espada maldita', katana: 'Katana', hachaDoble: 'Hacha doble', alabarda: 'Alabarda', guadana: 'Guadaña', tridente: 'Tridente', arco: 'Arco', bastonCraneo: 'Bastón de calavera' };
export const OFFHAND = { nada: 'Nada', escudo: 'Escudo redondo', escudoLargo: 'Escudo largo', cubo: 'Cubo', farol: 'Farol', escudoPuas: 'Escudo con púas', daga: 'Daga', libro: 'Libro de hechizos', llama: 'Llama mágica' };
export const OUTFITS = { basica: 'Camisa', tirantes: 'Sin mangas', tunica: 'Túnica', toga: 'Toga larga', vestido: 'Vestido', peto: 'Peto de campo', delantal: 'Delantal', cuero: 'Cuero', armadura: 'Armadura de placas', placas: 'Armadura oscura', malla: 'Cota de malla', pieles: 'Pieles', cazador: 'Abrigo de cazador', habito: 'Hábito', desnudo: 'Sin ropa (criaturas)', huesos: 'Huesos' };
export const EARS = { normal: 'Normales', elfo: 'Puntiagudas', gato: 'De gato', ninguna: 'Sin orejas' };
export const HEADGEAR = { nada: 'Nada', cuernos: 'Cuernos', casco: 'Casco', yelmo: 'Yelmo cerrado', corona: 'Corona', paja: 'Sombrero de paja', panuelo: 'Pañuelo', capucha: 'Capucha', sombrero: 'Sombrero de mago', granYelmo: 'Gran yelmo', cornudo: 'Yelmo con cuernos', alado: 'Casco alado', kabuto: 'Kabuto', craneo: 'Cráneo de bestia', ala: 'Sombrero de ala ancha', mascara: 'Máscara' };
export const BACKS = { nada: 'Nada', capa: 'Capa', mochila: 'Mochila', alas: 'Alas de murciélago', capaRota: 'Capa rasgada', capaPiel: 'Capa con pieles', alasPlumas: 'Alas de plumas', carcaj: 'Carcaj', espadon: 'Espadón a la espalda' };
export const EYES = { normal: 'Normales', grandes: 'Grandes', puntos: 'Puntos', cuencas: 'Cuencas vacías', brillantes: 'Brillantes' };
export const BEARDS = { nada: 'Nada', corta: 'Corta', larga: 'Larga' };
export const MOUTHS = { normal: 'Normal', colmillos: 'Colmillos', dientes: 'Dientes' };
export const SNOUTS = { nada: 'No', hocico: 'Automático', lobo: 'De lobo', toro: 'De toro', reptil: 'De reptil', oso: 'De oso', jabali: 'De jabalí' };
export const HIDES = { normal: 'Normal', pelaje: 'Pelaje', escamas: 'Escamas', piedra: 'Piedra', lava: 'Lava', hueso: 'Hueso', espectral: 'Espectral' };
export const FACES = { auto: 'Automático', joven: 'Juvenil', normal: 'Adulto', maduro: 'Maduro', curtido: 'Curtido con cicatriz', demacrado: 'Demacrado', bruto: 'Tosco' };
export const STANCES = { natural: 'Natural', firme: 'Firme', heroica: 'Heroica', combate: 'Combate', amenazante: 'Amenazante' };
export const DETAIL = { epico: 'Épico', sencillo: 'Sencillo' };
export const OPTIONS = { face: FACES, stance: STANCES, detail: DETAIL, hide: HIDES, offhand: OFFHAND, mouth: MOUTHS, snout: SNOUTS, body: BODIES, style: STYLES, hair: HAIRS, item: ITEMS, outfit: OUTFITS, ears: EARS, headgear: HEADGEAR, back: BACKS, eyeStyle: EYES, beard: BEARDS };
export const DEFAULT_BASE = { forged: null, forgedOff: null, metal: 'acero', effect: 'nada', guard: 'auto', orn: 'nada', emblem: 'nada', place: 'vertical', face: 'auto', stance: 'natural', detail: 'epico', hide: 'normal', kind: 'personaje', species: '', headK: 100, bulk: 100, legK: 100, offhand: 'nada', mouth: 'normal', snout: 'nada', body: 'normal', style: 'contorno', hair: 'corto', item: 'nada', outfit: 'basica', ears: 'normal', headgear: 'nada', back: 'nada', eyeStyle: 'normal', beard: 'nada',
  skin: '#e9b48c', hairColor: '#4a2f2a', top: '#c8453b', bottom: '#33425c', boots: '#5b3b2c', eyes: '#2b2f3a', accent: '#3f6d8e' };

export const PARTS = [
  ['peloTrasero', 'Pelo trasero', 'cabeza'], ['cabeza', 'Cabeza', 'cabeza'], ['torso', 'Torso', 'torso'], ['cadera', 'Cadera', 'cadera'], ['espalda', 'Capa o mochila', 'torso'],
  ['brazoD', 'Brazo derecho', 'brazoD'], ['antebrazoD', 'Antebrazo derecho', 'antebrazoD'], ['objeto', 'Objeto en la mano', 'manoD'], ['escudo', 'Mano izquierda', 'manoI'],
  ['brazoI', 'Brazo izquierdo', 'brazoI'], ['antebrazoI', 'Antebrazo izquierdo', 'antebrazoI'],
  ['musloD', 'Muslo derecho', 'musloD'], ['pantorrillaD', 'Pantorrilla derecha', 'pantorrillaD'],
  ['musloI', 'Muslo izquierdo', 'musloI'], ['pantorrillaI', 'Pantorrilla izquierda', 'pantorrillaI'],
].map(([id, name, bone]) => ({ id, name, bone }));

export const RAD = Math.PI / 180;
const rgb = (hex) => { const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const toHex = (c) => '#' + c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
export const shade = (hex, f) => toHex(rgb(hex).map((v) => v + ((f < 0 ? 0 : 255) - v) * Math.abs(f)));
export function mapColor(mode, hex) {
  const c = rgb(hex), l = c[0] * .3 + c[1] * .59 + c[2] * .11;
  if (mode === 'maniqui') return '#c9ced8';
  if (mode === 'silueta') return '#23232e';
  if (mode === 'gris') { const v = Math.min(255, Math.round((l * 1.25 + 12) / 42) * 42); return toHex([v, v, v]); }
  if (mode === 'pastel') return toHex(c.map((v) => (l + (v - l) * .8) * .55 + 255 * .45));
  if (mode === 'oscuro') return toHex(c.map((v, i) => (l + (v - l) * .6) * .62 + [6, 5, 16][i]));
  return hex;
}
export function hull(pts) {
  const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]), half = (list) => {
    const h = [];
    for (const q of list) { while (h.length > 1 && (h.at(-1)[0] - h.at(-2)[0]) * (q[1] - h.at(-2)[1]) - (h.at(-1)[1] - h.at(-2)[1]) * (q[0] - h.at(-2)[0]) <= 0) h.pop(); h.push(q); }
    h.pop(); return h;
  };
  return [...half(p), ...half(p.reverse())];
}
export const poly = (pts) => { const p = new Path2D(); pts.forEach((q, i) => (i ? p.lineTo(q[0], q[1]) : p.moveTo(q[0], q[1]))); p.closePath(); return p; };

export function trim(canvas, scale = RES) {
  const { width: w, height: h } = canvas, d = canvas.getContext('2d').getImageData(0, 0, w, h).data;
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) return null;
  const c = newCanvas(x1 - x0 + 1, y1 - y0 + 1);
  c.getContext('2d').drawImage(canvas, -x0, -y0);
  return { canvas: c, x: x0 / scale, y: y0 / scale, w: c.width / scale, h: c.height / scale };
}
export function newCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d', { willReadFrequently: true }); return c; }

export const metrics = (base) => {
  const D = BODIES[base.body] ?? BODIES.normal, kh = base.headK / 100, kb = base.bulk / 100, kl = base.legK / 100;
  const B = { ...D, head: D.head * kh, thigh: D.thigh * kl, shin: D.shin * kl, shoulder: D.shoulder * (.35 + .65 * kb), waist: D.waist * kb, hips: (D.hips ?? D.waist) * kb, depth: D.depth * kb, limb: D.limb * (.25 + .75 * kb) * (base.outfit === 'huesos' ? .62 : 1) };
  const foot = 13, hip = -(B.thigh + B.shin + foot), neck = hip - B.torso;
  return { B, foot, hip, neck, headY: neck - B.head * .86, height: -(neck - B.head * 1.86), leg: B.thigh + B.shin };
};

// Herramientas de dibujo comunes a personajes y criaturas.
const scratch = {};
const reuse = (k, w, h) => { const c = (scratch[k] ??= newCanvas(w, h)), g = c.getContext('2d', { willReadFrequently: true }); g.reset(); return [c, g]; };
export function makeKit(base, angle, pitch, defs) {
  const C = cameraMatrix(angle, pitch), P = (x, y, z) => { const v = vec3(C, x, y, z); return [v[0] + STAGE.cx, v[1] + STAGE.ground, v[2]]; };
  const st = STYLES[base.style] ?? STYLES.contorno, line = st.line, man = st.map === 'maniqui', sil = st.map === 'silueta';
  const col = (c) => mapColor(st.map, c), ink = (c) => st.ink ?? shade(col(c), -.62), parts = [];
  const facing = (lon) => vec3(C, Math.sin(lon * RAD), 0, Math.cos(lon * RAD))[2];

  function part(id, z, bias, draw) {
    const [c, g] = reuse('big', STAGE.w * RES, STAGE.h * RES);
    g.scale(RES, RES); g.lineJoin = g.lineCap = 'round'; draw(g);
    // Límites aproximados en una copia pequeña: leer la grande entera sería lento.
    const N = 8, [sm, sg] = reuse('small', c.width / N, c.height / N); sg.imageSmoothingQuality = 'medium'; sg.drawImage(c, 0, 0, sm.width, sm.height);
    const d = sg.getImageData(0, 0, sm.width, sm.height).data; let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
    for (let i = 3; i < d.length; i += 4) if (d[i]) { const x = ((i - 3) / 4) % sm.width, y = ((i - 3) / 4 / sm.width) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < 0) return;
    x0 = Math.max(0, x0 - 1) * N; y0 = Math.max(0, y0 - 1) * N; x1 = Math.min(sm.width, x1 + 2) * N; y1 = Math.min(sm.height, y1 + 2) * N;
    const out = newCanvas(x1 - x0, y1 - y0); out.getContext('2d').drawImage(c, -x0, -y0);
    parts.push({ ...defs.find((p) => p.id === id), canvas: out, x: x0 / RES, y: y0 / RES, w: out.width / RES, h: out.height / RES, depth: z + bias });
  }
  const fill = (g, path, color, noLine) => {
    if (line && !noLine) { g.strokeStyle = ink(color); g.lineWidth = line * 2; g.stroke(path); }
    g.fillStyle = col(color); g.fill(path);
    if (st.shadow === 'ninguna') return;
    // La luz llega desde arriba a la izquierda: la sombra es la pieza menos ella misma desplazada.
    const crescent = (dx, dy, style) => { g.save(); g.clip(path); g.translate(dx, dy); g.fillStyle = style; const inv = new Path2D(); inv.rect(-900, -900, 2400, 2400); inv.addPath(path); g.fill(inv, 'evenodd'); g.restore(); };
    if (st.shadow === 'suave') crescent(-7, -4, 'rgba(20,16,50,.16)');
    if (st.shadow === 'dura') { crescent(-9, -5, 'rgba(12,8,36,.36)'); crescent(3, 3, 'rgba(255,255,255,.16)'); }
    if (st.shadow === 'volumen') { for (let i = 1; i <= 7; i++) crescent(-i * 2.2, -i * 1.4, 'rgba(24,14,60,.075)'); for (let i = 1; i <= 4; i++) crescent(i * 1.3, i * 1.2, 'rgba(255,255,255,.075)'); }
  };
  const capsule = (a, b, r0, r1) => {
    const pts = [];
    for (let i = 0; i < 28; i++) { const t = (i / 28) * Math.PI * 2; pts.push([a[0] + Math.cos(t) * r0, a[1] + Math.sin(t) * r0], [b[0] + Math.cos(t) * r1, b[1] + Math.sin(t) * r1]); }
    return poly(hull(pts));
  };
  // Varias formas unidas con un solo contorno y una sola sombra.
  const fillAll = (g, paths, color) => {
    if (line) { g.strokeStyle = ink(color); g.lineWidth = line * 2; for (const p of paths) g.stroke(p); }
    g.fillStyle = col(color); for (const p of paths) g.fill(p);
    if (st.shadow === 'ninguna') return;
    const [c, q] = reuse('shade', STAGE.w * RES, STAGE.h * RES), all = new Path2D(); for (const p of paths) all.addPath(p);
    q.scale(RES, RES); q.fillStyle = st.shadow === 'dura' ? 'rgba(12,8,36,.36)' : st.shadow === 'volumen' ? 'rgba(24,14,60,.32)' : 'rgba(20,16,50,.16)'; q.fillRect(0, 0, STAGE.w, STAGE.h);
    q.globalCompositeOperation = 'destination-out'; q.fillStyle = '#000'; q.translate(-7, -4); for (const p of paths) q.fill(p);
    g.save(); g.clip(all); g.drawImage(c, 0, 0, STAGE.w, STAGE.h); g.restore();
  };
  const tube = (pts) => pts.slice(1).map((b, i) => capsule(P(...pts[i]), P(...b), pts[i][3], b[3]));
  const ell = ([x, y, z], rx, ry = rx, rz = rx) => { const q = []; for (let i = 0; i <= 10; i++) { const a = (i / 10 - .5) * Math.PI, c = Math.cos(a); for (let j = 0; j < 20; j++) { const b = j / 10 * Math.PI; q.push(P(x + Math.cos(b) * c * rx, y + Math.sin(a) * ry, z + Math.sin(b) * c * rz)); } } return poly(hull(q)); };
  // Punto sobre un elipsoide según longitud y latitud; el cuarto valor es cuánto mira al espectador.
  const on = ([x, y, z], rx, ry, rz, lon, lat, k = 1) => { const n = [Math.sin(lon * RAD) * Math.cos(lat * RAD), -Math.sin(lat * RAD), Math.cos(lon * RAD) * Math.cos(lat * RAD)]; return [...P(x + n[0] * rx * k, y + n[1] * ry * k, z + n[2] * rz * k), vec3(C, ...n)[2]]; };
  // Tronco: anillos elípticos a varias alturas y su contorno.
  const rings = (list) => poly(hull(list.flatMap(([y, w, d]) => Array.from({ length: 40 }, (_, i) => P(Math.cos(i / 40 * Math.PI * 2) * w, y, Math.sin(i / 40 * Math.PI * 2) * d)))));
  // Igual, pero cada anillo puede estar adelantado o retrasado: [y, ancho, fondo, z].
  const rings3 = (list) => poly(hull(list.flatMap(([y, w, d, z]) => Array.from({ length: 32 }, (_, i) => P(Math.cos(i / 16 * Math.PI) * w, y, z + Math.sin(i / 16 * Math.PI) * d)))));
  // Ala de membrana; k = -1 derecha, 1 izquierda.
  const wing = (g, [x, y, z], k, span, color, bone) => {
    const q = (a, b, c) => P(x + k * a * span, y + b * span, z + c * span), s = q(0, 0, 0), w = q(.5, -.62, -.12), tips = [q(1.12, -.62, -.42), q(1.02, -.08, -.55), q(.62, .16, -.55), q(.12, .2, -.4)], m = new Path2D();
    m.moveTo(s[0], s[1]); m.lineTo(w[0], w[1]); m.lineTo(tips[0][0], tips[0][1]);
    for (let i = 1; i < 4; i++) { const a = tips[i - 1], b = tips[i], cx = (a[0] + b[0]) / 2 * .72 + w[0] * .28, cy = (a[1] + b[1]) / 2 * .72 + w[1] * .28; m.quadraticCurveTo(cx, cy, b[0], b[1]); }
    m.closePath(); fill(g, m, color); const t = span * .035; fillAll(g, [capsule(s, w, t * 1.5, t * 1.2), ...tips.slice(0, 3).map((e) => capsule(w, e, t, t * .35))], bone);
  };
  const joint = (J, tips) => Object.fromEntries(Object.entries(J).map(([id, q]) => { const p = P(...q); return [id, { x: p[0], y: p[1], z: p[2], tip: vec3(C, ...tips[id]) }]; }));
  return { C, P, st, line, man, sil, col, ink, parts, facing, part, fill, fillAll, capsule, tube, ell, on, rings, rings3, wing, joint };
}

// El acabado sencillo no tiene dibujo para las opciones épicas: usa la más parecida.
const NEAR = { item: { mandoble: 'espada', espadaMaldita: 'espada', katana: 'espada', hachaDoble: 'hacha', alabarda: 'lanza', guadana: 'hacha', tridente: 'horca', arco: 'lanza', bastonCraneo: 'baston' }, offhand: { escudoPuas: 'escudoLargo', daga: 'nada', libro: 'nada', llama: 'farol' }, outfit: { placas: 'armadura', malla: 'armadura', pieles: 'tirantes', cazador: 'cuero', habito: 'toga', desnudo: 'tirantes' }, headgear: { granYelmo: 'yelmo', cornudo: 'yelmo', alado: 'casco', kabuto: 'casco', craneo: 'cuernos', ala: 'paja', mascara: 'nada' }, back: { capaRota: 'capa', capaPiel: 'capa', alasPlumas: 'alas', carcaj: 'mochila', espadon: 'nada' }, eyeStyle: { brillantes: 'normal' }, hair: { melena: 'largo', trenzas: 'largo' }, snout: { lobo: 'hocico', toro: 'hocico', reptil: 'hocico', oso: 'hocico', jabali: 'hocico' } };
export function buildHumanoid(full, angle, pitch) {
  const base = { ...full }; for (const k in NEAR) base[k] = NEAR[k][base[k]] ?? base[k];
  const { B, foot, hip, neck, headY } = metrics(base), kit = makeKit(base, angle, pitch, PARTS), { C, P, line, man, sil, col, ink, parts, facing, part, fill, fillAll, capsule, tube, rings, rings3, wing } = kit;
  const fit = base.outfit, W = B.hips, METAL = '#b4bfcc', LEATHER = '#8a5d3b', armor = fit === 'armadura', bones = fit === 'huesos', robe = fit === 'toga' || fit === 'vestido', skirt = robe || fit === 'tunica' || fit === 'delantal' || fit === 'cuero';
  const { skin, hairColor: hairC, top, accent } = base, bottom = bones ? skin : base.bottom, boots = bones ? skin : armor ? shade(METAL, -.12) : base.boots, sleeve = fit === 'tirantes' || fit === 'cuero' || bones ? skin : top;
  const mid = (a, b) => (a[2] + b[2]) / 2;

  const J = { cadera: [0, hip - 6, 0], torso: [0, hip - 10, 0], cabeza: [0, neck + 2, 0] }, tips = { cadera: [0, 14, 0], torso: [0, -B.torso * .55, 0], cabeza: [0, headY - neck, 0] };
  const hand = {};
  for (const [s, k] of [['D', -1], ['I', 1]]) {
    const lx = k * (W * .52), sx = k * (B.shoulder + B.limb * .25), sy = neck + 15, ex = sx + k * 5;
    J['muslo' + s] = [lx, hip, 0]; J['pantorrilla' + s] = [lx, hip + B.thigh, 0];
    J['brazo' + s] = [sx, sy, 0]; J['antebrazo' + s] = [ex, sy + B.arm, 0];
    tips['muslo' + s] = [0, B.thigh, 0]; tips['pantorrilla' + s] = [0, B.shin, 0];
    tips['brazo' + s] = [k * 5, B.arm, 0]; tips['antebrazo' + s] = [k * 2, B.arm, 0];
    const h0 = P(lx, hip, 0), kn = P(lx, hip + B.thigh, 0), an = P(lx, hip + B.thigh + B.shin, 0), toe = P(lx + k * 2, -foot + 3, B.limb * 1.15);
    part('muslo' + s, mid(h0, kn), -4, (g) => fill(g, capsule(h0, kn, B.limb * 1.12, B.limb * .92), bottom));
    part('pantorrilla' + s, mid(kn, an), -3, (g) => {
      fill(g, capsule(kn, an, B.limb * .92, B.limb * .78), bottom);
      const cuff = P(lx, hip + B.thigh + B.shin * .52, 0), boot = new Path2D(); boot.addPath(capsule(cuff, an, B.limb * .98, B.limb * .86)); boot.addPath(capsule(an, toe, B.limb * .86, B.limb * .7));
      fill(g, boot, boots);
      fill(g, capsule(an, toe, B.limb * .86, B.limb * .7), boots, true); fill(g, capsule(cuff, an, B.limb * .98, B.limb * .84), boots, true);
    });
    const a0 = P(sx, sy, 0), a1 = P(ex, sy + B.arm, 0), a2 = P(ex + k * 2, sy + B.arm * 1.86, 0); hand[s] = [ex + k * 2, sy + B.arm * 1.92, 0];
    part('brazo' + s, mid(a0, a1), 3, (g) => {
      fill(g, capsule(a0, a1, B.limb, B.limb * .82), sleeve);
      if (armor) fill(g, capsule(a0, P(sx + k * 2, sy + B.arm * .28, 0), B.limb * 1.4, B.limb * 1.15), METAL);
    });
    part('antebrazo' + s, mid(a1, a2), 4, (g) => {
      fill(g, capsule(a1, a2, B.limb * .8, B.limb * .68), skin);
      const h = P(...hand[s]); fill(g, capsule(h, h, B.limb * .86, B.limb * .86), skin);
      const c = P(ex, sy + B.arm * 1.12, 0);
      if (armor) fill(g, capsule(P(ex, sy + B.arm * 1.2, 0), a2, B.limb * .95, B.limb * .82), METAL);
      if (sleeve !== skin) fill(g, capsule(a1, c, B.limb * .86, B.limb * .84), top);
    });
  }

  const apron = (g, rows) => fill(g, poly(hull(rows.flatMap(([y, f]) => [-40, -20, 0, 20, 40].map((l) => P(Math.sin(l * RAD) * B.waist * f * 1.25, y, Math.cos(l * RAD) * B.depth * f * 1.08))))), '#e6dcc6');
  part('cadera', P(0, hip, 0)[2], -2, (g) => {
    fill(g, rings([[hip - 16, B.waist, B.depth * .9], [hip + 4, W * 1.08, B.depth], [hip + 14, W * .8, B.depth * .75]]), bottom);
    if (skirt) { const len = robe ? B.thigh + B.shin * .82 : B.thigh * (fit === 'cuero' ? .5 : .72), f = robe ? 1.75 : 1.4; fill(g, rings([[hip - 12, B.waist * 1.04, B.depth * .95], [hip + 6, W * 1.14, B.depth * 1.06], [hip + len, W * f, B.depth * f]]), fit === 'cuero' ? LEATHER : fit === 'delantal' ? bottom : top); }
    if (fit === 'delantal' && facing(0) > .15) apron(g, [[hip - 14, .82], [hip + B.thigh * .66, 1.22]]);
    if (fit === 'toga' && facing(0) > .1 && !sil && !man) { const a = P(0, hip - 8, B.depth), b = P(0, hip + B.thigh + B.shin * .8, B.depth * 1.75); g.strokeStyle = col(accent); g.lineWidth = 9 * Math.max(.3, facing(0)); g.lineCap = 'butt'; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); }
    if (armor) for (const [lo, dy] of [[-42, 0], [42, 0], [138, 0], [-138, 0]]) { const c = Math.cos(lo * RAD), n = Math.sin(lo * RAD), q = (w, y) => P(n * W * w * 1.15, y, c * B.depth * w * 1.15); if (vec3(C, n, 0, c)[2] > 0) fill(g, capsule(q(1, hip - 4), q(1.15, hip + 16), W * .34, W * .28), METAL); }
  });
  const profile = [[neck + 4, B.shoulder * .55, B.depth * .6], [neck + 14, B.shoulder * .95, B.depth * .92], [neck + B.torso * .42, (B.shoulder + B.waist) * .5, B.depth], [hip - 6, B.waist * 1.04, B.depth * .95]];
  const at = (y) => { for (let i = 1; i < profile.length; i++) if (y <= profile[i][0]) { const [a, b] = [profile[i - 1], profile[i]], u = (y - a[0]) / (b[0] - a[0]); return [a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u]; } return profile.at(-1).slice(1); };
  const onTorso = (lon, y) => { const [w, d] = at(y); return P(Math.sin(lon * RAD) * w, y, Math.cos(lon * RAD) * d); };
  part('torso', P(0, neck + B.torso / 2, 0)[2], 0, (g) => {
    const n0 = P(0, neck - 8, 0), n1 = P(0, neck + 8, 0);
    fill(g, capsule(n0, n1, B.limb * .78, B.limb * .85), skin);
    if (bones) {
      fill(g, capsule(P(0, neck, 0), P(0, hip, 0), 6, 7), skin);
      for (let i = 0; i < 5; i++) { const y = neck + 14 + i * B.torso * .125, w = B.shoulder * (.86 - i * .07), pts = []; for (let l = 0; l < 360; l += 12) pts.push([Math.sin(l * RAD) * w, y + 6 * Math.cos(l * RAD), Math.cos(l * RAD) * B.depth * .95]);
        for (const front of [false, true]) { g.beginPath(); let pen = false; pts.concat([pts[0]]).forEach((q) => { const v = P(...q); if ((vec3(C, q[0], 0, q[2])[2] >= -1) !== front) { pen = false; return; } pen ? g.lineTo(v[0], v[1]) : g.moveTo(v[0], v[1]); pen = true; }); if (line) { g.strokeStyle = ink(skin); g.lineWidth = 7 + line * 1.6; g.stroke(); } g.strokeStyle = col(front ? skin : shade(skin, -.3)); g.lineWidth = 7; g.stroke(); } }
      return;
    }
    const body = rings(profile); fill(g, body, armor ? METAL : fit === 'cuero' ? LEATHER : top);
    if (fit === 'peto' && !sil) for (const s of facing(0) > -.1 ? [1] : [-1]) { // peto por delante, tirantes cruzados por detrás
      const T = (l, y) => onTorso(s > 0 ? l : 180 + l, y); g.lineCap = 'butt'; g.strokeStyle = col(base.bottom); g.lineWidth = 8;
      for (const k of [-1, 1]) { const a = T(k * 34, neck + 6), b = T(k * (s > 0 ? 28 : -22), neck + B.torso * .42); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); }
      fill(g, poly(hull([-46, -22, 0, 22, 46].flatMap((l) => [T(l * (s > 0 ? 1 : .8), neck + B.torso * (s > 0 ? .4 : .62)), T(l * 1.25, hip - 7)]))), base.bottom);
    }
    if (fit === 'delantal' && facing(0) > .15) apron(g, [[neck + B.torso * .3, .78], [hip - 8, .84]]);
    g.save(); g.clip(body);
    // Cinturón y costura: detalles que indican hacia dónde mira.
    if (sil) { g.restore(); return; }
    const belt = [], yb = hip - 13;
    for (let l = 0; l < 360; l += 6) if (facing(l) > -.05) belt.push(onTorso(l, yb));
    belt.sort((a, b) => a[0] - b[0]); g.strokeStyle = man ? '#97a0b0' : col(shade(base.boots, -.2)); g.lineWidth = 9; g.beginPath(); belt.forEach((q) => g.lineTo(q[0], q[1])); g.stroke();
    if (facing(0) > .1) {
      g.strokeStyle = man ? '#8c95a5' : col(armor ? base.top : fit === 'toga' ? accent : shade(fit === 'cuero' ? LEATHER : base.top, -.38)); g.lineWidth = fit === 'delantal' || fit === 'peto' ? .01 : armor || fit === 'toga' ? 11 * Math.max(.35, facing(0)) : 2.5; g.beginPath();
      for (let y = neck + 12; y < hip - 18; y += 6) { const q = onTorso(0, y); g.lineTo(q[0], q[1]); } g.stroke();
      if (!man) { g.fillStyle = col('#e8c15a'); const q = onTorso(0, yb); g.fillRect(q[0] - 6 * Math.max(.4, facing(0)), q[1] - 5, 12 * Math.max(.4, facing(0)), 10); }
    }
    g.restore();
  });

  const rings3x = (x, list) => poly(hull(list.flatMap(([y, w]) => Array.from({ length: 24 }, (_, i) => P(x + Math.cos(i / 12 * Math.PI) * w, y, Math.sin(i / 12 * Math.PI) * w)))));
  if (base.back !== 'nada') {
    const away = facing(0) < 0, zb = -B.depth - 4;
    part('espalda', P(0, neck + B.torso * .5, zb)[2], away ? 10 : -10, (g) => {
      if (base.back === 'alas') { for (const k of [-1, 1]) wing(g, [k * 8, neck + B.torso * .32, zb], k, B.shoulder * 2.5, accent, shade(accent, -.3)); return; }
      if (base.back === 'capa') {
        const len = -foot - B.shin * .45, w = B.shoulder;
        fill(g, rings3([[neck + 8, w * .8, 7, -B.depth * .55], [neck + B.torso * .5, w * 1.08, 6, zb - 4], [len, w * 1.3, 8, zb - 16]]), accent);
        if (away && !man && !sil) { g.strokeStyle = col(shade(accent, -.3)); g.lineWidth = 2.2; for (const k of [-.45, 0, .45]) { const a = P(k * w * .9, neck + B.torso * .45, zb - 9), b = P(k * w * 1.4, len - 12, zb - 23); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); } }
      } else {
        const y0 = neck + 12, y1 = neck + B.torso * .74, w = B.shoulder * .66;
        fill(g, rings3([[y0, w * .8, 12, zb - 9], [y0 + 12, w, 16, zb - 11], [y1, w, 17, zb - 12]]), accent);
        if (away) { fill(g, rings3([[y0 + 4, w * .92, 14, zb - 14], [y0 + (y1 - y0) * .42, w * .9, 15, zb - 16]]), shade(accent, -.16)); const q = P(0, y0 + (y1 - y0) * .45, zb - 31); fill(g, capsule(q, q, 4.5, 4.5), '#e8c15a'); }
      }
    });
  }

  // Cabeza: puntos sobre una esfera, así cara y pelo giran con el personaje.
  const R = B.head, hc = P(0, headY, 0);
  const sph = (lon, lat, r = R) => P(Math.sin(lon * RAD) * Math.cos(lat * RAD) * r * .94, headY - Math.sin(lat * RAD) * r, Math.cos(lon * RAD) * Math.cos(lat * RAD) * r);
  const seen = (q) => q[2] - hc[2];
  // El pelo es la zona de la esfera por encima de una línea que da la vuelta a la cabeza.
  const hairShape = (edge, r) => {
    const f = (lon) => { const l = ((lon + 540) % 360) - 180; let i = 1; while (i < edge.length - 1 && edge[i][0] < l) i++; const [p, q] = [edge[i - 1], edge[i]]; return p[1] + (q[1] - p[1]) * (l - p[0]) / (q[0] - p[0]); };
    const q = Array.from({ length: 180 }, (_, i) => sph(i * 2, f(i * 2), r)), vis = q.map((v) => seen(v) >= 0);
    if (!vis.includes(true)) return ball(r);
    if (!vis.includes(false)) return poly(q);
    let best = [];
    for (let i = 0; i < 180; i++) if (vis[i] && !vis[(i + 179) % 180]) { const run = []; for (let j = i; vis[j % 180]; j++) run.push(q[j % 180]); if (run.length > best.length) best = run; }
    // Se cierra por el borde de la cabeza, pasando por arriba.
    const ang = (v) => Math.atan2(v[1] - hc[1], v[0] - hc[0]), T = Math.PI * 2, a0 = ang(best.at(-1)), a1 = ang(best[0]), cw = (x) => ((x % T) + T) % T;
    const span = cw(a1 - a0), dir = cw(-Math.PI / 2 - a0) < span ? span : span - T;
    for (let i = 0; i <= 40; i++) { const t = a0 + dir * i / 40; best.push([hc[0] + Math.cos(t) * r * .96, hc[1] + Math.sin(t) * r]); }
    return poly(best);
  };
  const ball = (r) => { const p = new Path2D(); p.ellipse(hc[0], hc[1], r * .95, r, 0, 0, Math.PI * 2); return p; };
  const gear = base.headgear, covered = ['casco', 'yelmo', 'capucha', 'sombrero', 'paja', 'panuelo'].includes(gear), hair = man || bones || gear === 'capucha' || gear === 'yelmo' ? 'calvo' : base.hair;
  if (hair === 'largo' || hair === 'coleta') {
    const c = hair === 'largo' ? P(0, headY + R * .75, -R * .72) : P(0, headY + R * .4, -R * 1.12);
    part('peloTrasero', c[2], hair === 'largo' && facing(0) < 0 && !covered ? 28 : 0, (g) => {
      if (hair === 'largo') {
        const pts = []; for (const [y, w, d] of [[-R * .5, .9, .8], [R * .5, .98, .8], [R * 1.35, 1.12, .6], [R * 1.75, .85, .4]]) for (let i = 0; i < 24; i++) { const t = i / 24 * Math.PI * 2; pts.push(P(Math.cos(t) * R * w, headY + y, -R * .45 + Math.sin(t) * R * d * .6)); }
        fill(g, poly(hull(pts)), hairC);
      } else { const a = P(0, headY - R * .25, -R * .95), b = P(0, headY + R * .55, -R * 1.35), d = P(0, headY + R * 1.35, -R * 1.1); fill(g, capsule(a, b, R * .2, R * .3), hairC); fill(g, capsule(b, d, R * .3, R * .07), hairC); }
    });
  }
  part('cabeza', hc[2], 25, (g) => {
    const band = (y, r0, c) => { if (man || sil) return; const q = []; for (let l = 0; l < 360; l += 6) if (facing(l) > 0) q.push(P(Math.sin(l * RAD) * r0, y, Math.cos(l * RAD) * r0)); q.sort((a, b) => a[0] - b[0]); g.strokeStyle = col(c); g.lineWidth = R * .14; g.lineCap = 'butt'; g.beginPath(); q.forEach((v) => g.lineTo(v[0], v[1])); g.stroke(); };
    const spike = (lo, la, reach, w, color) => fill(g, poly(hull([sph(lo - w, la, R), sph(lo + w, la, R), sph(lo, la - w * .7, R), sph(lo + w / 3, la + 10, R * reach)])), color);
    if (hair === 'puntas' && !covered) for (const [lo, la] of [[0, 62], [50, 45], [-50, 45], [100, 38], [-100, 38], [150, 30], [-150, 30], [180, 55], [90, 72], [-90, 72], [180, 5], [130, -5], [-130, -5]]) spike(lo, la, 1.42, 24, hairC);
    if (hair === 'rizado' && !covered) for (let i = 0; i < 26; i++) { const la = 82 - i * 4.6, lo = i * 137.5, l = ((lo + 540) % 360) - 180; if (Math.abs(l) < 74 && la < 34) continue; const q = sph(lo, la, R * 1.06); fill(g, capsule(q, q, R * .27, R * .27), hairC); }
    if (hair === 'mono' && !covered) { const q = P(0, headY - R * .98, -R * .62); fill(g, capsule(q, q, R * .38, R * .38), hairC); }
    // Orejas y cuernos: los del lado oculto se dibujan antes que la cabeza y los visibles después.
    const ears = (front) => {
      for (const k of [-1, 1]) {
        const e = sph(k * 88, -10, R * 1.02);
        if (base.ears !== 'ninguna' && !man && (seen(e) >= 0) === front && !bones && !['casco', 'yelmo', 'capucha'].includes(gear)) {
          if (base.ears === 'elfo') fill(g, poly(hull([sph(k * 80, 6, R * .98), sph(k * 84, -26, R * .98), sph(k * 98, -10, R), P(k * R * 1.62, headY - R * .3, -R * .35)])), skin);
          else if (base.ears === 'normal' && !['largo', 'rizado'].includes(hair) && seen(e) > -R * .3) fill(g, capsule(e, e, R * .16, R * .16), skin);
        }
        const c = sph(k * 48, 52, R);
        if (base.ears === 'gato' && !man && !covered && front) { const tri = (f) => { const m = P(k * R * .6, headY - R * .92, R * .1), v = f < 1 ? [sph(k * 22, 66, R), sph(k * 74, 42, R), P(k * R * .85, headY - R * 1.5, 0)] : [sph(k * 14, 70, R), sph(k * 70, 38, R), sph(k * 120, 50, R), sph(k * 50, 36, R), P(k * R * .85, headY - R * 1.55, -R * .05)]; return poly(hull(v).map((q) => [m[0] + (q[0] - m[0]) * f, m[1] + (q[1] - m[1]) * f])); }; fill(g, tri(1), hair === 'calvo' ? skin : hairC); if (facing(0) > .2) fill(g, tri(.5), shade(skin, .15), true); }
        if (gear === 'cuernos' && (seen(c) >= 0) === front) { const a = sph(k * 58, 38, R * .95), b = P(k * R * 1.28, headY - R * .92, R * .1), d = P(k * R * 1.2, headY - R * 1.55, R * .2); const horn = new Path2D(); horn.addPath(capsule(a, b, R * .2, R * .14)); horn.addPath(capsule(b, d, R * .14, R * .03)); fill(g, horn, '#d8ccb0'); fill(g, capsule(a, b, R * .2, R * .14), '#d8ccb0', true); }
      }
    };
    ears(false);
    fill(g, ball(R), skin);
    if (hair === 'cresta' && !covered) {
      const mo = (a, w, rr) => sph(a > 90 ? 180 - w : w, a > 90 ? 180 - a : a, R * rr), seg = []; for (let a = 34; a <= 206; a += 14) seg.push(a);
      const bits = seg.slice(1).map((a, i) => [mo(a, 0, 1)[2], poly(hull([mo(seg[i], -13, 1), mo(seg[i], 13, 1), mo(a, -13, 1), mo(a, 13, 1), mo((a + seg[i]) / 2 + 4, 0, 1.48), mo(seg[i], 0, 1.24), mo(a, 0, 1.24)]))]).filter(([z], i) => seen([0, 0, z]) > -R * .55 || (seg[i] > 50 && seg[i] < 130)); fillAll(g, bits.map((b) => b[1]), hairC);
    } else if (hair !== 'calvo') {
      const fringe = { puntas: [[-66, 0], [-52, 28], [-36, 6], [-20, 32], [-4, 8], [14, 34], [32, 8], [50, 28], [66, 0]], corto: [[-62, 12], [-50, 24], [-20, 32], [18, 20], [44, 28], [62, 12]], mono: [[-60, 14], [-40, 34], [0, 42], [40, 34], [60, 14]], rizado: [[-62, 14], [-46, 24], [-30, 20], [-14, 30], [2, 24], [18, 31], [34, 21], [48, 25], [62, 14]] }[hair] ?? [[-58, 4], [-44, 28], [-8, 38], [22, 24], [48, 20], [58, 4]];
      const short = hair === 'corto' || hair === 'rizado', nape = short ? -32 : -46, side = short || hair === 'mono' ? -14 : -34;
      const edge = [[-180, nape], [-120, nape + 4], [-84, side], [-70, side], ...fringe, [70, side], [84, side], [120, nape + 4], [180, nape]];
      fill(g, hairShape(edge, R * 1.05), hairC);
    }
    if (man) { // líneas de construcción
      g.save(); g.clip(ball(R)); g.strokeStyle = '#8c95a5'; g.lineWidth = 1.6;
      for (const pts of [Array.from({ length: 37 }, (_, i) => [0, -90 + i * 5]), Array.from({ length: 73 }, (_, i) => [i * 5, -6])]) { g.beginPath(); let on = false; for (const [lo, la] of pts) { const q = sph(lo, la); if (seen(q) < 0) { on = false; continue; } on ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); on = true; } g.stroke(); }
      g.restore();
    }
    if (base.beard !== 'nada' && !man) {
      // Se dibuja solo la parte visible de la mandíbula, más un mechón que cuelga.
      const long = base.beard === 'larga', r1 = R * 1.04, face = [];
      for (let lo = -72; lo <= 72; lo += 6) for (const la of [-34 - 7 * Math.cos(lo * RAD), -52, -74]) { const q = sph(lo, la, r1); if (seen(q) > -R * .1) face.push(q); }
      if (face.length > 6 && facing(0) > -.4) { const tipB = P(0, headY + R * (long ? 1.85 : 1.12), R * .72), tl = P(-R * .32, headY + R * (long ? 1.3 : 1), R * .75), tr = P(R * .32, headY + R * (long ? 1.3 : 1), R * .75); fill(g, poly(hull([...face, tipB, tl, tr])), hairC); }
    }
    if (gear !== 'yelmo') for (const k of [-1, 1]) {
      const e = sph(k * 24, -9), v = seen(e) / R; if (v < .25 || sil) continue;
      if ((base.eyeStyle === 'cuencas' || bones) && !man) { g.fillStyle = '#17131c'; g.beginPath(); g.ellipse(e[0], e[1], R * .2 * Math.min(1, v * 1.15), R * .23, 0, 0, 7); g.fill(); g.fillStyle = col(base.eyes); g.beginPath(); g.arc(e[0], e[1] + R * .02, R * .055, 0, 7); g.fill(); continue; }
      const big = base.eyeStyle === 'grandes', dot = base.eyeStyle === 'puntos', vw = Math.min(1, v * 1.15), w = R * (big ? .17 : dot ? .085 : .125) * vw, h = R * (big ? .27 : dot ? .1 : .2), up = big ? 16 : 10;
      const oval = (x, y, a, b, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, a, b, 0, 0, Math.PI * 2); g.fill(); };
      if (big && !man) { oval(e[0], e[1], w * 1.28, h * 1.1, col('#2a2030')); oval(e[0], e[1] + h * .08, w * 1.12, h * .98, col('#ffffff')); }
      oval(e[0], e[1] + (big ? h * .1 : 0), w, h * (big ? .86 : 1), man ? '#7d8696' : col(base.eyes));
      if (big && !man) oval(e[0], e[1] + h * .18, w * .5, h * .42, col('#17131f'));
      if (!man && !dot && v > .5) { g.fillStyle = '#fff'; g.beginPath(); g.arc(e[0] + w * .25, e[1] - h * .4, R * .045, 0, Math.PI * 2); g.fill();
        const b0 = sph(k * 14, up + 4), b1 = sph(k * 36, up); g.strokeStyle = col(shade(base.hairColor, -.25)); g.lineWidth = R * .06; g.beginPath(); g.moveTo(b0[0], b0[1]); g.lineTo(b1[0], b1[1]); g.stroke(); }
    }
    const snout = base.snout === 'hocico';
    if (snout) { // hocico: sale hacia delante desde el centro de la cara
      const a = P(0, headY + R * .34, R * .6), b = P(0, headY + R * .42, R * 1.18); if (facing(0) > -.35) { fill(g, capsule(a, b, R * .46, R * .38), shade(skin, .18)); if (!sil && !man && facing(0) > -.1) for (const k of [-1, 1]) { const n = P(k * R * .16, headY + R * .3, R * 1.5); g.fillStyle = col(shade(skin, -.6)); g.beginPath(); g.ellipse(n[0], n[1], R * .06, R * .08, 0, 0, 7); g.fill(); } }
    }
    if (bones && facing(0) > .1 && !man) { const n = sph(0, -24); g.fillStyle = '#17131c'; g.beginPath(); g.moveTo(n[0], n[1] - R * .1); g.lineTo(n[0] + R * .08, n[1] + R * .06); g.lineTo(n[0] - R * .08, n[1] + R * .06); g.fill(); }
    if ((base.mouth !== 'normal' || bones) && !man && !sil) {
      const z = snout ? null : -46, at2 = (lo, dy) => (snout ? P(Math.sin(lo * RAD) * R * .52, headY + R * (.62 - dy), R * (1.05 + .4 * Math.cos(lo * RAD))) : sph(lo, z + dy * 58)), vis = (q) => facing(0) > -.05 && (snout || seen(q) > R * .08);
      if (base.mouth === 'colmillos' && !bones) { for (const k of [-1, 1]) { const q = [at2(k * 20, 0), at2(k * 30, 0), at2(k * 27, .32)]; if (q.every(vis)) fill(g, poly(q), '#f4ecd6'); } }
      else { const row = [-26, -17, -8, 1, 10, 19, 28].map((l) => at2(l, 0)).filter(vis); if (row.length > 1) { g.lineCap = 'butt'; g.strokeStyle = '#17131c'; g.lineWidth = R * .19; g.beginPath(); row.forEach((q) => g.lineTo(q[0], q[1])); g.stroke(); g.strokeStyle = '#f4ecd6'; g.lineWidth = R * .13; g.setLineDash([R * .085, R * .03]); g.stroke(); g.setLineDash([]); } }
    }
    const m0 = sph(-9, -40), m1 = sph(9, -40), mm = sph(0, -45);
    if (seen(mm) > R * .1 && !man && !sil && !snout && !bones && base.mouth !== 'dientes' && base.beard !== 'larga') { g.strokeStyle = col(shade(base.skin, -.5)); g.lineWidth = R * .05; g.beginPath(); g.moveTo(m0[0], m0[1]); g.quadraticCurveTo(mm[0], mm[1], m1[0], m1[1]); g.stroke(); }
    ears(true);
    if (gear === 'casco') {
      fill(g, hairShape([[-180, -48], [-100, -44], [-62, -40], [-54, 14], [-10, 20], [0, 8], [10, 20], [54, 14], [62, -40], [100, -44], [180, -48]], R * 1.13), METAL);
      const crest = []; for (let i = 0; i <= 20; i++) { const a = -30 + i * 10, on = (rr) => P(0, headY - Math.sin(a * RAD + .5) * R * rr, Math.cos(a * RAD + .5) * R * rr); crest.push(on(1.1), on(1.27)); }
      const vis = crest.filter((q) => seen(q) > -R * .25 || q[1] < hc[1] - R); if (vis.length > 4) for (let i = 0; i + 3 < crest.length; i += 2) { const seg = crest.slice(i, i + 4); if (seg.every((q) => seen(q) > -R * .5)) fill(g, poly(hull(seg)), accent, true); }
    }
    if (gear === 'yelmo') {
      fill(g, ball(R * 1.12), METAL);
      const slit = [], bar = []; for (let l = -64; l <= 64; l += 4) { const q = sph(l, -6, R * 1.12); if (seen(q) > R * .05) slit.push(q); }
      const stroke = (pts, w, c) => { if (pts.length < 2) return; g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'butt'; g.beginPath(); pts.forEach((q) => g.lineTo(q[0], q[1])); g.stroke(); };
      if (!sil) { stroke(slit, R * .17, man ? '#7d8696' : '#17151d'); for (let a = -80; a <= 88; a += 6) { const q = sph(0, a, R * 1.12); if (seen(q) > R * .05) bar.push(q); } stroke(bar, R * .12, col(shade(METAL, -.25))); for (const l of [-26, -14, 14, 26]) { const q = sph(l, -40, R * 1.12); if (seen(q) > R * .15) { g.fillStyle = '#17151d'; g.beginPath(); g.arc(q[0], q[1], R * .045, 0, 7); g.fill(); } } }
      const t = P(0, headY - R * 1.05, 0), p1 = P(0, headY - R * 1.75, -R * .25), p2 = P(0, headY - R * 1.35, -R * 1.05); fillAll(g, [capsule(t, p1, R * .1, R * .2), capsule(p1, p2, R * .2, R * .09)], accent);
    }
    if (gear === 'corona') {
      const y = headY - R * .66, pts = Array.from({ length: 20 }, (_, i) => { const a = i / 10 * Math.PI, k = i % 2 ? 1.0 : 1.62; return [P(Math.cos(a) * R * .82, y, Math.sin(a) * R * .82), P(Math.cos(a) * R * .88, headY - R * k, Math.sin(a) * R * .88)]; });
      for (const front of [false, true]) { const run = []; for (let i = 0; i < 20; i++) { const j = (i + 1) % 20, z = (pts[i][0][2] + pts[j][0][2]) / 2 - P(0, y, 0)[2]; if ((z >= 0) === front) run.push(poly([pts[i][0], pts[i][1], pts[j][1], pts[j][0]])); } if (front || pitch > 8) fillAll(g, run, front ? '#e8c15a' : '#b98f33'); }
    }
    if (gear === 'paja') { const y = headY - R * .52, S = '#dcb866'; fill(g, rings3([[y, R * 1.7, R * 1.7, 0], [y + 4, R * 1.72, R * 1.72, 0]]), S); fill(g, rings3([[y - 2, R * .98, R * .98, 0], [y - R * .55, R * .86, R * .86, 0], [y - R * .68, R * .6, R * .6, 0]]), S); band(y - 7, R * .97, accent); }
    if (gear === 'panuelo') { fill(g, hairShape([[-180, -50], [-90, -30], [-62, 10], [-30, 38], [0, 44], [30, 38], [62, 10], [90, -30], [180, -50]], R * 1.1), accent); const a = sph(180, -34, R * 1.08); if (seen(a) > -R * .5) fill(g, poly(hull([sph(166, -30, R * 1.08), sph(194, -30, R * 1.08), P(-R * .3, headY + R * .95, -R * 1.15), P(R * .3, headY + R * .95, -R * 1.15)])), accent); }
    if (gear === 'capucha') fill(g, hairShape([[-180, -78], [-90, -76], [-54, -58], [-56, 0], [-40, 34], [0, 48], [40, 34], [56, 0], [54, -58], [90, -76], [180, -78]], R * 1.15), accent);
    if (gear === 'sombrero') {
      const y = headY - R * .6; fill(g, rings3([[y, R * 1.55, R * 1.55, 0], [y + 5, R * 1.5, R * 1.5, 0]]), accent);
      fill(g, rings3([[y - 2, R * .92, R * .92, 0], [y - R * .7, R * .62, R * .62, -R * .06], [y - R * 1.7, 3, 3, -R * .42]]), accent);
      band(y - 8, R * .92, '#e8c15a');
    }
  });

  if (base.item !== 'nada' && !man) {
    const [hx, hy] = hand.D, u = [-.45, .72, .53], q = (d) => P(hx + u[0] * d, hy + u[1] * d, u[2] * d), sword = base.item === 'espada' || base.item === 'daga', kk = base.item === 'daga' ? .5 : 1, nrm = (a, b) => { const x = b[0] - a[0], y = b[1] - a[1], L = Math.hypot(x, y) || 1; return [-y / L, x / L]; };
    part('objeto', q(35)[2], 2, (g) => {
      if (sword) {
        const g0 = q(12), g1 = q(17), tip = q(96 * kk), b = q(80 * kk), dx = tip[0] - g0[0], dy = tip[1] - g0[1], L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
        fill(g, capsule(q(-10), g0, 4, 4), '#6b4630');
        fill(g, poly([[g1[0] + nx * 6, g1[1] + ny * 6], [b[0] + nx * 5, b[1] + ny * 5], tip, [b[0] - nx * 5, b[1] - ny * 5], [g1[0] - nx * 6, g1[1] - ny * 6]]), '#cfd8e3');
        fill(g, capsule([g0[0] + nx * 15, g0[1] + ny * 15], [g0[0] - nx * 15, g0[1] - ny * 15], 3.5, 3.5), '#d9a93f');
      } else if (base.item === 'hacha') {
        const [nx, ny] = nrm(q(0), q(80)); fill(g, capsule(q(-16), q(84), 4.5, 4.5), '#8a5a35');
        const a = q(56), b = q(86), c = q(48), d = q(94); for (const m of [1, -.45]) fill(g, poly([[a[0], a[1]], [c[0] + nx * 30 * m, c[1] + ny * 30 * m], [(c[0] + d[0]) / 2 + nx * 37 * m, (c[1] + d[1]) / 2 + ny * 37 * m], [d[0] + nx * 30 * m, d[1] + ny * 30 * m], [b[0], b[1]]]), '#cfd8e3');
      } else if (base.item === 'lanza') {
        const [nx, ny] = nrm(q(0), q(80)), a = q(82), t = q(118), m = q(92); fill(g, capsule(q(-80), q(84), 3.8, 3.8), '#8a5a35');
        fill(g, poly([[a[0], a[1]], [m[0] + nx * 9, m[1] + ny * 9], [t[0], t[1]], [m[0] - nx * 9, m[1] - ny * 9]]), '#cfd8e3'); fill(g, capsule(a, a, 5.5, 5.5), accent);
      } else if (base.item === 'maza' || base.item === 'martillo') {
        fill(g, capsule(q(-14), q(62), 4.5, 4.5), '#8a5a35'); const e = q(72), [nx, ny] = nrm(q(0), q(80));
        if (base.item === 'maza') { const sp = []; for (let i = 0; i < 8; i++) { const a = i / 4 * Math.PI, w = .22; sp.push(poly([[e[0] + Math.cos(a - w) * 14, e[1] + Math.sin(a - w) * 14], [e[0] + Math.cos(a) * 25, e[1] + Math.sin(a) * 25], [e[0] + Math.cos(a + w) * 14, e[1] + Math.sin(a + w) * 14]])); } fillAll(g, [...sp, capsule(e, e, 15, 15)], '#9aa5b3'); }
        else fill(g, capsule([e[0] + nx * 18, e[1] + ny * 18], [e[0] - nx * 18, e[1] - ny * 18], 12, 12), '#9aa5b3');
      } else if (base.item === 'horca' || base.item === 'azada') {
        const [nx, ny] = nrm(q(0), q(80)), n = (d, k) => { const v = q(d); return [v[0] + nx * k, v[1] + ny * k]; }; fill(g, capsule(q(-66), q(84), 4, 4), '#9a6a3e');
        if (base.item === 'horca') fillAll(g, [capsule(n(84, -15), n(84, 15), 2.8, 2.8), ...[-15, 0, 15].map((k) => capsule(n(84, k), n(116, k), 2.8, 1.4))], '#9aa5b3'); else fill(g, poly([n(78, 0), n(88, 0), n(84, 30), n(66, 34)]), '#9aa5b3');
      } else { fill(g, capsule(q(-62), q(62), 4.5, 4.5), '#8a5a35'); const e = q(68); fill(g, capsule(e, e, 11, 11), accent); }
    });
  }
  if (base.offhand !== 'nada' && !man) {
    const [hx, hy] = hand.I, o = base.offhand, sh = o.startsWith('escudo');
    part('escudo', P(hx + 12, hy - 10, sh ? 14 : 0)[2], sh ? 8 : 5, (g) => {
      if (sh) { // disco inclinado hacia fuera y hacia delante
        const n = [.62, 0, .78], u = [.78, 0, -.62], c = [hx + 9, hy - 20, 11], long = o === 'escudoLargo', R2 = long ? 31 : 33;
        const rim = (f, d) => Array.from({ length: 36 }, (_, i) => { const a = i / 18 * Math.PI; let x = Math.cos(a) * R2 * f, y = Math.sin(a) * R2 * f; if (long) { y = Math.sin(a) > 0 ? Math.sin(a) * 58 * f : Math.max(y * 1.2, -30 * f); x *= Math.sin(a) > 0 ? Math.pow(1 - Math.sin(a), .35) * .3 + .7 * Math.sqrt(1 - Math.sin(a) ** 2 * .98) : 1.06; } return P(c[0] + u[0] * x + n[0] * d, c[1] + y, c[2] + u[2] * x + n[2] * d); });
        const out = vec3(C, ...n)[2] > 0; fill(g, poly(hull([...rim(1, -2), ...rim(1, 3)])), long ? METAL : '#8a5a35');
        if (out) { fill(g, poly(hull(rim(.8, 4))), accent, true); const b = P(c[0] + n[0] * 8, c[1], c[2] + n[2] * 8); fill(g, capsule(b, b, 7, 7), long ? '#e8c15a' : METAL); }
      } else if (o === 'cubo') { const y = hy + 12; g.strokeStyle = ink('#8d97a5'); g.lineWidth = 3; g.beginPath(); for (let i = 0; i <= 12; i++) { const a = Math.PI * i / 12, v = P(hx + Math.cos(a) * 15, y + 6 - Math.sin(a) * 16, 0); g.lineTo(v[0], v[1]); } g.stroke(); fill(g, rings3x(hx, [[y + 6, 17], [y + 38, 12]]), '#9a6a3e'); if (pitch > 5) fill(g, rings3x(hx, [[y + 6, 14], [y + 7, 14]]), '#5fa3c7', true); }
      else { const a = P(hx, hy, 0), b = P(hx, hy + 16, 0); fill(g, capsule(a, b, 2, 2), '#4b4e57'); fill(g, rings3x(hx, [[hy + 18, 6], [hy + 24, 12], [hy + 46, 12], [hy + 50, 9]]), '#4b4e57'); const m = P(hx, hy + 35, 0); g.fillStyle = col('#ffd76a'); g.beginPath(); g.ellipse(m[0], m[1], 8, 9, 0, 0, 7); g.fill(); }
    });
  }
  for (const s of ['D', 'I']) J['mano' + s] = hand[s];
  const long = { daga: 52, hacha: 94, maza: 88, martillo: 84, lanza: 118, horca: 116, azada: 90, baston: 78 }[base.item] ?? 96; tips.manoD = base.item === 'nada' ? [0, 14, 0] : [-.45 * long, .72 * long, .53 * long]; tips.manoI = [0, 14, 0];
  const joints = {};
  for (const id in J) { const p = P(...J[id]); joints[id] = { x: p[0], y: p[1], z: p[2], tip: vec3(C, ...tips[id]), stiff: id === 'manoI' }; }
  const thickness = { cadera: W, torso: B.shoulder * .8, cabeza: B.head, };
  for (const id in J) thickness[id] ??= B.limb * (id.startsWith('ante') || id.startsWith('brazo') ? 1 : 1.1);
  const slots = { peloTrasero: P(0, headY, -R)[2], espalda: P(0, neck + B.torso * .5, -B.depth - 6)[2], objeto: P(...hand.D)[2] + 6, escudo: P(...hand.I)[2] + 8 };
  return { parts, joints, thickness, slots, skirt: robe ? 2 : skirt || armor ? 1 : 0 };
}

// Traduce muebles y habitaciones al lenguaje de bob (.pipe).
import { juntar } from './conjunto.js';
import { buildItem, itemSize, DEF } from './catalog.js';
import { porLuz, alumbran, encendido, esLampara } from './luces.js';
import { basico } from './superficies.js';
import { aspecto, tono } from './aspecto.js';
import { MATERIAL, FLOOR, surfaceOf, vestido, floorSurface, wallSurface } from './materials.js';
import { wallSolids, wallOf, THICK } from './room.js';
import { buildHouse, buildPlot, buildFence, floorPlate, viewRoom, base, itemWear, wearIn } from './house.js';
import { bobWorld, light, HORA } from './luz.js';
import { IMAGES } from './images.js';
import { medida, triangulos } from './objetos.js';
import { bobTexture, bobSurface, meanColor, fotoTexture } from './textures.js';

const f = v => { const s = (Math.round(v * 1e5) / 1e5).toString(); return s === '-0' ? '0' : s; };
const vec = a => `(${a.map(f).join(',')})`;
const HEAD = `# Generado por Furniture & Home Studio. Metros, Z hacia arriba.
smooth(38)
def q(v, p) = 0 if abs(v) < 0.000000001 else (abs(v) ** p if v > 0 else 0 - abs(v) ** p)
def R(n, x, y, z, w, d, p) = [(x + w * q(cos(radians(360 * i / n)), p), y + d * q(sin(radians(360 * i / n)), p), z) for i in range(n)]
`;

function solid(o) {
  if (o.t === 'malla3') return mallaObj(o);
  if (o.bob) return `cut(${solid(o.bob.base)}, ${o.bob.quita.map(solid).join(', ')})`;
  let s = o.strips ? `join([${o.strips.map(([a, b, c, d]) => `box(${f(c - a + .002)},${f(d - b + .002)},${f(o.depth)},at=${vec([(a + c) / 2, (b + d) / 2, o.depth / 2])})`).join(',')}])` : o.skin ? `loft([${o.skin.map(r => `[${r.map(vec).join(',')}]`).join(', ')}])` : o.t === 'poly' ? `extrude2d([${o.pts.map(vec).join(',')}], 0, ${f(o.depth)})` : o.t === 'box'
    ? `box(${o.s.map(f).join(',')})` + (o.r > 0 ? ` | bevel(all, ${f(o.r)}, segs=2)` : '')
    : `loft([${o.rings.map(r => `R(${o.n},${r.map(f).join(',')})`).join(', ')}])`;
  return s + pose(o);
}
function pose(o) {
  let s = '';
  if (o.rot?.some(Boolean)) s += ` | rot(${o.rot.map(f).join(',')})`;
  if (o.at.some(Boolean)) s += ` | move(${o.at.map(f).join(',')})`;
  return s;
}
const joined = (T, L = T.filter(o => o.bob !== false)) => L.length === 1 ? solid(L[0]) : `join([\n    ${L.map(o => `(${solid(o)})`).join(',\n    ')}])`;
// Veta más suave que la de bob por defecto, que marca mucho las piezas verticales.
const darker = c => '#' + [1, 3, 5].map(i => Math.round(parseInt(c.slice(i, i + 2), 16) * .84).toString(16).padStart(2, '0')).join('');
// Archivos de textura que necesita el script en curso; null al exportar, donde se usa el color medio.
let files = null;
/** Acabado de una parte. bob proyecta las texturas por caras: `turn` las gira para seguir la pieza. */
const worn = (s, turn) => files && s && (s.e || s.m || s.kind === 'ashlar' || s.kind[1] === '_') ? bobSurface(s, files, turn) : null;
const finish = (raw, turn = 0) => acabado(vestido(raw), turn), acabado = ({ id, color, t = MATERIAL[id].foto && fotoTexture(MATERIAL[id]), w }, turn) => !t ? worn((w || aspecto() !== 'Ilustrado') && surfaceOf({ id, color, w }), turn) || plainMat(MATERIAL[id], color) : files ? bobTexture(t, color, MATERIAL[id].metal ? .6 : 0, files, turn) : `mat("foto", color="${meanColor(t, color)}", roughness=${f(t.rough)})`;
/** 90° si la pieza que más ocupa va a lo alto o a lo hondo, como en la vista 3D. */
function grain(solids, rot) {
  let best = -1, ax = 0; for (const o of solids) if (o.t === 'box') { const v = o.s[0] * o.s[1] * o.s[2]; if (v > best) { best = v; ax = o.s.indexOf(Math.max(...o.s)); } }
  return ax === 2 || (ax === 1) !== (Math.round(rot / 90) % 2 === 1 && ax < 2) ? 90 : 0;
}
const plainMat = (mat, color) => `mat(${mat.bob}, color="${color}"${mat.tex === 'wood' ? `, color2="${darker(color)}"` : ''}${mat.glow ? `, emissive="${color}"` : ''})`;

/** bob no admite UV: la imagen se dibuja como un mosaico de teselas, una pieza por color. */
function mosaic(o, img, name, tail) {
  if (o.plana) { const { w, h, at: [x, y, z] } = o.plana; o = { t: 'box', s: [w, .006, h], r: 0, at: [x, y + .003, z + h / 2], rot: null, fit: [0, 2] }; }
  const q = img.mosaic, out = [], base = q ? q.palette[q.cells.find(c => c >= 0) ?? 0] : '#c8c4ba', mat = c => ` | mat("imagen", color="${c}", roughness=0.6)`;
  if (!q || o.skin) return [`${name} = ${solid(o)}${tail}${mat(base)}`];
  if (o.t === 'loft') { // torneado: anillos con el color medio de su franja
    const R = o.rings, n = R.length - 1;
    for (let i = 0; i < n; i++) {
      const row = Math.min(q.h - 1, Math.floor((1 - (i + .5) / n) * q.h)), cnt = {}; for (let x = 0; x < q.w; x++) { const c = q.cells[row * q.w + x]; if (c >= 0) cnt[c] = (cnt[c] || 0) + 1; }
      const c = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a])[0];
      out.push(`${name}_${i} = ${solid({ ...o, rings: [R[i], R[i + 1]] })}${tail}${mat(q.palette[c] || base)}`);
    }
    return out;
  }
  const poly = o.t === 'poly'; let W, H, x0, y0;
  if (poly) { const X = o.pts.map(p => p[0]), Y = o.pts.map(p => p[1]); x0 = Math.min(...X); y0 = Math.min(...Y); W = Math.max(...X) - x0; H = Math.max(...Y) - y0; } else { W = o.s[o.fit[0]]; H = o.s[o.fit[1]]; x0 = -W / 2; y0 = -H / 2; }
  const cw = W / q.w, ch = H / q.h, by = q.palette.map(() => []);
  for (let r = 0; r < q.h; r++) for (let c = 0; c < q.w;) {
    const k = q.cells[r * q.w + c]; let e = c + 1; while (e < q.w && q.cells[r * q.w + e] === k) e++;
    if (k >= 0) { const u = x0 + cw * (c + e) / 2, v = y0 + H - ch * (r + .5), a = cw * (e - c), t = .0012;
      by[k].push(o.fit[1] === 1 ? `box(${f(a)},${f(ch)},${t},at=${vec([u, v, (poly ? o.depth : o.s[2] / 2) + t / 2])})` : `box(${f(a)},${t},${f(ch)},at=${vec([u, -o.s[1] / 2 - t / 2, v])})`); }
    c = e;
  }
  out.push(`${name} = ${solid(o)}${tail}${mat(base)}`);
  by.forEach((L, i) => { if (L.length) out.push(`${name}_${i} = join([${L.join(',')}])${pose(o)}${tail}${mat(q.palette[i])}`); });
  return out;
}

const HDR = l => `t${l || 'hojas'}.hdr`, tint = (a, b) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * parseInt(b.slice(i, i + 2), 16) / 255).toString(16).padStart(2, '0')).join('');
/** Modelo ya hecho: va como archivo OBJ. En un script suelto, sin archivos, queda la caja que ocupa. */
function mallaObj(o) {
  const place = `${o.rot ? ` | rot(${o.rot.map(f).join(',')})` : ''} | move(${o.at.map(f).join(',')})`, m = medida(o.id); if (!files) return `box(${m.map((v, i) => f(v * o.esc[i])).join(',')},at=(0,0,${f(m[2] * o.esc[2] / 2)}))${place}`;
  const file = `m${o.id.replace(/[^a-z0-9]/gi, '').toLowerCase()}${o.parte}${o.esc.map(v => Math.round(v * 1e3)).join('')}.obj`; if (!files.has(file)) { const q = triangulos(o.id, o.parte, 0), V = [], T = [], F = []; for (let i = 0; i < q.pos.length / 3; i++) { V.push(`v ${[0, 1, 2].map(j => f(q.pos[i * 3 + j] * o.esc[j])).join(' ')}`); T.push(`vt ${f(q.uv[i * 2])} ${f(q.uv[i * 2 + 1])}`); if (i % 3 === 2) F.push(`f ${[i - 1, i, i + 1].map(j => `${j}/${j}`).join(' ')}`); } files.set(file, { obj: [...V, ...T, ...F].join('\n') + '\n' }); }
  return `load("${file}")${place}`;
}
/** Hojas con su foto: se envían como malla OBJ, que lleva las coordenadas de la textura. */
function leaves(solids, name, lam) {
  const V = [], T = [], F = []; let v = 0;
  for (const o of solids) {
    const a = (o.rot?.[2] || 0) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), n = o.skin[0].length, m = o.skin.length, q = (i, j) => { const k = v + i * n + j % n + 1; return `${k}/${k}`; };
    o.skin.forEach((r, i) => r.forEach(([x, y, z], j) => { V.push(`v ${f(o.at[0] + x * c - y * s)} ${f(o.at[1] + x * s + y * c)} ${f(o.at[2] + z)}`); T.push(`vt ${o.uv[i][j].map(f).join(' ')}`); }));
    for (let i = 0; i + 1 < m; i++) for (let j = 0; j < n; j++) F.push(`f ${q(i, j)} ${q(i, j + 1)} ${q(i + 1, j + 1)}`, `f ${q(i, j)} ${q(i + 1, j + 1)} ${q(i + 1, j)}`);
    for (let j = 1; j + 1 < n; j++) F.push(`f ${q(0, 0)} ${q(0, j + 1)} ${q(0, j)}`, `f ${q(m - 1, 0)} ${q(m - 1, j)} ${q(m - 1, j + 1)}`); v += n * m;
  }
  const file = `t${name.replace(/[^a-z0-9]/gi, '').toLowerCase().slice(0, 36)}.obj`; files.set(HDR(lam), { lamina: lam || 'hojas' }); files.set(file, { obj: [...V, ...T, ...F].join('\n') + '\n' }); return `load("${file}")`;
}

/** Acabado de lo que brilla cuando no está como lo pinta su material: lámparas apagadas y pantallas encendidas. */
function brillo(sel, lz) {
  const glow = MATERIAL[sel.id].glow; if (!!glow === lz.on || sel.id === 'vidrio') return null; if (glow) return `mat("yeso", color="${sel.id === 'neon' ? darker(darker(darker(sel.color))) : darker(sel.color)}", roughness=0.8)`;
  const c = lz.t === 'calor' ? '#ff6a2a' : lz.v === 'pc' ? '#4f8fc7' : '#8fbfe0'; return `mat("pantalla", color="${c}", roughness=0.9, emission=${lz.t === 'calor' ? 3 : 1.6}, emissive="${c}")`;
}
function itemParts(it, prefix, { w = null, place = false, unit = 1, union = false } = {}) {
  const g = {}, out = [], todo = buildItem(it), luces = {}; for (const k in todo) porLuz(todo[k]).forEach(([L, lz], i) => { if (lz?.oc && !lz.on) return; const q = i ? `${k}~${i}` : k; g[q] = L; luces[q] = lz; });
  for (const clave in g) {
    const k = clave.split('~')[0], suf = clave === k ? '' : '_' + clave.split('~')[1], lz = luces[clave];
    const tail = place ? ` | rot(0,0,${f(it.rot)}) | move(${f(it.x)},${f(it.y)},${f(it.z)})` : '';
    if (k.startsWith('imagen') && !union) { g[clave].forEach((o, i) => out.push(...mosaic(o, IMAGES.get(k.slice(7) || it.img), `${prefix}_imagen${k.slice(7)}${suf}${it.parts ? `_${i}` : ''}`, tail).map(q => lz?.on ? q.replace(/color="(#\w+)", roughness=0\.6/g, 'color="$1", roughness=0.6, emissive="$1", emission=1.4') : q))); continue; }
    const suyo = MATERIAL[it.m[k]?.id]?.propio && !it.m[k].t && g[clave][0].foto; if (suyo) { const hd = files && !union && files.size < 60, F = `t${suyo.replace(/[^a-z0-9]/gi, '').toLowerCase()}.hdr`; if (hd) files.set(F, { src: new URL(`../objetos/${suyo}.webp`, import.meta.url).href, ar: 1, size: 1, rot: 0 }); out.push(`${prefix}_${k}${suf} = ${joined(g[clave])}${place ? '\n ' + tail : ''}${unit !== 1 ? ` | scale(${unit})` : ''}\n  | ${hd ? `mat("foto", texture="${F}", color="${it.m[k].color}", roughness=0.5)` : `mat("yeso", color="${it.m[k].color}", roughness=0.6)`}`); continue; }
    const natural = MATERIAL[it.m[k]?.id]?.atlas && !it.m[k].t && g[clave][0].uv, foto = natural && files && !union && files.size < 50, sel = natural ? { id: 'hoja', color: tint(g[clave][0].tono, it.m[k].color) } : it.m[k];
    // Unión booleana para archivos (un sólido limpio); mallas unidas sin más para el render.
    let body = foto ? leaves(g[clave], `${prefix}${k}`, MATERIAL[it.m[k].id].lamina) : union && g[clave].length > 1 && !g[clave][0].uv && g[clave].length < 40 && g[clave].reduce((s, o) => s + (o.skin ? o.skin.length * o.skin[0].length : 0), 0) < 1200 ? `(${solid(g[clave][0])})` + g[clave].slice(1).map(o => `\n  | add(${solid(o)})`).join('') : joined(g[clave]);
    if (place) body += '\n ' + tail;
    if (unit !== 1) body += ` | scale(${unit})`;
    out.push(`${prefix}_${k.replace(':', '')}${suf} = ${body}\n  | ${lz && !k.startsWith('imagen') && brillo(it.m[k], lz) || (k.startsWith('imagen') ? 'mat("imagen", color="#c8c4ba")' : foto ? `mat("foto", texture="${HDR(MATERIAL[it.m[k].id].lamina)}", color="${it.m[k].color}", roughness=0.55)` : (g[clave].some(s => s.strips || s.skin) ? even : m => m)(finish(w ? { ...sel, w } : sel, ['ashlar', 'brick', 'rubble', 'slate', 'rooftile', 'batten', 'corr'].includes(basico(surfaceOf(sel)?.kind || '')) || MATERIAL[sel.id].foto?.hiladas && !sel.t ? 0 : grain(g[clave], place ? it.rot : 0))))}`);
  }
  return out.join('\n');
}

/** Un mueble suelto. unit=1000 para STL/OBJ en milímetros. */
export const itemPipe = (it, { unit = 1 } = {}) => HEAD + itemParts(it, DEF[it.type].id, { unit, union: true }) + '\n';

const floorMat = (r, w) => worn((w || aspecto() !== 'Ilustrado') && floorSurface(r, w), r.d > r.w ? 90 : 0) || plainFloor(r), wallMat = (r, w) => worn((w || aspecto() !== 'Ilustrado') && wallSurface(r, w), 0) || plainWall(r);
const plainFloor = r => { const fl = FLOOR[r.floor]; return r.floorT ? finish({ id: 'laca', color: r.floorColor, t: r.floorT }, r.d > r.w ? 90 : 0) : fl.foto ? finish({ id: r.floor, color: r.floorColor }) : `mat(${fl.bob}, color="${r.floorColor}"${fl.tex === 'tiles' ? ', shader="brick", color2="#b8b4ab", scale=2' : ''})`; };
/** Mismo tono en toda la pieza: bob varía un poco cada trozo, y en una pared hecha de tiras se verían parches. */
const even = m => m.replace(/\)$/, ', vary=0)');
const plainWall = r => r.wallT ? finish({ id: 'laca', color: r.wall, t: r.wallT }, 0) : `mat("yeso", color="${r.wall}", roughness=0.92)`;
/** Casa entera con muebles y exterior. `suelo`: también el terreno. */
export function houseParts(p, level = null, suelo = true) {
  const out = [...(suelo ? buildPlot : buildFence)(p), ...buildHouse(p, level)].map(({ k, mat, solids }) => `${k} = ${joined(solids)}\n  | ${even(mat.floor ? floorMat(mat.floor, mat.w) : mat.wall ? wallMat(mat.wall, mat.w) : mat.m ? finish(mat.m, 0) : mat.glass ? finish({ id: 'vidrio', color: MATERIAL.vidrio.color }) : `mat("yeso", color="${mat.flat}", roughness=${mat.rough})`)}`);
  p.rooms.forEach(r => { if (level === null || r.level <= level) r.items.forEach(it => out.push(itemParts({ ...it, x: it.x + r.x, y: it.y + r.y, z: it.z + base(p, r.level) }, `h${r.id}_${it.id}_${it.type}`, { place: true, w: itemWear(p, it) }))); });
  p.yard.forEach(it => out.push(itemParts(it, `j${it.id}_${it.type}`, { place: true, w: itemWear(p, it) }))); return out.join('\n');
}
/** Guion de unos grupos de sólidos sueltos, para comprobarlos. */
export const gruposPipe = G => HEAD + Object.entries(G).filter(g => g[1].length).map(([k, L]) => `${k} = ${joined(L)} | mat("yeso")`).join('\n') + '\n';
export const housePipe = (p, suelo = true) => HEAD + houseParts(p, null, suelo) + '\n';

/** Habitación completa. `hide`: paredes que tapan la cámara. */
export function roomParts(project, { hide = [], ceiling = false } = {}) {
  const r = viewRoom(project), out = [], w = wearIn(project);
  out.push(`suelo = ${joined(floorPlate(r))}\n  | ${floorMat(r, w)}`); for (const q of r.rails) out.push(`hueco_${q.k} = ${joined(q.solids)}\n  | ${finish(q.m)}`);
  const wall = [], frame = [], metal = [];
  for (const w of 'nsoe') if (!hide.includes(w)) { const s = wallSolids(r, w); wall.push(...s.wall); frame.push(...s.frame); metal.push(...s.metal); s.leaf.forEach((q, i) => out.push(`hoja_${w}${i} = ${joined(q.solids)}\n  | ${finish({ id: 'laca', color: q.color })}`)); }
  if (wall.length) out.push(`paredes = ${joined(wall)}\n  | ${even(wallMat(r, w))}`);
  if (frame.length) out.push(`carpinteria = ${joined(frame)}\n  | ${finish({ ...project.house.m.marcos, w }, 0)}`);
  if (metal.length) out.push(`herrajes = ${joined(metal)}\n  | ${finish({ id: 'acero', color: MATERIAL.acero.color })}`);
  if (ceiling) out.push(`techo = box(${f(r.w + 2 * THICK)},${f(r.d + 2 * THICK)},0.1,z0=${f(r.h)}) | mat("yeso", color="#f7f6f2", roughness=0.95)`);
  project.items.forEach((it, i) => (DEF[it.type].mount === 'pared' && hide.includes(wallOf(it))) || out.push(itemParts(it, `m${i + 1}_${it.type}`, { place: true, w: itemWear(project, it) })));
  return out.join('\n');
}
export const roomPipe = project => HEAD + roomParts(project) + '\n';

/** Lo que alumbra, encendido: [{ at, c color, f fuerza }]. */
const lamps = items => alumbran(items, DEF).map(q => ({ at: vec([q.x, q.y, q.z]), c: q.t === 'lampara' ? '#ffd9a8' : q.c, f: q.f }));

/** Las piezas juntas, con el centro de todo el conjunto y los cortes por planta, que no se guardan con la pieza. */
function edificio(items, centro) {
  const it = juntar(items, 'edificio'); if (centro) { const [x, y] = it.centro; for (const q of it.parts) { q.x += x - centro[0]; q.y += y - centro[1]; } }
  if (it.parts.length === items.length) items.forEach((q, i) => { if (q.p?.corte !== undefined) it.parts[i].p.corte = q.p.corte; }); return it;
}
/** Dentro de un castillo: las lámparas más cercanas y, andando, una luz suave junto a quien mira. */
function castleLights(items, cam) {
  const [cx, cy] = cam.centro, [x, y, z] = cam.at, L = alumbran(items, DEF).map(q => Object.assign([q.x - cx, q.y - cy, q.z], { c: q.t === 'lampara' ? '#ffd09a' : q.c, f: q.f })), d = p => Math.hypot(p[0] - x, p[1] - y, 2 * (p[2] - z));
  const out = L.sort((a, b) => d(a) - d(b)).slice(0, 5).map(p => `light("point", at=${vec(p)}, power=${f((cam.andando ? 60 : 25) * p.f)}, radius=0.08, color="${p.c}")`);
  if (cam.andando) out.push(`light("point", at=${vec([x, y, z + .5])}, power=70, radius=0.35, color="#fff0dc")`); return out.join('\n');
}
/** Una habitación sin lámparas se da por iluminada; con todas apagadas, no. */
export const conLuces = r => { const L = r.items.filter(esLampara); return !L.some(i => !encendido(i)) || L.some(encendido); };
/** De noche se encienden las lámparas de fuera y una luz en cada habitación. */
function nightLights(p, level) {
  const { noche } = light(p.house.hora); if (noche < .25) return ''; const point = (at, w, c = '#ffd09a') => `light("point", at=${at}, power=${f(w * noche)}, radius=0.08, color="${c}")`;
  return [...lamps(p.yard).slice(0, 12).map(q => point(q.at, 45 * q.f, q.c)), ...p.rooms.filter(r => (level === null || r.level <= level) && conLuces(r)).slice(0, 16).map(r => point(vec([r.x, r.y, base(p, r.level) + Math.min(2, r.room.h - .4)]), 30))].join('\n');
}
/** Escena lista para renderizar con la cámara de la vista. cam = { at, look, fov, inside, hide } */
/** `textures`: Map que recibe los archivos de textura que el script necesita. */
export function renderPipe(project, cam, o = {}) { files = o.textures || null; try { return scene(project, cam, o); } finally { files = null; } }
function scene(project, cam, { size = [1280, 720], spp = 64, only = null }) {
  const S = `camera(${vec(cam.at)}, ${vec(cam.look)}, fov=${f(cam.fov)})\nrender(size=(${size[0]},${size[1]}), spp=${spp}, bounces=7, tonemap=filmic, exposure=-0.35`;
  if (only) {
    const [w, , h] = itemSize(only), R = Math.max(w, h, 1);
    return HEAD + itemParts({ ...only, x: 0, y: 0, z: 0, rot: 0 }, only.type, { w: itemWear(project, only) }) + `
ground(color="#d9dedc", roughness=0.9)
light("area", at=(${f(-1.6 * R)},${f(-1.8 * R)},${f(2.6 * R)}), look=(0,0,${f(h / 2)}), power=${f(130 * R * R)}, size=${f(1.4 * R)}, color="#fff4e6")
light("area", at=(${f(2.2 * R)},${f(-.6 * R)},${f(1.6 * R)}), look=(0,0,${f(h / 2)}), power=${f(45 * R * R)}, size=${f(1.6 * R)}, color="#e6f0ff")
world(top="#dfe8ee", horizon="#f2f2ee", bottom="#cfcfc8", strength=0.55)
${S}, ground=true)
`;
  }
  const suelto = cam.castle ? project.castle : project.kit;
  if (cam.kit) return HEAD + itemParts(edificio(cam.items || suelto.items, cam.centro), 'pieza', { w: itemWear(project, { ...suelto.items[0], w: undefined, castle: cam.castle, kit: !cam.castle }) }) + `
ground(color="${cam.castle ? suelto.suelo : '#a9b89a'}", roughness=0.95)
${bobWorld(project.house.hora)}
${cam.andando || cam.items ? castleLights(cam.items || suelto.items, cam) : ''}
${cam.andando ? S.replace('exposure=-0.35', 'exposure=1.1') : S}, ground=true)
`;
  if (cam.house) return HEAD + houseParts(project, cam.level) + `
${nightLights(project, cam.level)}
${bobWorld(project.house.hora)}
${S}, ground=false, transparent=true)
`;
  const r = project.room, L = lamps(project.items);
  const area = r.w * r.d, sky = light(project.house.hora), dia = 1 - .82 * sky.noche, other = (project.house.hora ?? HORA) !== HORA;
  return HEAD + roomParts(project, { hide: cam.hide, ceiling: cam.inside }) + `
light("area", at=(0,0,${f(r.h - .03)}), look=(0,0,0), power=${f((cam.inside ? 9 : 6) * area * dia)}, size=(${f(r.w * .6)},${f(r.d * .6)}), color="#fff3e4")
${L.map(q => `light("point", at=${q.at}, power=${f((14 + 26 * sky.noche) * q.f)}, radius=0.08, color="${q.c}")`).join('\n')}
${other ? bobWorld(project.house.hora) : `world(top="#a9c8e8", horizon="#f4f7f9", bottom="#dcd8cf", strength=${cam.inside ? 1.5 : .8}, sun=(-0.55,0.6,0.62), sun_strength=4, sun_color="#fff0d8", sun_size=1.5)`}
${S}, ground=false${cam.inside ? '' : ', transparent=true'})
`;
}

// Paquete para motores de juego: mallas unidas por material, tres niveles de detalle, colisiones sencillas y pivote en el suelo.
import { cinta } from './cinta.js';
import { GUIA_TELE, GUION_CINTA } from './telegodot.js';
import { holding, surfacesReady } from './acabados.js';
import { pesoDe, PESOS, mark, strip, Palette, textureMB } from './ligero.js';
import * as THREE from 'three';
import { buildItem, DEF, itemSize, itemName } from './catalog.js';
import { distintas } from './kit.js';
import { sinBase } from './castillos.js';
import { contenido } from './salas.js';
import { setColliders, juntar, separar, normalizeSet } from './conjunto.js';
import { itemMeshes, houseMesh, sinParpadeo, mergeSolids } from './meshes.js';
import { buildHouse, buildFence, base, levelH, rect, ruina, itemWear, levels, on, openingAt, voids, voidGuards } from './house.js';
import { box, placed, skin } from './solids.js';
import { glb } from './export.js';
import { aspecto, plano, VARIACION } from './aspecto.js';
import { zip } from './zip.js';
import { patina, DE_CASA } from './patina.js';
import { ambiente, GUIA_AMBIENTE } from './ambiente.js';
import { conFundido } from './suave.js';
import { archivo, audios } from './sonidos.js';
import { compartir, importa } from './compartidas.js';
import { GUIA_CERCA, aGodot, cerrada, conFoto, marco, vanos } from './cerca.js';
import { fotos, visible } from './vistas.js';
import { GUIA_ABRIR } from './abribles.js';
import { Hojas, animaciones } from './bisagras.js';
import { JUEGO, alumbran } from './luces.js';

export const MOTORES = ['Godot', 'Unity', 'Unreal Engine', 'Otro'];
const RAD = Math.PI / 180, plainName = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 36) || 'Modelo';
/** Misma forma con menos caras: sin cantos redondeados y con curvas de menos lados. */
const coarse = (L, k) => k === 1 ? L : k > .7 ? L.map(s => s.t === 'malla3' ? { ...s, lod: 1 } : s.t === 'box' && s.r ? { ...s, seg: 1 } : s.t === 'loft' && !s.skin ? { ...s, n: s.n > 10 ? Math.max(10, Math.round(s.n * k / 2) * 2) : s.n } : s) : L.map(s => s.t === 'malla3' ? { ...s, lod: k > .45 ? 2 : 3 } : s.t === 'box' ? { ...s, r: 0 } : s.t === 'loft' && !s.skin ? { ...s, n: Math.max(6, Math.round(s.n * k)) } : s.malla ? s.entera ? s : sparse(s, k > .45 ? 2 : 4) : s.uv ? menos(s, k > .45 ? 2 : 4) : s);
/** Hoja con menos tramos; siempre conserva la punta. */
function menos(s, q) { const n = s.skin.length - 1; while (q > 1 && (n % q || n / q < 3)) q /= 2; const pick = (_, i) => i % q === 0; return { ...s, skin: s.skin.filter(pick), uv: s.uv.filter(pick) }; }
/** Terreno con menos puntos. */
function sparse(s, q) { const n = s.skin[0].length / 2, pick = (_, i) => (i < n ? i : 2 * n - 1 - i) % q === 0; return { ...s, skin: s.skin.filter((_, j) => j % q === 0).map(r => r.filter(pick)) }; }

/** Une vértices iguales: el archivo pesa mucho menos y el motor lo dibuja antes. */
export function indexed(P, N, UV) {
  const seen = new Map(), idx = [], pos = [], nor = [], uv = [], q = v => Math.round(v * 1e4);
  for (let i = 0; i < P.length / 3; i++) {
    const a = i * 3, b = i * 2, k = `${q(P[a])},${q(P[a + 1])},${q(P[a + 2])},${Math.round(N[a] * 100)},${Math.round(N[a + 1] * 100)},${Math.round(N[a + 2] * 100)},${q(UV[b])},${q(UV[b + 1])}`; let j = seen.get(k);
    if (j === undefined) { j = pos.length / 3; seen.set(k, j); pos.push(P[a], P[a + 1], P[a + 2]); nor.push(N[a], N[a + 1], N[a + 2]); uv.push(UV[b], UV[b + 1]); } idx.push(j);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
}
/** Dos materiales que se ven igual comparten malla: menos llamadas de dibujo. */
const look = m => m.map && !m.map.source.data ? m.uuid : [m.color.getHex(), m.roughness, m.metalness, m.opacity, m.emissive.getHex(), m.emissiveIntensity, m.map?.source.uuid, m.map?.matrix.elements.map(v => v.toFixed(4)), m.normalMap?.uuid, m.roughnessMap?.uuid, m.bumpMap?.source.uuid].join();
/** Una malla por material. */
function merged(root, name, hojas = null, lod = 0) {
  root.updateMatrixWorld(true); const todo = new Map(), nudos = new Map(), out = new THREE.Group(); out.name = name;
  root.traverse(o => { if (!o.isMesh) return; const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry, h = hojas?.nudo(o, nudos, lod) || out, k = look(o.material); if (h !== out && !lod) hojas.mira(o, h); if (h === out) g.applyMatrix4(o.matrixWorld); todo.has(h) || todo.set(h, new Map()); const by = todo.get(h); by.has(k) || by.set(k, [o.material, []]); by.get(k)[1].push(g); });
  let i = 0; const nombre = new Map(); for (const [h, by] of [...todo].sort((a, b) => (b[0] === out) - (a[0] === out))) { if (h !== out) out.add(h); for (const [m, L] of by.values()) {
    const join = (k, n) => { const A = new Float32Array(L.reduce((s, g) => s + g.attributes.position.count * n, 0)); let w = 0; for (const g of L) { A.set(g.attributes[k].array, w); w += g.attributes[k].array.length; } return A; };
    const mesh = new THREE.Mesh(indexed(join('position', 3), join('normal', 3), join('uv', 2)), m); mesh.name = h === out ? `${name}_${String(++i).padStart(2, '0')}` : `${h.name}_${h.children.length + 1}`; mesh.material.name ||= `Material_${m.id}`; h.add(mesh);
  } }
  return out;
}
/** Contorno de dibujo animado: la misma forma un poco más gorda, del revés y en negro. Vale en cualquier motor. */
function contorno(g, name) {
  const T = aspecto() === 'Cartoon' ? .022 : .011, P = [], I = [], seen = new Map(), S = [], q = v => Math.round(v * 5e2);
  for (const m of g.children) { if (!m.isMesh || m.material.transparent) continue; const p = m.geometry.attributes.position, n = m.geometry.attributes.normal, ix = m.geometry.index, id = i => { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = `${q(x)},${q(y)},${q(z)}`; let j = seen.get(k); if (j === undefined) { j = S.length; seen.set(k, j); S.push([x, y, z, new Map()]); } const N = [n.getX(i), n.getY(i), n.getZ(i)]; S[j][3].set(N.map(v => v.toFixed(1)).join(), N); return j; }; for (let i = 0; i < ix.count; i += 3) { const a = id(ix.getX(i)), b = id(ix.getX(i + 1)), c = id(ix.getX(i + 2)); if (a !== b && b !== c && a !== c) I.push(a, c, b); } }
  for (const [x, y, z, N] of S) { let a = 0, b = 0, c = 0; for (const n of N.values()) { a += n[0]; b += n[1]; c += n[2]; } const l = Math.hypot(a, b, c) || 1; P.push(x + a / l * T, y + b / l * T, z + c / l * T); }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setIndex(I); const m = new THREE.Mesh(G, new THREE.MeshBasicMaterial({ color: '#17120f', name: 'Contorno' })); m.name = `${name}_contorno`; return m;
}
/** Materiales distintos: lo que el motor tiene que cambiar para dibujar el modelo. */
const mats = g => { const S = new Set(); g.traverse(o => { if (o.isMesh) S.add(o.material); }); return S.size; };
const tris = g => { let n = 0; g.traverse(o => { if (o.isMesh) n += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3; }); return n; };
/** De lejos nadie ve las salas: las piezas del castillo van macizas y sin muebles dentro. */
function deLejos(it) {
  if (it.p?.interior) return { ...it, p: { ...it.p, interior: false } }; if (it.type !== 'conjunto' || !it.parts.some(q => q.p?.interior)) return it;
  const fuera = new Set(it.parts.flatMap(q => contenido(it.parts, q))), n = normalizeSet({ ...it, parts: it.parts.filter(q => !fuera.has(q)).map(deLejos) }, it.id); n.castle = it.castle; return n;
}
function itemGroup(it, k, p, separa = false) {
  if (k < .45) it = deLejos(it); const parts = buildItem(it), g = new THREE.Group(); const L = Object.fromEntries(Object.entries(parts).map(([s, L]) => [s, coarse(k < .45 ? L.filter(q => !q.fino) : L, k)]).filter(([, L]) => L.length)); g.add(...itemMeshes(L, it, itemWear(p, it), separa).map(m => m.userData.mv || m.userData.lz ? m : m.userData.lista ? mark(m, m.userData.lista) : mark(m, separa ? quieto(L[m.name], separa) : L[m.name]))); return g; }
/** Lo que no se mueve de una lista de sólidos. */
const quieto = (L, separa) => separa === 'nada' ? L.filter(s => !s.dentro) : L.filter(s => separa === 'paso' ? !s.dentro && !s.mv?.paso : !s.mv);
const put = (root, p, it, k, x = 0, y = 0, z = 0, separa = false) => { const g = itemGroup(it, k, p, separa); g.position.set(it.x + x, it.z + z, -(it.y + y)); g.rotation.y = it.rot * RAD; root.add(g); };

/** Valla vista de muy lejos: una tabla ancha por cada tres. */
const rala = L => { let n = 0; const tablas = L.filter(s => s.t === 'poly' && s.pts.length < 9).length; return tablas < 30 ? L : L.flatMap(s => { if (s.t !== 'poly' || s.pts.length >= 9) return [s]; if (n++ % 3) return []; const X = s.pts.map(v => v[0]), Z = s.pts.map(v => v[1]), c = (Math.min(...X) + Math.max(...X)) / 2, w = (Math.max(...X) - Math.min(...X)) * 1.3; return [{ ...s, pts: [[c - w, Math.min(...Z)], [c + w, Math.min(...Z)], [c + w, Math.max(...Z)], [c - w, Math.max(...Z)]] }]; }); };
const FAR = /^(suelo|forjado|muro|herrajes|barandillas|cortinas|barras|bombillas)/;
function houseLod(p, lod, o, k) {
  const root = new THREE.Group(), big = it => Math.max(...itemSize(it)) > [0, .5, 1.2][lod];
  const sep = o.abribles ? lod === 0 ? true : lod === 1 ? 'paso' : 'nada' : 'nada';
  const parts = sinParpadeo([...(o.jardin ? buildFence(p).map(q => lod === 2 ? { ...q, solids: rala(q.solids) } : q) : []), ...buildHouse(p)].filter(q => lod < 1 || q.k !== 'herrajes').filter(q => lod < 2 || !FAR.test(q.k)).map(q => ({ ...q, solids: coarse(q.solids, k) })));
  for (const q of parts) { const solids = q.solids; root.add(...houseMesh({ ...q, mat: lod === 2 && q.mat.glass ? { flat: '#24333b', rough: .15 } : q.mat }, sep).map(m => m.userData.mv || m.userData.lz ? m : m.userData.lista ? mark(m, m.userData.lista) : mark(m, quieto(solids, sep)))); } // de lejos, cristal opaco
  for (const r of p.rooms) for (const i of r.items) if (DEF[i.type].stair ? lod < 2 : o.muebles && lod < 2 && big(i)) { put(root, p, i, k, r.x, r.y, base(p, r.level), sep); root.children.at(-1).userData.sala = r.id; }
  for (const i of p.yard) if ((o.jardin || DEF[i.type].mount === 'tejado' || i.type === 'escalones' || i.type === 'porche') && big(i)) put(root, p, i, k, 0, 0, 0, sep);
  return root;
}

// ------------------------------------------------------------ colisiones
/** Las tiras de una placa como cajas. */
function boxes(s) {
  if (!s.strips) return [s]; const deg = s.rot?.[2] || 0, c = Math.cos(deg * RAD), n = Math.sin(deg * RAD);
  return s.strips.map(([a, b, x, y]) => { const u = (a + x) / 2, v = (b + y) / 2; return s.rot ? box(x - a, s.depth, y - b, s.at[0] + u * c + s.depth / 2 * n, s.at[1] + u * n - s.depth / 2 * c, s.at[2] + b, 0, [0, 0, deg]) : box(x - a, y - b, s.depth, s.at[0] + u, s.at[1] + v, s.at[2]); });
}
/** Volúmenes con los que choca el jugador. Lo colgado, lo plano y lo blando no estorba. */
export function itemColliders(it) {
  if (it.parts) return setColliders(it, itemColliders); const d = DEF[it.type], [w, y, h] = itemSize(it); if (['escalones', 'tarima'].includes(it.type) && h < .5) { const L = h * TENDIDA; return [{ s: conRampa(w, y, h, [L, L, L, .01]) }]; } if (it.type === 'porche') { const L = .13 * TENDIDA; return [{ s: conRampa(w - .1, y - .02, .13, [L, L, L, .01]) }, ...[-1, 1].map(k => ({ s: box(.2, .2, h - .55, k * (w / 2 - .22), -y / 2 + .24, 0) }))]; } if (d.colliders) return d.colliders(it.p, it).map(s => ({ s })); if (d.flat || d.soft || d.mount === 'pared' || d.mount === 'techo') return [];
  return [{ s: box(w, y, h, 0, 0, 0) }];
}
/** Bloque con las caras de los lados en rampa: un personaje sube sin tener que saltar. `r`: cuánto sale por [izquierda, delante, derecha, detrás]. */
const conRampa = (w, d, h, r) => skin([[0, 1], [h, 0]].map(([z, k]) => [[-w / 2 - r[0] * k, -d / 2 - r[1] * k, z], [w / 2 + r[2] * k, -d / 2 - r[1] * k, z], [w / 2 + r[2] * k, d / 2 + r[3] * k, z], [-w / 2 - r[0] * k, d / 2 + r[3] * k, z]]));
const TENDIDA = 2.1; // metros de rampa por metro de alto: unos 25 grados
/** Rampas invisibles en las puertas que dan a la calle. */
function umbrales(p) {
  const h = base(p, 0), out = []; if (h < .03) return out; for (const q of on(p, 0)) for (const o of q.room.openings) {
    if (o.kind !== 'puerta') continue; const [x, y] = openingAt(q, o), [nx, ny] = { s: [0, -1], n: [0, 1], e: [1, 0], o: [-1, 0] }[o.wall]; if (on(p, 0).some(v => { const [a, b, c, d] = rect(v), X = x + nx * .35, Y = y + ny * .35; return v !== q && X > a && X < c && Y > b && Y < d; })) continue;
    const L = h * TENDIDA; out.push(...placed([conRampa(o.w, .3, h - .004, [.02, L, .02, 0])], { s: 0, n: 180, e: 90, o: 270 }[o.wall], x + nx * .1, y + ny * .1));
  } return out;
}
export function houseColliders(p, o) {
  const out = [], add = (L, k) => out.push(...L.map(s => ({ s, k }))), move = (it, x, y, z) => { for (const { s } of itemColliders(it)) add(placed([s], it.rot, it.x + x, it.y + y).map(q => ({ ...q, at: [q.at[0], q.at[1], q.at[2] + it.z + z] })), 'objeto'); };
  for (const q of buildHouse(p)) { if (/^(suelo|forjado|techo|muro|fachada|zocalo|pilares|monticulos)/.test(q.k)) add(q.solids.flatMap(boxes), 'muro'); if (/^(tejado|cubierta|terraza)/.test(q.k)) add(q.solids, 'tejado'); }
  add(umbrales(p), 'muro');
  for (let l = 1; l < levels(p); l++) add(voids(p, l - 1).flatMap(voidGuards).map(s => ({ ...s, at: [s.at[0], s.at[1], s.at[2] + base(p, l)] })), 'muro');
  if (o.jardin) { const F = []; buildFence(p, F); add(F, 'cerca'); }
  for (const r of p.rooms) for (const i of r.items) if (o.muebles || DEF[i.type].stair) move(i, r.x, r.y, base(p, r.level)); if (o.jardin) for (const i of p.yard) if (DEF[i.type].mount !== 'tejado') move(i, 0, 0, 0);
  return out;
}
const invisible = new THREE.MeshStandardMaterial({ color: '#ff3bd4', name: 'Colision' });
function colliderGroup(L, name, motor, godot = motor === 'Godot') {
  const g = new THREE.Group(); g.name = `${name}_colision`;
  L = L.flatMap(q => q.s.concava && !godot ? q.s.trozos.map(s => ({ ...q, s: { ...s, at: q.s.at, rot: q.s.rot } })) : [q]); L.forEach(({ s, k }, i) => { const m = new THREE.Mesh(mergeSolids([s]), invisible), n = String(i + 1).padStart(3, '0'); m.name = motor === 'Godot' ? `${name}_${n}${k === 'tejado' || s.concava ? '-colonly' : '-convcolonly'}` : `UCX_${name}_LOD0_${n}${s.concava ? '_malla' : ''}`; g.add(m); }); return g;
}

// ------------------------------------------------------------ paquetes
const HOW = {
  Unity: 'Unity: instala el paquete glTFast (com.unity.cloud.gltfast) para importar GLB. Crea un objeto con LOD Group y arrastra _LOD0, _LOD1 y _LOD2 a sus niveles. Para que el cambio sea suave, en LOD Group pon Fade Mode en «Cross Fade» y marca «Animate Cross-fading»; con URP activa además «LOD Cross Fade» en el URP Asset. A las mallas de _colision ponles Mesh Collider y desactiva su Mesh Renderer.',
  'Unreal Engine': 'Unreal Engine 5: arrastra los GLB al Content Browser; al importar, activa la opción de unir mallas si quieres un solo Static Mesh. Añade _LOD1 y _LOD2 en la sección LOD del editor de Static Mesh. Para que el cambio sea suave, activa «Dithered LOD Transition» en los materiales. Usa _colision como malla de colisión y ocúltala en el juego.',
  Godot: 'Godot 4: copia toda la carpeta al proyecto y, cuando termine de importar, arrastra a tu escena el archivo que acaba en _juego.tscn: es el único que hay que usar. Cambia solo entre los niveles según la distancia, con un fundido suave y sin saltos. En sus propiedades, «Alcance» aleja o acerca el cambio y «Fundido» lo hace más largo. Las paredes, los suelos y los muebles ya chocan: Godot crea los cuerpos al importar y se ponen solos en la capa de física que mira tu personaje. Si prefieres elegirla, está en la propiedad «Capas» del modelo. Para ver las colisiones en el juego, marca Depurar > Formas de colisión visibles. No arrastres los _LOD sueltos: solo _LOD0 lleva colisiones.',
  Otro: 'Cualquier motor que lea glTF 2.0 (.glb).',
};
const SIEMPRE = '- Lo que más cuesta es el número de materiales: cada uno es una orden de dibujo. Con el peso «Mínimo» hay uno por modelo.\n- Repite el mismo modelo en vez de importar copias: todas comparten malla y texturas.\n- El nivel _LOD2 sirve a partir de unos 25 m en objetos y 60 m en casas. Más lejos, deja de dibujar los objetos pequeños.\n- Usa las colisiones de _colision, nunca la malla visible.';
const CONSEJOS = {
  Unity: `Para que consuma poco en Unity:\n${SIEMPRE}\n- Activa «Enable GPU Instancing» en los materiales de lo que se repite, y marca las casas como Static para usar Static Batching y Occlusion Culling.\n- Pon compresión a las texturas: BC7 en PC, ASTC 6x6 en móvil.`,
  'Unreal Engine': `Para que consuma poco en Unreal:\n${SIEMPRE}\n- Lo repetido, como Instanced Static Mesh o Foliage. En PC puedes activar Nanite en las casas detalladas; entonces no hacen falta los niveles.\n- Quita Cast Shadow a los objetos pequeños.`,
  Godot: `Para que consuma poco en Godot:\n${SIEMPRE}\n- Lo repetido, con MultiMeshInstance3D. Añade OccluderInstance3D a los muros de las casas.\n- Importa las texturas como VRAM Compressed.`,
  Otro: `Para que consuma poco:\n${SIEMPRE}`,
};
const readme = (name, motor, rows) => ficha(name, motor, rows) + (motor === 'Godot' && rows.cerca ? `\r\n${GUIA_AMBIENTE}\r\n` : '') + (rows.cerca ? `\r\n${GUIA_CERCA}\r\n` : '') + (rows.abren ? `\r\n${GUIA_ABRIR[motor]}\r\n` : '') + (rows.teles ? `\r\n${GUIA_TELE}\r\n` : '') + (COMO[aspecto()] ? `\r\nAspecto: ${aspecto().toLowerCase()}\r\n${COMO[aspecto()]}\r\n` : ''), ficha = (name, motor, rows) => `${name}\r\nCreado con Furniture & Home Studio\r\n\r\nEscala: 1 unidad = 1 metro. Eje Y hacia arriba. Pivote en el suelo, en el centro del modelo.\r\n\r\n${rows.map(([f, t, m, mb]) => `${f}: ${t.toLocaleString('es')} triángulos${m ? `, ${m} ${m === 1 ? 'material' : 'materiales'}` : ''}${mb ? `, ${mb.toFixed(1).replace('.', ',')} MB de texturas sin comprimir` : ''}`).join('\r\n')}\r\n\r\n${HOW[motor]}\r\n\r\n${CONSEJOS[motor].replace(/\n/g, '\r\n')}\r\n`;
const DIBUJO = 'Los colores ya son planos. Para las sombras por escalones usa el sombreador toon de tu motor: en Unity, Unity Toon Shader (com.unity.toonshader); en Godot, Diffuse Mode «Toon» en el material; en Unreal, un material de posproceso con escalones de luz. La malla _contorno es la línea negra: bórrala si tu sombreador ya dibuja contornos, y ponla sin proyectar sombra.';
const COMO = { Realista: 'Los materiales llevan color, relieve y rugosidad. En el motor, activa la oclusión ambiental (SSAO) y pon un cielo HDRI para que se vea como en la app.', Estilizado: 'La luz de los cantos ya va pintada en las texturas: queda mejor con luz suave y poca oclusión ambiental.', Toon: DIBUJO, Cartoon: DIBUJO };
/** Los niveles de un modelo, ya aligerados. */
async function light(name, lod, W, levels, grande, castillo, hojas = null) {
  const raw = Array.from({ length: levels }, (_, l) => lod(l, W.k[l])), pal = W.paleta.length ? new Palette(name) : null; await surfacesReady();
  return raw.map((g, l) => { if (W.ocultas) strip(g); if (W.paleta.includes(l)) pal.paint(g, !l, grande && l === 2 ? W.lejos : 0, look); else if (W.tope) pal.paint(g, true, W.tope, look); const m = merged(g, `${name}_LOD${l}`, hojas, l); return plano() ? m : castillo ? patina(m, [2.2, 3.2, 7][l]) : grande && W.rincones !== false ? patina(m, [2.4, 3.8, 9][l], 0, DE_CASA) : m; });
}
/** Lo que gasta cada opción de peso: [{ peso, tris: [cerca, medio, lejos], mats: […], mb }] */
async function weights_(p, it, o) {
  const out = [], src = it ? (l, k) => itemGroup(it, k, p, suelta(o, l)) : o.kit ? (all => (l, k) => itemGroup(all, k, p, suelta(o, l)))(kitSet(p, o.kit, o.base)) : (l, k) => houseLod(p, l, o, k);
  for (const peso in PESOS) { const W = PESOS[peso], G = await light('m', src, W, 3, !it, it?.castle || o.kit === 'castillo'); out.push({ peso, tris: G.map(tris), mats: G.map(mats), mb: textureMB(G[0], W.max) }); await new Promise(r => setTimeout(r)); } return out;
}
export const weights = (...a) => holding(() => weights_(...a));
/** Cómo se separa lo que se abre de un objeto en cada nivel: de lejos, nada. */
const suelta = (o, l) => o.abribles && l < 2 ? true : 'nada';
const sinCierre = (L, o) => o.abribles ? L.filter(q => !q.s.cierre) : L;
async function pack(name, motor, lod, colliders, files, rows, folder = '', levels = 3, top = 1024, grande = false, castillo = false, carga = null) {
  const W = pesoDe(rows.peso), max = Math.min(W.max, top), hojas = new Hojas(); JUEGO.vivo = JUEGO.godot || motor === 'Godot'; let G; try { G = light(name, lod, W, levels, grande, castillo, hojas); } finally { JUEGO.vivo = false; } G = await G; hojas.cierra(); if (plano() && !rows.seen) for (const g of G.slice(0, 2)) for (const h of [g, ...g.children.filter(c => c.isGroup)]) h.add(contorno(h, h === g ? name : h.name)); // en Blender no: se biselaría
  const model = { name, folder, lods: [], colision: null, hojas: hojas.lista }; if (carga) { const b = new THREE.Box3().setFromObject(G[0]); model.carga = Object.assign(carga, { caja: [...b.min.toArray(), ...b.getSize(new THREE.Vector3()).toArray()].map(v => +v.toFixed(3)), niveles: [0, 1].map(l => `${name}_LOD${l}.glb`) }); } if (hojas.lista.length) rows.abren = true; (rows.models ||= []).push(model);
  for (let l = 0; l < levels; l++) {
    const g = G[l], f = `${folder}${name}_LOD${l}.glb`; rows.push([f, tris(g), mats(g), textureMB(g, max)]); const clips = motor === 'Godot' || l || rows.seen ? [] : animaciones(g, hojas.lista); if (motor === 'Godot' && !l && colliders.length) g.add(colliderGroup(colliders, name, motor));
    let b = await glb(g, rows.seen ? max : motor === 'Godot' ? l < 2 ? max : max >> l : max >> l, rows.seen, W.jpeg, clips); // en Godot los dos niveles de cerca comparten texturas
    if (motor === 'Godot') { const raiz = folder === 'interior/' ? '' : folder, hechas = rows.texturas ||= new Set(); b = await compartir(b, folder === 'interior/' ? '../texturas/' : 'texturas/', (n, c) => { const q = `${raiz}texturas/${n}`; if (!hechas.has(q)) { hechas.add(q); files.push([q, c]); } }); }
    files.push([f, b]); model.lods.push(f);
  }
  if (carga && colliders.length && (motor === 'Godot' || rows.para === 'Godot')) { model.carga.colision = true; if (motor === 'Godot') { const g = colliderGroup(colliders, name, motor), f = `${folder}${name}_colision.glb`; rows.push([f, tris(g), 0]); files.push([f, await glb(g)]); } }
  if (motor === 'Godot' && levels > 1) for (const [f, t] of Object.entries(conFundido(folder, name, levels, hojas.lista, carga, VARIACION[aspecto()]))) if (!files.some(q => q[0] === f)) files.push([f, new Blob([t])]);
  if (motor === 'Godot' && levels > 1) for (const n of audios(hojas.lista)) { const f = `${folder}sonidos/${n}.ogg`; if (!files.some(q => q[0] === f)) files.push([f, new Blob([await archivo(n)])]); }
  if ((motor === 'Godot' || rows.para === 'Godot') && levels > 1) for (const { tv } of hojas.lista.filter(q => q.tv)) { rows.teles = true; const f = `${folder}videos/${tv.video}.tres`; if (tv.video && !files.some(q => q[0] === f)) files.push([f, await cinta(tv, '../' + GUION_CINTA, rows.tell)]); }
  if (motor !== 'Godot' && colliders.length) { const g = colliderGroup(colliders, name, motor, rows.para === 'Godot'), f = `${folder}${name}_colision.glb`; rows.push([f, tris(g), 0]); files.push([f, await glb(g)]); model.colision = f; }
}
/** Muebles de una habitación (o de una pieza del castillo) como un modelo propio, con el origen en `sitio`. */
async function salaFiles(L, sitio, p, o, name, files, rows, castillo = false) {
  const big = l => it => Math.max(...itemSize(it)) > [0, .35][l], col = sinCierre(L.flatMap(i => itemColliders(i).flatMap(({ s }) => placed([s], i.rot, i.x, i.y).map(q => ({ k: 'objeto', s: { ...q, at: [q.at[0] - sitio[0], q.at[1] - sitio[1], q.at[2] + i.z - sitio[2]] } })))), o);
  await pack(name, o.motor, (l, k) => { const g = new THREE.Group(); for (const i of L.filter(big(l))) put(g, p, i, k, -sitio[0], -sitio[1], -sitio[2], suelta(o, l)); return g; }, col, files, rows, 'interior/', 2, 1024, false, castillo);
}
/** Parte el interior de una casa en habitaciones que se cargan solas; devuelve los datos para la escena. */
async function partes(p, o, name, shift, files, rows) {
  const G = aGodot(shift), used = new Map(), todo = []; const c = { salas: [], vanos: vanos(p, p.rooms, shift), fotos: null, abierta: !cerrada(p) };
  for (const r of p.rooms) {
    const L = r.items.filter(i => !DEF[i.type].stair), z = base(p, r.level), [x0, y0, x1, y1] = rect(r), b = plainName(r.name), n = (used.get(b) || 0) + 1, id = n > 1 ? `${b}_${n}` : b, h = levelH(p, r.level); used.set(b, n);
    c.salas.push({ escena: L.length ? `interior/${id}_juego.tscn` : '', sitio: G(r.x, r.y, z), caja: [...G(x0, y1, z - .05), x1 - x0, h, y1 - y0], luz: alumbran(L, DEF).some(q => q.t !== 'pantalla') });
    if (L.length) todo.push(async () => salaFiles(L.map(i => ({ ...i, x: i.x + r.x, y: i.y + r.y, z: i.z + z })), [r.x, r.y, z], p, o, id, files, rows)); o.progress?.(`Preparando el interior… ${r.name}`);
  }
  const V = conFoto(c.vanos).slice(0, 64);
  if (V.length && p.rooms.length <= 64) {
    const root = new THREE.Group(); for (const q of sinParpadeo(buildHouse(p))) if (visible(q.k)) root.add(...houseMesh(q)); for (const r of p.rooms) for (const i of r.items) put(root, p, i, .5, r.x, r.y, base(p, r.level)); root.position.set(-shift[0], 0, shift[1]);
    const marcos = V.map(v => marco(v, shift)), f = await fotos(root, marcos); c.fotos = { archivo: `${name}_ventanas.jpg`, marcos, cols: f.cols, filas: f.filas }; files.push([c.fotos.archivo, f.blob]);
  }
  return { c, todo };
}
/** Lo mismo con un castillo: cada torre o palacio con salas lleva sus muebles aparte. */
async function partesCastillo(p, L0, shift, o, files, rows) {
  const c = { salas: [], vanos: [], fotos: null }, fuera = new Set(), todo = [], G = aGodot(shift);
  for (const q of L0) { const L = contenido(L0, q).filter(i => !fuera.has(i)); if (!L.length) continue; L.forEach(i => fuera.add(i)); const id = `Sala_${c.salas.length + 1}`, w = Math.max(q.p.w, q.p.d || 0) * 1.05; c.salas.push({ escena: `interior/${id}_juego.tscn`, sitio: G(q.x, q.y, q.z), caja: [...G(q.x - w / 2, q.y + w / 2, q.z), w, q.p.h, w], luz: false }); todo.push(() => salaFiles(L, [q.x, q.y, q.z], p, o, id, files, rows, true)); }
  return { c, todo, fuera };
}
/** Con Godot, la casa se carga por partes. */
const porPartes = o => (o.motor === 'Godot' || o.para === 'Godot') && o.cerca !== false;
async function houseFiles(p, o) {
  const name = plainName(p.name), files = [], rows = Object.assign([], { seen: o.seen, peso: o.peso, para: o.para, tell: o.progress }), shift = o.jardin ? [0, 0] : (() => { const X = p.rooms.map(rect); return [(Math.min(...X.map(r => r[0])) + Math.max(...X.map(r => r[2]))) / 2, (Math.min(...X.map(r => r[1])) + Math.max(...X.map(r => r[3]))) / 2]; })();
  const P = porPartes(o) ? await partes(o.muebles ? p : { ...p, rooms: p.rooms.map(r => ({ ...r, items: r.items.filter(i => DEF[i.type].stair) })) }, o, name, shift, files, rows) : null; if (P) o = { ...o, muebles: false };
  const col = sinCierre(houseColliders(p, o), o).map(({ s, k }) => ({ k, s: { ...s, at: [s.at[0] - shift[0], s.at[1] - shift[1], s.at[2]] } }));
  await pack(name, o.motor, (l, k) => { const g = houseLod(p, l, o, k); g.position.set(-shift[0], 0, shift[1]); return g; }, col, files, rows, '', 3, 1024, true, false, P?.c);
  for (const f of P?.todo || []) await f(); if (P) rows.cerca = true;
  if (o.sueltos) { const seen = new Map(), used = new Map(), key = i => JSON.stringify([i.type, i.p, i.m, i.img, i.parts, i.pts, i.ops, i.on, itemWear(p, i)]); for (const i of [...p.rooms.flatMap(r => r.items), ...p.yard]) { const k = key(i); if (seen.has(k)) continue; const b = plainName(itemName(i)), c = (used.get(b) || 0) + 1, name = c > 1 ? `${b}_${c}` : b; used.set(b, c); seen.set(k, name); await pack(name, o.motor, (l, k) => itemGroup(i, k, p, suelta(o, l)), sinCierre(itemColliders(i), o), files, rows, 'objetos/', 2, o.max || 512); o.progress?.(`Preparando objetos sueltos… ${seen.size}`); }
    const r = v => Math.round(v * 1e4) / 1e4 || 0, place = (i, x, y, z) => ({ objeto: seen.get(key(i)), x: r(i.x + x - shift[0]), y: r(i.z + z), z: r(shift[1] - i.y - y), giro: i.rot }); // para montar la casa repitiendo modelos
    files.push(['colocacion.json', new Blob([JSON.stringify({ ejes: 'Y hacia arriba, metros; giro en grados alrededor de Y, antihorario visto desde arriba', objetos: [...p.rooms.flatMap(q => q.items.map(i => place(i, q.x, q.y, base(p, q.level)))), ...p.yard.map(i => place(i, 0, 0, 0))] }, null, 1)])]); }
  rows.models[0].casa = true; if (porPartes(o) || o.motor === 'Godot') files.push(['ambiente.tscn', new Blob([ambiente(aspecto(), p.house.hora)])]); return { files, rows };
}
async function itemFiles(it, motor, p, seen, peso, abribles, para) { const files = [], rows = Object.assign([], { seen, peso, para }); const o = { abribles }; await pack(plainName(itemName(it)), motor, (l, k) => itemGroup(it, k, p, suelta(o, l)), sinCierre(itemColliders(it), o), files, rows, '', 3, 1024, false, it.castle); return { files, rows }; }
/** Las piezas que se exportan de un castillo; `base`: con el peñón de debajo. */
const almenas = (p, base) => base ? p.castle.items : sinBase(p.castle.items);
/** El edificio hecho con piezas, como un solo objeto. */
export function kitSet(p, kit = true, base = false) { const c = kit === 'castillo', it = juntar(c ? almenas(p, base) : p.kit.items, c ? p.castle.estilo : `${p.name} (piezas)`); it[c ? 'castle' : 'kit'] = true; return it; }
/** El edificio de piezas entero, cada pieza distinta por separado y la lista de dónde va cada una. */
async function kitFiles(p, o) {
  const c = o.kit === 'castillo', L0 = c ? almenas(p, o.base) : p.kit.items, all = kitSet(p, o.kit, o.base), files = [], rows = Object.assign([], { seen: o.seen, peso: o.peso, para: o.para, tell: o.progress }), used = new Map(), file = new Map(), key = i => JSON.stringify([i.type, i.p, i.m, i.w, i.on]), L = distintas(L0);
  const P = porPartes(o) ? c ? await partesCastillo(p, L0, all.centro, o, files, rows) : { c: { salas: [], vanos: [], fotos: null }, todo: [], fuera: new Set() } : null, vacio = P?.fuera.size ? Object.assign(normalizeSet({ ...all, parts: L0.filter(i => !P.fuera.has(i)).flatMap(i => i.parts ? separar(i) : [i]).map(i => ({ ...i, x: i.x - all.centro[0], y: i.y - all.centro[1] })) }, all.id), { castle: true }) : all;
  await pack((c ? plainName(p.castle.estilo) : plainName(p.name) + '_edificio'), o.motor, (l, k) => itemGroup(vacio, k, p, suelta(o, l)), sinCierre(itemColliders(vacio), o), files, rows, '', 3, 1024, true, c, P?.c); rows.models[0].casa = true; for (const f of P?.todo || []) await f(); if (P) rows.cerca = true;
  for (const [n, i] of L.entries()) { const b = plainName(DEF[i.type].name.replace('Tejado: ', 'Tejado ')), C = o.kit === 'castillo', c = (used.get(b) || 0) + 1, name = c > 1 ? `${b}_${c}` : b; used.set(b, c); file.set(key(i), name); await pack(name, o.motor, (l, k) => itemGroup(i, k, p, suelta(o, l)), sinCierre(itemColliders(i), o), files, rows, 'piezas/', 2, o.max || 512, false, !!C); o.progress?.(`Preparando piezas… ${n + 1} de ${L.length}`); }
  const r = v => Math.round(v * 1e4) / 1e4 || 0, plan = { ...(c ? {} : { modulo: p.kit.u, alturaDePlanta: p.kit.h }), ejes: 'Y hacia arriba, metros; giro en grados alrededor de Y, antihorario visto desde arriba', centro: all.centro.map(r), piezas: L0.map(i => ({ pieza: file.get(key(i)), x: r(i.x), y: r(i.z), z: r(-i.y), giro: i.rot, planta: i.n })) };
  files.push(['montaje.json', new Blob([JSON.stringify(plan, null, 1)])]); return { files, rows };
}
const GUIA_CASTILLO = 'La sombra de los rincones, la humedad y los chorretones van en el color de los vértices, que multiplica al color de la textura. Godot, Blender y glTFast en Unity lo aplican solos. Si en tu motor el castillo se ve liso, en el material multiplica la textura de color por Vertex Color; con FBX también puedes exportar desde Blender con «una sola textura», que ya lo lleva dentro. Las piezas sueltas están en la carpeta «piezas». En montaje.json está la posición, la altura y el giro de cada pieza del castillo.';
export const GUIA_KIT = 'Las piezas sueltas están en la carpeta «piezas». El origen de cada una es su punto de encaje: ponlas a saltos del módulo y encajan. En montaje.json está la posición de cada pieza del edificio.';
async function exportKit_(p, o) { const { files, rows } = await kitFiles(p, o); files.push(['LEEME.txt', new Blob([readme(o.kit === 'castillo' ? p.castle.estilo : p.name, o.motor, rows) + (o.kit === 'castillo' ? `\r\n${GUIA_CASTILLO}\r\n` : `\r\nMódulo: ${p.kit.u} m. Altura de planta: ${p.kit.h} m. ${GUIA_KIT}\r\n`)])]); return { blob: await zip(files), rows }; }
/** ZIP con la casa. o: { motor, muebles, jardin, sueltos } */
async function exportGame_(p, o) { const { files, rows } = await houseFiles(p, o); files.push(['LEEME.txt', new Blob([readme(p.name, o.motor, rows)])]); return { blob: await zip(files), rows }; }
async function exportGameItem_(it, motor, p, peso, abribles) {
  const { files, rows } = await itemFiles(it, motor, p, undefined, peso, abribles);
  files.push(['LEEME.txt', new Blob([readme(itemName(it), motor, rows)])]); return { blob: await zip(files), rows };
}

// ------------------------------------------------------------ encargos para Blender
const FBX = {
  Unity: 'Unity: descomprime y arrastra la carpeta entera a Assets. Cada FBX trae sus niveles _LOD0, _LOD1 y _LOD2 y Unity crea solo el LOD Group. Para que el cambio sea suave, en LOD Group pon Fade Mode en «Cross Fade» y marca «Animate Cross-fading»; con URP activa además «LOD Cross Fade» en el URP Asset. En _colision.fbx activa Generate Colliders y quita el Mesh Renderer.',
  'Unreal Engine': 'Unreal Engine 5: importa el FBX con «Import Mesh LODs» activado y «Auto Generate Collision» desactivado. Los niveles y las colisiones (nombres UCX_) van dentro del mismo archivo. Para que el cambio sea suave, activa «Dithered LOD Transition» en los materiales.',
  Godot: 'Godot 4: copia toda la carpeta al proyecto y, cuando termine de importar, arrastra a tu escena el archivo que acaba en _juego.tscn: es el único que hay que usar. Cambia solo entre los niveles según la distancia, con un fundido suave y sin saltos. En sus propiedades, «Alcance» aleja o acerca el cambio y «Fundido» lo hace más largo. Las paredes, los suelos y los muebles ya chocan: Godot crea los cuerpos al importar y se ponen solos en la capa de física que mira tu personaje. Si prefieres elegirla, está en la propiedad «Capas» del modelo. Para ver las colisiones en el juego, marca Depurar > Formas de colisión visibles. No arrastres los _LOD sueltos: solo _LOD0 lleva colisiones.',
  Otro: 'Cualquier programa que lea FBX. Los niveles van en el mismo archivo, con nombres _LOD0, _LOD1 y _LOD2; las colisiones, en _colision.fbx.',
}, UVS = { false: 'Texturas repetidas en el canal UV 0. El nivel 0 lleva además un canal UV 1 sin solapes, para mapas de luz.', true: 'Cada nivel usa una sola textura: _color para el color base' };
const MASK = { Unity: ', _mascara para metal (rojo), oclusión (verde) y lisura (alfa); en _mascara desactiva sRGB', Godot: ' y _ORM (oclusión, rugosidad y metal), ya conectadas en el material' };
/** Paquete de entrada para Blender: de la casa, o de un objeto suelto si se pasa `it`. */
async function blenderJob_(p, it, o) {
  o = { ...o, abribles: o.abribles && o.motor !== 'Unreal Engine' }; // en Unreal los niveles de un FBX no admiten piezas sueltas
  const { files, rows } = it ? await itemFiles(it, 'Otro', p, new Set(), o.peso, o.abribles, o.motor) : o.kit ? await kitFiles(p, { ...o, motor: 'Otro', para: o.motor, max: 1024, seen: new Set() }) : await houseFiles(p, { ...o, motor: 'Otro', para: o.motor, max: 1024, seen: new Set() }), title = it ? itemName(it) : o.kit === 'castillo' ? p.castle.estilo : p.name;
  const job = { motor: o.motor, importa: { grande: importa(true, false), chica: importa(false, false), grande_relieve: importa(true, true), chica_relieve: importa(false, true) }, nombre: plainName(title), titulo: title, biselar: o.biselar, hornear: o.hornear, blend: o.blend, modelos: rows.models, textos: o.motor === 'Godot' ? Object.assign({}, ...rows.models.map(m => conFundido(m.folder, m.name, m.lods.length, m.hojas, m.carga, VARIACION[aspecto()])), it ? {} : { 'ambiente.tscn': ambiente(aspecto(), p.house.hora) }) : {}, sonidos: o.motor === 'Godot' ? [...new Set(rows.models.flatMap(m => audios(m.hojas).map(n => `${m.folder}sonidos/${n}.ogg`)))] : [], guia: `${FBX[o.motor]}\n\n${rows.cerca ? GUIA_CERCA + '\n\n' : ''}${rows.abren ? GUIA_ABRIR[o.motor].replace(' Los GLB traen además una animación «Abrir» por hueco, que al revés cierra.', '').replace(' Los GLB traen una animación «Abrir» por hueco.', '') + '\n\n' : ''}${rows.teles ? GUIA_TELE + '\n\n' : ''}${CONSEJOS[o.motor]}\n\n${UVS[o.hornear]}${o.hornear ? (MASK[o.motor] || ' y _ORM para oclusión (rojo), rugosidad (verde) y metal (azul); en _ORM desactiva sRGB') + '. _luz, si está, es la emisión. Los cristales tienen su propio material.' : ''}`, escala: o.kit === 'castillo' && !it ? `1 unidad = 1 metro. ${GUIA_CASTILLO}` : o.kit && !it ? `1 unidad = 1 metro. Módulo de ${p.kit.u} m. ${GUIA_KIT}` : '1 unidad = 1 metro. Pivote en el suelo, en el centro del modelo.' };
  for (const f of job.sonidos) files.push([f, new Blob([await archivo(f.match(/([^/]+)\.ogg$/)[1])])]);
  job.sonidos.push(...files.map(f => f[0]).filter(f => /(^|\/)videos\/v[a-f0-9]+\.tres$/.test(f))); // los vídeos de las teles viajan igual
  for (const m of rows.models) if (m.carga?.fotos) job.sonidos.push(m.carga.fotos.archivo);
  files.push(['trabajo.json', new Blob([JSON.stringify(job)])]); return zip(files);
}
/** Escena para seguir trabajando en Blender: la casa por materiales y cada mueble como objeto propio. */
async function blenderScene_(p, it, o) {
  const root = new THREE.Group(), add = (i, x, y, z, solo) => { const g = merged(itemGroup(i, 1, p), itemName(i)); if ((i.castle || o.kit === 'castillo') && !plano()) patina(g); if (!solo) { g.position.set(i.x + x, i.z + z, -(i.y + y)); g.rotation.y = i.rot * RAD; } root.add(g); };
  if (it) add(it, 0, 0, 0, true); else if (o.kit) for (const i of o.kit === 'castillo' ? almenas(p, o.base) : p.kit.items) add(i, 0, 0, 0); else {
    const part = (n, L) => { const g = new THREE.Group(); L.forEach(q => g.add(...houseMesh(q))); if (L.length) root.add(merged(g, n)); }, H = sinParpadeo(buildHouse(p)), kind = [['Tejado', /^(tejado|cubierta|terraza|cumbrera|canalones)/], ['Fachada', /^(fachada|zocalo|adorno|recercados|dinteles)/], ['Interior', /^(suelo|forjado|techo|muro)/]], used = new Set();
    part('Cerca', buildFence(p)); for (const [n, re] of kind) { const L = H.filter(q => re.test(q.k)); L.forEach(q => used.add(q)); part(n, L); } part('Puertas y ventanas', H.filter(q => !used.has(q)));
    for (const r of p.rooms) for (const i of r.items) add(i, r.x, r.y, base(p, r.level)); for (const i of p.yard) add(i, 0, 0, 0);
  }
  return zip([['escena.glb', await glb(root)], ['trabajo.json', new Blob([JSON.stringify({ motor: 'Otro', escena: 'escena.glb', biselar: o.biselar })])]]);
}

// Mientras se exporta no se suelta ninguna textura, aunque el modelo no esté en la escena.
export const exportKit = (...a) => holding(() => exportKit_(...a));
export const exportGame = (...a) => holding(() => exportGame_(...a));
export const exportGameItem = (...a) => holding(() => exportGameItem_(...a));
export const blenderJob = (...a) => holding(() => blenderJob_(...a));
export const blenderScene = (...a) => holding(() => blenderScene_(...a));

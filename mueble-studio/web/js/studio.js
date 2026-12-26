// Vista 3D: dibuja solo cuando algo cambia, así en reposo no gasta CPU ni GPU.
import * as THREE from 'three';
import { OrbitControls } from '../vendor/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from '../vendor/jsm/environments/RoomEnvironment.js';
import { buildItem, itemSize, DEF } from './catalog.js';
import { dibujo } from './materials.js';
import { ponAspecto, aspecto, variante, tono, plano } from './aspecto.js';
import { esInterruptor, lamparasDe, algunaEncendida } from './interruptores.js';
import { asa, apunta, NOMBRES } from './asas.js';
import { Lente, sombreado, penumbra } from './lente.js';
import { renovar } from './meshes.js';
import { TILE as LADO } from './superficies.js';
import { onSurface, TILE } from './acabados.js';
import { patina } from './patina.js';
import { itemMeshes, houseMesh, sinParpadeo, material, mergeSolids, partes, suelta, abrir, grupoMv, seAbre, floorMaterial, floorTex, wallMaterial, onTexture } from './meshes.js';
import { wallSolids, wallLength, collisions, clampToRoom, halfExtent, settle, riders, carry, hang, wallOf, alongWall, THICK } from './room.js';
import { buildHouse, buildPlot, viewRoom, floorPlate, base, levels, levelH, rect, clashes, hitsHouse, snapRoom, itemWear, wearIn, ground } from './house.js';
import { light, skyStops, HORA } from './luz.js';
import { sculpt } from './relieve.js';
import { segments, along, recenter } from './trazo.js';
import { grow, inside } from './rects.js';
import { settleAll } from './project.js';
import { fit as encaja, choques, settleKit, hilada, sitio, PLANTAS } from './kit.js';
import { MODULO } from './modular.js';
import { caja } from './conjunto.js';
import { mover } from './castillos.js';
import { alumbran, encendido, focos, pon, seEnciende } from './luces.js';
import { Pantallas } from './pantallas.js';
import { conLuces } from './pipe.js';
import { salas } from './castillo.js';
import { contenido, plantas } from './salas.js';
import { Paseo } from './paseo.js';

const V3 = THREE.Vector3;
const OUT = { n: [0, 0, -1], s: [0, 0, 1], o: [-1, 0, 0], e: [1, 0, 0] };

import { Huecos } from './colocahuecos.js';
import { Altavoz } from './sonidos.js';
/** Deja las caras de un volumen mirando hacia fuera: los rayos del paseo solo chocan por ese lado. */
function derecha(g) {
  const P = g.attributes.position.array; let v = 0; const x = P[0], y = P[1], z = P[2];
  for (let i = 0; i < P.length; i += 9) { const a = P[i] - x, b = P[i + 1] - y, c = P[i + 2] - z, d = P[i + 3] - x, e = P[i + 4] - y, f = P[i + 5] - z, h = P[i + 6] - x, j = P[i + 7] - y, k = P[i + 8] - z; v += a * (e * k - f * j) - b * (d * k - f * h) + c * (d * j - e * h); }
  if (v < 0) for (let i = 0; i < P.length; i += 9) for (let k = 0; k < 3; k++) { const t = P[i + 3 + k]; P[i + 3 + k] = P[i + 6 + k]; P[i + 6 + k] = t; } return g;
}
export class Studio {
  hueco = null; poner = null; huecos = new Huecos(this);
  constructor(canvas, labels, on) {
    this.altavoz = new Altavoz();
    this.abiertos = new Map(); this.enMarcha = false;
    Object.assign(this, { canvas, labels, on, mode: 'room', view: '3d', items: new Map(), sel: null, project: null, snap: true, scope: 'room', level: null, roomSel: null });
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.shadowMap.autoUpdate = false;
    r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = .92;
    this.scene = new THREE.Scene();
    const pm = new THREE.PMREMGenerator(r); this.scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture; this.scene.environmentIntensity = .55; pm.dispose(); this.taller = this.scene.environment; this.lente = new Lente(r);
    this.camera = new THREE.PerspectiveCamera(38, 1, .05, 80);
    const c = this.controls = new OrbitControls(this.camera, canvas);
    c.enableDamping = true; c.dampingFactor = .12; c.maxDistance = 26; c.minDistance = .5; c.maxPolarAngle = 1.52; c.zoomToCursor = true;
    c.addEventListener('change', () => this.invalidate());
    this.scene.add(this.hemi = new THREE.HemisphereLight('#ffffff', '#b9a98f', .7));
    const s = this.sun = new THREE.DirectionalLight('#fff1dd', 2.6);
    s.castShadow = true; s.shadow.mapSize.set(2048, 2048); s.shadow.bias = -.0004; s.shadow.normalBias = .02; s.shadow.radius = 5;
    this.scene.add(s, s.target);
    this.room = new THREE.Group(); this.stuff = new THREE.Group(); this.helpers = new THREE.Group(); this.house = new THREE.Group(); this.plot = new THREE.Group(); this.scene.add(this.room, this.house, this.plot, this.stuff, this.helpers);
    this.pad = new THREE.Mesh(new THREE.CircleGeometry(1, 72).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#dfe5e2', roughness: .95 }));
    this.pad.receiveShadow = true; this.scene.add(this.pad);
    // Prado que rodea la parcela en el aspecto realista; no se exporta.
    const campo = new THREE.CircleGeometry(200, 64).rotateX(-Math.PI / 2), uv = campo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, campo.attributes.position.getX(i) / LADO.f_grass[0], campo.attributes.position.getZ(i) / -LADO.f_grass[1]);
    this.campo = new THREE.Mesh(campo); this.campo.receiveShadow = true; this.campo.visible = false; this.scene.add(this.campo);
    this.handle = new THREE.Mesh(new THREE.TorusGeometry(.075, .022, 10, 28).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#f0562f' }));
    this.handleHit = new THREE.Mesh(new THREE.SphereGeometry(.15, 8, 6), new THREE.MeshBasicMaterial({ visible: false })); this.handle.add(this.handleHit);
    this.ray = new THREE.Raycaster(); onTexture(() => this.invalidate());
    onSurface(() => this.invalidate(), () => { const s = new Set(); this.scene.traverse(o => o.material && s.add(o.material)); return s; });
    // Número fijo de luces: encender una lámpara nunca obliga a recompilar materiales.
    this.pantallas = new Pantallas({ camara: () => this.camera, escena: () => this.scene, sonido: () => this.altavoz.on, pinta: () => this.invalidate() });
    this.lamps = Array.from({ length: 4 }, () => { const l = new THREE.PointLight('#ffd6a0', 0, 5, 2); this.scene.add(l); return l; });
    this.nightGlass = new THREE.MeshStandardMaterial({ color: '#ffdca0', roughness: .2, emissive: '#ffb85c', transparent: true, opacity: .85, depthWrite: false });
    this.bindPointer();
    new ResizeObserver(() => this.resize()).observe(canvas.parentElement);
    r.setAnimationLoop(null); this.resize();
  }

  /** El sol mide medio grado; aquí algo más, para que la sombra se difumine a la vista. */
  penumbra() { const s = this.sun.shadow, c = s.camera; s.radius = penumbra() ? (c.far - c.near) * .045 / (c.right - c.left) : plano() ? 1 : 5; }
  invalidate(shadows = false) {
    if (shadows) this.renderer.shadowMap.needsUpdate = true;
    if (!this.raf) this.raf = requestAnimationFrame(() => this.frame());
  }
  frame() {
    this.raf = 0;
    if (this.tween) this.stepTween(); if (this.enMarcha) this.mueveHojas();
    if (!this.paseo?.on) this.controls.update(); // con inercia: vuelve a pedir fotograma mientras se mueva
    this.cullWalls(); this.penumbra(); this.lente.render(this.scene, this.camera); this.placeLabels();
  }
  resize() {
    const e = this.canvas.parentElement, w = e.clientWidth, h = e.clientHeight; if (!w || !h) return;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); this.renderer.setSize(w, h, false);
    const first = !this.sized; this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); this.sized = true;
    if (first && this.project) this.frameView(false); this.invalidate();
  }

  // -------------------------------------------------------------- contenido
  /** Cambia el sombreado y rehace todo con los materiales del aspecto del proyecto. */
  aspecto(a) {
    ponAspecto(a); if (this.visto === aspecto()) return; this.visto = aspecto(); sombreado(); renovar(); this.scene.traverse(o => { if (o.material) o.material.needsUpdate = true; }); this.nightGlass.needsUpdate = true;
    for (const g of this.items.values()) this.drop(g); this.items.clear(); for (const G of [this.house, this.plot, this.room]) for (const c of [...G.children]) this.drop(c); this.houseKey = this.plotKey = this.roomKey = null;
  }
  setProject(p, reframe) {
    this.project = p; this.aspecto(p.aspecto); if (this.level !== null) this.level = Math.min(this.level, this.scope === 'kit' ? PLANTAS : this.scope === 'castle' ? Math.max(0, plantas(p.castle.items) - 1) : levels(p) - 1); this.lost = null;
    if (this.scope === 'yard') this.syncHouse(); else if (this.scope === 'room') this.syncRoom();
    const all = this.shown(), ids = new Set(all.map(i => i.id));
    for (const [id, g] of this.items) if (!ids.has(id)) { this.drop(g); this.items.delete(id); }
    for (const it of all) this.syncItem(it);
    if (this.hueco && !this.huecos.get()) this.hueco = null; this.refresh(); if (reframe) this.frameView(false);
  }
  /** Objetos que hay que tener construidos: los de la habitación abierta o los de toda la casa. */
  shown() { const p = this.project; return this.scope === 'castle' ? p.castle.items : this.scope === 'kit' ? p.kit.items : this.scope === 'yard' ? [...p.rooms.flatMap(r => r.items), ...p.yard] : p.items; }
  /** Lista en la que se seleccionan y mueven objetos ahora, y los límites en que se mueven. */
  list() { return this.scope === 'castle' ? this.project.castle.items : this.scope === 'kit' ? this.project.kit.items : this.scope === 'yard' ? this.project.yard : this.project.items; }
  bounds() { return this.scope === 'kit' || this.scope === 'castle' ? { w: 200, d: 200 } : this.scope === 'yard' ? this.project.house.plot : this.project.room; }
  // -------------------------------------------------------------- lo que se abre
  /** Nada abierto. Se usa al cargar otro proyecto. */
  olvida() { this.abiertos.clear(); this.enMarcha = false; }
  /** Estado de un objeto, o de '*' (puertas y ventanas de la casa): { todo, partes: Map(hueco → { t, meta }) }. */
  estado(id) { let e = this.abiertos.get(id); if (!e) this.abiertos.set(id, e = { todo: { t: 0, meta: 0 }, partes: new Map() }); return e; }
  /** ¿Se está paseando por una casa? */
  enCasa() { return !!this.paseo?.on && this.mode === 'house'; }
  /** ¿Está movido de como se dibuja? */
  movido(id) { const e = this.abiertos.get(id); return !!e && (!!e.todo.meta || [...e.partes.values()].some(p => p.meta)); }
  /** Mallas sueltas que se mueven, de un objeto o de la casa. */
  hojas(id) { const L = [], G = id === '*' ? [this.house, this.plot, this.room] : [this.items.get(id)]; for (const g of G) g?.traverse(o => { if (o.userData.mv) L.push(o); }); return L; }
  posaHojas(id) { const e = this.abiertos.get(id); if (e) for (const o of this.hojas(id)) { const t = (e.partes.get(grupoMv(o.userData.mv)) || e.todo).t; abrir(o, t * t * (3 - 2 * t)); } }
  /** Rehace un objeto o la casa con sus hojas sueltas, o de una pieza si ya está todo en su sitio. */
  rehace(ids) { for (const id of ids) if (id === '*') { if (this.scope === 'yard') this.syncHouse(); else if (this.scope === 'room') this.syncRoom(); } else { const it = this.shown().find(i => i.id === id); if (it) this.syncItem(it); } this.refresh(); if (this.paseo?.on) { this.stuff.updateMatrixWorld(true); this.paseo.list = this.paseo.s.meshes(); } }
  /** Abre o cierra. `parte`: solo ese hueco; `meta`: 0 como está dibujado, 1 al otro lado. */
  alterna(id, parte = null, meta = null) {
    const llave = id !== '*' && this.shown().find(i => i.id === id); if (esInterruptor(llave)) { const L = lamparasDe(this.project, llave); if (L.length) this.enciende(L, !algunaEncendida(L), false); this.estado(id).pronto = true; }
    const nuevo = !this.abiertos.has(id), e = this.estado(id), antes = new Map(), meta0 = k => (e.partes.get(k) || e.todo).meta; if (!nuevo) for (const o of this.hojas(id)) { const k = grupoMv(o.userData.mv); antes.set(k, meta0(k)); } if (parte) { const p = e.partes.get(parte) || { ...e.todo }; p.meta = meta ?? 1 - p.meta; e.partes.set(parte, p); } else { meta ??= this.movido(id) ? 0 : 1; e.todo.meta = meta; for (const p of e.partes.values()) p.meta = meta; }
    if (nuevo) this.rehace([id]); const vistos = new Set(); for (const o of this.hojas(id)) { const mv = o.userData.mv, k = grupoMv(mv), q = meta0(k); if (vistos.has(k) || q === (antes.get(k) ?? 0)) continue; vistos.add(k); this.altavoz.toca(mv.s, !!q !== mv.ab); } this.enMarcha = true; this.reloj = 0; this.invalidate(true);
  }
  mueveHojas() {
    const now = performance.now(), dt = this.reloj ? Math.min(.05, (now - this.reloj) / 1000) : .016; this.reloj = now; let sigue = false; const quietos = [];
    for (const [id, e] of this.abiertos) { let anda = false; for (const p of [e.todo, ...e.partes.values()]) if (p.t !== p.meta) { p.t = p.meta > p.t ? Math.min(p.meta, p.t + dt / (e.pronto ? .09 : .75)) : Math.max(p.meta, p.t - dt / (e.pronto ? .09 : .75)); anda = true; } if (anda) { this.posaHojas(id); sigue = true; } else if (!e.todo.t && [...e.partes.values()].every(p => !p.t)) quietos.push(id); }
    for (const id of quietos) this.abiertos.delete(id); if (quietos.length) this.rehace(quietos); this.enMarcha = sigue; if (sigue) this.invalidate(true); else this.reloj = 0;
  }
  /** Lo que se puede abrir en la vista actual: ids de objetos y '*' si hay puertas o ventanas. */
  abribles() { const L = this.shown().filter(i => !esInterruptor(i) && this.items.get(i.id)?.userData.abre && this.items.get(i.id).visible).map(i => i.id); if ((this.scope === 'yard' || this.scope === 'room') && this.casaAbre) L.push('*'); return L; }
  /** En el paseo: la perilla, el tirador o la lámpara a la que apunta el centro de la vista: { texto, en, clave, luz, hacer }, o null. */
  apuntado() {
    const ojo = this.camera.position, u = this.camera.getWorldDirection(new V3()), o = ojo.toArray(), dir = u.toArray(), v = new V3(), q4 = new THREE.Quaternion(), casa = this.enCasa(), tapan = casa ? this.aLaVista() : undefined; let best = null;
    const prueba = (seg, margen, lejos, da) => { const [s, p, t] = apunta(o, dir, seg), n = s / (.1 + margen + t * .03); if (n >= 1 || t > lejos || best && n >= best.n) return; const h = this.paseo.hit(ojo, v.fromArray(p).sub(ojo).normalize().clone(), t + .01, tapan); if (h && h.point.distanceTo(v.fromArray(p)) > (margen ? .35 : .14)) return; best = { n, en: new V3(...p), ...da() }; };
    for (const [id, g] of [...this.items, ...(casa ? [['*', this.house]] : [])]) {
      if (id === '*') this.asasCasa(); else if (!g.visible || !g.userData.abre || g.position.distanceTo(ojo) > (casa ? 5 : 30)) continue;
      if (!g.userData.asas) { const it = this.shown().find(i => i.id === id), M = new Map(); for (const m of itemMeshes(buildItem(it), it, null, true)) { const mv = m.userData.mv; if (mv) { M.has(mv.k) || M.set(mv.k, { mv, L: [] }); M.get(mv.k).L.push({ n: m.name, P: m.geometry.attributes.position.array.slice() }); } m.geometry.dispose(); } g.userData.asas = [...M.values()].map(({ mv, L }) => ({ mv, seg: asa(L, { e: mv.e?.toArray(), d: mv.d?.toArray(), paso: mv.paso }).map(p => new V3(...p)) })); }
      const e = this.abiertos.get(id);
      for (const { mv, seg } of g.userData.asas) { const k = grupoMv(mv), p = e && (e.partes.get(k) || e.todo), t = p ? p.t * p.t * (3 - 2 * p.t) : 0, llave = mv.manda && this.shown().find(i => i.id === id), M = llave && lamparasDe(this.project, llave); if (M && !M.length) continue; const S = seg.map(a => { const w = a.clone(); if (mv.e) w.applyQuaternion(q4.setFromAxisAngle(mv.e, mv.a * t * Math.PI / 180)); w.add(mv.p); if (mv.d) w.addScaledVector(mv.d, t); return g.localToWorld(w).toArray(); }); prueba(S, 0, 2.4, () => M ? { clave: `${id}|${k}`, luz: true, texto: `${algunaEncendida(M) ? 'Apagar' : 'Encender'} la luz`, hacer: () => { this.alterna(id, k); this.stuff.updateMatrixWorld(true); this.vista = null; this.on.commit?.(); } } : ({ clave: `${id}|${k}`, texto: `${(p ? p.meta : 0) > .5 !== mv.ab ? 'Cerrar' : 'Abrir'} ${NOMBRES[mv.s] || ''}`.trim(), hacer: () => this.alterna(id, k) })); }
    }
    for (const [it, en] of casa ? this.enSuSitio() : this.shown().map(i => [i, i])) if (seEnciende(it) && this.items.get(it.id)?.visible) for (const q of focos(en, DEF)) prueba([[q.x, q.z, -q.y], [q.x, q.z, -q.y]], .15, 3.6, () => ({ clave: `luz${it.id}`, luz: true, texto: encendido(it) ? 'Apagar' : 'Encender', hacer: () => { this.enciende([it], !encendido(it)); this.stuff.updateMatrixWorld(true); this.paseo.list = this.paseo.s.meshes(); this.on.commit?.(); } }));
    return best;
  }
  /** Todo lo de la casa con su sitio de verdad: [[objeto, copia en coordenadas de la casa]]. */
  enSuSitio() { const p = this.project; return [...p.rooms.flatMap(r => r.items.map(i => [i, { ...i, x: i.x + r.x, y: i.y + r.y, z: i.z + base(p, r.level) }])), ...p.yard.map(i => [i, i])]; }
  /** Mallas opacas que tapan la vista en la casa. */
  aLaVista() { return this.vista ||= [this.house, this.plot, ...[...this.stuff.children].filter(g => g.visible)].flatMap(g => g.children.filter(m => m.isMesh && m.visible && !m.material.transparent && m.name !== 'terreno')); }
  /** Por dónde se agarra cada puerta, ventana y verja de la casa. */
  asasCasa() {
    const g = this.house, k = this.houseKey + this.plotKey; if (g.userData.para === k) return; g.userData.para = k; const M = new Map();
    for (const G of [this.house, this.plot]) for (const m of G.children) { const mv = m.userData.mv; if (mv) { M.has(mv.k) || M.set(mv.k, { mv, L: [] }); M.get(mv.k).L.push({ n: m.name, P: m.geometry.attributes.position.array }); } }
    g.userData.asas = [...M.values()].map(({ mv, L }) => ({ mv, seg: asa(L, { e: mv.e?.toArray(), d: mv.d?.toArray(), paso: mv.paso }).map(p => new V3(...p)) }));
  }
  /** Alumbran las lámparas más cercanas, primero las de la habitación en la que se está. */
  lightHouse() {
    const p = this.project, c = this.camera.position, r = p.rooms.find(r => { const z = c.y - base(p, r.level); return z > 0 && z < r.room.h + .2 && inside(rect(r), c.x, -c.z); }), R = r && rect(r);
    this.alumbra(alumbran(this.enSuSitio().map(q => q[1]), DEF).map(q => [Math.hypot(q.x - c.x, -q.y - c.z, (q.z - c.y) * 2) - (R && inside(R, q.x, q.y) ? 6 : 0), q]).sort((a, b) => a[0] - b[0]).slice(0, 4).map(([, q]) => R && !(inside(R, q.x, q.y) && q.z > base(p, r.level) && q.z < base(p, r.level) + r.room.h + .2) ? { ...q, f: q.f * .12 } : q), 3 + 9 * this.noche, 9); // las paredes tapan las de otras habitaciones
    for (const m of this.house.children) if (m.name === 'vidrios' && m.userData.day) m.material = !R && this.noche > .25 && this.project.rooms.some(conLuces) ? this.nightGlass : m.userData.day; // desde dentro, el cristal se ve oscuro
  }
  syncHouse() {
    const p = this.project, h = p.house, suelto = this.abiertos.has('*') || this.enCasa(), key = JSON.stringify([suelto, this.level, h.farol, h.roof, h.m, h.wear, h.deco, h.ruina && [h.ruina, h.relief, h.plot, [...p.yard, ...p.rooms.flatMap(r => r.items)].map(i => [i.type, i.x, i.y, i.rot, itemSize(i)])], p.rooms.map(r => [r.x, r.y, r.level, r.room, r.items.filter(i => DEF[i.type].stair)])]), plot = JSON.stringify([suelto, h.plot, h.fence, h.wear, h.m.terreno, h.m.valla, h.m.postes, h.relief && [h.relief, p.rooms.map(r => [r.x, r.y, r.level, r.room.w, r.room.d]), p.yard.map(i => [i.type, i.x, i.y, i.rot, itemSize(i)])]]);
    if (key !== this.houseKey) { const now = performance.now(), quieto = now - (this.tocada || -1e9) > 300; this.tocada = now; clearTimeout(this.turnoCaras); this.houseKey = quieto ? key : null; const H = buildHouse(p, this.level); this.casaAbre = this.mallas(this.house, quieto ? sinParpadeo(H) : H, suelto); if (!quieto) this.turnoCaras = setTimeout(() => { if (this.scope === 'yard') { this.syncHouse(); this.invalidate(true); } }, 320); } // al arrastrar, las caras se separan al terminar
    if (plot !== this.plotKey) { this.plotKey = plot; this.mallas(this.plot, sinParpadeo(buildPlot(p)), suelto, m => { if (m.name === 'terreno') m.castShadow = !!h.relief; }); }
    this.posaHojas('*');
  }
  /** Pone en un grupo las mallas de la casa. Solo se rehace lo que cambia. Dice si algo se abre. */
  mallas(G, L, suelto, hecho = () => {}) {
    const old = new Map(); let abre = false; for (const c of G.children) { const k = c.userData.key; old.has(k) ? old.get(k).push(c) : old.set(k, [c]); }
    for (const q of L) { const mv = seAbre(q.solids), k = q.k + (mv && suelto ? '*' : '') + JSON.stringify([q.mat, q.solids]); if (mv) abre = true; if (old.has(k)) { old.delete(k); continue; } for (const m of houseMesh(q, suelto)) { m.userData.key = k; hecho(m); G.add(m); } }
    for (const c of [...old.values()].flat()) this.drop(c); return abre;
  }
  /** Coloca los objetos de la casa entera y esconde los que tapa el corte de planta. */
  poseHouse() {
    const p = this.project, L = this.level, put = (it, x, y, z, on) => { const g = this.items.get(it.id); if (!g) return; g.position.set(it.x + x, it.z + z, -(it.y + y)); g.rotation.y = it.rot * Math.PI / 180; g.visible = on; };
    for (const r of p.rooms) { const z = base(p, r.level); for (const i of r.items) { const m = DEF[i.type].mount; put(i, r.x, r.y, z, L === null || (r.level === L ? m !== 'techo' && (m !== 'pared' || i.z < .9) : r.level === L - 1 && !!DEF[i.type].stair)); } }
    for (const i of p.yard) put(i, 0, 0, 0, L === null || DEF[i.type].mount !== 'tejado');
  }
  drop(g) { g.traverse(o => o.geometry?.dispose()); g.removeFromParent(); }
  /** La pátina llega un instante después, a ratos cortos: así arrastrar una medida sigue siendo fluido. */
  envejece(g) { (this.sinPatina ||= new Set()).add(g); clearTimeout(this.turnoPatina); this.turnoPatina = setTimeout(() => this.pulePatina(), 140); }
  pulePatina(todo = false) {
    const L = this.sinPatina; if (!L?.size) return; clearTimeout(this.turnoPatina); const fin = performance.now() + 9;
    for (const g of L) { L.delete(g); if (!g.parent) continue; const viejas = g.children.map(o => o.geometry); patina(g, 2.2); viejas.forEach((q, i) => { if (g.children[i].geometry !== q) q.dispose(); }); if (!todo && performance.now() > fin) break; }
    this.invalidate(); if (L.size) this.turnoPatina = setTimeout(() => this.pulePatina(), 8);
  }
  syncItem(it) {
    const real = it; it = this.cortado(it); const w = itemWear(this.project, real), suelto = this.abiertos.has(it.id), key = JSON.stringify([suelto, it.type, it.p, it.m, it.img, it.parts, it.pts, it.ops, w, it.on, it.tv]); let g = this.items.get(it.id);
    if (!g || g.userData.key !== key) {
      if (g) this.drop(g);
      const partes = buildItem(it); g = new THREE.Group(); g.userData = { key, id: it.id, abre: seAbre(Object.values(partes).flat()) }; g.add(...itemMeshes(partes, it, w, suelto)); if (suelto) queueMicrotask(() => this.posaHojas(it.id)); if ((this.scope === 'castle' || it.castle) && !plano()) this.envejece(g);
      this.items.set(it.id, g); this.stuff.add(g); if (it.tv && encendido(it)) this.pantallas.pon(g, it, g.children.filter(m => m.name === 'pantalla' || m.name === 'imagen'));
    }
    this.pose(it);
  }
  /** Con una planta elegida, las piezas huecas del castillo se dibujan cortadas a esa altura. */
  cortado(it) { return this.scope === 'castle' && this.mode === 'castle' && this.level !== null && it.p?.interior && salas(it).length ? { ...it, p: { ...it.p, corte: Math.min(this.level, salas(it).length - 1) } } : it; }
  pose(it) { const g = this.items.get(it.id); if (g) { g.position.set(it.x, it.z, -it.y); g.rotation.y = it.rot * Math.PI / 180; } }
  syncRoom() {
    const r = viewRoom(this.project), wi = wearIn(this.project), suelto = this.abiertos.has('*'), key = JSON.stringify([suelto, r, this.project.house.m.marcos, wi]); if (key === this.roomKey) return; this.roomKey = key;
    for (const c of [...this.room.children]) this.drop(c);
    const add = (parent, solids, mat, tex) => { for (const [L, mv] of solids.length ? partes(solids, suelto) : []) { const m = suelta(new THREE.Mesh(mergeSolids(L, tex), mat), mv); m.receiveShadow = true; parent.add(m); } };
    add(this.room, floorPlate(r), floorMaterial(r, wi), floorTex(r)); for (const q of r.rails) this.room.add(...houseMesh({ k: 'baranda', mat: { m: q.m }, solids: q.solids }));
    const paint = wallMaterial(r, wi), steel = new THREE.MeshStandardMaterial({ color: '#b9bfc2', roughness: .3, metalness: .9 }), wood = material({ ...this.project.house.m.marcos, w: wi });
    const glass = new THREE.MeshStandardMaterial({ color: '#bfe0ee', roughness: .05, transparent: true, opacity: .28, depthWrite: false });
    this.ceiling = new THREE.Mesh(new THREE.PlaneGeometry(r.w, r.d).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#f7f6f2', emissive: '#f7f6f2', emissiveIntensity: .35, roughness: 1 })); this.ceiling.position.y = r.h; this.room.add(this.ceiling);
    this.walls = {}; this.casaAbre = false;
    for (const w of 'nsoe') { const g = this.walls[w] = new THREE.Group(), s = wallSolids(r, w); if (seAbre([...s.frame, ...s.glass, ...s.metal, ...s.leaf.flatMap(q => q.solids)])) this.casaAbre = true; g.add(this.wallMesh(w, s.holes, paint)); add(g, s.fill, paint, r.wallT ? null : variante('plaster')); add(g, s.frame, wood, dibujo({ ...this.project.house.m.marcos, w: wi })); add(g, s.glass, glass); add(g, s.metal, steel); for (const q of s.leaf) add(g, q.solids, new THREE.MeshStandardMaterial({ color: tono(q.color), roughness: .5 })); this.room.add(g); } this.posaHojas('*');
  }
  /** Muro de una sola pieza con sus huecos: sin juntas a la vista entre tiras. */
  wallMesh(w, holes, mat) {
    const r = this.project.room, L = wallLength(r, w) / 2, e = w === 'n' || w === 's' ? THICK : 0, s = new THREE.Shape().moveTo(-L - e, 0);
    for (const [a, b, z0, z1] of holes) {
      if (z0 === 0) s.lineTo(a, 0).lineTo(a, z1).lineTo(b, z1).lineTo(b, 0); // puerta: muesca en el borde
      else s.holes.push(new THREE.Path().moveTo(a, z0).lineTo(b, z0).lineTo(b, z1).lineTo(a, z1).lineTo(a, z0));
    }
    s.lineTo(L + e, 0).lineTo(L + e, r.h).lineTo(-L - e, r.h);
    const g = new THREE.ExtrudeGeometry(s, { depth: THICK, bevelEnabled: false });
    if (w === 'n') g.translate(0, 0, -r.d / 2 - THICK); if (w === 's') g.translate(0, 0, r.d / 2);
    if (w === 'e') g.rotateY(Math.PI / 2).translate(r.w / 2, 0, 0); if (w === 'o') g.rotateY(Math.PI / 2).translate(-r.w / 2 - THICK, 0, 0);
    if (!r.wallT) { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / TILE.plaster[0], uv.getY(i) / TILE.plaster[1]); }
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; return m;
  }
  refresh() {
    this.pad.material.color.set(this.mode === 'castle' ? tono(this.project.castle.suelo) : '#dfe5e2'); if (this.mode === 'castle' && plano()) this.pad.material.color.multiplyScalar(.5); // como el césped de las piezas
    if (this.mode === 'castle') return this.refreshCastle(); if (this.mode === 'house') return this.refreshHouse(); if (this.mode === 'kit') return this.refreshKit();
    const room = this.mode === 'room', it = this.selected(); if (this.scope === 'room') settle(this.project); if (this.scope === 'kit') settleKit(this.project.kit);
    this.room.visible = room; this.house.visible = this.plot.visible = false; this.pad.visible = !room;
    for (const [id, g] of this.items) g.visible = room || id === this.sel;
    if (!room && it) { // en el taller la pieza va al centro y de frente
      const g = this.items.get(it.id); g.position.set(0, 0, 0); g.rotation.y = 0; this.pad.scale.setScalar(Math.max(...itemSize(it)) * 1.05 + .3);
    } else if (room) this.project.items.forEach(i => this.pose(i));
    const r = this.project.room, S = room ? Math.max(r.w, r.d) * .75 : (it ? Math.max(...itemSize(it)) : 1) * 1.15, k = Math.max(S, 1);
    this.shine([-k * .9, k * 2, k * 1.15]); const sc = this.sun.shadow.camera;
    Object.assign(sc, { left: -k * 1.15, right: k * 1.15, top: k * 1.15, bottom: -k * 1.15, near: .1, far: k * 5 }); sc.updateProjectionMatrix();
    this.bad = room ? collisions(this.project.items) : new Set(); this.lost = null;
    if (room) for (const [a, b, c, d] of viewRoom(this.project).voids) for (const i of this.project.items) { const [ex, ey] = halfExtent(i); if (DEF[i.type].mount === 'suelo' && !DEF[i.type].soft && i.x + ex > a + .02 && i.x - ex < c - .02 && i.y + ey > b + .02 && i.y - ey < d - .02) this.bad.add(i.id); }
    this.alumbra(room ? alumbran(this.project.items, DEF) : it ? alumbran([{ ...it, x: 0, y: 0, z: 0, rot: 0 }], DEF) : [], 1.9 + 3 * this.noche, 5);
    this.drawHelpers(); this.invalidate(true); this.on.status(this.bad);
  }
  refreshCastle() {
    const L = this.project.castle.items; this.room.visible = this.house.visible = this.plot.visible = false; this.pad.visible = true; this.cutCastle(L);
    const B = L.length ? caja(L) : [-12, -12, 12, 12, 10], k = Math.max(12, Math.abs(B[0]), Math.abs(B[1]), B[2], B[3], B[4] * .7) * 1.1; this.pad.scale.setScalar(k * 2.2); this.pad.position.y = -.03;
    this.shine([-k * .9, k * 1.8, k * 1.15]); const sc = this.sun.shadow.camera; Object.assign(sc, { left: -k * 1.5, right: k * 1.5, top: k * 1.5, bottom: -k * 1.5, near: .5, far: k * 6 }); sc.updateProjectionMatrix();
    this.bad = new Set(); this.lost = null; this.lightCastle(); this.drawHelpers(); this.invalidate(true); this.on.status(this.bad);
  }
  /** Qué se ve del castillo: entero, o una planta con sus muebles y el resto rebajado a la misma altura. */
  cutCastle(L) {
    const cut = this.level, dentro = new Map(); for (const r of L) if (r.p?.interior) for (const i of contenido(L, r)) dentro.set(i.id, r);
    for (const i of L) {
      this.syncItem(i); const g = this.items.get(i.id), r = dentro.get(i.id); if (!g) continue; g.scale.y = 1; g.visible = true; for (const m of g.children) m.visible = true;
      if (cut === null) { if (r) g.visible = !!this.paseo?.on || i.id === this.sel; continue; } // desde fuera, los muebles no se ven y no se dibujan
      if (r) { const S = salas(r), k = Math.min(cut, S.length - 1), z = i.z - r.z, tope = S[k + 1]?.z ?? 1e9; g.visible = z > S[k].z - .1 && z < tope - .3 && (DEF[i.type].mount === 'suelo' || DEF[i.type].mount === 'encima'); }
      else if (DEF[i.type].castillo && !salas(i).length && i.p.h && !['cpenon', 'cpatio', 'cfoso', 'cescalinata', 'cpuente', 'cescombros'].includes(i.type)) { if (i.type === 'cgarita' || i.type === 'cbandera') g.visible = false; else { const k = (cut * 4.2 + 1.05) / itemSize(i)[2]; if (k < 1) { g.scale.y = k; for (const m of g.children) if (!/^(muro|suelo|roca)/.test(m.name)) m.visible = false; } } }
    }
  }
  /** Reparte los puntos de luz entre las lámparas de la escena. */
  alumbra(L, fuerza, alcance) { this.lamps.forEach((l, i) => { const q = L[i]; l.intensity = q ? fuerza * q.f : 0; l.distance = alcance; if (q) { l.color.set(q.c); l.position.set(q.x, q.z, -q.y); } }); }
  // ------------------------------------------------------------ interruptores
  /** Lo que se puede encender en la vista actual. En la casa, también lo de dentro. */
  luces() { const p = this.project; return this.mode === 'item' ? [this.selected()].filter(i => i && seEnciende(i)) : (this.scope === 'yard' ? [...p.yard, ...p.rooms.flatMap(r => r.items)] : this.shown()).filter(seEnciende); }
  /** ¿Hay farol en la fachada de la casa que se ve? */
  farol() { return this.scope === 'yard' && !!this.house.children.find(m => m.name === 'bombillas'); }
  enciende(L, on, suena = true) {
    const T = new Set(L.map(i => i.id)), objetos = new Set(L); if (!L.length) return; const cambia = M => { M.forEach((i, k) => { if (objetos.has(i)) { const q = pon(i, on); if (i.parts) i.parts = q.parts; else if (q.on === undefined) delete i.on; else i.on = q.on; } }); };
    const p = this.project; for (const M of [this.list(), p.yard, ...p.rooms.map(r => r.items)]) if (M) cambia(M);
    if (suena) { const t = focos(L[0], DEF)[0]?.t; this.altavoz.toca(t === 'fuego' ? 'fuego' : 'luz', on); } for (const i of this.shown()) if (T.has(i.id)) this.syncItem(i); this.refresh();
  }
  /** De noche o por dentro, las lámparas más cercanas al que mira. */
  lightCastle() {
    const L = this.project.castle.items, p = this.camera.position, on = this.paseo?.on || this.level !== null, lit = on ? alumbran(L.filter(i => this.paseo?.on || this.items.get(i.id)?.visible), DEF).map(q => [Math.hypot(q.x - p.x, -q.y - p.z, (q.z - p.y) * 2), q]).sort((a, b) => a[0] - b[0]).slice(0, 4).map(q => q[1]) : [];
    this.alumbra(lit, 5, 9);
  }
  /** Enseña qué se puede usar, bajo el punto de mira, y en un círculo cuánto falta. */
  avisaUso(q, k = 0) {
    const a = this.canvas.parentElement.querySelector('#apunta'), m = this.canvas.parentElement.querySelector('#mira'); m.hidden = !this.paseo?.on; m.classList.toggle('si', !!q); a.hidden = !q; if (!q) return;
    a.firstElementChild.textContent = `E · ${q.texto}`; a.lastElementChild.style.visibility = q.luz ? 'hidden' : ''; a.lastElementChild.style.setProperty('--lleno', `${Math.round(k * 360)}deg`);
  }
  /** Con qué se choca al pasear: en la casa, los volúmenes del juego y las puertas; en el castillo, lo que se ve. */
  choques() {
    if (this.enCasa()) return [...this.solidos, ...[this.house, this.plot].flatMap(G => G.children.filter(m => m.name === 'terreno' || m.userData.mv?.paso))];
    return [...this.stuff.children].filter(g => g.visible).flatMap(g => g.children.filter(m => m.isMesh && m.visible && !/^(tela|imagen|vano|luz)/.test(m.name)));
  }
  /** Entra a pie en un punto. `casa`: volúmenes de choque de la casa, como sólidos. */
  walk(x, y, z, rumbo, casa = null) {
    this.paseo ||= new Paseo({ canvas: this.canvas, camera: this.camera, meshes: () => this.choques(), apunta: () => this.apuntado(), avisa: (q, k) => this.avisaUso(q, k), draw: () => { const now = performance.now(); if (now - (this.lit || 0) > 250) { this.lit = now; if (this.mode === 'house') this.lightHouse(); else this.lightCastle(); } this.invalidate(); }, end: () => this.endWalk() });
    this.level = null; this.tween = null; this.sel = null; this.antes ||= { at: this.camera.position.clone(), look: this.controls.target.clone(), fov: this.camera.fov, near: this.camera.near }; this.controls.enabled = false; Object.assign(this.camera, { fov: 68, near: .1 }); this.camera.updateProjectionMatrix();
    this.solidos = casa ? casa.map(s => new THREE.Mesh(derecha(mergeSolids([s])))) : []; this.roomSel = null; this.paseo.on = true; this.refresh(); this.scene.updateMatrixWorld(true); const q = this.project.house.plot; this.paseo.start(x, y, z, rumbo, casa ? { paso: .32, limite: [q.w / 2 - .3, q.d / 2 - .3] } : {}); this.on.walk?.(true);
  }
  endWalk() { this.avisaUso(null); for (const m of this.solidos || []) m.geometry.dispose(); this.solidos = []; this.vista = null; const a = this.antes; this.antes = null; this.controls.enabled = true; Object.assign(this.camera, { fov: a.fov, near: a.near }); this.camera.position.copy(a.at); this.controls.target.copy(a.look); this.camera.updateProjectionMatrix(); this.refresh(); this.on.walk?.(false); }
  /** ¿Se ve una pieza con la planta elegida? El tejado de esa planta no, para poder trabajar dentro. */
  visibleKit(i) { return this.level === null || i.n <= this.level && !(i.n === this.level && this.level && MODULO[i.type].modulo.tejado); }
  refreshKit() {
    const K = this.project.kit, L = K.items; settleKit(K); this.room.visible = this.house.visible = this.plot.visible = false; this.pad.visible = true; for (const i of L) { this.pose(i); const g = this.items.get(i.id); if (g) g.visible = this.visibleKit(i); }
    const B = L.length ? caja(L) : [-4, -4, 4, 4, 3], k = Math.max(6, Math.abs(B[0]), Math.abs(B[1]), B[2], B[3], B[4]) * 1.15; this.pad.scale.setScalar(k * 1.5); this.pad.position.y = -.012;
    this.shine([-k * .9, k * 1.8, k * 1.15]); const sc = this.sun.shadow.camera; Object.assign(sc, { left: -k * 1.4, right: k * 1.4, top: k * 1.4, bottom: -k * 1.4, near: .5, far: k * 5 }); sc.updateProjectionMatrix();
    this.bad = choques(K); this.lost = null; this.lamps.forEach(l => { l.intensity = 0; }); this.drawHelpers(); this.invalidate(true); this.on.status(this.bad);
  }
  /** Punto del plano de la planta en la que se está colocando. */
  floorPoint(e, n) { this.aim(e); const q = this.ray.ray.intersectPlane(new THREE.Plane(new V3(0, 1, 0), -n * this.project.kit.h), new V3()); return q && { x: q.x, y: -q.z }; }
  setBrush(b) { if (b) this.poner = this.sombra = null; this.brush = b; this.ghost = null; this.controls.mouseButtons.RIGHT = b ? THREE.MOUSE.ROTATE : THREE.MOUSE.PAN; if (this.mode === 'kit') this.refresh(); }
  refreshHouse() {
    const p = this.project; settleAll(p); this.syncHouse(); this.room.visible = this.pad.visible = false; this.house.visible = this.plot.visible = true; this.poseHouse();
    const k = Math.max(p.house.plot.w, p.house.plot.d) * .62; this.shine([-k * .75, k * 1.7, k * 1.05]); const sc = this.sun.shadow.camera;
    Object.assign(sc, { left: -k * 1.2, right: k * 1.2, top: k * 1.2, bottom: -k * 1.2, near: .5, far: k * 4.5 }); sc.updateProjectionMatrix();
    this.bad = collisions(p.yard); for (const i of p.yard) if (hitsHouse(p, i)) this.bad.add(i.id); this.lost = clashes(p);
    const lit = alumbran(p.yard, DEF), dark = this.noche > .25; if (dark && this.level === null) lit.splice(3, 99, ...p.rooms.filter(r => !r.level && conLuces(r)).sort((a, b) => b.room.w * b.room.d - a.room.w * a.room.d).map(r => ({ x: r.x, y: r.y, z: 1.9, f: 1, c: '#ffd6a0' })));
    for (const c of this.house.children) if (c.name === 'vidrios') { c.userData.day ||= c.material; c.material = dark && p.rooms.some(conLuces) ? this.nightGlass : c.userData.day; } this.nightGlass.emissiveIntensity = .9 * this.noche;
    this.alumbra(lit, 1.6 + 7 * this.noche, 5 + 5 * this.noche);
    this.vista = null; if (this.enCasa()) this.lightHouse();
    this.drawHelpers(); this.invalidate(true); this.on.status(this.bad);
  }
  /** Coloca el sol, o la luna, según la hora. En el taller siempre es de día. */
  shine(at) {
    const h = this.mode === 'item' ? HORA : this.project.house.hora ?? HORA, L = light(h), len = Math.hypot(...at), room = this.mode === 'room', s = this.sun; this.noche = L.noche;
    if (h === HORA) s.position.set(...at); else s.position.set(L.dir[0] * len, L.dir[2] * len, -L.dir[1] * len); s.color.set(L.color); s.intensity = L.fuerza; this.hemi.intensity = Math.max(L.relleno, room ? .3 : 0); this.scene.environmentIntensity = Math.max(L.entorno, room ? .2 : 0);
    const real = aspecto() === 'Realista', fuera = ['house', 'kit', 'castle'].includes(this.mode), cual = real && fuera && (h >= 8 && h <= 17.5 ? 'dia' : h > 17.5 && h <= 20.25 ? 'ocaso' : null), cielo = cual && this.lente.cielo(cual, () => this.refresh());
    this.scene.background = cielo ? cielo.fondo : null; this.scene.environment = cielo ? cielo.luz : this.taller; if (cielo) { const giro = Math.atan2(s.position.z, s.position.x) - ((cual === 'dia' ? .5957 : .5645) - .5) * 2 * Math.PI; this.scene.backgroundRotation.y = this.scene.environmentRotation.y = -giro; this.scene.environmentIntensity = cual === 'dia' ? 1.05 : .8; this.hemi.intensity *= .35; s.intensity *= cual === 'dia' ? 1.55 : 1.2; }
    const castillo = this.mode === 'castle'; this.campo.visible = real && (castillo || this.mode === 'house' && this.level === null); if (castillo) this.pad.visible = !real;
    if (this.campo.visible && castillo) { const c = this.project.castle.suelo, v = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)); this.campo.position.y = -.03; this.campo.material = material({ id: v[1] > v[0] * 1.03 && v[1] > v[2] * 1.15 ? 'cesped' : 'estuco', color: c }); }
    else if (this.campo.visible) { const q = this.project.house, b = q.relief ? Math.min(...q.relief) / 100 : 0; this.campo.position.y = Math.min(0, b) - .035; this.campo.material = material({ ...q.m.terreno, w: q.wear.edad || q.wear.musgo ? { e: q.wear.edad, m: q.wear.musgo } : null }); }
    if (plano()) { this.hemi.intensity *= 1.5; s.intensity *= 1.05; }
    if (h !== this.skyHour) { this.skyHour = h; const c = this.canvas.parentElement.style; L.cielo.forEach((v, i) => c.setProperty(`--cielo${i}`, v)); c.setProperty('--estrellas', L.noche); }
  }
  relight() { this.refresh(); }

  // -------------------------------------------------------------- formas libres
  /** Punto del suelo bajo el ratón, siguiendo el relieve. */
  groundPoint(e) {
    this.aim(e); const t = this.mode === 'house' && this.plot.children.find(c => c.name === 'terreno'), h = t && this.ray.intersectObject(t, false)[0]; if (h) return { x: h.point.x, y: -h.point.z, z: h.point.y };
    const q = this.ray.ray.intersectPlane(new THREE.Plane(new V3(0, 1, 0), 0), new V3()); return q && { x: q.x, y: -q.z, z: 0 };
  }
  orbitRight(on) { this.controls.mouseButtons.RIGHT = on ? THREE.MOUSE.ROTATE : THREE.MOUSE.PAN; }
  setSculpt(b) { if (b) this.poner = this.sombra = null; this.pincel = b; this.cursor = null; this.orbitRight(!!b); this.canvas.style.cursor = ''; this.drawHelpers(); this.invalidate(); }
  carve(q, nivel) { const h = this.project.house, r = sculpt(h.plot, h.relief, q.x, q.y, this.pincel, nivel); if (r.some(Boolean)) h.relief = r; else delete h.relief; this.refresh(); }
  startDraw() { this.poner = this.sombra = null; this.dibujo = { pts: [], at: null }; this.orbitRight(true); this.drawHelpers(); this.invalidate(); }
  drawPoint(e) {
    const q = this.groundPoint(e), D = this.dibujo, b = this.bounds(); if (!q) return null; const g = e.shiftKey ? .01 : .25, p = [Math.min(b.w / 2, Math.max(-b.w / 2, Math.round(q.x / g) * g)), Math.min(b.d / 2, Math.max(-b.d / 2, Math.round(q.y / g) * g))], a = D.pts[0];
    if (D.pts.length > 2 && Math.hypot(q.x - a[0], q.y - a[1]) < .4) return { p: a, close: true }; return { p, z: q.z };
  }
  /** Acaba el dibujo; `drop` lo descarta. */
  endDraw(drop, close = false) { const D = this.dibujo; if (!D) return; this.dibujo = null; this.orbitRight(false); this.canvas.style.cursor = ''; this.drawHelpers(); this.invalidate(); if (!drop) this.on.drawn(D.pts, close); else this.on.drawn(null); }
  /** Puntos que se pueden arrastrar de un muro libre, en coordenadas de la escena. */
  knots(it) {
    const y = it.z + it.p.h * it.p.plantas + .12, a = it.rot * Math.PI / 180, put = ([u, v]) => new V3(it.x + u * Math.cos(a) - v * Math.sin(a), y, -(it.y + u * Math.sin(a) + v * Math.cos(a)));
    return [...it.pts.map((p, i) => ({ i, at: put(p) })), ...segments(it).map((g, i) => ({ i, mid: true, at: put(along(g, .5)) }))];
  }
  moveKnot(it, k, hit, free) {
    const a = -it.rot * Math.PI / 180, dx = hit.x - it.x, dy = -hit.z - it.y; let x = dx * Math.cos(a) - dy * Math.sin(a), y = dx * Math.sin(a) + dy * Math.cos(a); const g = free ? .01 : .05, P = it.pts.map(q => [...q]);
    if (k.mid) { const { a: A, b: B } = segments(it)[k.i], c = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, s = -((x - (A[0] + B[0]) / 2) * -(B[1] - A[1]) + (y - (A[1] + B[1]) / 2) * (B[0] - A[0])) / c, b = Math.min(1, Math.max(-1, 2 * s / c)); P[k.i][2] = Math.abs(b) < .05 ? 0 : Math.round(b * 100) / 100; }
    else { P[k.i][0] = Math.round(x / g) * g; P[k.i][1] = Math.round(y / g) * g; }
    it.pts = P; this.syncItem(it); this.refresh();
  }
  selected() { return this.project && this.list().find(i => i.id === this.sel); }
  selectedIn(L) { return L.some(i => i.id === this.sel); }
  /** Habitación marcada en la vista de la casa. */
  picked() { return this.mode === 'house' ? this.project.rooms.find(r => r.id === this.roomSel) : null; }
  setPoner(m) { this.poner = m; this.sombra = null; this.canvas.style.cursor = ''; this.drawHelpers(); this.invalidate(); }
  select(id) { this.sel = id; this.hueco = null; if (id) this.roomSel = null; this.refresh(); }
  selectRoom(id) { this.hueco = null; this.roomSel = id; this.sel = null; this.refresh(); }
  setLevel(l) { this.level = l; this.refresh(); this.frameView(true); }
  setMode(m) {
    const was = this.scope; if (m !== this.mode) this.hueco = this.poner = this.sombra = null; this.mode = m; if (m === 'item' || (m === 'house' && this.view === 'in')) this.view = '3d'; if (m !== 'item') this.scope = { house: 'yard', kit: 'kit', castle: 'castle' }[m] || 'room'; if (m !== 'kit') { this.brush = this.ghost = null; this.controls.mouseButtons.RIGHT = THREE.MOUSE.PAN; } this.pad.position.y = 0; if (was !== this.scope) this.level = null;
    const grande = m === 'castle' || m === 'item' && this.scope === 'castle', wide = grande || m === 'house' || m === 'kit'; this.camera.near = grande ? .5 : wide ? .3 : .05; this.camera.far = grande ? 900 : wide ? 400 : 80; this.controls.maxDistance = grande ? 320 : wide ? 110 : 26; this.camera.updateProjectionMatrix();
    if (was !== this.scope) this.setProject(this.project); else this.refresh(); this.frameView(true);
  }

  drawHelpers() {
    this.handle.removeFromParent();
    for (const c of [...this.helpers.children]) this.drop(c);
    this.tags = []; const it = this.selected();
    const line = (pts, color) => { const l = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts.map(p => new V3(...p))), new THREE.LineBasicMaterial({ color, depthTest: false, transparent: true })); l.renderOrder = 9; return l; };
    const foot = (i, color) => { const [w, d] = itemSize(i), a = w / 2 + .03, b = d / 2 + .03, y = .02, P = [[-a, y, b], [a, y, b], [a, y, -b], [-a, y, -b]]; const l = line([P[0], P[1], P[1], P[2], P[2], P[3], P[3], P[0]], color); l.position.set(i.x, i.z, -i.y); l.rotation.y = i.rot * Math.PI / 180; return l; };
    for (const [c, color] of [[this.hueco && this.huecos.get() && { ...this.hueco, o: this.huecos.get() }, '#f0562f'], [this.sombra?.c, this.sombra?.ok ? '#0f8f6a' : '#d3222a']]) if (c) { const P = this.huecos.marco(c); if (P.length) this.helpers.add(line(P, color)); }
    if (this.mode === 'kit') { // cuadrícula de la planta, un cuadro más allá de lo construido
      const { u, h, items } = this.project.kit, B = items.length ? caja(items) : [0, 0, 0, 0], n = Math.min(14, Math.max(4, Math.ceil(Math.max(...B.slice(0, 4).map(Math.abs)) / u) + 1)), R = n * u, y = (this.level || 0) * h + .004, P = [], Q = [];
      for (let i = -n; i <= n; i++) (i ? P : Q).push([i * u, y, -R], [i * u, y, R], [-R, y, i * u], [R, y, i * u]); for (const [pts, c, o] of [[P, '#2c5c63', .32], [Q, '#0d2f36', .7]]) { const l = line(pts, c); l.material.opacity = o; l.material.depthTest = true; l.renderOrder = 0; this.helpers.add(l); }
      if (this.ghost) this.helpers.add(foot(this.ghost, '#0f8f6a'));
    }
    if (this.dibujo) { // muro a medio dibujar
      const { pts, at } = this.dibujo, G = this.mode === 'house' && this.project.house.relief ? ground(this.project) : null, z = p => (G ? G.at(p[0], p[1]) : 0) + .03, L = at ? [...pts, at.p] : pts, S = []; for (let i = 0; i + 1 < L.length; i++) S.push([L[i][0], z(L[i]), -L[i][1]], [L[i + 1][0], z(L[i + 1]), -L[i + 1][1]]);
      if (S.length) this.helpers.add(line(S, '#f0562f')); for (const p of L) { const m = new THREE.Mesh(new THREE.SphereGeometry(.09, 12, 8), new THREE.MeshBasicMaterial({ color: p === pts[0] && at?.close ? '#0f8f6a' : '#f0562f', depthTest: false, transparent: true })); m.position.set(p[0], z(p), -p[1]); m.renderOrder = 10; this.helpers.add(m); }
    }
    if (this.pincel && this.cursor && this.mode === 'house') { const G = this.project.house.relief ? ground(this.project) : null, { x, y } = this.cursor, r = this.pincel.radio, P = Array.from({ length: 49 }, (_, i) => { const a = i / 24 * Math.PI, u = x + r * Math.cos(a), v = y + r * Math.sin(a); return [u, (G ? G.at(u, v) : 0) + .05, -v]; }), S = []; for (let i = 0; i < 48; i++) S.push(P[i], P[i + 1]); this.helpers.add(line(S, '#ffffff')); }
    this.nodos = []; if (it?.type === 'trazo' && this.mode !== 'item') for (const k of this.knots(it)) { const m = new THREE.Mesh(new THREE.SphereGeometry(k.mid ? .085 : .115, 14, 10), new THREE.MeshBasicMaterial({ color: k.mid ? '#f0562f' : '#ffffff', depthTest: false, transparent: true })); m.position.copy(k.at); m.renderOrder = 10; m.userData.nodo = k; this.helpers.add(m); this.nodos.push(m); }
    if (this.mode === 'house') for (const r of this.project.rooms) { // contorno de la habitación marcada y de las que se pisan
      const bad = this.lost?.has(r.id), on = r.id === this.roomSel; if (!bad && !on || this.level !== null && r.level !== this.level) continue;
      const [a, b, c, d] = grow(rect(r), .08), P = [[a, b], [c, b], [c, d], [a, d]], z0 = base(this.project, r.level) + .02, z1 = z0 + (this.level === null ? r.room.h : 1.2), v = (p, z) => [p[0], z, -p[1]];
      this.helpers.add(line(P.flatMap((p, i) => { const q = P[(i + 1) % 4]; return [v(p, z0), v(q, z0), v(p, z1), v(q, z1), v(p, z0), v(p, z1)]; }), bad ? '#d3222a' : '#f0562f'));
      if (on && !bad) this.tags = [[`${r.room.w.toFixed(2).replace('.', ',')} m`, new V3(r.x, z1, -b)], [`${r.room.d.toFixed(2).replace('.', ',')} m`, new V3(c, z1, -r.y)]];
    }
    if (this.mode !== 'item') {
      for (const i of this.list()) if (this.bad.has(i.id)) this.helpers.add(foot(i, '#d3222a'));
      if (it) {
        const l = foot(it, this.bad.has(it.id) ? '#d3222a' : '#f0562f'); this.helpers.add(l);
        if (DEF[it.type].mount === 'pared') return this.labels.replaceChildren();
        this.handle.position.set(0, .03, itemSize(it)[1] / 2 + .26); this.handle.rotation.set(0, 0, 0); l.add(this.handle);
      }
    } else if (it) {
      const [w, d, h] = itemSize(it), a = w / 2, b = d / 2, g = .1, t = .03, c = '#0d2f36', cm = v => `${(v * 100).toFixed(v < .1 ? 1 : 0)} cm`;
      this.helpers.add(line([[-a, .01, b + g], [a, .01, b + g], [-a, .01, b + g - t], [-a, .01, b + g + t], [a, .01, b + g - t], [a, .01, b + g + t],
        [a + g, .01, b], [a + g, .01, -b], [a + g - t, .01, b], [a + g + t, .01, b], [a + g - t, .01, -b], [a + g + t, .01, -b],
        [-a - g, 0, b], [-a - g, h, b], [-a - g - t, 0, b], [-a - g + t, 0, b], [-a - g - t, h, b], [-a - g + t, h, b]], c));
      this.tags = [[cm(w), new V3(0, .01, b + g)], [cm(d), new V3(a + g, .01, 0)], [cm(h), new V3(-a - g, h / 2, b)]];
    }
    this.labels.replaceChildren(...this.tags.map(([s]) => Object.assign(document.createElement('span'), { textContent: s })));
  }
  placeLabels() {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight, q = new V3();
    this.tags?.forEach(([, p], i) => { q.copy(p).project(this.camera); this.labels.children[i].style.transform = `translate(-50%,-50%) translate(${(q.x + 1) / 2 * w}px,${(1 - q.y) / 2 * h}px)`; });
  }
  /** Oculta las paredes que quedan entre la cámara y la habitación. */
  hiddenWalls() {
    const r = this.project.room, p = this.camera.position;
    return ['n', 's', 'o', 'e'].filter(w => { const [x, , z] = OUT[w]; return x * p.x + z * p.z > (x ? r.w : r.d) / 2; });
  }
  cullWalls() { if (this.mode !== 'room' || !this.walls) return; const h = this.hiddenWalls(), top = this.view === 'top'; this.ceiling.visible = !h.length && this.camera.position.y < this.project.room.h; for (const w in this.walls) this.walls[w].visible = top || !h.includes(w); for (const i of this.project.items) if (DEF[i.type].mount === 'pared') { const g = this.items.get(i.id); if (g) g.visible = top || !h.includes(wallOf(i)); } }

  // -------------------------------------------------------------- cámara
  frameView(anim = true, view = this.view) {
    this.view = view; if (this.mode === 'kit' || this.mode === 'castle') return this.frameKit(anim, view === 'top'); if (this.mode === 'house') return this.frameHouse(anim, view === 'top'); this.controls.maxPolarAngle = view === 'in' ? 2.2 : 1.52; const r = this.project.room;
    if (this.mode === 'room' && view === 'in') return this.go(new V3(r.w / 2 - .25, 1.5, r.d / 2 - .25), new V3(-r.w * .12, 1, -r.d * .22), 62, anim);
    const it = this.mode === 'item' && this.selected(), top = !it && view === 'top';
    const [w, d, h] = it ? itemSize(it).map((v, i) => i < 2 ? v + .3 : v) : [r.w + .3, r.d + .3, r.h];
    this.fit([-w / 2, -d / 2, w / 2, d / 2], h, new V3(0, top ? 0 : h * (it ? .47 : .3), 0), it ? new V3(-.62, .5, 1) : top ? new V3(0, 1, .0001) : new V3(.62, .78, 1), anim);
  }
  frameKit(anim, top) {
    const { items, u = 5, h = 8 } = this.mode === 'castle' ? this.project.castle : this.project.kit, B = items.length ? caja(items) : [-2 * u, -2 * u, 2 * u, 2 * u, h]; this.controls.maxPolarAngle = 1.53;
    if (this.mode === 'castle' && this.level !== null) { const H = items.filter(i => salas(i).length); if (H.length) B.splice(0, 5, ...caja(H).slice(0, 4), Math.max(...H.map(i => i.z)) + this.level * 4 + 1.5); }
    this.fit(B.slice(0, 4), B[4], new V3((B[0] + B[2]) / 2, top ? 0 : B[4] * .42, -(B[1] + B[3]) / 2), top ? new V3(0, 1, .0001) : this.mode === 'castle' && this.level !== null ? new V3(-.3, 1.15, .85) : new V3(-.62, .5, 1), anim);
  }
  frameHouse(anim, top) {
    const p = this.project, X = p.rooms.map(rect), m = this.level === null ? 2.2 : 1, { w, d } = p.house.plot, L = levels(p) - 1, z = this.level === null ? 0 : base(p, this.level), h = this.level === null ? base(p, L) + levelH(p, L) + (p.house.roof.tipo === 'Plano' ? .4 : 2) : 1.2;
    const B = [Math.max(-w / 2, Math.min(...X.map(r => r[0])) - m), Math.max(-d / 2, Math.min(...X.map(r => r[1])) - m), Math.min(w / 2, Math.max(...X.map(r => r[2])) + m), Math.min(d / 2, Math.max(...X.map(r => r[3])) + m)];
    this.controls.maxPolarAngle = 1.53; this.fit(B, h, new V3((B[0] + B[2]) / 2, z + (top ? 0 : h * .4), -(B[1] + B[3]) / 2), top ? new V3(0, 1, .0001) : this.level === null ? new V3(-.6, .42, 1) : new V3(-.32, 1.1, .9), anim, z);
  }
  fit(B, h, look, dir, anim, z0 = 0) {
    dir.normalize();
    // Distancia mínima a la que caben las ocho esquinas en el encuadre
    const right = new V3(0, 1, 0).cross(dir).normalize(), up = dir.clone().cross(right), t = Math.tan(19 * Math.PI / 180), q = new V3(); let dist = 0;
    for (const x of [B[0], B[2]]) for (const z of [-B[1], -B[3]]) for (const y of [z0, z0 + h]) {
      q.set(x, y, z).sub(look); dist = Math.max(dist, q.dot(dir) + 1.1 * Math.max(Math.abs(q.dot(up)) / t, Math.abs(q.dot(right)) / (t * this.camera.aspect)));
    }
    this.go(look.clone().addScaledVector(dir, dist), look, 38, anim);
  }
  go(at, look, fov, anim) {
    const cam = this.camera, c = this.controls;
    if (!anim || matchMedia('(prefers-reduced-motion:reduce)').matches) { cam.position.copy(at); c.target.copy(look); cam.fov = fov; cam.updateProjectionMatrix(); this.tween = null; }
    else this.tween = { t: performance.now(), a: cam.position.clone(), b: at, c: c.target.clone(), d: look, f: cam.fov, g: fov };
    this.invalidate();
  }
  stepTween() {
    const w = this.tween, k = Math.min(1, (performance.now() - w.t) / 380), e = 1 - (1 - k) ** 3;
    this.camera.position.lerpVectors(w.a, w.b, e); this.controls.target.lerpVectors(w.c, w.d, e); this.camera.fov = w.f + (w.g - w.f) * e; this.camera.updateProjectionMatrix();
    if (k >= 1) this.tween = null; else this.invalidate();
  }
  /** Cámara en coordenadas de bob, para que el render salga con el mismo encuadre. */
  bobCamera() {
    const p = this.camera.position, r = this.project.room; let t = this.controls.target;
    if (this.mode === 'house') return { at: [p.x, -p.z, p.y], look: [t.x, -t.z, t.y], fov: this.camera.fov, house: true, level: this.level };
    if (this.mode === 'kit' || this.mode === 'castle') { if (this.paseo?.on) t = p.clone().add(this.camera.getWorldDirection(new V3()).multiplyScalar(4)); const B = caja(this.list()), x = (B[0] + B[2]) / 2, y = (B[1] + B[3]) / 2, andando = this.mode === 'castle' && !!this.paseo?.on; return { centro: [x, y], andando, at: [p.x - x, -p.z - y, p.y], look: [t.x - x, -t.z - y, t.y], fov: this.camera.fov, kit: true, castle: this.mode === 'castle', ...(this.mode === 'castle' && this.level !== null ? { items: this.list().filter(i => this.items.get(i.id)?.visible).map(i => { const k = this.items.get(i.id).scale.y; return k < .99 ? { ...i, p: { ...i.p, h: i.p.h * k } } : this.cortado(i); }) } : {}) }; }
    const inside = Math.abs(p.x) < r.w / 2 && Math.abs(p.z) < r.d / 2 && p.y < r.h;
    return { at: [p.x, -p.z, p.y], look: [t.x, -t.z, t.y], fov: this.camera.fov, inside, hide: this.view === 'top' ? [] : this.hiddenWalls() };
  }

  // -------------------------------------------------------------- ratón y táctil
  aim(e) { const b = this.canvas.getBoundingClientRect(); this.ray.setFromCamera(new THREE.Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2), this.camera); }
  pick(e) {
    this.aim(e);
    const nodo = this.mode !== 'item' && this.nodos?.length && this.ray.intersectObjects(this.nodos, false)[0]; if (nodo) return { nodo: nodo.object.userData.nodo, id: this.sel, point: nodo.object.position.clone() };
    if (this.handle.parent && this.mode !== 'item' && this.ray.intersectObject(this.handleHit)[0]) return { rotate: true, id: this.sel, point: this.handle.getWorldPosition(new V3()) };
    const house = this.mode === 'house', src = this.mode === 'kit' || this.mode === 'castle' ? this.list().map(i => this.items.get(i.id)).filter(Boolean) : house ? this.project.yard.map(i => this.items.get(i.id)).filter(Boolean) : [...this.items.values()];
    const objs = src.filter(g => g.visible).flatMap(g => g.children.filter(c => c.isMesh)); if (house) objs.push(...this.house.children);
    const h = this.ray.intersectObjects(objs, false)[0]; if (h && h.object.parent === this.house) { const r = this.roomAt(h.point); return r && { room: r.id, point: h.point, d: h.distance }; }
    return h && { id: h.object.parent.userData.id, point: h.point, d: h.distance };
  }
  roomAt({ x, y, z }) {
    const p = this.project, L = this.level ?? levels(p) - 1, at = l => p.rooms.filter(r => r.level === l && inside(grow(rect(r), .75), x, -z)).sort((a, b) => Math.max(Math.abs(x - a.x) - a.room.w / 2, Math.abs(-z - a.y) - a.room.d / 2) - Math.max(Math.abs(x - b.x) - b.room.w / 2, Math.abs(-z - b.y) - b.room.d / 2))[0];
    for (let l = L; l >= 0; l--) if (y > base(p, l) - .2 || !l) { const r = at(l); if (r) return r; }
  }
  bindPointer() {
    const host = this.canvas; let drag = null, down = null; const plane = new THREE.Plane(), hit = new V3();
    host.parentElement.addEventListener('pointerdown', e => {
      if (e.target !== host || e.button) return; this.tween = null;
      if (down) { drag = null; this.controls.enabled = true; return; } // segundo dedo: cámara
      if (this.dibujo) { const q = this.drawPoint(e); down = null; if (!q) return; if (q.close) return this.endDraw(false, true); const D = this.dibujo, l = D.pts.at(-1); if (!l || Math.hypot(l[0] - q.p[0], l[1] - q.p[1]) > .1) D.pts.push(q.p); this.drawHelpers(); this.invalidate(); return; }
      if (this.pincel && this.mode === 'house') { const q = this.groundPoint(e); this.controls.enabled = false; host.setPointerCapture(e.pointerId); down = { x: e.clientX, y: e.clientY, id: this.sel }; drag = { carve: true, q, nivel: q?.z || 0 }; const go = () => { if (!drag?.carve) return; if (drag.q) this.carve(drag.q, drag.nivel); drag.timer = setTimeout(go, 45); }; go(); return; }
      if (this.brush) { down = { x: e.clientX, y: e.clientY, id: this.sel }; drag = { paint: null }; this.controls.enabled = false; host.setPointerCapture(e.pointerId); const it = this.on.ghost(e); if (it) { drag.paint = sitio(it); drag.first = it; this.on.paint(it); } return; }
      if (this.poner) { down = { x: e.clientX, y: e.clientY, id: 0, poner: true }; this.sombra = null; return; }
      const h = this.pick(e), v = this.mode !== 'item' && !h?.nodo && !h?.rotate && this.huecos.tocado(e, h?.d); if (v) { down = { x: e.clientX, y: e.clientY, id: 0 }; this.controls.enabled = false; host.setPointerCapture(e.pointerId); this.sel = this.roomSel = null; this.hueco = { tipo: v.tipo, room: v.room, it: v.it, i: v.i }; drag = { v, moved: false }; this.refresh(); this.on.hueco(); return; }
      down = { x: e.clientX, y: e.clientY, id: h?.id ?? null, room: h?.room ?? null };
      if (h?.room && this.level !== null) { // en el corte de planta las habitaciones se arrastran
        const r = this.project.rooms.find(q => q.id === h.room); this.controls.enabled = false; if (r.id !== this.roomSel) this.on.selectRoom(r.id); plane.set(new V3(0, 1, 0), -h.point.y); drag = { r, dx: h.point.x - r.x, dy: -h.point.z - r.y, moved: false }; host.setPointerCapture(e.pointerId); return;
      }
      if (!h || h.room || this.mode === 'item') return;
      this.controls.enabled = false; if (h.id !== this.sel) this.on.select(h.id);
      const it = this.selected(); plane.set(new V3(0, 1, 0), -h.point.y);
      if (h.nodo) { plane.set(new V3(0, 1, 0), -h.point.y); drag = { it, nodo: h.nodo, moved: false }; host.setPointerCapture(e.pointerId); return; }
      const wall = DEF[it.type].mount === 'pared' && wallOf(it);
      drag = { it, wall, gu: wall && alongWall({ x: h.point.x, y: -h.point.z }, wall) - alongWall(it), gz: h.point.y - it.z, riders: this.mode === 'kit' || this.mode === 'castle' ? [] : riders(it, this.list()), rotate: h.rotate, dx: h.point.x - it.x, dy: -h.point.z - it.y, moved: false }; host.setPointerCapture(e.pointerId);
    }, true);
    host.addEventListener('pointermove', e => {
      if (this.dibujo) { if (e.buttons) return; host.style.cursor = 'crosshair'; this.dibujo.at = this.drawPoint(e); this.drawHelpers(); this.invalidate(); return; }
      if (this.pincel && this.mode === 'house') { if (e.buttons && !drag) return; host.style.cursor = 'crosshair'; this.cursor = this.groundPoint(e); if (drag) drag.q = this.cursor; else { this.drawHelpers(); this.invalidate(); } return; }
      if (this.brush) { // vista previa y pintado de piezas
        if (e.buttons && !drag) return; const it = this.on.ghost(e, drag?.first), k = it && sitio(it); if (drag) { if (it && k !== drag.paint) { drag.paint = k; this.on.paint(it); } return; }
        host.style.cursor = 'crosshair'; if (k !== (this.ghost && sitio(this.ghost)) || it?.rot !== this.ghost?.rot) { this.ghost = it; this.drawHelpers(); this.invalidate(); } return;
      }
      if (this.poner) { if (e.buttons) return; const c = this.huecos.crear(this.poner, this.huecos.hit(e, true), { libre: e.shiftKey }); host.style.cursor = c ? 'copy' : 'not-allowed'; this.sombra = c && { c, ok: this.huecos.cabe(c) }; this.drawHelpers(); this.invalidate(); return; }
      if (!drag) { if (e.pointerType === 'mouse' && !e.buttons) { const h = this.pick(e); host.style.cursor = this.mode !== 'item' && h ? h.room && this.level === null ? 'pointer' : 'grab' : ''; } return; }
      if (!drag.moved && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 4) return;
      if (drag.v) { host.style.cursor = 'grabbing'; this.huecos.mover(drag.v, e); drag.moved = drag.v.moved; return; }
      this.aim(e); if (drag.wall) return this.slide(drag, e, hit); if (!this.ray.ray.intersectPlane(plane, hit)) return;
      if (drag.nodo) { drag.moved = true; this.moveKnot(drag.it, drag.nodo, hit, e.shiftKey); return; }
      if (drag.r) { const r = drag.r, g = e.shiftKey ? .01 : .05; drag.moved = true; r.x = Math.round((hit.x - drag.dx) / g) * g; r.y = Math.round((-hit.z - drag.dy) / g) * g; if (!e.shiftKey) snapRoom(this.project, r); return this.refresh(); }
      drag.moved = true; host.style.cursor = 'grabbing'; const it = drag.it, free = e.shiftKey || !this.snap;
      if (this.mode === 'kit') { // la pieza salta de sitio en sitio
        const K = this.project.kit, was = sitio(it) + it.rot; if (drag.rotate) it.rot = Math.round((Math.atan2(-hit.z - it.y, hit.x - it.x) * 180 / Math.PI + 90) / 90) * 90 + 360; else { it.x = hit.x - drag.dx; it.y = -hit.z - drag.dy; } encaja(K, it, !drag.rotate);
        if (MODULO[it.type].modulo.tejado && !drag.rotate) { it.s = hilada(K, it); encaja(K, it); } if (sitio(it) + it.rot !== was) { this.refresh(); this.on.moving(it); } return;
      }
      if (this.scope === 'castle') { mover(this.list(), it, q => { if (drag.rotate) { const a = Math.atan2(-hit.z - it.y, hit.x - it.x) * 180 / Math.PI + 90, s = free ? 1 : 15; q.rot = ((Math.round(a / s) * s) % 360 + 360) % 360; } else { const g = free ? .01 : .25; q.x = Math.round((hit.x - drag.dx) / g) * g; q.y = Math.round((-hit.z - drag.dy) / g) * g; clampToRoom(q, this.bounds()); } }); this.refresh(); return this.on.moving(it); }
      if (drag.rotate) { const a = Math.atan2(-hit.z - it.y, hit.x - it.x) * 180 / Math.PI + 90, s = free ? 1 : 15; it.rot = ((Math.round(a / s) * s) % 360 + 360) % 360; clampToRoom(it, this.bounds()); }
      else { const g = free ? .001 : .05; it.x = Math.round((hit.x - drag.dx) / g) * g; it.y = Math.round((-hit.z - drag.dy) / g) * g; clampToRoom(it, this.bounds(), free ? 0 : .12); }
      carry(it, drag.riders); this.refresh(); this.on.moving(it);
    });
    const end = e => {
      if (!down) return; if (down.poner) { const d = down; down = null; if (e.type === 'pointerup' && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 6) { const c = this.huecos.crear(this.poner, this.huecos.hit(e, true), { libre: e.shiftKey }); if (c && this.huecos.cabe(c)) { this.hueco = this.huecos.poner(c); this.refresh(); this.on.hueco(); this.on.commit(); } else this.on.nocabe(!!c); } return; }
      if (drag?.v) { const m = drag.moved; drag = down = null; this.controls.enabled = true; host.style.cursor = ''; if (m) { this.on.hueco(); this.on.commit(); } return; }
      if (drag?.carve) { clearTimeout(drag.timer); drag = down = null; this.controls.enabled = true; this.on.commit(); return; } if (drag?.nodo && drag.moved) { recenter(drag.it); this.syncItem(drag.it); this.refresh(); }
      if (drag && 'paint' in drag) { const done = drag.paint; drag = down = null; this.controls.enabled = true; if (done) this.on.commit(); return; } const click = Math.hypot(e.clientX - down.x, e.clientY - down.y) < 4, moved = drag?.moved, id = down.id, room = down.room, r = drag?.r; drag = down = null; this.controls.enabled = true; host.style.cursor = '';
      if (moved) { if (r) this.on.roomMoved(r); this.on.commit(); } else if (click && this.mode !== 'item' && id === null && e.type === 'pointerup') { if (room) this.on.selectRoom(room); else this.on.select(null); }
    };
    addEventListener('pointerup', end); addEventListener('pointercancel', end);
    host.addEventListener('dblclick', e => { if (this.mode === 'item' || this.dibujo || this.pincel || this.brush || this.poner) return; const h = this.pick(e); if (h?.room) this.on.openRoom(h.room); else if (h?.id) this.on.open(); });
  }

  /** Arrastra un objeto colgado por las paredes visibles. */
  slide(drag, e, hit) {
    const r = this.project.room, hidden = this.view === 'top' ? [] : this.hiddenWalls(), it = drag.it; let best = null;
    for (const w of ['n', 's', 'o', 'e']) {
      if (hidden.includes(w)) continue; const [x, , z] = OUT[w], half = (x ? r.w : r.d) / 2;
      if (!this.ray.ray.intersectPlane(new THREE.Plane(new V3(-x, 0, -z), half), hit)) continue;
      const u = x ? -hit.z : hit.x, L = (x ? r.d : r.w) / 2, out = Math.max(0, Math.abs(u) - L) + Math.max(0, -hit.y, hit.y - r.h), t = hit.distanceTo(this.camera.position) + out * 100;
      if (!best || t < best.t) best = { t, w, u, y: hit.y };
    }
    if (!best) return; const g = e.shiftKey || !this.snap ? .001 : .05, q = v => Math.round(v / g) * g;
    drag.moved = true; if (best.w !== wallOf(it)) drag.gu = 0; it.z = q(best.y - drag.gz); hang(it, r, best.w, q(best.u - drag.gu)); this.refresh(); this.on.moving(it);
  }

  // -------------------------------------------------------------- imágenes
  /** Pone sobre el fondo del estudio un render con transparencia. */
  async onStage(blob) {
    const img = await createImageBitmap(blob), c = document.createElement('canvas'), g = c.getContext('2d'); c.width = img.width; c.height = img.height;
    const sky = ['house', 'kit', 'castle'].includes(this.mode), q = sky ? g.createLinearGradient(0, 0, 0, c.height) : g.createRadialGradient(c.width / 2, c.height * .38, 0, c.width / 2, c.height * .38, Math.max(c.width, c.height) * .6);
    for (const [k, v] of sky ? skyStops(light(this.project.house.hora)) : [[0, '#7fa9aa'], [1, '#4f7f84']]) q.addColorStop(k, v);
    g.fillStyle = q; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0); return new Promise(r => c.toBlob(r, 'image/png'));
  }
  /** Foto de la vista; `ancho` en píxeles, si no es el del lienzo. */
  async snapshot(ancho) { this.pulePatina(true);
    if (ancho) { this.renderer.setPixelRatio(1); this.renderer.setSize(ancho, Math.round(ancho / this.camera.aspect), false); }
    const h = this.helpers.visible; this.helpers.visible = false; this.cullWalls(); this.penumbra(); this.lente.render(this.scene, this.camera);
    const b = new Promise(r => this.canvas.toBlob(r, 'image/png')); this.helpers.visible = h; if (ancho) this.resize(); this.invalidate(); return this.onStage(await b);
  }
  /** Miniaturas del catálogo con el mismo motor, una sola vez al arrancar. */
  thumbnails(items, size = 176) {
    const old = this.renderer.getPixelRatio(), dim = this.renderer.getSize(new THREE.Vector2()), cam = new THREE.PerspectiveCamera(26, 1, .1, 40), out = [];
    const vis = [this.room, this.house, this.plot, this.stuff, this.helpers, this.pad, this.campo].map(o => [o, o.visible]); vis.forEach(([o]) => o.visible = false);
    this.renderer.setPixelRatio(1); this.renderer.setSize(size, size, false);
    for (const it of items) {
      const g = new THREE.Group(); g.add(...itemMeshes(buildItem(it), it)); this.scene.add(g);
      const [w, d, h] = itemSize(it), R = Math.hypot(w, d, h) / 2, dist = R / Math.sin(13 * Math.PI / 180) * .93; cam.far = Math.max(40, dist * 3); cam.updateProjectionMatrix(); cam.position.set(-.6, .5, 1).normalize().multiplyScalar(dist).add(new V3(0, h / 2, 0)); cam.lookAt(0, h / 2, 0);
      this.renderer.shadowMap.needsUpdate = true; this.renderer.render(this.scene, cam); const c = document.createElement('canvas'); c.width = c.height = size; c.getContext('2d').drawImage(this.canvas, 0, 0); out.push(c); this.drop(g);
    }
    vis.forEach(([o, v]) => o.visible = v); this.renderer.setPixelRatio(old); this.renderer.setSize(dim.x, dim.y, false); return out;
  }
}

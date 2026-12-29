import { readFileSync } from 'node:fs';
import { addRelief, halfToFloat, RELIEF_INFO } from '../src/core/relief.js';
import { describe, it, expect } from 'vitest';
import { Terrain } from '../src/core/terrain.js';
import { applyBrush, carveLake, SCULPT_TOOLS } from '../src/core/brushes.js';
import { buildPreset, generate, erode, autoPaint, TYPES, PRESETS } from '../src/core/generate.js';
import { createNoise, hashSeed, mulberry32 } from '../src/core/noise.js';
import { encodePng, decodePng, applyHeightmap } from '../src/core/png.js';
import { carvePath, sampleCurve } from '../src/core/path.js';
import { ScatterGrid, scatterPoints } from '../src/core/scatter.js';
import { allGrass, blades, pitchOf, GRASS_DEFAULT } from '../src/core/grass.js';
import { History } from '../src/core/history.js';
import { packProject, unpackProject } from '../src/project.js';
import { ENV_DEFAULT, upgradeEnv, cycleAt } from '../src/core/moments.js';
import { horizonPlaces, HORIZON_DEFAULT, HORIZON_MODELS } from '../src/core/horizon.js';
import { fillZone, lowestNear, insidePoly, zoneMesh, zoneRects, softMask, seaMesh } from '../src/core/waterZones.js';
import { surround, SURROUND_TYPES, SURROUND_DEFAULT } from '../src/core/surround.js';
import { TABS, PRESETS as MOODS, readEffects, needsPost, moves, presetEffects, effect, tuneWaterBy } from '../src/core/effects.js';
import { ZONES, LOCAL, newZone, outside, weightAt, blendZones, localEffect } from '../src/core/zones.js';
import { stroke, addText, markAt, moveTo, spin, writeMark, readMark, readValues, readExtra, readPaint, writeProject, randomShape, randomLook } from '../src/core/paint.js';
import { readFileSync as readFile } from 'node:fs';
import { Walker } from '../src/core/walker.js';
import { waveHeight, nearLine } from '../src/core/waves.js';
import { ribbon } from '../src/core/path.js';

for (const id of Object.keys(RELIEF_INFO)) addRelief(id, new Uint8Array(readFileSync(new URL(`../public/relieves/${id}.f16`, import.meta.url))));

const sumOk = (t) => { for (let i = 0; i < t.res * t.res; i++) { let s = 0; for (let l = 0; l < 8; l++) s += t.getWeight(i, l); if (s !== 255) return false; } return true; };
const finite = (t) => t.heights.every(Number.isFinite);

describe('terreno', () => {
  it('interpola alturas y encuentra el punto del rayo', () => {
    const t = new Terrain(128, 129); for (let i = 0; i < t.heights.length; i++) t.heights[i] = (i % 129) * 0.25;
    expect(t.heightAt(0, 0)).toBeCloseTo(16); expect(t.heightAt(0.5, 3)).toBeCloseTo(16.125);
    const h = t.raycast([10, 200, 5], [0, -1, 0]); expect(h.point[1]).toBeCloseTo(t.heightAt(10, 5), 3);
    expect(t.raycast([0, 200, 0], [0, 1, 0])).toBeNull(); expect(t.raycast([900, 200, 0], [0, -1, 0])).toBeNull();
    const s = Math.SQRT1_2, k = t.raycast([-50, 60, 0], [s, -s, 0]); expect(k.point[1]).toBeCloseTo(t.heightAt(k.point[0], 0), 3);
  });
  it('pintar mantiene la suma de pesos en 255 y converge', () => {
    const t = new Terrain(128, 129), r = mulberry32(1);
    for (let i = 0; i < 300; i++) applyBrush(t, { tool: 'paint', layer: (r() * 8) | 0, x: r() * 100 - 50, z: r() * 100 - 50, radius: 20, strength: r(), softness: 0.7 }, 0.016);
    expect(sumOk(t)).toBe(true);
    for (let i = 0; i < 500; i++) applyBrush(t, { tool: 'paint', layer: 6, x: 0, z: 0, radius: 10, strength: 0.05, softness: 0.5 }, 0.016);
    expect(t.getWeight(64 * 129 + 64, 6)).toBe(255);
  });
  it('todas las herramientas cambian solo el rectángulo que declaran', () => {
    for (const { id } of SCULPT_TOOLS.filter((x) => x.id !== 'lake')) { // el lago tiene su propia función
      const t = generate(new Terrain(128, 129), { type: 'colinas', seed: 3, height: 40 }), o = t.clone();
      const r = applyBrush(t, { tool: id, x: 10, z: -10, radius: 20, strength: 1, softness: 0.8, noise: createNoise(1), target: 5, stamp: 'crater', stampHeight: 10, step: 4 }, 0.05);
      let n = 0; for (let j = 0; j < 129; j++) for (let i = 0; i < 129; i++) if (t.heights[j * 129 + i] !== o.heights[j * 129 + i]) { n++; expect(i >= r.x0 && i <= r.x1 && j >= r.z0 && j <= r.z1).toBe(true); }
      expect(n, id).toBeGreaterThan(50); expect(finite(t)).toBe(true);
    }
    expect(applyBrush(new Terrain(128, 129), { tool: 'raise', x: 500, z: 0, radius: 5, strength: 1 }, 0.1)).toBeNull();
  });
  it('cambiar la resolución conserva la forma', () => {
    const t = generate(new Terrain(512, 257), { type: 'colinas', seed: 1, height: 50 }), u = t.resampled(512, 513); expect(u.heightAt(31, -77)).toBeCloseTo(t.heightAt(31, -77), 0);
  });
});

describe('generación', () => {
  it('la misma semilla da el mismo mapa y otra semilla, otro', () => {
    const g = (seed) => generate(new Terrain(256, 129), { type: 'isla', seed, erosion: 0.4 }).heights; expect(g('dragón')).toEqual(g('dragón')); expect(g('dragón')).not.toEqual(g('lobo'));
    expect(hashSeed('42')).toBe(42);
  });
  it('todos los tipos dan alturas válidas y pesos correctos', () => {
    for (const type of Object.keys(TYPES)) { const t = generate(new Terrain(512, 129), { type, seed: 9, height: 100, erosion: 0.5 }); autoPaint(t, { sea: 5 }); const b = t.bounds(); expect(finite(t), type).toBe(true); expect(b.max - b.min, type).toBeGreaterThan(3); expect(b.max, type).toBeLessThan(200); expect(b.min, type).toBeGreaterThan(-60); expect(sumOk(t), type).toBe(true); }
    expect(PRESETS.every((p) => TYPES[p.type])).toBe(true);
  });
  it('la erosión no crea picos', () => { const t = generate(new Terrain(512, 257), { type: 'montanas', seed: 5, height: 150 }), m = t.bounds(); erode(t, { amount: 1, seed: 2 }); const n = t.bounds(); expect(n.max).toBeLessThanOrEqual(m.max + 3); expect(n.min).toBeGreaterThan(m.min - 25); });
});

it('PNG de 16 y 8 bits: ida y vuelta', () => {
  const a = Uint16Array.from({ length: 12 }, (_, i) => i * 5000); expect(decodePng(encodePng(4, 3, 1, a)).data).toEqual(a);
  const b = Uint8Array.from({ length: 48 }, (_, i) => (i * 37) % 256); expect(decodePng(encodePng(4, 3, 4, b)).data).toEqual(b);
  const t = new Terrain(128, 129); applyHeightmap(t, { width: 2, height: 2, get: (x) => x }, 10, 90); expect(t.heights[0]).toBeCloseTo(10); expect(t.heights[128]).toBeCloseTo(100);
});

it('camino nivela y río siempre baja', () => {
  const t = generate(new Terrain(256, 257), { type: 'colinas', seed: 4, height: 50 }), pts = [[-90, -60], [0, 20], [90, 60]]; carvePath(t, pts, { mode: 'river', width: 8, edge: 8, depth: 4, layer: 3 });
  const c = sampleCurve(pts, 4).map((p) => t.heightAt(p[0], p[1])), s = Math.sign(c.at(-1) - c[0]); for (let i = 1; i < c.length; i++) expect((c[i] - c[i - 1]) * s).toBeGreaterThan(-0.8); expect(sumOk(t)).toBe(true);
});

it('sembrar respeta separación, pendiente y altura', () => {
  const t = generate(new Terrain(256, 257), { type: 'montanas', seed: 4, height: 90 }), g = new ScatterGrid(4), p = scatterPoints(t, g, { x: 0, z: 0, radius: 100, maxSlope: 25, minHeight: 10, attempts: 4000 }, mulberry32(3)); expect(p.length).toBeGreaterThan(20);
  for (const a of p) { expect(t.slopeAt(a[0], a[2])).toBeLessThanOrEqual(25); expect(a[1]).toBeGreaterThanOrEqual(10); } for (let i = 0; i < p.length; i++) for (let j = 0; j < i; j++) expect(Math.hypot(p[i][0] - p[j][0], p[i][2] - p[j][2])).toBeGreaterThanOrEqual(3.999);
});

it('el pasto rellena todo lo pintado y respeta el límite', () => {
  const t = new Terrain(64, 129), cfg = { ...GRASS_DEFAULT, extent: 2, cover: 1 }; expect(allGrass(t, cfg).total).toBe(0);
  applyBrush(t, { tool: 'grass', x: 0, z: 0, radius: 12, strength: 0.1, softness: 0, density: 1 }, 0.016);
  const g = allGrass(t, cfg), e = 2, inside = (x, z) => { for (let i = 0; i < g.full.length; i += 5) if (Math.abs(x - g.full[i]) <= e / 2 && Math.abs(z - g.full[i + 2]) <= e / 2) return true; return false; };
  for (let a = 0; a < 200; a++) { const r = 8.5 * Math.sqrt(a / 200), x = Math.cos(a * 2.4) * r, z = Math.sin(a * 2.4) * r; expect(inside(x, z), `${x},${z}`).toBe(true); } // sin huecos
  for (let i = 0; i < g.full.length; i += 5) expect(Math.hypot(g.full[i], g.full[i + 2])).toBeLessThan(13); expect(g.pieces.some((l) => l.length)).toBe(true);
  t.grass.fill(255); expect(allGrass(t, cfg, 100).full.length / 5).toBeLessThanOrEqual(101); expect(pitchOf({ ...cfg, extent: 0.2 })).toBe(0.5);
});
it('separa las briznas y halla su raíz', () => { const b = blades(new Float32Array([0, 0, 0, 0.1, 0, 0, 0, 1, 0, 2, 0, 1, 2.1, 0, 1, 2, 1, 1]), null); expect(b.list.length).toBe(2); expect(b.root[8]).toBeCloseTo(2.05); });

it('historial: deshacer, rehacer y límite de memoria', () => { let v = 0; const h = new History(100, 1000); for (let i = 1; i <= 5; i++) { const p = v; v = i; h.push({ bytes: 300, undo: () => (v = p), redo: () => (v = i) }); } expect(h.undoStack.length).toBe(3); h.undo(); expect(v).toBe(4); h.redo(); expect(v).toBe(5); });

it('guardar y abrir conserva el mapa; un archivo ajeno da error claro', () => {
  const t = generate(new Terrain(256, 129), { type: 'isla', seed: 8 }); t.grass[7] = 90;
  const doc = { name: 'Prueba ñ', terrain: t, layers: Array.from({ length: 8 }, (_, i) => ({ name: `c${i}`, catalog: 'x', tile: 5, bytes: i === 2 ? new Uint8Array([1, 2, 3]) : null })), assets: new Map([['mio:a', { id: 'mio:a', name: 'A', kind: 'mesh', glb: new Uint8Array([9, 8]) }]]), objects: new Map([['o1', { id: 'o1', asset: 'mio:a', p: [1, 2, 3], q: [0, 0, 0, 1], s: [1, 1, 1] }]]), env: { ...ENV_DEFAULT(), water: true }, grass: GRASS_DEFAULT, nextId: 2 };
  const d = unpackProject(packProject(doc)); expect(d.terrain.heights).toEqual(t.heights); expect(d.terrain.grass).toEqual(t.grass); expect(d.name).toBe('Prueba ñ'); expect(d.assets.get('mio:a').glb).toEqual(new Uint8Array([9, 8])); expect(d.layers[2].bytes).toEqual(new Uint8Array([1, 2, 3])); expect(d.objects.get('o1').p).toEqual([1, 2, 3]); expect(d.env.water).toBe(true);
  expect(() => unpackProject(new Uint8Array([1, 2, 3]))).toThrow(/TerraForja/);
});

describe('mapas para jugar', () => {
  const flat = (p, deg = 12) => { const t = buildPreset(p, p.size || 512, 257); let n = 0, k = 0; for (let j = 4; j < 253; j += 3) for (let i = 4; i < 253; i += 3) { const x = t.toWorld(i), z = t.toWorld(j); k++; if (t.slopeAt(x, z) < deg && (t.seaLevel === null || t.heightAt(x, z) > t.seaLevel)) n++; } return n / k; };
  it('los presets de juego tienen suelo llano de sobra', () => { for (const p of PRESETS.filter((q) => q.group === 'Para juegos')) expect(flat(p), p.name).toBeGreaterThan(0.3); });
  it('la explanada para ciudad es llana en el centro con cualquier semilla', () => { const p = PRESETS.find((q) => q.type === 'ciudad'); for (const seed of [1, 2, 3, 'lobo']) { const t = buildPreset({ ...p, seed }, 256, 257); for (let x = -60; x <= 60; x += 10) for (let z = -60; z <= 60; z += 10) expect(t.slopeAt(x, z)).toBeLessThan(10); } });
  it('los presets con agua tienen tierra y agua', () => { for (const p of PRESETS.filter((q) => q.sea !== null)) { const t = buildPreset(p, p.size || 512, 129), f = t.heights.filter((h) => h < t.seaLevel).length / t.heights.length; expect(f, p.name).toBeGreaterThan(0.02); expect(f, p.name).toBeLessThan(0.8); } });
  it('el lago queda por debajo del agua y su orilla por encima', () => { const t = generate(new Terrain(256, 257), { type: 'llano', seed: 2, height: 20 }), r = carveLake(t, { x: 10, z: 5, radius: 40, depth: 6, noise: createNoise(1) }); expect(t.heightAt(10, 5)).toBeLessThan(r.level - 4); for (let a = 0; a < 6.28; a += 0.2) expect(t.heightAt(10 + Math.cos(a) * 34, 5 + Math.sin(a) * 34)).toBeGreaterThan(r.level); expect(sumOk(t)).toBe(true); });
});

it('lee alturas de media precisión', () => { expect([0x3c00, 0xc000, 0x3800, 0x0001, 0].map(halfToFloat)).toEqual([1, -2, 0.5, 2 ** -24, 0]); });
it('las murallas dejan un llano delante y montaña detrás', () => { const t = buildPreset(PRESETS.find((p) => p.relief === 'montana_cascadas'), 1024, 257); expect(t.slopeAt(0, 300)).toBeLessThan(10); expect(t.bounds().max).toBeGreaterThan(150); expect(t.heightAt(0, 300)).toBeLessThan(10); });

it('hundir excava y con Mayús eleva', () => { const t = new Terrain(128, 129), b = { tool: 'dig', x: 0, z: 0, radius: 15, strength: 1, softness: 0.5 }; applyBrush(t, b, 0.1); expect(t.heightAt(0, 0)).toBeLessThan(-0.5); applyBrush(t, { ...b, invert: true }, 0.2); expect(t.heightAt(0, 0)).toBeGreaterThan(0.5); });
it('el agua del río baja siempre y queda sobre el cauce', () => { const t = generate(new Terrain(256, 257), { type: 'colinas', seed: 4, height: 40 }), r = carvePath(t, [[-90, -60], [0, 20], [90, 60]], { mode: 'river', width: 10, edge: 8, depth: 4, layer: 3 }); const y = r.river.map((p) => p[1]); for (let i = 1; i < y.length; i++) expect(y[i]).toBeLessThanOrEqual(y[i - 1] + 1e-6); for (const p of r.river.slice(1, -1)) expect(p[1]).toBeGreaterThan(t.heightAt(p[0], p[2])); expect(ribbon(r.river, r.half).index.length).toBeGreaterThan(100); });
describe('momentos y horizonte', () => {
  it('cada momento tiene valores propios', () => { const e = ENV_DEFAULT(); e.momentos[0].values.fog = 99; expect(e.momentos[1].values.fog).not.toBe(99); expect(ENV_DEFAULT().momentos[0].values.fog).not.toBe(99); expect(e.momentos.map((m) => m.name)).toEqual(['Amanecer', 'Día', 'Tarde', 'Niebla']); });
  it('un mapa antiguo conserva su sol, su agua y su cielo', () => { const e = upgradeEnv({ sunElevation: 20, sunAzimuth: 80, water: true, waterLevel: 7, entorno: { cielo: null, clima: null, agua: 'Pantano' } }); expect(e.waterStyle).toBe('Pantano'); expect(e.waterLevel).toBe(7); expect(upgradeEnv({ sunElevation: 20, sunAzimuth: 80 }).momentos[1].values.sunElevation).toBe(20); });
  it('el ciclo mezcla al final de cada momento y da la vuelta', () => { const c = { segundos: 10, cambio: 0.5 }; expect(cycleAt(c, 4, 2)).toEqual({ from: 0, to: 1, k: 0 }); expect(cycleAt(c, 4, 7.5).k).toBeCloseTo(0.5); expect(cycleAt(c, 4, 39.9)).toMatchObject({ from: 3, to: 0 }); expect(cycleAt(c, 4, 41).from).toBe(0); });
  it('las montañas lejanas nunca pisan el mapa y miran hacia él', () => {
    for (const size of [128, 512, 2048]) for (const model of Object.keys(HORIZON_MODELS)) for (const rodear of [true, false]) for (const p of horizonPlaces({ ...HORIZON_DEFAULT, modelos: [model], rodear, distancia: 0, lados: { n: true, s: true, e: true, o: true } }, size)) {
      const d = Math.hypot(p.p[0], p.p[2]), front = [Math.sin(p.yaw), Math.cos(p.yaw)]; expect(-(front[0] * p.p[0] + front[1] * p.p[2]) - HORIZON_MODELS[model].half).toBeGreaterThanOrEqual(size / 2 - 1e-6); expect(d).toBeGreaterThan(size / 2);
    }
  });
});

describe('probar el mapa', () => {
  const world = (ground, level) => ({ ground: () => ground, water: () => (level === null ? null : level > ground ? level : null), limit: 50 }), run = (w, n, o) => { for (let i = 0; i < n; i++) w.step(1 / 60, o); };
  it('empieza siempre dentro del mapa', () => { const w = new Walker(world(3, null)); expect(w.place(900, -900)).toEqual([49, 4.7, -49]); run(w, 600, { forward: 1, yaw: 0 }); expect(w.p[2]).toBeGreaterThanOrEqual(-49); });
  it('flota, bucea hasta el fondo y vuelve a subir', () => { const w = new Walker(world(-6, 0)); w.place(0, 0); run(w, 120, {}); expect(w.state).toBe('nadando'); expect(w.p[1]).toBeCloseTo(0.25, 1); run(w, 300, { down: true }); expect(w.p[1]).toBeCloseTo(-5.6, 1); run(w, 60, {}); expect(w.p[1]).toBeLessThan(-5); run(w, 300, { up: true }); expect(w.p[1]).toBeGreaterThan(0); });
  it('mirando abajo y avanzando se sumerge', () => { const w = new Walker(world(-6, 0)); w.place(0, 0); run(w, 90, { forward: 1, pitch: -1 }); expect(w.p[1]).toBeLessThan(-1); });
  it('anda sobre el agua si se activa', () => { const w = new Walker(world(-6, 0)); w.onWater = true; w.place(0, 0); run(w, 200, { forward: 1 }); expect(w.p[1]).toBeCloseTo(1.73, 1); expect(w.state).toBe('sobre el agua'); });
  it('en agua poco profunda camina por el fondo', () => { const w = new Walker(world(-0.8, 0)); w.place(0, 0); run(w, 60, {}); expect(w.p[1]).toBeCloseTo(0.9, 1); });
  it('la ola está dentro de su altura y el punto más cercano del río es correcto', () => { const v = { wave_direction: 25, wave_spread: 0.5, wave_length: 9, wave_height: 1, wave_speed: 1 }; for (let i = 0; i < 50; i++) expect(Math.abs(waveHeight(v, i, i * 2, i))).toBeLessThan(0.8); expect(nearLine([[0, 5, 0], [10, 3, 0]], 5, 4)).toEqual({ distance: 4, y: 4 }); });
});

describe('zonas de agua', () => {
  // Dos hoyas separadas por una loma, en un llano a 10 m.
  const land = () => { const t = new Terrain(128, 129); for (let j = 0; j < 129; j++) for (let i = 0; i < 129; i++) { const x = t.toWorld(i), z = t.toWorld(j); t.heights[j * 129 + i] = 10 - 6 * Math.exp(-((x + 30) ** 2 + z * z) / 150) - 6 * Math.exp(-((x - 30) ** 2 + z * z) / 150); } return t; };
  it('llena solo su hueco y avisa si desborda', () => { const t = land(), seed = lowestNear(t, -24, 4), r = fillZone(t, { seed, level: 8 }), at = (x) => r.mask[64 * 129 + Math.round(t.toGrid(x))]; expect(seed[0]).toBeCloseTo(-30, 0); expect([at(-30), at(30), r.edge]).toEqual([1, 0, false]); expect(fillZone(t, { seed, level: 11 }).edge).toBe(true); });
  it('una zona dibujada no sale de su contorno', () => { const t = new Terrain(128, 129), r = fillZone(t, { poly: [[0, 0], [20, 0], [20, 20], [0, 20]], level: 1 }); expect(insidePoly([[0, 0], [20, 0], [20, 20], [0, 20]], 10, 10)).toBe(true); expect(r.count).toBeGreaterThan(300); expect(r.count).toBeLessThan(450); });
  it('la malla y los rectángulos cubren la misma zona', () => { const t = land(), { mask, count } = fillZone(t, { seed: lowestNear(t, 30, 0), level: 8 }), m = zoneMesh(t, mask), area = zoneRects(t, mask).reduce((s, r) => s + r[2] * r[3], 0); expect(m.index.length).toBeGreaterThan(300); expect(Math.max(...m.index)).toBeLessThan(m.position.length / 3); expect(area).toBeGreaterThan(count * 0.8); expect(area).toBeLessThan(count * 1.8); const y = softMask(129, mask); expect(y[64 * 129 + Math.round(t.toGrid(30))]).toBe(255); });
  it('el mar recortado deja sitio a la zona', () => { const t = new Terrain(128, 129), { mask } = fillZone(t, { poly: [[-20, -20], [20, -20], [20, 20], [-20, 20]], level: 1 }), m = seaMesh(t, mask, 640); let hit = 0; for (let i = 0; i < m.index.length; i += 3) { const c = [0, 2].map((k) => (m.position[m.index[i] * 3 + k] + m.position[m.index[i + 1] * 3 + k] + m.position[m.index[i + 2] * 3 + k]) / 3); if (Math.abs(c[0]) < 18 && Math.abs(c[1]) < 18) hit++; } expect(hit).toBe(0); });
});
describe('alrededores', () => {
  it.each(Object.keys(SURROUND_TYPES))('%s: empalma con el borde y no crea charcos', (tipo) => {
    const t = generate(new Terrain(256, 129), { type: 'colinas', seed: 4, height: 40 }), low = t.bounds().min, s = surround(t, { ...SURROUND_DEFAULT, tipo }, low - 5), m = s.mesh(40, 20), per = 160;
    for (let i = 0; i < per; i++) { const [x, y, z] = m.position.slice(i * 3, i * 3 + 3); expect(y).toBeCloseTo(t.heightAt(x, z), 3); expect(Math.abs(s.height(x * 1.01, z * 1.01) - y)).toBeLessThan(8); }
    if (tipo !== 'mar') for (let i = 0; i < m.position.length; i += 3) expect(m.position[i + 1]).toBeGreaterThan(low - 5);
    for (let i = 0; i < m.weight.length; i += 4) expect(m.weight[i] + m.weight[i + 1] + m.weight[i + 2] + m.weight[i + 3]).toBeCloseTo(1, 3);
  });
});
describe('Environment Settings', () => {
  it('tiene los 26 efectos pedidos y arranca sin coste', () => { expect(TABS.map((t) => t.effects.length)).toEqual([4, 5, 6, 5, 6]); const f = readEffects(ENV_DEFAULT()); expect([needsPost(f), moves(f)]).toEqual([false, false]); });
  it('los ocho ambientes solo usan efectos y valores que existen', () => {
    expect(MOODS.length).toBe(8);
    for (const p of MOODS) { const fx = presetEffects(p, 10, { water: { on: true, olas: 2 } }); expect(fx.water.olas).toBe(2); for (const [id, v] of Object.entries(p.fx)) { expect(effect(id), id).toBeTruthy(); expect(fx[id].on).toBe(true); for (const [k, x] of Object.entries(v)) if (k !== 'on') { const d = effect(id).fields.find((q) => q.k === k); expect(d, `${id}.${k}`).toBeTruthy(); if (d.t === 'n') { expect(x).toBeGreaterThanOrEqual(d.a); expect(x).toBeLessThanOrEqual(d.b); } } } }
  });
  it('el movimiento del agua multiplica y se puede parar', () => { const v = { wave_height: 1, wave_speed: 1, flow_speed: 2, shore_foam: 1 }; expect(tuneWaterBy(v, { on: true, velocidad: 1, olas: 1, corriente: 1, espuma: 1 })).toBe(v); expect(tuneWaterBy(v, { on: true, velocidad: 1, olas: 2, corriente: 3, espuma: 1 })).toMatchObject({ wave_height: 2, flow_speed: 6 }); expect(tuneWaterBy(v, { on: false, espuma: 1 })).toMatchObject({ wave_height: 0, flow_speed: 0 }); });
});

describe('zonas de ambiente', () => {
  const box = (amb, x = {}) => ({ p: [10, 0, 0], q: [0, 0, 0, 1], s: [8, 4, 8], amb, ...x });
  it('el peso es 1 dentro, 0 lejos y cambia poco a poco en el borde', () => {
    const o = box({ transicion: 4, efectos: {} }); expect(weightAt(o, 10, 1, 0)).toBe(1); expect(weightAt(o, 30, 1, 0)).toBe(0); expect(weightAt(o, 16, 1, 0)).toBeCloseTo(0.5); let last = 1; for (let x = 14; x < 19; x += 0.25) { const k = weightAt(o, x, 1, 0); expect(k).toBeLessThanOrEqual(last); last = k; }
    const h = Math.SQRT1_2; expect(outside({ ...o, s: [2, 4, 20], q: [0, h, 0, h] }, 19, 1, 0)).toBeCloseTo(0); // girada un cuarto de vuelta
  });
  it('mezcla sin saltos y respeta «como fuera» y «apagado»', () => {
    const fx = readEffects({ ...ENV_DEFAULT(), efectos: { bloom: { on: true, intensidad: 1 } } }); fx.fog = { on: true, cantidad: 40, color: '#ffffff' }; const amb = newZone('casa'), at = (k) => blendZones(fx, [{ amb, k }]);
    expect(at(0)).toBe(fx); expect(at(1).fog.cantidad).toBe(0); expect(at(0.5).fog.cantidad).toBe(20); expect(at(0.001).exposure.valor).toBeLessThan(0.01); expect(at(1).exposure.valor).toBeCloseTo(0.7); expect(at(1).bloom.intensidad).toBe(1); expect(fx.fog.cantidad).toBe(40);
  });
  it('las zonas de serie solo usan efectos y valores válidos', () => { for (const z of Object.values(ZONES)) for (const [id, v] of Object.entries(z.efectos)) { expect(LOCAL).toContain(id); const full = localEffect(z, id); for (const [k, x] of Object.entries(v)) if (k !== 'on') { const f = effect(id).fields.find((q) => q.k === k); expect(f, `${id}.${k}`).toBeTruthy(); if (f.t === 'n') { expect(x).toBeGreaterThanOrEqual(f.a); expect(x).toBeLessThanOrEqual(f.b); } } expect(typeof full.on).toBe('boolean'); } });
});

describe('Generador de árboles 0.18', () => {
  const S = JSON.parse(readFile(new URL('../public/herramientas/ajustes.json', import.meta.url))), L = JSON.parse(readFile(new URL('../public/herramientas/lista.json', import.meta.url)));
  it('hay 70 árboles del programa y 28 de TerraForja, 132 plantas y 41 rocas, cada uno con sus valores', () => { expect([L.arboles.length, L.cesped.length, L.rocas.length]).toEqual([98, 132, 41]); expect([S.modelo, S.cesped, S.roca].map((x) => x.valores.length)).toEqual([98, 132, 41]); expect(S.roca.cabecera).toBe('generador-de-rocas 1'); });
  it('las rocas al azar respetan los límites de cada control', () => { const F = S.roca.secciones.flatMap((s) => s.campos).filter((f) => f.t !== 'c'); for (const v of S.roca.valores) { const p = randomLook(randomShape(v)); expect(Object.keys(p).sort()).toEqual(Object.keys(v).sort()); for (const f of F) { expect(Number.isFinite(p[f.k]), f.k).toBe(true); if (f.t === 'o') expect(p[f.k]).toBeLessThan(f.o.length); } } });
  const brush = { look: 0, font: 1, size: 0.05, opacity: 0.9, color: [1, 0, 0] };
  it('pintar: un trazo, cambio de plano en la esquina, texto, mover y borrar', () => {
    let m = stroke([], brush, [0, 1, 1], [0, 0, 1], true); for (let x = 0.1; x < 0.6; x += 0.1) m = stroke(m, brush, [x, 1, 1], [0, 0, 1], false); expect(m.length).toBe(1); expect(m[0].lines[0].at(-1)[0]).toBeCloseTo(0.5);
    m = stroke(m, brush, [1, 1, 0.5], [1, 0, 0], false); expect(m.length).toBe(2); expect(m[1].lines[0].length).toBe(2); expect(markAt(m, [0.3, 1, 1])).toBe(0); expect(markAt(m, [0.3, 1.4, 1])).toBe(-1);
    m = addText(m, brush, 'Hola', [0, 3, 1], [0, 0, 1], 90); expect(m[2].up[0]).toBeCloseTo(-1); expect(markAt(m, [0, 3, 1])).toBe(2); const n = moveTo(m[2], [0, 5, 0], [0, 1, 0]); expect(n.up[1]).toBeCloseTo(0); expect(Math.hypot(...spin(n, 30).up)).toBeCloseTo(1);
  });
  it('un proyecto con pintura y piezas a mano se guarda y se lee sin perder nada', () => {
    const m = addText(stroke([], brush, [0.1, 1, 1], [0, 0, 1], true), brush, 'Año «1»\nde "piedra" \\ ñ', [0, 2, 0], [0, 0, 1])[1]; expect(readMark(writeMark(m)).text).toBe(m.text);
    const text = writeProject('arbol 1', { seed: 4, 'level1.count': 6, tiny: 1e-7 }, ['rama = 1 2 3', 'edit = hoja 4 0.5'], [m]); expect(readValues(text)).toEqual({ seed: 4, 'level1.count': 6, tiny: 1e-7 }); expect(readExtra(text)).toEqual(['rama = 1 2 3', 'edit = hoja 4 0.5']); expect(readPaint(text)).toHaveLength(1); expect(writeProject('arbol 1', readValues(text), readExtra(text), readPaint(text))).toBe(text);
  });
});

describe('ajustes del cielo y del clima', async () => {
  const { parseSky, effectiveSky, tuneSkyFiles, flip } = await import('../src/core/skyTune.js'), { SKY_GROUPS, randomSky, presetValues, RANDOM_KINDS } = await import('../src/core/skyPresets.js'), { momentScene, cycleData } = await import('../src/export/godotMoments.js'), { readFileSync } = await import('node:fs');
  const all = JSON.parse(readFileSync('public/entorno/cielos.json', 'utf8')), day = all.find((x) => x.cielo === 'Día despejado' && !x.clima), fog = all.find((x) => x.clima), enc = (s) => new TextEncoder().encode(s), str = (b) => (typeof b === 'string' ? b : new TextDecoder().decode(b));
  const files = (x) => new Map([['godot/entorno/cielo_environment.tres', enc(x.entorno)], ['godot/entorno/cielo.tscn', enc(x.escena)], ...(x.tiempo ? [['godot/entorno/clima.tscn', enc(x.tiempo)]] : []), ['godot/entorno/sombra_nubes_material.tres', enc(x.entorno.replace(/\[resource\][\s\S]*/, ''))], ['unity/Entorno/Cielo.shader', enc('\t\tcloud_speed ("Viento", Range(0.0, 20.0)) = 1.0\n\t\tcloud_color ("Color", Color) = (1.0, 1.0, 1.0, 1.0)\n')], ['unreal/valores_cielo.txt', enc('Nubes / Cantidad: 0.3\nNubes / Color: (1.0, 1.0, 1.0) lineal')]]);
  const v = (x) => ({ sunElevation: null, sunAzimuth: null, sunColor: null, sunIntensity: 1, ambient: 1, fog: 5, fogColor: null, ...x });
  it('sin cambios no se toca nada', () => { const f = files(day); expect(tuneSkyFiles(f, v())).toBe(f); });
  it('los cambios llegan a Godot, a su sombra, a Unity y a Unreal', () => {
    const o = tuneSkyFiles(files(day), v({ ajustes: { cielo: { cloud_speed: 7, cloud_cover: 0.8, cloud_color: ['c', 1, 0, 0], exposicion: 2 } } }), { 'Nubes / Cantidad': 'cloud_cover', 'Nubes / Color': 'cloud_color' }), g = str(o.get('godot/entorno/cielo_environment.tres'));
    expect(g).toContain('shader_parameter/cloud_speed = 7.0'); expect(g).toContain('shader_parameter/cloud_color = Color(1, 0, 0, 1.0)'); expect(g).toContain('tonemap_exposure = 2.0'); expect(str(o.get('godot/entorno/sombra_nubes_material.tres'))).toContain('cloud_cover = 0.8'); expect(str(o.get('unity/Entorno/Cielo.shader'))).toContain('Range(0.0, 20.0)) = 7.0'); expect(str(o.get('unity/Entorno/Cielo.shader'))).toContain('Color) = (1, 0, 0, 1.0)'); expect(str(o.get('unreal/valores_cielo.txt'))).toBe('Nubes / Cantidad: 0.8\nNubes / Color: (1, 0, 0) lineal');
  });
  it('un cambio gana al clima, y el clima guarda viento y capas', () => {
    const val = v({ ajustes: { cielo: { cloud_cover: 0.11 }, clima: { viento_fuerza: 9, rayos_activos: 1 }, capas: [{ densidad: 777 }], capasNuevas: 1 } }), e = effectiveSky(parseSky(fog.entorno, fog.tiempo), val), t = str(tuneSkyFiles(files(fog), val).get('godot/entorno/clima.tscn'));
    for (const f of JSON.parse(readFileSync('public/entorno/clima_ajustes.json', 'utf8')).clima.flatMap((g) => g.campos)) expect(e.clima, f.k).toHaveProperty(f.k); // ningún control se queda sin valor
    expect(e.cielo.cloud_cover).toBe(0.11); expect(e.capas.length).toBe(parseSky(fog.entorno, fog.tiempo).clima.capas.length + 1); expect(t).toMatch(/cielo_clima = .*"cloud_cover": 0\.11/); expect(t).toContain('viento_fuerza = 9.0'); expect(t).toContain('rayos_activos = true'); expect(t).toContain('densidad = 777\n'); expect(t).toContain(`name="Particulas${e.capas.length}"`); expect((t.match(/viento_fuerza/g) || []).length).toBe(1);
  });
  it('con el sol bajo el horizonte alumbra la luna', () => { const val = v({ sunElevation: -12 }), o = tuneSkyFiles(files(day), val), s = momentScene({ values: val }, o, 'res://m', '1_x'); expect(str(o.get('godot/entorno/cielo_environment.tres'))).toContain('follow_light = false'); const y = Number(s.find(([f]) => f === '1_x.tscn')[1].match(/Transform3D\(([^)]*)\)/)[1].split(',')[5]); expect(y).toBeGreaterThan(0.3); expect(s.some(([f]) => f === '1_x_sombra.tres')).toBe(true); expect(flip(flip(33))).toBeCloseTo(33); });
  it('la noche no se hunde en Godot, con ciclo o sin él', () => { const g = (c) => str(tuneSkyFiles(files(day), v({ sunElevation: -12 }), {}, null, c).get('godot/entorno/cielo_environment.tres')); expect(g(false)).toContain('tonemap_mode = 1'); expect(g(true)).toContain('tonemap_mode = 3'); expect(g(true)).toContain('tonemap_exposure = 11.0'); });
  it('todos los cielos listos y al azar usan ajustes que existen', () => { const ok = parseSky(day.entorno).cielo, list = [...Object.values(SKY_GROUPS).flat(), ...RANDOM_KINDS.flatMap((k) => Array.from({ length: 30 }, () => randomSky(k)))]; expect(Object.values(SKY_GROUPS).flat().length).toBeGreaterThanOrEqual(60); const cl = JSON.parse(readFileSync('public/entorno/clima_ajustes.json', 'utf8')), wk = new Set([...cl.clima.flatMap((g) => g.campos.map((f) => f.k)), 'niebla_color', 'tornado_claro', 'tornado_oscuro']), lk = new Set(cl.capa.map((f) => f.k)); for (const p of list) { const a = presetValues(p).ajustes; for (const k of Object.keys(a.clima || {})) expect(wk.has(k), `${p.name}: ${k}`).toBe(true); for (const c of a.capas || []) for (const k of Object.keys(c)) expect(lk.has(k), `${p.name}: ${k}`).toBe(true); } for (const p of list) for (const [k, x] of Object.entries(presetValues(p).ajustes.cielo)) { expect(ok, `${p.name}: ${k}`).toHaveProperty(k); expect((Array.isArray(x) ? x.slice(1) : [x]).every(Number.isFinite), `${p.name}: ${k}`).toBe(true); } });
  it('una noche con aurora, luciérnagas o lluvia sale completa y a oscuras', () => {
    const base = all.find((x) => x.mezcla === 0), night = (n) => { const val = v(presetValues(SKY_GROUPS[n > 0 ? 'Noches tenebrosas' : 'Noches lindas'].find((p) => p.name === ['Luciérnagas', 'Tormenta de medianoche'][n]))); return str(tuneSkyFiles(files(base), val).get('godot/entorno/clima.tscn')); };
    const a = night(0), b = night(1); expect(a).toContain('name="Particulas1"'); expect(a).toContain('sonido_grillos = 0.6'); expect(a).toMatch(/tonemap_exposure": 5\.5/); expect(a).toMatch(/^luz_arriba = Vector3\(0\.04/m); expect(a).toMatch(/^sol_energia = 0\.18$/m); expect(b).toContain('rayos_activos = true'); expect(b).toContain('estiramiento = 45');
  });
  it('los datos del ciclo llevan los cambios', () => { const val = v({ ajustes: { cielo: { cloud_speed: 7 } } }); expect(cycleData({ name: 'x', values: val }, tuneSkyFiles(files(day), val), '')).toContain('"cloud_speed": 7.0'); });
});

describe('colisión de árboles y sonido del clima', async () => {
  const { trunkOf, trunkMesh, sliceCircles, Solids } = await import('../src/core/trunk.js'), { climateGoals } = await import('../src/climateSound.js'), { Walker } = await import('../src/core/walker.js'), THREE = await import('three');
  const cyl = (r, h, x, y) => new THREE.CylinderGeometry(r, r, h, 12, 4).translate(x, y, 0).toNonIndexed(), tree = { kind: 'mesh', plant: { kind: 'modelo' }, parts: [{ geometry: cyl(0.4, 8, 0, 4), material: { name: 'Corteza' } }, { geometry: new THREE.SphereGeometry(3, 12, 8).translate(0, 7, 0).toNonIndexed(), material: { name: 'Hojas' } }] };
  it('del árbol solo queda el tronco', () => { const t = trunkOf(tree); expect(t.length).toBeGreaterThan(4); for (const c of t) { expect(c.r).toBeCloseTo(0.4, 1); expect(Math.hypot(c.x, c.z)).toBeLessThan(0.05); } expect(trunkMesh(t).length).toBe(t.length * 8 * 27); });
  it('dos troncos dan dos círculos y un modelo sin tronco ninguno', () => { const l = sliceCircles([cyl(0.3, 4, -1, 2).attributes.position.array, cyl(0.3, 4, 1, 2).attributes.position.array], 0, 4, 4); expect(l.length).toBe(8); expect(trunkOf({ kind: 'mesh', parts: [tree.parts[1]] })).toBe(null); });
  it('al caminar se rodea el tronco, también agrandado y movido', () => {
    const s = new Solids(); s.add(trunkOf(tree), new THREE.Matrix4().compose(new THREE.Vector3(10, 2, 5), new THREE.Quaternion(), new THREE.Vector3(2, 2, 2)).elements);
    const w = new Walker({ ground: () => 2, water: () => null, limit: 100, solid: (x, z, f) => s.push(x, z, f) }); w.place(10, 9); for (let i = 0; i < 300; i++) w.step(1 / 60, { forward: 1 }); // hacia -Z, contra el tronco
    expect(w.p[2]).toBeGreaterThan(5 + 0.8 + 0.25); w.place(11.8, 9); for (let i = 0; i < 100; i++) w.step(1 / 60, { forward: 1 }); expect(w.p[2]).toBeLessThan(2); // bajo la copa se pasa
  });
  it('la lluvia pasa de suave a fuerte y la intensidad baja todo', () => { const c = { sonido_volumen: 1, intensidad: 1, sonido_lluvia: 0.2, sonido_viento: 0.5 }; expect(climateGoals(c).lluvia_suave).toBeGreaterThan(climateGoals(c).lluvia_fuerte); expect(climateGoals({ ...c, sonido_lluvia: 1 }).lluvia_suave).toBe(0); expect(climateGoals({ ...c, intensidad: 0 }).viento).toBe(0); });
});

it('los árboles altos guardan el detalle hasta más lejos y todos acaban en su foto', async () => {
  const { reach } = await import('../src/view/objectsView.js'), T = (h) => ({ card: {}, box: { min: { y: 0 }, max: { y: h } } });
  expect(reach({}, 1)).toEqual([55, Infinity]); const a = reach(T(5)), b = reach(T(20)); expect(b[0]).toBeGreaterThan(a[0]); for (const [x, y] of [a, b, reach(T(3), 0.5, 0.7)]) expect(y).toBeGreaterThan(x);
});

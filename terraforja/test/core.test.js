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
import { grassTile, allGrass, GRASS_DEFAULT } from '../src/core/grass.js';
import { History } from '../src/core/history.js';
import { packProject, unpackProject } from '../src/project.js';
import { ENV_DEFAULT, upgradeEnv, cycleAt } from '../src/core/moments.js';
import { horizonPlaces, horizonGround, HORIZON_DEFAULT, HORIZON_MODELS } from '../src/core/horizon.js';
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

it('el pasto es repetible y respeta el límite', () => { const t = new Terrain(128, 129); expect(allGrass(t, GRASS_DEFAULT).total).toBe(0); t.grass.fill(255); expect(grassTile(t, GRASS_DEFAULT, 2, 3)).toEqual(grassTile(t, GRASS_DEFAULT, 2, 3)); const g = allGrass(t, GRASS_DEFAULT, 1000); expect(g.data.length / 5).toBe(1000); expect(g.total).toBeGreaterThan(5000); });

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
  it('el suelo lejano empieza a la altura del borde', () => { const t = generate(new Terrain(256, 129), { type: 'colinas', seed: 1, height: 30 }), g = horizonGround(t, 4000); for (let i = 0; i < 192; i++) expect(g.position[i * 3 + 1]).toBeCloseTo(t.heightAt(g.position[i * 3], g.position[i * 3 + 2]), 3); });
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

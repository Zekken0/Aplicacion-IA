import * as THREE from 'three';
import { flattenItems, trs, round, uniqueNamer } from './common.js';
import { toUnity } from '../core/coords.js';
import cycleCs from './templates/CicloAmbiente.cs?raw';
import followCs from './templates/SeguirCamara.cs?raw';
import flickerCs from './templates/LuzViva.cs?raw';
import zonesCs from './templates/ZonasAmbiente.cs?raw';
import { LIGHT } from '../core/zones.js';
import importer from './templates/TerraForjaImporter.cs?raw';

const r = (a) => a.map((v) => round(v));

// Pone los valores del agua como predeterminados de las propiedades del shader.
export function waterShader(bytes, values) {
  let s = typeof bytes === 'string' ? bytes : new TextDecoder().decode(bytes);
  for (const [k, v] of Object.entries(values)) s = s.replace(new RegExp(`^(\\s*${k} \\("[^"]*", [^=]*\\) = )(?:\\([^)]*\\)|-?[\\d.]+)`, 'm'), `$1${Array.isArray(v) ? `(${v.slice(1).map((x) => round(x, 5)).join(', ')}, 1.0)` : round(v, 6)}`);
  return s;
}

// Valores del agua para su material. Unity tiene la X al revés: el rumbo se refleja.
export const waterProps = (v) => Object.entries({ ...v, flow_direction: -v.flow_direction, wave_direction: -v.wave_direction }).map(([k, x]) => (Array.isArray(x) ? { nombre: k, color: true, v: [...x.slice(1).map((c) => round(c, 5)), 1] } : { nombre: k, color: false, v: [round(x, 6)] }));

const effects = (f) => Object.entries(f).map(([nombre, { on, ...v }]) => ({ nombre, activo: !!on, texto: v.tipo || v.donde || '', valores: waterPropsRaw(v) }));
// Luz, material y efecto propios de un objeto.
const detail = (a, o) => { const out = []; if (a.kind === 'light' || o?.luz?.on) out.push(['luz', { ...LIGHT, ...o?.luz }]); if (o?.mat && a.kind !== 'water') out.push(['mat', o.mat]); if (o?.efecto && o.efecto.tipo !== 'nada') out.push(['efecto', o.efecto]); return effects(Object.fromEntries(out.map(([k, v]) => [k, { ...v, on: true }]))); };
const waterPropsRaw = (v) => Object.entries(v).filter(([, x]) => typeof x === 'number' || /^#/.test(x)).map(([k, x]) => (typeof x === 'number' ? { nombre: k, color: false, v: [round(x, 5)] } : { nombre: k, color: true, v: [1, 3, 5].map((i) => round(parseInt(x.slice(i, i + 2), 16) / 255, 4)).concat(1) }));

export function buildUnity(ctx) {
  const { doc, models, layers } = ctx, t = doc.terrain, env = doc.env, n = t.res, files = new Map(), warnings = [];
  const { min, max } = t.bounds(), range = Math.max(max - min, 1);
  // Alturas RAW de 16 bits, filas en Z y columnas en X (invertida para Unity).
  const h = new Uint16Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) h[j * n + i] = Math.round(((t.heights[j * n + n - 1 - i] - min) / range) * 65535);
  files.set('datos/alturas.bytes', new Uint8Array(h.buffer));
  const a = n - 1, w = new Uint8Array(a * a * 8), g = new Uint8Array(a * a);
  for (let j = 0; j < a; j++) for (let i = 0; i < a; i++) {
    const src = Math.round((j * (n - 1)) / (a - 1)) * n + n - 1 - Math.round((i * (n - 1)) / (a - 1)), o = (j * a + i) * 8;
    for (let c = 0; c < 4; c++) { w[o + c] = t.splat[0][src * 4 + c]; w[o + 4 + c] = t.splat[1][src * 4 + c]; }
    g[j * a + i] = t.grass[src];
  }
  files.set('datos/pesos.bytes', w).set('datos/pasto.bytes', g);
  layers.forEach((l, i) => files.set(`texturas/${i}_${l.slug}.jpg`, l.bytes));

  const addModel = (name, m) => { files.set(`modelos/${name}.obj`, m.obj).set(`modelos/${name}.mtl`, m.mtl); for (const [f, b] of m.textures) files.set(`modelos/${f}`, b); return { modelo: `modelos/${name}.obj`, materiales: m.materials }; };
  const items = flattenItems(doc), assets = [], index = new Map(), uniq = uniqueNamer(), objects = [];
  for (const { asset, name, m, scatter, src } of items) {
    if (!index.has(asset.id)) {
      index.set(asset.id, assets.length);
      const drawn = asset.kind === 'mesh' || asset.kind === 'prefab' || asset.kind === 'water', ref = asset.refs?.unity || '';
      if (ref && !ctx.refOk(ref)) warnings.push(`No se encontró ${ref}: si sigue faltando al importar, «${asset.name}» usará su modelo de la app.`);
      const o = { nombre: asset.name, tipo: asset.kind, modelo: '', prefab: ref, colision: !!asset.collision };
      if (drawn) Object.assign(o, addModel(asset.file, models.get(asset.id).obj));
      if (models.get(asset.id)?.lods?.length) o.versiones = models.get(asset.id).lods.map((l, i) => addModel(`${asset.file}_v${i + 1}`, l));
      if (asset.collision && models.get(asset.id)?.trunk) { o.tronco = `modelos/${asset.file}_tronco.obj`; files.set(o.tronco, models.get(asset.id).trunk); }
      // Cada agua lleva sus valores; un río, además, el rumbo medio de su cauce.
      if (asset.kind === 'water') { const v = { ...ctx.waters.get(asset.id).values }; if (asset.points) { const p = asset.points[0], q = asset.points.at(-1); v.flow_direction = (Math.atan2(q[0] - p[0], -(q[2] - p[2])) * 180) / Math.PI; } o.agua = waterProps(v); }
      assets.push(o);
    }
    const { p, q, s } = trs(m);
    objects.push({ recurso: index.get(asset.id), nombre: uniq(name), sembrado: scatter, p: r(toUnity.pos(p)), q: r(toUnity.quat(q)), s: r(toUnity.scale(s)), detalle: detail(asset, src) });
  }
  // Montañas lejanas y suelo hasta el horizonte.
  const far = new Map();
  for (const [m, o] of ctx.horizonObj) { far.set(m, assets.length); assets.push({ nombre: m, tipo: 'horizonte', prefab: '', colision: false, ...addModel(`horizonte_${m}`, o) }); }
  ctx.places.forEach((p, i) => { const h = p.yaw / 2; objects.push({ recurso: far.get(p.model), nombre: `Montana_${i + 1}`, sembrado: false, p: r(toUnity.pos(p.p)), q: r(toUnity.quat([0, Math.sin(h), 0, Math.cos(h)])), s: [p.s, p.s, p.s] }); });
  if (ctx.groundObj) { objects.push({ recurso: assets.length, nombre: 'Alrededores', sembrado: false, p: [0, 0, 0], q: [0, 0, 0, 1], s: [1, 1, 1] }); assets.push({ nombre: 'Alrededores', tipo: 'horizonte', prefab: '', colision: false, ...addModel('alrededores', ctx.groundObj) }); }
  const light = (l) => ({ nombre: l.nombre, direccion: r(toUnity.pos(l.dir)), color: l.sun, intensidad: round(l.power / Math.PI), niebla: round(l.fog, 7), colorNiebla: l.haze });
  // Los estilos de cielo comparten shader: solo cambian los valores de sus propiedades.
  const skyProps = (e) => [...new TextDecoder().decode(e.get('unity/Entorno/Cielo.shader') || new Uint8Array()).matchAll(/^\s*(\w+) \("[^"]*", (Range\([^)]*\)|Float|Color)\) = (\([^)]*\)|-?[\d.]+)/gm)].map((m) => ({ nombre: m[1], color: m[2] === 'Color', v: m[3].replace(/[()]/g, '').split(',').map(Number) }));
  const cycle = env.ciclo.on ? ctx.looks.map((l) => ({ ...light(l), cielo: skyProps(ctx.moments.find((x) => x.moment.id === l.id).files) })) : [];
  files.set('mapa.json', JSON.stringify({
    nombre: doc.name, tamano: t.size, limite: round(ctx.limits), efectos: effects(ctx.fx), zonas: ctx.volumes.map((o) => ({ nombre: o.nombre, p: r(toUnity.pos(new THREE.Vector3(0, o.s[1] / 2, 0).applyQuaternion(new THREE.Quaternion(...o.q)).add(new THREE.Vector3(...o.p)).toArray())), q: r(toUnity.quat(o.q)), s: r(o.s), transicion: o.transicion, clima: !!o.clima, efectos: effects(o.efectos) })), resolucion: n, minimo: round(min), rango: round(range),
    capas: layers.map((l, i) => ({ nombre: l.name, textura: `texturas/${i}_${l.slug}.jpg`, escala: l.tile })),
    pasto: { activo: !!ctx.grassObj, porMetro: round(Math.min(12, (2.4 * doc.grass.cover) / (Math.PI * (doc.grass.extent * 0.2 * doc.grass.scale) ** 2))), escala: doc.grass.scale, ...(ctx.grassObj ? addModel('pasto_del_mapa', ctx.grassObj) : { modelo: '', materiales: [] }) },
    luz: light(ctx.look), agua: { activa: env.water, nivel: env.waterLevel }, ciclo: { activo: cycle.length > 1, segundos: env.ciclo.segundos, cambio: env.ciclo.cambio, inicial: Math.max(0, ctx.looks.findIndex((l) => l.id === ctx.look.id)), momentos: cycle },
    recursos: assets, objetos: objects,
  }));
  const tuned = (f, b) => (f.endsWith('/Agua.shader') ? waterShader(b, ctx.water) : b);
  for (const [f, b] of ctx.moments.at(-1).files) if (f.startsWith('unity/Entorno/')) files.set(ctx.inProject ? `raiz:Assets/${f.slice(6)}` : f.slice(6), tuned(f, b));
  if (env.momentos.some((m) => m.values.clima)) warnings.push('En Unity el clima solo cambia los colores del cielo: lluvia, nieve y rayos son de la versión de Godot.');
  files.set('../Editor/TerraForjaImporter.cs', importer).set('../CicloAmbiente.cs', cycleCs).set('../SeguirCamara.cs', followCs).set('../LuzViva.cs', flickerCs).set('../ZonasAmbiente.cs', zonesCs);
  if (['gi', 'volfog', 'aerial', 'clouds', 'reflections', 'normal'].some((k) => ctx.fx[k].on)) warnings.push('Unity no recibe Global Illumination, Volumetric Fog, Aerial Perspective, Clouds, Reflections ni Normal Mapping: enciéndelos en tu proyecto.');
  if (['bloom', 'grading', 'dof', 'motion', 'vignette', 'exposure'].some((k) => ctx.fx[k].on)) warnings.push('Los efectos de Post Processing necesitan que el proyecto de Unity use URP y que la cámara tenga marcado Post Processing.');
  return { files, warnings };
}

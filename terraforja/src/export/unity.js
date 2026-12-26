import { flattenItems, trs, round, uniqueNamer } from './common.js';
import { toUnity, sunDirection } from '../core/coords.js';
import importer from './templates/TerraForjaImporter.cs?raw';

const r = (a) => a.map((v) => round(v));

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
  files.set('datos/pesos.bytes', w).set('datos/pasto.bytes', g).set('texturas/pasto_brizna.png', ctx.grassPng);
  layers.forEach((l, i) => files.set(`texturas/${i}_${l.slug}.jpg`, l.bytes));

  const items = flattenItems(doc), assets = [], index = new Map(), uniq = uniqueNamer(), objects = [];
  for (const { asset, name, m, scatter } of items) {
    if (!index.has(asset.id)) {
      index.set(asset.id, assets.length);
      const drawn = asset.kind === 'mesh' || asset.kind === 'prefab', ref = asset.refs?.unity || '';
      if (ref && !ctx.refOk(ref)) warnings.push(`No se encontró ${ref}: si sigue faltando al importar, «${asset.name}» usará su modelo de la app.`);
      const o = { nombre: asset.name, tipo: asset.kind, modelo: '', prefab: ref, colision: !!asset.collision };
      if (drawn) {
        o.modelo = `modelos/${asset.file}.obj`;
        const { obj, mtl, textures, materials } = models.get(asset.id).obj;
        o.materiales = materials;
        files.set(o.modelo, obj).set(`modelos/${asset.file}.mtl`, mtl);
        for (const [f, b] of textures) files.set(`modelos/${f}`, b);
      }
      assets.push(o);
    }
    const { p, q, s } = trs(m);
    objects.push({ recurso: index.get(asset.id), nombre: uniq(name), sembrado: scatter, p: r(toUnity.pos(p)), q: r(toUnity.quat(q)), s: r(toUnity.scale(s)) });
  }
  files.set('mapa.json', JSON.stringify({
    nombre: doc.name, tamano: t.size, resolucion: n, minimo: round(min), rango: round(range),
    capas: layers.map((l, i) => ({ nombre: l.name, textura: `texturas/${i}_${l.slug}.jpg`, escala: l.tile })),
    pasto: { activo: t.grass.some((v) => v > 0), porMetro: doc.grass.perMeter, altura: doc.grass.height, base: doc.grass.base, punta: doc.grass.tip },
    sol: { direccion: r(toUnity.pos(sunDirection(env))), color: env.sunColor, intensidad: round(env.sunIntensity / Math.PI) },
    niebla: { densidad: round(env.fog * 0.0001, 7), color: env.fogColor },
    agua: { activa: env.water, nivel: env.waterLevel, color: env.waterColor, opacidad: env.waterOpacity },
    cieloPropio: !!(ctx.entorno && (env.entorno.cielo || env.entorno.clima)), aguaPropia: !!(ctx.entorno && env.entorno.agua),
    recursos: assets, objetos: objects,
  }));
  if (ctx.entorno) {
    const keep = (f) => (env.entorno.agua || !/Agua\.shader$/.test(f)) && (env.entorno.cielo || env.entorno.clima || !/Cielo\.shader$/.test(f));
    for (const [f, b] of ctx.entorno) if (f.startsWith('unity/Entorno/') && keep(f)) files.set(ctx.inProject ? `raiz:Assets/${f.slice(6)}` : f.slice(6), b);
    if (env.entorno.clima) warnings.push('En Unity el clima solo cambia los colores del cielo: lluvia, nieve y rayos son de la versión de Godot.');
  }
  files.set('../Editor/TerraForjaImporter.cs', importer);
  return { files, warnings };
}

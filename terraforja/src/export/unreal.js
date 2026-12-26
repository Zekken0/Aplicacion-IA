import { flattenItems, trs, round } from './common.js';
import { toUnreal, sunDirection } from '../core/coords.js';
import { encodePng } from '../core/png.js';
import { allGrass } from '../core/grass.js';
import script from './templates/importar_en_unreal.py?raw';

const r = (a) => a.map((v) => round(v, 4));
export const LANDSCAPE = [127, 253, 505, 1009, 2017]; // tamaños recomendados por Epic

export function buildUnreal(ctx) {
  const { doc, models, layers } = ctx, env = doc.env, files = new Map(), warnings = [];
  const { min, max } = doc.terrain.bounds(), range = Math.max(max - min, 1);
  const n = LANDSCAPE.reduce((a, b) => (Math.abs(b - doc.terrain.res) < Math.abs(a - doc.terrain.res) ? b : a)), t = doc.terrain.resampled(doc.terrain.size, n);
  // Landscape: 65535 niveles = 512 m con escala Z 100; el valor 32768 es la cota cero.
  const mid = min + range / 2, h = new Uint16Array(n * n);
  for (let i = 0; i < h.length; i++) h[i] = Math.max(0, Math.min(65535, Math.round(32768 + ((t.heights[i] - mid) / range) * 65535 * 0.999)));
  files.set('landscape/alturas.png', encodePng(n, n, 1, h));
  layers.forEach((l, k) => {
    const g = new Uint8Array(n * n); let any = false;
    for (let i = 0; i < g.length; i++) { g[i] = t.getWeight(i, k); any ||= g[i] > 0; }
    if (any) files.set(`landscape/capa_${k}_${l.slug}.png`, encodePng(n, n, 1, g));
    files.set(`texturas/${k}_${l.slug}.jpg`, l.bytes);
  });
  const cell = t.size / (n - 1), scale = r([cell * 100, cell * 100, (range / 512) * 100 * 1.001]), loc = r([-t.size * 50, -t.size * 50, mid * 100]);
  files.set('texturas/terreno_color.jpg', ctx.terrainColor);
  const chunks = ctx.terrainChunks.map((b, i) => { const f = `terreno/terreno_${i}.glb`; files.set(f, b); return f; });

  const assets = [], index = new Map(), objects = [];
  for (const { asset, name, m, scatter } of flattenItems(doc)) {
    if (!index.has(asset.id)) {
      index.set(asset.id, assets.length);
      const ref = asset.refs?.unreal || '', drawn = asset.kind === 'mesh' || asset.kind === 'prefab';
      if (ref && !ctx.refOk(ref)) warnings.push(`No se encontró ${ref}: si sigue faltando al importar, «${asset.name}» usará su modelo de la app.`);
      if (drawn) files.set(`modelos/${asset.file}.glb`, models.get(asset.id).staticGlb);
      assets.push({ nombre: asset.name, tipo: asset.kind, modelo: drawn ? `modelos/${asset.file}.glb` : '', prefab: ref, colision: !!asset.collision });
    }
    const { p, q, s } = trs(m);
    objects.push([index.get(asset.id), name, scatter ? 1 : 0, ...r(toUnreal.pos(p)), ...r(toUnreal.quat(q)), ...r(toUnreal.scale(s))]);
  }
  const grass = allGrass(doc.terrain, doc.grass, 60000), H = doc.grass.height, tufts = [];
  for (let i = 0; i < grass.data.length; i += 5) { const [x, y, z, s, a] = grass.data.slice(i, i + 5); tufts.push([...toUnreal.pos([x, y, z]).map((v) => Math.round(v)), Math.round((a * 180) / Math.PI), round(s * H, 2)]); }
  if (grass.total > 60000) warnings.push(`El pasto se redujo de ${grass.total} a 60000 matas para que Unreal lo importe con soltura.`);
  if (tufts.length) files.set('modelos/pasto.glb', ctx.grassGlb);
  files.set('mapa.json', JSON.stringify({
    nombre: doc.name, carpeta: ctx.slug, bloques: chunks, recursos: assets, objetos: objects, pasto: tufts,
    landscape: { resolucion: n, posicion: loc, escala: scale },
    sol: { direccion: r(toUnreal.pos(sunDirection(env)).map((v) => v / 100)), color: env.sunColor, intensidad: round(env.sunIntensity * 3) },
    niebla: round(env.fog * 0.001, 5), agua: { activa: env.water, nivel: env.waterLevel * 100, tamano: t.size * 10, color: env.waterColor, opacidad: env.waterOpacity },
  }));
  if (ctx.entorno) {
    for (const [f, b] of ctx.entorno) if (f.startsWith('unreal/')) files.set(`entorno/${f.slice(7)}`, b);
    warnings.push('En Unreal el cielo va como imagen HDR y el agua como lista de valores: mira entorno/LEEME.txt.');
  }
  files.set('importar_en_unreal.py', script);
  files.set('LEEME.txt', `Mapa «${doc.name}» para Unreal Engine 5

1. En tu proyecto activa los plugins "Python Editor Script Plugin" y "Editor Scripting Utilities" (Editar > Plugins) y reinicia.
2. Abre o crea el nivel donde quieres el mapa.
3. Herramientas > Ejecutar script de Python... y elige importar_en_unreal.py de esta carpeta.

El terreno entra como malla estática con su color. Si prefieres un Landscape nativo para seguir esculpiendo en Unreal:
modo Landscape > Nuevo > Importar desde archivo, elige landscape/alturas.png y pon estos valores:
  Resolución: ${n} x ${n}
  Posición:   ${loc.join(' , ')}
  Escala:     ${scale.join(' , ')}
Las imágenes landscape/capa_*.png son los pesos de cada capa de pintura.
Después borra la carpeta "Terreno" del esquema del nivel.
`);
  return { files, warnings };
}

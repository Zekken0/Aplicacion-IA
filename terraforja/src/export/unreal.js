import * as THREE from 'three';
import { LIGHT } from '../core/zones.js';
import { flattenItems, trs, round } from './common.js';
import { toUnreal } from '../core/coords.js';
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
  const lights = {};
  for (const { asset, name, m, scatter, src } of flattenItems(doc)) {
    if (!index.has(asset.id)) {
      index.set(asset.id, assets.length);
      const ref = asset.refs?.unreal || '', drawn = asset.kind === 'mesh' || asset.kind === 'prefab' || asset.kind === 'water';
      if (ref && !ctx.refOk(ref)) warnings.push(`No se encontró ${ref}: si sigue faltando al importar, «${asset.name}» usará su modelo de la app.`);
      const trunk = drawn && asset.collision && models.get(asset.id).trunkGlb; if (trunk) files.set(`modelos/${asset.file}_tronco.glb`, trunk);
      if (drawn) files.set(`modelos/${asset.file}.glb`, models.get(asset.id).staticGlb);
      assets.push({ nombre: asset.name, tipo: asset.kind, modelo: drawn ? `modelos/${asset.file}.glb` : '', prefab: ref, colision: !!asset.collision, tronco: trunk ? `modelos/${asset.file}_tronco.glb` : '', versiones: (drawn && models.get(asset.id).lods || []).map((b, i) => { const f = `modelos/${asset.file}_v${i + 1}.glb`; files.set(f, b); return f; }) });
    }
    const { p, q, s } = trs(m);
    if (asset.kind === 'light' || src?.luz?.on) { const l = { ...LIGHT, ...src?.luz }; lights[objects.length] = { propia: asset.kind === 'light', p: r(toUnreal.pos([p[0], p[1] + l.altura, p[2]])), color: l.color, fuerza: round(l.fuerza), alcance: round(l.alcance * 100) }; }
    objects.push([index.get(asset.id), name, scatter ? 1 : 0, ...r(toUnreal.pos(p)), ...r(toUnreal.quat(q)), ...r(toUnreal.scale(s))]);
  }
  const LIMIT = 40000, grass = allGrass(doc.terrain, doc.grass, LIMIT), rows = (l) => { const o = []; for (let i = 0; i < l.length; i += 5) o.push([...toUnreal.pos(l.slice(i, i + 3)).map((v) => Math.round(v)), Math.round((l[i + 4] * 180) / Math.PI), round(l[i + 3], 2)]); return o; }, tufts = [];
  if (grass.total > LIMIT) warnings.push(`El pasto se redujo de ${grass.total} a ${LIMIT} piezas para que Unreal lo importe con soltura: puede verse menos tupido.`);
  // Cuadros enteros y, en los bordes, los trozos que hagan falta.
  if (grass.full.length) { files.set('modelos/pasto.glb', ctx.grassGlb); tufts.push({ modelo: 'modelos/pasto.glb', piezas: rows(grass.full) }); }
  grass.pieces.forEach((l, k) => { if (!l.length || !ctx.grassPieces[k]) return; const f = `modelos/pasto_trozo_${k}.glb`; files.set(f, ctx.grassPieces[k]); tufts.push({ modelo: f, piezas: rows(l) }); });
  const far = [];
  for (const [m, b] of ctx.horizonGlb) files.set(`modelos/horizonte_${m}.glb`, b);
  for (const p of ctx.places) { const h = p.yaw / 2; far.push([`modelos/horizonte_${p.model}.glb`, ...r(toUnreal.pos(p.p)), ...r(toUnreal.quat([0, Math.sin(h), 0, Math.cos(h)])), p.s]); }
  if (ctx.groundGlb) { files.set('modelos/alrededores.glb', ctx.groundGlb); far.push(['modelos/alrededores.glb', 0, 0, 0, 0, 0, 0, 1, 1]); }
  files.set('mapa.json', JSON.stringify({
    limite: ctx.limits * 100, efectos: ctx.fx, luces: Object.values(lights), zonas: ctx.volumes.map((o) => ({ nombre: o.nombre, p: r(toUnreal.pos(new THREE.Vector3(0, o.s[1] / 2, 0).applyQuaternion(new THREE.Quaternion(...o.q)).add(new THREE.Vector3(...o.p)).toArray())), q: r(toUnreal.quat(o.q)), s: r(toUnreal.scale(o.s)), transicion: o.transicion * 100, efectos: o.efectos })), nombre: doc.name, carpeta: ctx.slug, bloques: chunks, recursos: assets, objetos: objects, pasto: tufts,
    landscape: { resolucion: n, posicion: loc, escala: scale },
    sol: { direccion: r(toUnreal.pos(ctx.look.dir).map((v) => v / 100)), color: ctx.look.sun, intensidad: round(ctx.look.power * 3) }, horizonte: far,
    niebla: round(ctx.look.fog * 10, 5), agua: { activa: env.water, nivel: env.waterLevel * 100, tamano: t.size * 10, color: ctx.waterColor, opacidad: 0.85 },
  }));
  for (const [f, b] of ctx.moments.at(-1).files) if (f.startsWith('unreal/')) files.set(`entorno/${f.slice(7)}`, b);
  if (ctx.waters.size) warnings.push('En Unreal cada zona de agua conserva su forma, su altura y su color, pero no su corriente.');
  warnings.push('Unreal no lee los shaders de Entorno Studio: el agua sale con un material sencillo del mismo color, y el cielo exacto está en entorno/LEEME.txt.');
  if (['rain', 'snow', 'particles', 'wind', 'reflections', 'normal', 'aerial'].some((k) => ctx.fx[k].on)) warnings.push('Unreal no recibe lluvia, nieve, partículas, viento, reflejos, relieve ni Aerial Perspective. Sí la luz, las sombras, la niebla, las nubes y los efectos de imagen.');
  if (ctx.volumes.length) warnings.push('En Unreal cada zona es un PostProcessVolume: cambia la imagen dentro de ella, pero no la niebla, el sol ni la lluvia.');
  if ([...doc.objects.values()].some((o) => o.mat || (o.efecto && o.efecto.tipo !== 'nada'))) warnings.push('Unreal recibe las luces de tus objetos, pero no sus materiales ni sus efectos de fuego o humo.');
  if (env.ciclo.on) warnings.push('El ciclo de momentos solo se exporta a Godot y Unity. A Unreal va el momento activo.');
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

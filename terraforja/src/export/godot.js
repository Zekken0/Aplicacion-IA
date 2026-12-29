import * as THREE from 'three';
import { LIGHT } from '../core/zones.js';
import { trunkOf } from '../core/trunk.js';
import { makePortable } from './portable.js';
import { flattenItems, round, slug, uniqueNamer } from './common.js';
import { pitchOf, gameGrass } from '../core/grass.js';
import { zoneMesh, zoneRects } from '../core/waterZones.js';
import { momentScene, cycleData, waterFiles, riverShader, groundParams } from './godotMoments.js';
import terrenoGd from './templates/terreno.gd?raw';
import datosGd from './templates/datos_terreno.gd?raw';
import dispersionGd from './templates/dispersion.gd?raw';
import cicloGd from './templates/ciclo_dia.gd?raw';
import zonasGd from './templates/zonas.gd?raw';
import detallesGd from './templates/detalles.gd?raw';
import efectosGd from './templates/efectos.gd?raw';
import aguaGd from './templates/superficie_agua.gd?raw';
import mapaGd from './templates/mapa.gd?raw';
import sueloShader from './templates/suelo.gdshader?raw';

const b64 = (typed) => { const u = new Uint8Array(typed.buffer, typed.byteOffset, typed.byteLength); let s = ''; for (let i = 0; i < u.length; i += 32766) s += btoa(String.fromCharCode(...u.subarray(i, i + 32766))); return s; };
const color = (hex, a = 1) => { const n = parseInt(hex.slice(1), 16); return `Color(${round((n >> 16) / 255, 4)}, ${round(((n >> 8) & 255) / 255, 4)}, ${round((n & 255) / 255, 4)}, ${a})`; };
const row = (e) => [e[0], e[4], e[8], e[1], e[5], e[9], e[2], e[6], e[10]];
export const transform3D = (e) => `Transform3D(${[...row(e), e[12], e[13], e[14]].map((v) => round(v, 6)).join(', ')})`;
const trunks = (a) => `PackedFloat32Array(${trunkOf(a).flatMap((c) => [c.x, c.z, c.r, c.y0, c.y1].map((v) => round(v, 4))).join(', ')})`;
const quote = (s) => `"${s.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
const nodeName = (s) => s.replace(/[.:@/"%\\]/g, '_').trim() || 'Objeto';

const TEX_IMPORT = '[remap]\n\nimporter="texture"\ntype="CompressedTexture2D"\n\n[params]\n\ncompress/mode=2\nmipmaps/generate=true\n';

const dict = (o) => `{${Object.entries(o).map(([k, v]) => `${JSON.stringify(k)}: ${v !== null && typeof v === 'object' ? dict(v) : typeof v === 'number' ? round(v, 5) : JSON.stringify(v)}`).join(', ')}}`;
// ctx.base es la ruta res:// de la carpeta del mapa, sin barra final.
export function buildGodot(ctx) {
  const { doc, base, models, layers } = ctx, t = doc.terrain, env = doc.env, files = new Map(), warnings = [];
  files.set('terreno.gd', terrenoGd).set('datos_terreno.gd', datosGd).set('dispersion.gd', dispersionGd).set('mapa.gd', mapaGd).set('suelo.gdshader', sueloShader).set('superficie_agua.gd', aguaGd);
  const { min, max } = t.bounds(), hasGrass = t.grass.some((g) => g > 0);
  files.set('datos_terreno.tres', `[gd_resource type="Resource" script_class="" load_steps=2 format=4]

[ext_resource type="Script" path="${base}/datos_terreno.gd" id="1"]

[resource]
script = ExtResource("1")
resolucion = ${t.res}
tamano = ${round(t.size)}
minimo = ${round(min)}
maximo = ${round(max)}
alturas = PackedByteArray("${b64(t.heights)}")
pesos_a = PackedByteArray("${b64(t.splat[0])}")
pesos_b = PackedByteArray("${b64(t.splat[1])}")
pasto = PackedByteArray("${hasGrass ? b64(t.grass) : ''}")
`);
  const ext = [], sub = [], nodes = [];
  const known = new Map(), addExt = (type, path) => { if (known.has(path)) return known.get(path); const id = String(ext.length + 1); ext.push(`[ext_resource type="${type}" path=${quote(path)} id="${id}"]`); known.set(path, `ExtResource("${id}")`); return known.get(path); };
  const sMapa = addExt('Script', `${base}/mapa.gd`), sTerr = addExt('Script', `${base}/terreno.gd`), data = addExt('Resource', `${base}/datos_terreno.tres`);
  const tex = layers.map((l, i) => { const f = `texturas/${i}_${l.slug}.jpg`; files.set(f, l.bytes).set(f + '.import', TEX_IMPORT); return addExt('Texture2D', `${base}/${f}`); });

  const items = flattenItems(doc), cache = new Map();
  const scene = (a) => {
    if (cache.has(a.id)) return cache.get(a.id);
    const ref = a.refs?.godot, pack = ctx.packs?.get(a.id); let r;
    if (ref && ctx.refOk(ref)) r = { ext: addExt('PackedScene', ref), own: true };
    else if (pack) { for (const [f, b] of pack.files) files.set(f, b); r = { ext: addExt('PackedScene', pack.scene), own: true }; }
    else {
      if (ref) warnings.push(`No se encontró ${ref}: «${a.name}» se exporta con su modelo de la app.`);
      const f = `modelos/${a.file}.glb`; files.set(f, models.get(a.id).glb); r = { ext: addExt('PackedScene', `${base}/${f}`), own: false };
    }
    cache.set(a.id, r); return r;
  };

  // Biblioteca de Entorno Studio.
  const slugs = new Map(env.momentos.map((m, i) => [m.id, `${i + 1}_${slug(m.name).toLowerCase()}`])), shared = (f, b) => { if (!/\/(demo\.tscn|fondo_demo\.gd|camara_libre\.gd|objeto\.tscn)$/.test(f)) files.set(`raiz:${f}`, b); };
  for (const { files: e } of ctx.moments) for (const [f, b] of e) if (f.startsWith('godot/entorno/')) shared(f.slice(6), b);
  // Cada momento del día, en su propia escena.
  for (const { moment, files: e } of ctx.moments) for (const [f, b] of momentScene(moment, e, `${base}/ambiente`, slugs.get(moment.id), ctx.fx)) files.set(`ambiente/${f}`, b);
  const active = env.momentos.find((m) => m.id === env.momento) || env.momentos[0];
  nodes.push(`[node name=${quote(nodeName(doc.name))} type="Node3D"]\nscript = ${sMapa}\nlimite = ${round(ctx.limits)}`);
  if (ctx.moments.length) nodes.push(`[node name="Ambiente" parent="." instance=${addExt('PackedScene', `${base}/ambiente/${slugs.get(active.id)}.tscn`)}]`);
  if (env.ciclo.on && ctx.moments.length > 1) {
    files.set('ciclo_dia.gd', cicloGd);
    nodes.push(`[node name="CicloDia" type="Node" parent="."]\nscript = ${addExt('Script', `${base}/ciclo_dia.gd`)}\nsegundos = ${round(env.ciclo.segundos)}\ncambio = ${round(env.ciclo.cambio)}\ninicial = ${env.momentos.indexOf(active)}\nmomentos = Array[Dictionary]([${env.momentos.map((m) => ctx.moments.find((x) => x.moment === m)).map(({ moment, files: e }) => cycleData(moment, e, `${base}/ambiente/${slugs.get(moment.id)}_clima.tscn`, ctx.fx)).join(', ')}])`);
  }
  let grassScene = '';
  if (ctx.grassPack) { for (const [f, b] of ctx.grassPack.files) files.set(`plantas/${f}`, b); grassScene = `\nescena_pasto = ${addExt('PackedScene', `${base}/plantas/${ctx.grassPack.scene}`)}`; }
  nodes.push(`[node name="Terreno" type="Node3D" parent="."]\nscript = ${sTerr}\ndatos = ${data}\ntexturas = Array[Texture2D]([${tex.join(', ')}])\nsuperficie = ${dict(groundParams(ctx.fx))}\nescalas = PackedFloat32Array(${layers.map((l) => round(l.tile)).join(', ')})\npasto_lado = ${round(pitchOf(gameGrass(doc.grass)))}\npasto_medida = ${round(doc.grass.extent)}\npasto_escala = ${round(doc.grass.scale)}${grassScene}`);
  // Cada agua del mapa tiene su carpeta con sus materiales.
  const shared0 = ctx.moments.at(-1)?.files, waterScene = (key, values, river) => {
    const dir = `${base}/agua/${key}`;
    for (const [f, b] of waterFiles(shared0, values, dir)) files.set(`agua/${key}/${f}`, river && f === 'agua_material.tres' ? b.replace('res://entorno/agua.gdshader', `${base}/agua/agua_rio.gdshader`) : b);
    if (river) files.set('agua/agua_rio.gdshader', riverShader(shared0.get('godot/entorno/agua.gdshader')));
    return addExt('PackedScene', `${dir}/agua.tscn`);
  };
  if (env.water) nodes.push(`[node name="Agua" parent="." instance=${waterScene('mar', ctx.water)}]\ntransform = Transform3D(1, 0, 0, 0, 1, 0, 0, 0, 1, 0, ${round(env.waterLevel)}, 0)\ntamano = Vector2(${round(t.size * 10)}, ${round(t.size * 10)})\nprofundidad = ${round(Math.max(5, env.waterLevel - min + 2))}`);
  if (ctx.horizon) {
    const ids = new Map(); nodes.push('[node name="Horizonte" type="Node3D" parent="."]');
    ctx.horizon.places.forEach((p, i) => {
      if (!ids.has(p.model)) { const k = ctx.horizon.packs.get(p.model); for (const [f, b] of k.files) files.set(f, b); ids.set(p.model, addExt('PackedScene', k.scene)); }
      const c = Math.cos(p.yaw) * p.s, n = Math.sin(p.yaw) * p.s; nodes.push(`[node name="Montana_${i + 1}" parent="Horizonte" instance=${ids.get(p.model)}]\ntransform = Transform3D(${[c, 0, n, 0, p.s, 0, -n, 0, c, ...p.p].map((v) => round(v, 5)).join(', ')})`);
    });
    if (ctx.horizon.ground) { files.set('modelos/alrededores.glb', ctx.horizon.ground); nodes.push(`[node name="Alrededores" parent="Horizonte" instance=${addExt('PackedScene', `${base}/modelos/alrededores.glb`)}]`); }
  }
  const special = (o) => o && (o.mat || o.luz || (o.efecto && o.efecto.tipo !== 'nada')), details = [];
  const placed = items.filter((i) => special(i.src) || !(i.scatter && i.asset.kind === 'mesh' && !ctx.packs?.has(i.asset.id) && !(i.asset.refs?.godot && ctx.refOk(i.asset.refs.godot)))), scattered = new Map();
  for (const i of items) if (!placed.includes(i)) { if (!scattered.has(i.asset)) scattered.set(i.asset, []); scattered.get(i.asset).push(i); }
  if (placed.length) {
    nodes.push('[node name="Objetos" type="Node3D" parent="."]');
    const uniq = uniqueNamer();
    for (const i of placed) {
      const n = quote(uniq(nodeName(i.name))), tr = `transform = ${transform3D(i.m.elements)}`, k = i.asset.kind;
      if (special(i.src) || k === 'light') { const { mat, luz, efecto } = i.src || {}, d = { nodo: n.slice(1, -1) }; if (mat && k !== 'water') d.mat = mat; if (luz?.on || k === 'light') d.luz = { ...LIGHT, ...luz }; if (efecto && efecto.tipo !== 'nada') d.efecto = efecto; if (Object.keys(d).length > 1) details.push(d); }
      if (k === 'marker') nodes.push(`[node name=${n} type="Marker3D" parent="Objetos" groups=["puntos_de_aparicion"]]\n${tr}`);
      else if (k === 'light') nodes.push(`[node name=${n} type="OmniLight3D" parent="Objetos"]\n${tr}\nlight_color = Color(1, 0.85, 0.63, 1)\nlight_energy = 3.0\nomni_range = 18.0`);
      else if (k === 'water') {
        const a = i.asset, { values, mask } = ctx.waters.get(a.id), f = (l, d = 2) => l.map((v) => round(v, d)).join(', '), y = i.m.elements[13]; let shape;
        if (a.points) shape = `medio_ancho = ${round(a.half)}\nlinea = PackedFloat32Array(${f(a.points.flat(), 3)})`;
        else {
          // El mar recortado usa su propia malla; las zonas, la que sale del terreno.
          const g = a.sea ? { position: a.parts[0].geometry.attributes.position.array, index: a.parts[0].geometry.index.array } : zoneMesh(t, mask, 110), xz = []; for (let k = 0; k < g.position.length; k += 3) xz.push(g.position[k], g.position[k + 2]);
          const boxes = zoneRects(t, mask), R = t.size * 5, H = t.size / 2; if (a.sea) boxes.push([-R, -R, 2 * R, R - H], [-R, H, 2 * R, R - H], [-R, -H, R - H, t.size], [H, -H, R - H, t.size]);
          shape = `puntos = PackedFloat32Array(${f(xz)})\ntriangulos = PackedInt32Array(${g.index.join(', ')})\ncajas = PackedFloat32Array(${f(boxes.flat())})\nprofundidad = ${round(Math.max(3, y - min + 2))}`;
        }
        nodes.push(`[node name=${n} type="Node3D" parent="Objetos"]\ntransform = Transform3D(1, 0, 0, 0, 1, 0, 0, 0, 1, ${[12, 13, 14].map((q) => round(i.m.elements[q], 4)).join(', ')})\nscript = ${addExt('Script', `${base}/superficie_agua.gd`)}\n${shape}`, `[node name="Agua" parent="Objetos/${n.slice(1, -1)}" instance=${waterScene(a.file.toLowerCase(), values, !!a.points)}]`);
      } else { const s = scene(i.asset); nodes.push(`[node name=${n} parent="Objetos"${i.asset.collision && !s.own ? ' groups=["tf_colision"]' : ''} instance=${s.ext}]\n${tr}${i.asset.collision && !s.own && trunkOf(i.asset) ? `\nmetadata/troncos = ${trunks(i.asset)}` : ''}`); }
    }
  }
  if (scattered.size) {
    const sDis = addExt('Script', `${base}/dispersion.gd`), uniq = uniqueNamer();
    nodes.push('[node name="Vegetacion" type="Node3D" parent="."]');
    for (const [a, list] of scattered) nodes.push(`[node name=${quote(uniq(nodeName(a.name)))} type="Node3D" parent="Vegetacion"]\nscript = ${sDis}\nescena = ${scene(a).ext}\ncolision = ${!!a.collision}${a.collision && trunkOf(a) ? `\ntroncos = ${trunks(a)}` : ''}\ntransformaciones = PackedFloat32Array(${list.flatMap(({ m: { elements: e } }) => [...row(e), e[12], e[13], e[14]].map((v) => round(v, 4))).join(', ')})`);
  }
  const V = ctx.fx.volfog;
  if (V.on) {
    const deep = Math.max(V.altura - min, 1), tall = deep + V.caida * 2; sub.push(`[sub_resource type="FogMaterial" id="bruma"]\ndensity = ${round(V.densidad * 0.06, 5)}\nalbedo = ${color(V.color)}\nheight_falloff = ${round(Math.min(1, 1 / V.caida), 4)}\nedge_fade = 0.1`);
    nodes.push(`[node name="Bruma" type="FogVolume" parent="."]\ntransform = Transform3D(1, 0, 0, 0, 1, 0, 0, 0, 1, 0, ${round(min + tall / 2)}, 0)\nsize = Vector3(${round(t.size * 1.5)}, ${round(tall)}, ${round(t.size * 1.5)})\nmaterial = SubResource("bruma")`);
  }
  if (details.length) { files.set('detalles.gd', detallesGd); nodes.push(`[node name="Detalles" type="Node3D" parent="."]\nscript = ${addExt('Script', `${base}/detalles.gd`)}\nlista = Array[Dictionary]([${details.map(dict).join(', ')}])`); }
  // Al final, para que ya existan el cielo, el terreno y las plantas.
  const live = Object.fromEntries(['rain', 'snow', 'wind', 'particles', 'bloom', 'vignette', 'motion', 'dof', 'grading', 'roughness', 'metallic'].map((k) => [k, ctx.fx[k]]));
  if (ctx.volumes.length || Object.values(live).some((x) => x.on)) { files.set('efectos.gd', efectosGd); nodes.push(`[node name="Efectos" type="Node" parent="."]\nscript = ${addExt('Script', `${base}/efectos.gd`)}\nvalores = ${dict(live)}`); }
  if (ctx.volumes.length) {
    const f = ctx.fx, at = (o) => { const m = new THREE.Matrix4().compose(new THREE.Vector3(0, o.s[1] / 2, 0).applyQuaternion(new THREE.Quaternion(...o.q)).add(new THREE.Vector3(...o.p)), new THREE.Quaternion(...o.q), new THREE.Vector3(1, 1, 1)); return transform3D(m.elements); };
    const out = { bruma: f.volfog.on ? f.volfog.densidad : 0, bloom: f.bloom.on, exposicion: f.exposure.on ? f.exposure.valor : 0, pantalla: { vineta: f.vignette.on ? f.vignette.fuerza : 0, tamano: f.vignette.tamano, suavidad: f.vignette.suavidad, color: f.vignette.color, temperatura: f.grading.on ? f.grading.temperatura : 0, matiz: f.grading.on ? f.grading.matiz : 0, contraste: f.grading.on ? f.grading.contraste : 1 } };
    files.set('zonas.gd', zonasGd);
    nodes.push(`[node name="Zonas" type="Node" parent="."]\nscript = ${addExt('Script', `${base}/zonas.gd`)}\nfuera = ${dict(out)}\nzonas = Array[Dictionary]([${ctx.volumes.map((o) => `{"nombre": ${JSON.stringify(o.nombre)}, "sitio": ${at(o)}, "tamano": Vector3(${o.s.map((v) => round(v)).join(', ')}), "transicion": ${round(o.transicion)}, "clima": ${!!o.clima}, "efectos": ${dict(o.efectos)}}`).join(', ')}])`);
    if (ctx.volumes.some((o) => o.efectos.dof)) warnings.push('El desenfoque propio de una zona no se exporta a Godot: allí se usa el general.');
  }
  if (['gi', 'volfog', 'reflections', 'dof'].some((k) => ctx.fx[k].on)) warnings.push('Iluminación global, niebla volumétrica, reflejos y profundidad de campo necesitan el modo Forward+ de Godot.');
  files.set('mapa.tscn', `[gd_scene load_steps=${ext.length + sub.length + 1} format=3]\n\n${ext.join('\n')}\n\n${sub.join('\n\n')}\n\n${nodes.join('\n\n')}\n`);
  return { files: makePortable(files, base), warnings };
}

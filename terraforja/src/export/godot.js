import { flattenItems, round, uniqueNamer } from './common.js';
import { sunDirection } from '../core/coords.js';
import terrenoGd from './templates/terreno.gd?raw';
import datosGd from './templates/datos_terreno.gd?raw';
import dispersionGd from './templates/dispersion.gd?raw';
import mapaGd from './templates/mapa.gd?raw';
import sueloShader from './templates/suelo.gdshader?raw';
import pastoShader from './templates/pasto.gdshader?raw';

const b64 = (typed) => { const u = new Uint8Array(typed.buffer, typed.byteOffset, typed.byteLength); let s = ''; for (let i = 0; i < u.length; i += 32766) s += btoa(String.fromCharCode(...u.subarray(i, i + 32766))); return s; };
const color = (hex, a = 1) => { const n = parseInt(hex.slice(1), 16); return `Color(${round((n >> 16) / 255, 4)}, ${round(((n >> 8) & 255) / 255, 4)}, ${round((n & 255) / 255, 4)}, ${a})`; };
const row = (e) => [e[0], e[4], e[8], e[1], e[5], e[9], e[2], e[6], e[10]];
export const transform3D = (e) => `Transform3D(${[...row(e), e[12], e[13], e[14]].map((v) => round(v, 6)).join(', ')})`;
const quote = (s) => `"${s.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
// Quita un nodo hijo de una escena de texto (Entorno Studio siempre incluye cielo y agua).
export function withoutNode(scene, name) {
  const s = typeof scene === 'string' ? scene : new TextDecoder().decode(scene);
  return s.replace(new RegExp(`\\[node name="${name}"[^\\n]*\\n(?:(?!\\[)[^\\n]*\\n?)*`), '');
}
const nodeName = (s) => s.replace(/[.:@/"%\\]/g, '_').trim() || 'Objeto';

const TEX_IMPORT = '[remap]\n\nimporter="texture"\ntype="CompressedTexture2D"\n\n[params]\n\ncompress/mode=2\nmipmaps/generate=true\n';

// ctx.base es la ruta res:// de la carpeta del mapa, sin barra final.
export function buildGodot(ctx) {
  const { doc, base, models, layers } = ctx, t = doc.terrain, env = doc.env, files = new Map(), warnings = [];
  files.set('terreno.gd', terrenoGd).set('datos_terreno.gd', datosGd).set('dispersion.gd', dispersionGd).set('mapa.gd', mapaGd).set('suelo.gdshader', sueloShader).set('pasto.gdshader', pastoShader);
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
  const addExt = (type, path) => { const id = String(ext.length + 1); ext.push(`[ext_resource type="${type}" path=${quote(path)} id="${id}"]`); return `ExtResource("${id}")`; };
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

  const [sx, sy, sz] = sunDirection(env), hl = Math.hypot(sx, sz) || 1e-6, X = [sz / hl, 0, -sx / hl], Y = [sy * X[2] - 0, sz * X[0] - sx * X[2], -sy * X[0]];
  sub.push(`[sub_resource type="ProceduralSkyMaterial" id="cielo_mat"]\nsky_top_color = ${color(env.skyColor)}\nsky_horizon_color = ${color(env.fogColor)}\nground_horizon_color = ${color(env.fogColor)}\nground_bottom_color = ${color(env.fogColor)}`,
    '[sub_resource type="Sky" id="cielo"]\nsky_material = SubResource("cielo_mat")',
    `[sub_resource type="Environment" id="ambiente"]\nbackground_mode = 2\nsky = SubResource("cielo")\nambient_light_source = 2\nambient_light_color = ${color(env.fogColor)}\nambient_light_energy = ${round(env.ambient / Math.PI)}\nfog_enabled = ${env.fog > 0}\nfog_light_color = ${color(env.fogColor)}\nfog_density = ${round(env.fog * 0.0001, 6)}\nfog_sky_affect = 0.0`);
  const studio = ctx.entorno, own = (k) => !!(studio && env.entorno[k]), skyOwn = own('cielo') || own('clima');
  if (studio) for (const [f, b] of studio) if (f.startsWith('godot/entorno/') && !/\/(demo\.tscn|fondo_demo\.gd|camara_libre\.gd)$/.test(f)) files.set(`raiz:${f.slice(6)}`, b);
  nodes.push(`[node name=${quote(nodeName(doc.name))} type="Node3D"]\nscript = ${sMapa}`);
  if (studio) {
    if (!own('agua')) files.set('raiz:entorno/entorno.tscn', withoutNode(files.get('raiz:entorno/entorno.tscn'), 'Agua'));
    if (!skyOwn) files.set('raiz:entorno/entorno.tscn', withoutNode(files.get('raiz:entorno/entorno.tscn'), 'Cielo'));
    nodes.push(`[node name="Entorno" parent="." instance=${addExt('PackedScene', 'res://entorno/entorno.tscn')}]\ntransform = Transform3D(1, 0, 0, 0, 1, 0, 0, 0, 1, 0, ${round(env.waterLevel)}, 0)${own('agua') ? `\nagua_tamano = Vector2(${round(t.size * 3)}, ${round(t.size * 3)})\nagua_profundidad = ${round(Math.max(5, env.waterLevel - min + 2))}` : ''}`);
  }
  if (!skyOwn) nodes.push('[node name="Ambiente" type="WorldEnvironment" parent="."]\nenvironment = SubResource("ambiente")',
    `[node name="Sol" type="DirectionalLight3D" parent="."]\ntransform = ${transform3D([...X, 0, ...Y, 0, sx, sy, sz, 0, 0, Math.min(t.size, 200), 0, 1])}\nlight_color = ${color(env.sunColor)}\nlight_energy = ${round(env.sunIntensity / Math.PI)}\nshadow_enabled = true\ndirectional_shadow_max_distance = 250.0`);
  nodes.push(
    `[node name="Terreno" type="Node3D" parent="."]\nscript = ${sTerr}\ndatos = ${data}\ntexturas = Array[Texture2D]([${tex.join(', ')}])\nescalas = PackedFloat32Array(${layers.map((l) => round(l.tile)).join(', ')})\npasto_por_metro = ${round(doc.grass.perMeter)}\npasto_altura = ${round(doc.grass.height)}\npasto_base = ${color(doc.grass.base)}\npasto_punta = ${color(doc.grass.tip)}`);
  if (env.water && !own('agua')) {
    sub.push(`[sub_resource type="StandardMaterial3D" id="agua_mat"]\ntransparency = 1\nalbedo_color = ${color(env.waterColor, round(env.waterOpacity))}\nmetallic = 0.2\nroughness = 0.08`, `[sub_resource type="PlaneMesh" id="agua"]\nmaterial = SubResource("agua_mat")\nsize = Vector2(${round(t.size * 10)}, ${round(t.size * 10)})`);
    nodes.push(`[node name="Agua" type="MeshInstance3D" parent="."]\ntransform = Transform3D(1, 0, 0, 0, 1, 0, 0, 0, 1, 0, ${round(env.waterLevel)}, 0)\ncast_shadow = 0\nmesh = SubResource("agua")`);
  }
  const placed = items.filter((i) => !(i.scatter && i.asset.kind === 'mesh' && !ctx.packs?.has(i.asset.id) && !(i.asset.refs?.godot && ctx.refOk(i.asset.refs.godot)))), scattered = new Map();
  for (const i of items) if (!placed.includes(i)) { if (!scattered.has(i.asset)) scattered.set(i.asset, []); scattered.get(i.asset).push(i); }
  if (placed.length) {
    nodes.push('[node name="Objetos" type="Node3D" parent="."]');
    const uniq = uniqueNamer();
    for (const i of placed) {
      const n = quote(uniq(nodeName(i.name))), tr = `transform = ${transform3D(i.m.elements)}`, k = i.asset.kind;
      if (k === 'marker') nodes.push(`[node name=${n} type="Marker3D" parent="Objetos" groups=["puntos_de_aparicion"]]\n${tr}`);
      else if (k === 'light') nodes.push(`[node name=${n} type="OmniLight3D" parent="Objetos"]\n${tr}\nlight_color = Color(1, 0.85, 0.63, 1)\nlight_energy = 3.0\nomni_range = 18.0`);
      else { const s = scene(i.asset); nodes.push(`[node name=${n} parent="Objetos"${i.asset.collision && !s.own ? ' groups=["tf_colision"]' : ''} instance=${s.ext}]\n${tr}`); }
    }
  }
  if (scattered.size) {
    const sDis = addExt('Script', `${base}/dispersion.gd`), uniq = uniqueNamer();
    nodes.push('[node name="Vegetacion" type="Node3D" parent="."]');
    for (const [a, list] of scattered) nodes.push(`[node name=${quote(uniq(nodeName(a.name)))} type="Node3D" parent="Vegetacion"]\nscript = ${sDis}\nescena = ${scene(a).ext}\ncolision = ${!!a.collision}\ntransformaciones = PackedFloat32Array(${list.flatMap(({ m: { elements: e } }) => [...row(e), e[12], e[13], e[14]].map((v) => round(v, 4))).join(', ')})`);
  }
  files.set('mapa.tscn', `[gd_scene load_steps=${ext.length + sub.length + 1} format=3]\n\n${ext.join('\n')}\n\n${sub.join('\n\n')}\n\n${nodes.join('\n\n')}\n`);
  return { files, warnings };
}

// Exportacion a Godot y Unity. Sin dependencias de Electron, para poder probarla con Node.
const fs = require('fs'), path = require('path');
const GLTFAST = ['com.unity.cloud.gltfast', '6.2.0'];
const hay = (...p) => fs.existsSync(path.join(...p));

/** 'godot', 'unity' o null, segun los archivos de la carpeta elegida. */
function detectar(c) {
  if (hay(c, 'project.godot')) return 'godot';
  if (hay(c, 'Assets') && hay(c, 'ProjectSettings')) return 'unity';
  return null;
}

/** Cambia el JSON interno de un GLB, y sus datos binarios si f lo hace. */
function editarGLB(buf, f) {
  if (buf.readUInt32LE(0) !== 0x46546c67) throw new Error('El modelo no es un GLB válido.');
  const n = buf.readUInt32LE(12), j = JSON.parse(buf.toString('utf8', 20, 20 + n)); f(j, buf.subarray(28 + n));
  let t = Buffer.from(JSON.stringify(j)); t = Buffer.concat([t, Buffer.alloc((4 - t.length % 4) % 4, 0x20)]);
  const cab = Buffer.alloc(20); cab.writeUInt32LE(0x46546c67, 0); cab.writeUInt32LE(2, 4); cab.writeUInt32LE(20 + t.length + buf.length - 20 - n, 8); cab.writeUInt32LE(t.length, 12); cab.writeUInt32LE(0x4e4f534a, 16);
  return Buffer.concat([cab, t, buf.subarray(20 + n)]);
}

// COLOR_0 de lineal (glTF) a sRGB. Lo acompaña plantillas/importar.gd, que se lo dice a Godot.
function coloresSRGB(j, bin) {
  const hechos = new Set();
  for (const m of j.meshes) for (const p of m.primitives) {
    const i = p.attributes.COLOR_0; if (i === undefined || hechos.has(i)) continue; hechos.add(i);
    const a = j.accessors[i], v = j.bufferViews[a.bufferView]; if (a.componentType !== 5123 || a.type !== 'VEC4') throw new Error('Formato de color inesperado en el modelo.');
    const o = (v.byteOffset || 0) + (a.byteOffset || 0), paso = v.byteStride || 8;
    for (let k = 0; k < a.count; k++) for (let c = 0; c < 3; c++) { const q = o + k * paso + c * 2, x = bin.readUInt16LE(q) / 65535; bin.writeUInt16LE(Math.round(65535 * (x <= .0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - .055)), q); }
  }
}

// Sin simplificacion automatica (sinLod) en los anime y los peces: Godot borraria las aletas y mancharia los colores al alejarse.
const importacion = (ruta, sinLod) => `[remap]

importer="scene"
importer_version=1
type="PackedScene"

[params]

import_script/path="res://${ruta}/importar.gd"
${sinLod ? 'meshes/generate_lods=false\n' : ''}`;

const nombre = id => id.split('_').map(p => p[0].toUpperCase() + p.slice(1)).join('');

// Voz del animal (plantillas/voz.gd): los archivos de siempre y, si tiene, los de los movimientos especiales.
function vozDe(V, id, comercial) {
  const f = V.animales[id]; if (!f) return null;
  const de = v => V.voces[v].filter(a => !comercial || !a.nc).map(a => a.f), otra = Object.values(f.mov).find(v => v !== f.voz), voces = de(f.voz);
  return voces.length ? { ...f, voces, accion: otra ? de(otra) : [], alActo: Object.keys(f.mov), conAccion: Object.keys(f.mov).filter(m => f.mov[m] !== f.voz) } : null;
}
const packed = l => `PackedStringArray(${l.map(x => `"${x}"`).join(', ')})`;
const recursosVoz = (z, ruta) => !z ? '' : `[ext_resource type="Script" path="res://${ruta}/voz.gd" id="voz"]\n` + [...z.voces, ...z.accion].map(f => `[ext_resource type="AudioStream" path="res://${ruta}/sonidos/${f}.ogg" id="${f}"]\n`).join('');
const nodoVoz = (z, x) => !z ? '' : `
[node name="Voz" type="AudioStreamPlayer3D" parent="."]
transform = Transform3D(1, 0, 0, 0, 1, 0, 0, 0, 1, ${x.centro.map(v => v.toFixed(3)).join(', ')})
unit_size = ${(z.alcance / 8).toFixed(1)}
max_distance = ${z.alcance.toFixed(1)}
script = ExtResource("voz")
voces = Array[AudioStream]([${z.voces.map(f => `ExtResource("${f}")`).join(', ')}])
voces_accion = Array[AudioStream]([${z.accion.map(f => `ExtResource("${f}")`).join(', ')}])
al_acto = ${packed(z.alActo)}
con_accion = ${packed(z.conAccion)}
tono = ${z.tono}
cada_minimo = ${z.cada[0].toFixed(1)}
cada_maximo = ${z.cada[1].toFixed(1)}
`;
const recursosCerebro = (q, ruta) => !q ? '' : `[ext_resource type="Script" path="res://${ruta}/cerebro.gd" id="cerebro"]\n`;
const ZONAS = [['A_mi_gusto', 40], ['Bosque', 60], ['Pradera', 70], ['Granja', 40], ['Pueblo', 50], ['Lago', 50], ['Rio', 40], ['Mar', 120], ['Sabana', 100], ['Selva', 60], ['Nieve', 80], ['Montana', 80], ['Pantano', 50]]; // en el orden de zona.gd
const TIPOS = ['tierra', 'salta', 'suelo', 'vuela', 'nada'], AGUAS = ['evita', 'vadea', 'flota', 'vive'], JUGADOR = ['huir', 'ignorar', 'defenderse'];
// Comportamiento (plantillas/cerebro.gd), con la ficha de la especie (modelos/conducta.json).
const nodoCerebro = (q, id) => !q ? '' : `
[node name="Cerebro" type="Node3D" parent="."]
script = ExtResource("cerebro")
especie = "${id}"
tipo = ${TIPOS.indexOf(q.tipo)}
con_jugador = ${JUGADOR.indexOf(q.jugador)}
miedo = ${q.miedo.toFixed(2)}
territorio = ${q.terreno.toFixed(1)}
agua = ${AGUAS.indexOf(q.agua)}
andar = ${q.velocidad[0]}
trotar = ${q.velocidad[1]}
correr = ${q.velocidad[2]}
pasos = Vector3(${q.paso.join(', ')})
radio = ${q.radio}
alto = ${q.alto}
largo = ${q.largo}
manada = ${q.manada}
crucero = ${(q.crucero || 8).toFixed(1)}
planea = ${!!q.planea}
fondo = ${!!q.fondo}
saltitos = ${!!q.saltitos}
nado = ${q.nado || 0}
calado = ${q.calado || 0}
sigue_a = ${packed(q.sigue)}
ratos_de_vuelo = Vector2(${(q.vuela || [0, 0]).join(', ')})
percha = ${q.percha || 0}
radio_suelo = ${q.radio_suelo || 0}
actividad = ${q.actividad}
bebe = "${q.bebe}"
duerme = "${q.duerme}"
ganas_de_andar = ${q.anda}
presas = ${packed(q.caza)}
teme = ${packed(q.teme)}
calma = {${Object.entries(q.calma).map(([c, v]) => `\n"${c}": Vector3(${v.join(', ')})`).join(',')}
}
una_vez = ${packed(q.una)}
vida_maxima = ${(q.vida || 0).toFixed(1)}
dano = ${(q.dano || 0).toFixed(1)}
`;
const pasos = (n, z, q) => n + (z ? 1 + z.voces.length + z.accion.length : 0) + (q ? 1 : 0);

// Escena con el animal ya en movimiento. Godot repite solo las animaciones cuyo nombre acaba en "-loop",
// y al importarlas les quita ese final.
const escena = (id, ruta, x, z, q) => `[gd_scene load_steps=${pasos(2, z, q)} format=3]

[ext_resource type="PackedScene" path="res://${ruta}/modelos/${id}.glb" id="1"]
${recursosVoz(z, ruta)}${recursosCerebro(q, ruta)}
[node name="${nombre(id)}" instance=ExtResource("1")]

[node name="AnimationPlayer" parent="." index="1"]
autoplay = "${x.clips.at(-1)}"
${nodoVoz(z, x)}${nodoCerebro(q, x.id)}`;

// Lo grande que es el animal en el juego decide desde donde se ve pequeno: a 12 veces su tamano mide unos 60 pixeles.
const lado = x => Math.max(...x.caja), distancia = x => Math.max(3, Math.round(lado(x) * 12));

// Escena que gasta poco de lejos: trae la version minima y carga el modelo completo al acercarse (plantillas/animal.gd).
const escenaLejos = (id, ruta, x, z, q) => `[gd_scene load_steps=${pasos(3, z, q)} format=3]

[ext_resource type="Script" path="res://${ruta}/animal.gd" id="1"]
[ext_resource type="PackedScene" path="res://${ruta}/modelos/lejos/${id}.glb" id="2"]
${recursosVoz(z, ruta)}${recursosCerebro(q, ruta)}
[node name="${nombre(id)}" type="Node3D"]
script = ExtResource("1")
modelo_completo = "res://${ruta}/modelos/${id}.glb"
movimiento = "${x.clips.at(-1)}"
distancia = ${distancia(x).toFixed(1)}
tamano = ${lado(x).toFixed(3)}

[node name="Lejos" parent="." instance=ExtResource("2")]
${nodoVoz(z, x)}${nodoCerebro(q, x.id)}`;

const { huella } = require('./huellas.js'), ANTIGUAS = new Set(require('./huellas.json')); // las de versiones anteriores

// Una escena que el usuario no ha tocado se puede poner al dia; una con cambios suyos, no.
function ponerEscena(f, hacer, actual, variantes) {
  const viejo = fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : null; if (viejo === null || ANTIGUAS.has(huella(viejo.replace(/\r\n/g, '\n'))) || variantes.some(v => hacer(...v) === viejo)) fs.writeFileSync(f, hacer(...actual));
}

// Las licencias CC-BY y CC-BY-NC obligan a nombrar al autor. Se listan todos los modelos que haya en la carpeta.
function creditos(cat, dm, destino, V, ds) {
  const hayModelo = x => ['', '_anime'].some(f => fs.existsSync(path.join(dm, x.id + f + '.glb'))), L = cat.filter(x => x.credito && hayModelo(x));
  const son = Object.values(V.voces).flat().filter(a => fs.existsSync(path.join(ds, a.f + '.ogg'))), deQuien = a => Object.entries(V.animales).filter(([, f]) => [f.voz, ...Object.values(f.mov)].some(v => V.voces[v].includes(a))).map(([i]) => cat.find(x => x.id === i)).filter(x => x && hayModelo(x)).map(x => x.nombre).join(', ');
  const voz = a => `${a.f}.ogg${deQuien(a) ? ` (${deQuien(a)})` : ''}\n    Grabación de ${a.autor}, ${a.licencia}\n    ${a.fuente}\n    Cambios: recortada, sin ruido de fondo y con el volumen ajustado.`, vn = son.filter(a => a.nc), vs = son.filter(a => !a.nc);
  if (!L.length && !son.length) return false;
  const linea = c => `"${c.titulo}", de ${c.autor} (${c.perfil})\n    ${c.fuente}\n    Licencia ${c.licencia}: https://creativecommons.org/licenses/${/NC/.test(c.licencia) ? 'by-nc' : 'by'}/4.0/`;
  const bloque = x => `${x.nombre} (${x.id}.glb)\n    ${linea(x.credito)}\n    ${x.credito.variante ? 'Cambios: forma, colores, escala y animaciones adaptadas por Aureus Fauna.' : 'Cambios: escala, orientación, nombres de las animaciones y optimización por Aureus Fauna.'}${(x.credito.ademas || []).map(c => `\n    También (${c.parte}): ${linea(c)}`).join('')}`;
  const nc = L.filter(x => /NC/.test(x.credito.licencia)), si = L.filter(x => !nc.includes(x));
  fs.writeFileSync(path.join(destino, 'CREDITOS.txt'), ['Aureus Fauna: créditos de los modelos\n\nIncluye estos créditos en tu juego.', nc.length && 'SIN USO COMERCIAL (CC-BY-NC): no los uses en un juego que se venda, lleve anuncios o gane dinero.\n\n' + nc.map(bloque).join('\n\n'), si.length && 'USO LIBRE CON CRÉDITO (CC-BY)\n\n' + si.map(bloque).join('\n\n'), vn.length && 'VOCES SIN USO COMERCIAL (CC-BY-NC)\n\n' + vn.map(voz).join('\n\n'), vs.length && 'VOCES DE USO LIBRE (CC-BY: con crédito; CC0 y dominio público: no hace falta)\n\n' + vs.map(voz).join('\n\n')].filter(Boolean).join('\n\n\n') + '\n');
  return true;
}

async function exportar({ modelos, motor, ids, carpeta, paquete = true, ligera = false, anime = false, lejos = true, sonido = true, conducta = true, comercial = false, avance = () => {} }) {
  if (!['godot', 'unity'].includes(motor)) throw new Error('Elige Godot o Unity.');
  if (!carpeta || !fs.existsSync(carpeta)) throw new Error('Elige primero la carpeta del proyecto.');
  const otro = detectar(carpeta);
  if (otro && otro !== motor) throw new Error(`Esa carpeta es un proyecto de ${otro === 'godot' ? 'Godot' : 'Unity'}. Cambia el motor o la carpeta.`);
  const cat = JSON.parse(fs.readFileSync(path.join(modelos, 'catalogo.json'), 'utf8')), lista = ids.map(i => cat.find(x => x.id === i));
  if (!lista.length || lista.includes(undefined)) throw new Error('No hay animales para exportar.');
  if (anime && lista.some(x => !x.anime)) throw new Error('Alguno de esos animales no tiene versión anime.');
  const sub = motor === 'godot' ? 'aureus_fauna' : otro ? 'Assets/AureusFauna' : 'AureusFauna', destino = path.join(carpeta, sub), dm = path.join(destino, motor === 'godot' ? 'modelos' : 'Modelos'), notas = [];
  fs.mkdirSync(dm, { recursive: true });
  if (motor === 'godot') fs.copyFileSync(path.join(__dirname, 'plantillas', 'importar.gd'), path.join(destino, 'importar.gd'));
  if (lejos) { fs.mkdirSync(path.join(dm, motor === 'godot' ? 'lejos' : 'Lejos'), { recursive: true }); if (motor === 'godot') fs.copyFileSync(path.join(__dirname, 'plantillas', 'animal.gd'), path.join(destino, 'animal.gd')); }
  const V = JSON.parse(fs.readFileSync(path.join(modelos, 'voces.json'), 'utf8')), Q = JSON.parse(fs.readFileSync(path.join(modelos, 'conducta.json'), 'utf8')), ds = path.join(destino, motor === 'godot' ? 'sonidos' : 'Sonidos'), conVoz = {};
  let k = 0;
  for (const x of lista) {
    const id = x.id + (anime ? '_anime' : ''), origen = anime ? path.join(modelos, 'anime', x.id + '.glb') : ligera && hay(modelos, 'ligeros', x.id + '.glb') ? path.join(modelos, 'ligeros', x.id + '.glb') : path.join(modelos, x.id + '.glb');
    const listo = async f => editarGLB(await fs.promises.readFile(f), (j, bin) => {
      if (motor === 'godot') { for (const a of j.animations) if (!x.una?.includes(a.name)) a.name += '-loop'; coloresSRGB(j, bin); }
      j.asset.generator = 'Aureus Fauna';
    }), b = await listo(origen);
    await fs.promises.writeFile(path.join(dm, id + '.glb'), b);
    const z = sonido ? vozDe(V, x.id, comercial) : null, q = conducta ? Q[x.id] : null, todas = [null, vozDe(V, x.id, false), vozDe(V, x.id, true)].flatMap(v => [[v, null], [v, Q[x.id]]]);
    if (z) { fs.mkdirSync(ds, { recursive: true }); conVoz[id] = z; for (const f of [...z.voces, ...z.accion]) if (!fs.existsSync(path.join(ds, f + '.ogg'))) await fs.promises.copyFile(path.join(modelos, 'voces', f + '.ogg'), path.join(ds, f + '.ogg')); }
    if (motor === 'godot') { const im = path.join(dm, id + '.glb.import'); if (!fs.existsSync(im)) await fs.promises.writeFile(im, importacion(sub, anime || (!x.eje && x.grupo !== 'Aves'))); ponerEscena(path.join(destino, id + '.tscn'), (v, w) => escena(id, sub, x, v, w), [z, q], todas); }
    if (lejos) {
      const f = path.join(dm, motor === 'godot' ? 'lejos' : 'Lejos', id + '.glb'); await fs.promises.writeFile(f, await listo(path.join(modelos, 'lejos', anime ? 'anime' : '', x.id + '.glb')));
      if (motor === 'godot') { if (!fs.existsSync(f + '.import')) await fs.promises.writeFile(f + '.import', importacion(sub, true)); ponerEscena(path.join(destino, id + '_lod.tscn'), (v, w) => escenaLejos(id, sub, x, v, w), [z, q], todas); }
    }
    avance({ hechos: ++k, total: lista.length });
  }
  const hablan = Object.keys(conVoz).length;
  if (conducta && motor === 'godot') {
    for (const f of ['cerebro.gd', 'zona.gd', 'demo.gd']) fs.copyFileSync(path.join(__dirname, 'plantillas', f), path.join(destino, f));
    fs.writeFileSync(path.join(destino, 'DEMO.tscn'), `[gd_scene load_steps=2 format=3]\n\n[ext_resource type="Script" path="res://${sub}/demo.gd" id="1"]\n\n[node name="Demo" type="Node3D"]\nscript = ExtResource("1")\n`);

    fs.writeFileSync(path.join(destino, 'DEMO_ZONAS.tscn'), fs.readFileSync(path.join(destino, 'DEMO.tscn'), 'utf8') + 'con_zonas = true\n');
  }
  if (conducta && motor === 'godot') {      // zonas que se llenan solas: una escena por bioma, lista para arrastrar
    fs.mkdirSync(path.join(destino, 'zonas'), { recursive: true });
    ZONAS.forEach(([n, t], i) => { const f = path.join(destino, 'zonas', n + '.tscn'); if (!fs.existsSync(f)) fs.writeFileSync(f, `[gd_scene load_steps=2 format=3]\n\n[ext_resource type="Script" path="res://${sub}/zona.gd" id="1"]\n\n[node name="${n}" type="Node3D"]\nscript = ExtResource("1")\nbioma = ${i}\ntamano = Vector3(${t}, ${n === 'Mar' ? 40 : 30}, ${t})\n`); });
  }
  if (hablan && motor === 'godot') fs.copyFileSync(path.join(__dirname, 'plantillas', 'voz.gd'), path.join(destino, 'voz.gd'));
  if (motor === 'unity') {
    if (conducta) {      // como las voces: una lista que lee el importador
      const dc = path.join(destino, 'Conducta'), f = path.join(dc, 'conducta.json'), antes = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')).animales : [], vec = p => ({ x: p[0], y: p[1], z: p[2] });
      const nuevos = lista.map(x => [x.id + (anime ? '_anime' : ''), x.id, Q[x.id]]).map(([id, especie, q]) => ({ id, especie, tipo: TIPOS.indexOf(q.tipo), agua: AGUAS.indexOf(q.agua), conJugador: JUGADOR.indexOf(q.jugador), miedo: q.miedo, territorio: q.terreno, andar: q.velocidad[0], trotar: q.velocidad[1], correr: q.velocidad[2], pasos: vec(q.paso), radio: q.radio, alto: q.alto, largo: q.largo, manada: q.manada, crucero: q.crucero || 8, nado: q.nado || 0, calado: q.calado || 0, ganasDeAndar: q.anda, planea: !!q.planea, fondo: !!q.fondo, saltitos: !!q.saltitos, ratosDeVuelo: { x: (q.vuela || [0, 0])[0], y: (q.vuela || [0, 0])[1] }, percha: q.percha || 0, actividad: q.actividad, radioSuelo: q.radio_suelo || 0, bebe: q.bebe, duerme: q.duerme, sigueA: q.sigue, presas: q.caza, teme: q.teme, unaVez: q.una, calma: Object.entries(q.calma).map(([movimiento, v]) => ({ movimiento, ganas: v[0], minimo: v[1], maximo: v[2] })) }));
      fs.mkdirSync(dc, { recursive: true }); fs.writeFileSync(f, JSON.stringify({ animales: [...antes.filter(a => !nuevos.some(b => b.id === a.id)), ...nuevos] }, null, 1));
    }
    if (hablan) {      // el importador lee esta lista; se juntan los de exportaciones anteriores
      const f = path.join(ds, 'voces.json'), antes = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')).animales : [], nuevos = Object.entries(conVoz).map(([id, z]) => ({ id, voces: z.voces, accion: z.accion, alActo: z.alActo, conAccion: z.conAccion, tono: z.tono, alcance: z.alcance, minimo: z.cada[0], maximo: z.cada[1] }));
      fs.writeFileSync(f, JSON.stringify({ animales: [...antes.filter(a => !conVoz[a.id]), ...nuevos] }, null, 1));
    }
    fs.mkdirSync(path.join(destino, 'Editor'), { recursive: true });
    fs.copyFileSync(path.join(__dirname, 'plantillas', 'AureusFaunaImportador.cs'), path.join(destino, 'Editor', 'AureusFaunaImportador.cs'));
    for (const f of [anime && 'AureusAnime.shader', lejos && !anime && 'AureusRealista.shader', (lejos || hablan || conducta) && 'AureusAnimal.cs', hablan && 'AureusVoz.cs', conducta && 'AureusCerebro.cs', conducta && 'AureusSusto.cs']) if (f) fs.copyFileSync(path.join(__dirname, 'plantillas', f), path.join(destino, f));
    const man = path.join(carpeta, 'Packages', 'manifest.json');
    if (otro && fs.existsSync(man)) {
      const m = JSON.parse(fs.readFileSync(man, 'utf8').replace(/^\uFEFF/, ''));
      if (!m.dependencies?.[GLTFAST[0]]) {
        if (paquete) { fs.copyFileSync(man, man + '.copia'); m.dependencies = { [GLTFAST[0]]: GLTFAST[1], ...m.dependencies }; fs.writeFileSync(man, JSON.stringify(m, null, 2) + '\n'); notas.push('gltfast'); }
        else notas.push('falta-gltfast');
      }
    } else notas.push('falta-gltfast');
  }
  const cr = creditos(cat, dm, destino, V, ds);
  return { destino, creditos: cr, lejos, conducta, voces: hablan, motor, cuantos: lista.length, proyecto: !!otro, notas };
}
module.exports = { exportar, detectar, editarGLB };

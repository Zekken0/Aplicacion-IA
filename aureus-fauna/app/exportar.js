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

const importacion = ruta => `[remap]

importer="scene"
importer_version=1
type="PackedScene"

[params]

import_script/path="res://${ruta}/importar.gd"
`;

const nombre = id => id.split('_').map(p => p[0].toUpperCase() + p.slice(1)).join('');

// Escena con el animal ya en movimiento. Godot repite solo las animaciones cuyo nombre acaba en "-loop",
// y al importarlas les quita ese final.
const escena = (id, ruta, clip) => `[gd_scene load_steps=2 format=3]

[ext_resource type="PackedScene" path="res://${ruta}/modelos/${id}.glb" id="1"]

[node name="${nombre(id)}" instance=ExtResource("1")]

[node name="AnimationPlayer" parent="." index="1"]
autoplay = "${clip}"
`;

async function exportar({ modelos, motor, ids, carpeta, paquete = true, avance = () => {} }) {
  if (!['godot', 'unity'].includes(motor)) throw new Error('Elige Godot o Unity.');
  if (!carpeta || !fs.existsSync(carpeta)) throw new Error('Elige primero la carpeta del proyecto.');
  const otro = detectar(carpeta);
  if (otro && otro !== motor) throw new Error(`Esa carpeta es un proyecto de ${otro === 'godot' ? 'Godot' : 'Unity'}. Cambia el motor o la carpeta.`);
  const cat = JSON.parse(fs.readFileSync(path.join(modelos, 'catalogo.json'), 'utf8')), lista = ids.map(i => cat.find(x => x.id === i));
  if (!lista.length || lista.includes(undefined)) throw new Error('No hay animales para exportar.');
  const sub = motor === 'godot' ? 'aureus_fauna' : otro ? 'Assets/AureusFauna' : 'AureusFauna', destino = path.join(carpeta, sub), dm = path.join(destino, motor === 'godot' ? 'modelos' : 'Modelos'), notas = [];
  fs.mkdirSync(dm, { recursive: true });
  if (motor === 'godot') fs.copyFileSync(path.join(__dirname, 'plantillas', 'importar.gd'), path.join(destino, 'importar.gd'));
  let k = 0;
  for (const x of lista) {
    const b = editarGLB(await fs.promises.readFile(path.join(modelos, x.id + '.glb')), (j, bin) => {
      if (motor === 'godot') { for (const a of j.animations) a.name += '-loop'; coloresSRGB(j, bin); }
      j.asset.generator = 'Aureus Fauna';
    });
    await fs.promises.writeFile(path.join(dm, x.id + '.glb'), b);
    if (motor === 'godot') { const im = path.join(dm, x.id + '.glb.import'); if (!fs.existsSync(im)) await fs.promises.writeFile(im, importacion(sub)); const f = path.join(destino, x.id + '.tscn'); if (!fs.existsSync(f)) await fs.promises.writeFile(f, escena(x.id, sub, x.clips.at(-1))); }
    avance({ hechos: ++k, total: lista.length });
  }
  if (motor === 'unity') {
    fs.mkdirSync(path.join(destino, 'Editor'), { recursive: true });
    fs.copyFileSync(path.join(__dirname, 'plantillas', 'AureusFaunaImportador.cs'), path.join(destino, 'Editor', 'AureusFaunaImportador.cs'));
    const man = path.join(carpeta, 'Packages', 'manifest.json');
    if (otro && fs.existsSync(man)) {
      const m = JSON.parse(fs.readFileSync(man, 'utf8').replace(/^\uFEFF/, ''));
      if (!m.dependencies?.[GLTFAST[0]]) {
        if (paquete) { fs.copyFileSync(man, man + '.copia'); m.dependencies = { [GLTFAST[0]]: GLTFAST[1], ...m.dependencies }; fs.writeFileSync(man, JSON.stringify(m, null, 2) + '\n'); notas.push('gltfast'); }
        else notas.push('falta-gltfast');
      }
    } else notas.push('falta-gltfast');
  }
  return { destino, motor, cuantos: lista.length, proyecto: !!otro, notas };
}
module.exports = { exportar, detectar, editarGLB };

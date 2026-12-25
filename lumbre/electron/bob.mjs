// Puente con Bob (https://github.com/Bndrwe/bob): modela en 3D a partir de un guion de texto.
import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

function correr(programa, args, { cwd, ms = 120000 } = {}) {
  return new Promise((si, no) => {
    execFile(programa, args, { cwd, timeout: ms, maxBuffer: 32 * 1024 * 1024, windowsHide: true }, (error, stdout, stderr) => {
      if (error?.killed) no(new Error('Bob tardó demasiado y se detuvo. Prueba con un modelo más simple.'));
      else if (error && typeof error.code !== 'number') no(new Error(`No se pudo abrir Bob: ${error.message}`));
      else si({ codigo: error?.code ?? 0, stdout, stderr });
    });
  });
}

export async function versionBob(programa) {
  const { stdout } = await correr(programa, ['--version'], { ms: 30000 });
  const v = /^bob\S* (\d+\.\d+\.\d+)/m.exec(stdout);
  if (!v) throw new Error('Ese archivo no parece ser Bob.');
  return v[1];
}

const guias = new Map();
/** La guía sale del propio programa, así siempre corresponde a la versión instalada. */
export async function guiaBob(programa) {
  if (!guias.has(programa)) {
    const partes = [];
    for (const tema of [[], ['materials'], ['sculta']]) partes.push((await correr(programa, ['spec', ...tema], { ms: 30000 })).stdout);
    guias.set(programa, partes.join('\n'));
  }
  return guias.get(programa);
}

/** Quita cámaras y luces: en el juego solo interesa el objeto. */
export function soloMallas(glb) {
  if (glb.length < 20 || glb.toString('latin1', 0, 4) !== 'glTF') throw new Error('Bob no devolvió un modelo válido.');
  const largo = glb.readUInt32LE(12);
  const j = JSON.parse(glb.toString('utf8', 20, 20 + largo));
  const sobra = (n) => n.camera !== undefined || n.extensions?.KHR_lights_punctual !== undefined;
  for (const s of j.scenes ?? []) s.nodes = (s.nodes ?? []).filter((i) => !sobra(j.nodes[i]));
  for (const n of j.nodes ?? []) { delete n.camera; if (n.extensions) delete n.extensions.KHR_lights_punctual; }
  delete j.cameras;
  if (j.extensions) delete j.extensions.KHR_lights_punctual;
  if (j.extensionsUsed) j.extensionsUsed = j.extensionsUsed.filter((e) => e !== 'KHR_lights_punctual');
  for (const o of [j, ...(j.nodes ?? [])]) for (const k of ['extensions', 'extensionsUsed']) if (o[k] && !Object.keys(o[k]).length) delete o[k];
  let texto = Buffer.from(JSON.stringify(j));
  texto = Buffer.concat([texto, Buffer.alloc((4 - (texto.length % 4)) % 4, 0x20)]);
  const cabecera = Buffer.from(glb.subarray(0, 20));
  cabecera.writeUInt32LE(20 + texto.length + glb.length - 20 - largo, 8);
  cabecera.writeUInt32LE(texto.length, 12);
  return Buffer.concat([cabecera, texto, glb.subarray(20 + largo)]);
}

/** Ejecuta un guion. Devuelve { error } si el guion está mal, o { glb, imagen, partes, avisos }. */
export async function forjar(programa, guion) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'lumbre-bob-'));
  try {
    await fs.writeFile(path.join(dir, 'pieza.pipe'), guion);
    // La vista previa usa la CPU para que salga igual en cualquier equipo.
    const { stdout, stderr } = await correr(programa, ['eval', '--json', '--cpu', '--scene', '--size', '640x640', '--spp', '32', '--render', 'pieza.png', '--out', 'pieza.glb', 'pieza.pipe'], { cwd: dir });
    let r;
    try { r = JSON.parse(stdout.trim().split(/\r?\n/).at(-1)); } catch { return { error: (stderr || stdout || 'Bob se cerró sin responder').slice(0, 1500) }; }
    if (!r.ok) return { error: r.error };
    if (!Object.keys(r.parts ?? {}).length) return { error: 'el guion no crea ninguna pieza con nombre' };
    return { glb: soloMallas(await fs.readFile(path.join(dir, 'pieza.glb'))), imagen: await fs.readFile(path.join(dir, 'pieza.png')), partes: r.parts, avisos: r.warnings ?? [] };
  } finally { await fs.rm(dir, { recursive: true, force: true }); }
}

/** Un guion escrito por la IA no puede leer archivos del equipo. */
export function leeArchivos(guion) {
  const sinComentarios = guion.replace(/#(?![0-9a-fA-F]{6}).*$/gm, '');
  return /\b(load|import)\b|\b\w*(tex|texture|hdri|image|file)\w*\s*=/i.test(sinComentarios);
}

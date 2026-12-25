import fs from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import wawoff2 from 'wawoff2';
import { completarEstilos } from '../core/plantillas.js';
import { FUENTES, Proyecto, esPropio } from '../core/schema.js';
import { CREDITOS, MOTORES, archivoFuente, adornosUsados, archivoSonido, conFoto, archivoIcono, fuentesUsadas, iconosUsados, recursosPropios, sonidosUsados, tieneModelo } from '../core/exportar.js';

const require = createRequire(import.meta.url);
export const ARCHIVO = 'lumbre.json';
const BIBLIOTECA = fileURLToPath(new URL('../sonidos', import.meta.url));
export function rutaSonido(sonido, proyecto) {
  if (!/^(propio\/)?[A-Za-z0-9_]{1,64}\.(ogg|wav)$/.test(sonido)) throw new Error('Sonido no válido.');
  if (!sonido.startsWith('propio/')) return path.join(BIBLIOTECA, sonido);
  if (!proyecto) throw new Error('Guarda el proyecto para usar sonidos propios.');
  return path.join(proyecto, 'sonidos', sonido.slice(7));
}

export function rutaRecurso(x, proyecto) {
  if (!esPropio(x)) throw new Error('Archivo no válido.');
  if (!proyecto) throw new Error('Guarda el proyecto para usar archivos propios.');
  return path.join(proyecto, 'recursos', x.slice(7));
}

async function escribir(destino, contenido) {
  await fs.mkdir(path.dirname(destino), { recursive: true });
  await fs.writeFile(destino, contenido);
}

export async function abrirProyecto(carpeta) {
  let datos;
  try { datos = JSON.parse(await fs.readFile(path.join(carpeta, ARCHIVO), 'utf8')); }
  catch (e) { throw new Error(e.code === 'ENOENT' ? `Esa carpeta no tiene un ${ARCHIVO}.` : `No se pudo leer ${ARCHIVO}: ${e.message}`); }
  const r = Proyecto.safeParse(datos);
  if (!r.success) throw new Error(`El proyecto tiene datos no válidos: ${r.error.issues[0].path.join('.')} (${r.error.issues[0].message})`);
  return completarEstilos(r.data);
}

/** Escribe en un temporal y renombra, para no dejar el proyecto a medias si algo falla. */
export async function guardarProyecto(carpeta, proyecto) {
  const datos = Proyecto.parse(proyecto);
  const destino = path.join(carpeta, ARCHIVO);
  await escribir(`${destino}.tmp`, JSON.stringify(datos, null, 2) + '\n');
  await fs.rename(`${destino}.tmp`, destino);
}

async function fuenteTTF(nombre) {
  const { paquete, peso, cursiva } = FUENTES[nombre];
  const raiz = path.dirname(require.resolve(`@fontsource/${paquete}/package.json`));
  return Buffer.from(await wawoff2.decompress(await fs.readFile(path.join(raiz, 'files', `${paquete}-latin-${peso}-${cursiva ? 'italic' : 'normal'}.woff2`))));
}

/** origen: carpeta del proyecto, para los sonidos propios.
 *  binarios: { iconos: { nombre: bytes }, modelos: { idObjeto: bytes }, objetos: { idObjeto: bytes }, adornos: { nombre: bytes } }, creados en la ventana. */
export async function exportarProyecto(carpeta, motor, proyecto, binarios, origen = null) {
  const p = Proyecto.parse(proyecto), m = MOTORES[motor];
  if (!m) throw new Error(`Motor desconocido: ${motor}`);
  const archivos = m.generar(p);
  const recurso = (ruta, contenido) => archivos.push({ ruta: `${m.recursos}/${ruta}`, contenido });
  for (const i of iconosUsados(p)) {
    if (!binarios.iconos[i]) throw new Error(`Falta el icono ${i}`);
    recurso(archivoIcono(i), Buffer.from(binarios.iconos[i]));
  }
  for (const o of p.objetos.filter(tieneModelo)) {
    if (!binarios.modelos[o.id]) throw new Error(`Falta el modelo de ${o.nombre}`);
    recurso(`modelos/${o.id}.glb`, Buffer.from(binarios.modelos[o.id]));
  }
  for (const o of p.objetos.filter(conFoto)) {
    if (!binarios.objetos?.[o.id]) throw new Error(`Falta la imagen de ${o.nombre}`);
    recurso(`objetos/${o.id}.png`, Buffer.from(binarios.objetos[o.id]));
  }
  for (const { nombre } of adornosUsados(p)) {
    if (!binarios.adornos?.[nombre]) throw new Error(`Falta el adorno ${nombre}`);
    recurso(`adornos/${nombre}.png`, Buffer.from(binarios.adornos[nombre]));
  }
  for (const { recurso: x, ruta } of recursosPropios(p)) recurso(ruta, await fs.readFile(rutaRecurso(x, origen)));
  for (const f of fuentesUsadas(p).filter((x) => !esPropio(x))) recurso(`fuentes/${archivoFuente(f)}`, await fuenteTTF(f));
  for (const x of sonidosUsados(p)) recurso(`sonidos/${archivoSonido(x)}`, await fs.readFile(rutaSonido(x, origen)));
  recurso('CREDITOS.txt', CREDITOS);
  for (const a of archivos) await escribir(path.join(carpeta, a.ruta), a.contenido);
  return archivos.map((a) => a.ruta);
}

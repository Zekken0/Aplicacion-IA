import { promises as fs } from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { CATEGORIAS } from '../sintesis/categorias.js';
import { GENEROS, NECESIDADES } from '../sintesis/generos.js';

const ORIGENES = ['sintesis', 'ia', 'importado', 'paquete', 'suno'];
const categoriaValida = (c) => CATEGORIAS.some((x) => x.id === c);
const texto = (v, max) => String(v ?? '').trim().slice(0, max);

/** «Paso en hierba 2» → «paso_en_hierba_2»: nombres seguros para cualquier motor. */
export function nombreArchivo(nombre) {
  const s = nombre.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 60) || 'sonido';
  return /^(con|prn|aux|nul|com\d|lpt\d)$/.test(s) ? s + '_' : s;
}

/** Guarda los WAV en `carpeta/audio` y sus datos en `carpeta/biblioteca.json`. */
export class Biblioteca {
  constructor(carpeta) {
    this.audio = path.join(carpeta, 'audio');
    this.indice = path.join(carpeta, 'biblioteca.json');
    this.sonidos = [];
    this.cola = Promise.resolve();
  }

  async abre() {
    await fs.mkdir(this.audio, { recursive: true });
    let crudo;
    try { crudo = await fs.readFile(this.indice, 'utf8'); } catch (e) {
      if (e.code === 'ENOENT') return this;
      throw e;
    }
    try { this.sonidos = JSON.parse(crudo).sonidos; if (!Array.isArray(this.sonidos)) throw new Error(); } catch {
      // Nunca se pisa un índice dañado: se aparta para poder recuperarlo.
      await fs.rename(this.indice, `${this.indice}.danado-${Date.now()}`);
      this.sonidos = [];
    }
    return this;
  }

  /** Los cambios van de uno en uno y el índice se reemplaza de golpe. */
  #cambia(fn) {
    const tarea = this.cola.then(async () => {
      const { sonidos, valor } = await fn(this.sonidos);
      const tmp = this.indice + '.tmp';
      await fs.writeFile(tmp, JSON.stringify({ version: 1, sonidos }, null, 1));
      await fs.rename(tmp, this.indice);
      this.sonidos = sonidos;
      return valor;
    });
    this.cola = tarea.catch(() => {});
    return tarea;
  }

  lista() { return this.sonidos; }
  busca(id) {
    const s = this.sonidos.find((x) => x.id === id);
    if (!s) throw new Error('Ese sonido ya no está en la biblioteca.');
    return s;
  }
  ruta(id) { return path.join(this.audio, this.busca(id).id + '.wav'); }

  /** Añade varios a la vez: [{ datos, wav }]. */
  agrega(entradas) {
    return this.#cambia(async (sonidos) => {
      const nuevos = [];
      for (const { datos, wav } of entradas) {
        if (!categoriaValida(datos.categoria)) throw new Error('Categoría desconocida.');
        if (!ORIGENES.includes(datos.origen)) throw new Error('Origen desconocido.');
        const buf = Buffer.from(wav);
        if (buf.toString('latin1', 0, 4) !== 'RIFF') throw new Error('El audio no es un WAV válido.');
        const s = {
          id: randomUUID(),
          nombre: texto(datos.nombre, 80) || 'Sin nombre',
          categoria: datos.categoria,
          origen: datos.origen,
          bucle: !!datos.bucle,
          duracion: Number(datos.duracion) || 0,
          picos: (Array.isArray(datos.picos) ? datos.picos : []).slice(0, 80).map((x) => Math.min(100, Math.max(0, Math.round(x) || 0))),
          favorito: false,
          creado: new Date().toISOString(),
        };
        if (datos.origen === 'sintesis') Object.assign(s, { receta: texto(datos.receta, 40), valores: datos.valores, semilla: datos.semilla });
        if (GENEROS.some((g) => g.id === datos.genero)) s.generos = [datos.genero];
        if (datos.origen === 'paquete') Object.assign(s, { paquete: texto(datos.paquete, 120), credito: texto(datos.credito, 200), original: s.nombre });
        if (Object.hasOwn(NECESIDADES, String(datos.necesidad))) s.necesidad = datos.necesidad;
        if (datos.origen === 'ia') s.descripcion = texto(datos.descripcion, 1000);
        await fs.writeFile(path.join(this.audio, s.id + '.wav'), buf);
        nuevos.push(s);
      }
      return { sonidos: [...nuevos, ...sonidos], valor: nuevos };
    });
  }

  edita(id, cambios) {
    return this.#cambia(async (sonidos) => {
      const s = { ...this.busca(id) };
      if ('nombre' in cambios) s.nombre = texto(cambios.nombre, 80) || s.nombre;
      if ('favorito' in cambios) s.favorito = !!cambios.favorito;
      if ('categoria' in cambios) {
        if (!categoriaValida(cambios.categoria)) throw new Error('Categoría desconocida.');
        s.categoria = cambios.categoria;
      }
      return { sonidos: sonidos.map((x) => (x.id === id ? s : x)), valor: s };
    });
  }

  async borra(ids) {
    const fuera = new Set(ids), rutas = this.sonidos.filter((s) => fuera.has(s.id)).map((s) => this.ruta(s.id));
    await this.#cambia(async (sonidos) => ({ sonidos: sonidos.filter((s) => !fuera.has(s.id)) }));
    await Promise.all(rutas.map((r) => fs.rm(r, { force: true })));
  }

  /** Copia a `destino/<categoría>/nombre_01.wav` sin pisar archivos que ya existan. */
  async exporta(ids, destino) {
    let n = 0;
    for (const id of ids) {
      const s = this.busca(id), dir = path.join(destino, s.categoria), base = nombreArchivo(s.nombre);
      await fs.mkdir(dir, { recursive: true });
      for (let i = 1; ; i++) {
        try {
          await fs.copyFile(this.ruta(id), path.join(dir, `${base}_${String(i).padStart(2, '0')}.wav`), fs.constants.COPYFILE_EXCL);
          n++;
          break;
        } catch (e) { if (e.code !== 'EEXIST') throw e; }
      }
    }
    return n;
  }
}

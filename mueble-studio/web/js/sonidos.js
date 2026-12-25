// Cómo suena cada cosa que se abre. Los audios están en web/audio (los mezcla tools/sonidos.py).

export const SUENAN = ['puerta', 'porton', 'verja', 'rastrillo', 'corredera', 'cajon', 'armario', 'nevera', 'electro', 'tapa', 'ventana', 'luz', 'fuego'];
const PROPIO = { nevera: 'nevera', cocina: 'electro', lavavajillas: 'electro', microondas: 'electro', lavadora: 'electro', secadora: 'electro', puertavalla: 'verja', porton: 'verja', barbacoa: 'verja', buzon: 'verja', buzonpie: 'verja', contenedor: 'verja', contenedorcarga: 'verja', cubobasura: 'electro', capsula: 'corredera', ducha: 'corredera' };
const CASTILLO = /^(cpuerta|ctorre|chomenaje|cpalacio|cmuralla|ccurva)$/;
/** Sonido de una pieza móvil. `type`: el objeto al que pertenece; vacío en las puertas y ventanas de la casa. */
export function sonido(mv, type = '') {
  if (PROPIO[type]) return PROPIO[type]; const gira = !!mv.e, techo = mv.d && Math.abs(mv.d[2]) > Math.max(Math.abs(mv.d[0]), Math.abs(mv.d[1]));
  if (CASTILLO.test(type)) return mv.paso ? techo ? 'rastrillo' : 'porton' : 'ventana';
  if (mv.paso) return !gira ? 'corredera' : Math.abs(mv.e[2]) > .5 ? 'puerta' : 'verja';
  if (!type || type === 'mventana') return gira ? 'ventana' : 'corredera';
  return !gira ? 'cajon' : Math.abs(mv.e[2]) > .5 ? 'armario' : 'tapa';
}
/** Apunta en cada pieza móvil cómo suena, si no lo dice ya. */
export const conSonido = (solids, type) => { for (const { mv } of solids) if (mv && !mv.s) mv.s = sonido(mv, type); return solids; };

const audio = new Map();
/** El archivo de un sonido, para los paquetes de juego. */
export const archivo = n => { if (!audio.has(n)) audio.set(n, fetch(`audio/${n}.ogg`).then(r => { if (!r.ok) throw new Error(`Falta el sonido ${n}`); return r.arrayBuffer(); }).catch(e => { audio.delete(n); throw e; })); return audio.get(n); };
/** Nombres de los audios que usa una lista de piezas. */
export const audios = L => [...new Set(L.map(q => q.sonido))].flatMap(s => [`${s}_abrir`, `${s}_cerrar`, ...(s === 'fuego' ? ['fuego_sigue'] : [])]);

/** Los toca en la app: como mucho cinco a la vez, y los iguales no se amontonan. */
export class Altavoz {
  constructor() { this.on = true; this.ctx = null; this.buf = new Map(); this.ultimo = new Map(); this.voces = 0; try { this.on = localStorage.getItem('fhs-sonido') !== 'no'; } catch { /* sin memoria */ } }
  cambia() { this.on = !this.on; try { localStorage.setItem('fhs-sonido', this.on ? 'si' : 'no'); } catch { /* sin memoria */ } return this.on; }
  async toca(s, abre) {
    if (!this.on || this.voces >= 5) return; const n = `${s}_${abre ? 'abrir' : 'cerrar'}`, now = performance.now(); if (now - (this.ultimo.get(n) ?? -1e9) < 90) return; this.ultimo.set(n, now); this.voces++;
    try {
      this.ctx ||= new AudioContext(); if (this.ctx.state === 'suspended') await this.ctx.resume(); if (!this.buf.has(n)) this.buf.set(n, await this.ctx.decodeAudioData((await archivo(n)).slice(0)));
      const q = this.ctx.createBufferSource(), v = this.ctx.createGain(); q.buffer = this.buf.get(n); q.playbackRate.value = .95 + Math.random() * .1; v.gain.value = .55; q.connect(v).connect(this.ctx.destination); q.onended = () => { this.voces--; }; q.start();
    } catch { this.voces--; }
  }
}

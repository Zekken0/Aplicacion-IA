// Piezas básicas de audio. Todo trabaja sobre Float32Array a 44,1 kHz.
export const SR = 44100;
export const muestras = (seg) => Math.max(1, Math.round(seg * SR));

/** Azar con semilla: la misma semilla produce siempre el mismo sonido. */
export class Azar {
  constructor(semilla) { this.s = semilla >>> 0; }
  n() {
    this.s = (this.s + 0x6d2b79f5) >>> 0;
    let t = this.s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  r(a, b) { return a + (b - a) * this.n(); }
  ent(a, b) { return Math.floor(this.r(a, b + 1)); }
  exp(a, b) { return a * Math.pow(b / a, this.n()); }
  de(lista) { return lista[Math.floor(this.n() * lista.length)]; }
}

export function ruido(seg, az, color = 'blanco') {
  const b = new Float32Array(muestras(seg));
  if (color === 'blanco') {
    for (let i = 0; i < b.length; i++) b[i] = az.n() * 2 - 1;
  } else if (color === 'rosa') {
    let a = 0, c = 0, d = 0;
    for (let i = 0; i < b.length; i++) {
      const w = az.n() * 2 - 1;
      a = 0.99765 * a + w * 0.099046;
      c = 0.963 * c + w * 0.2965164;
      d = 0.57 * d + w * 1.0526913;
      b[i] = (a + c + d + w * 0.1848) * 0.2;
    }
  } else { // marrón
    let x = 0;
    for (let i = 0; i < b.length; i++) {
      x = (x + (az.n() * 2 - 1) * 0.02) / 1.002;
      b[i] = x * 3.5;
    }
  }
  return b;
}

/** Filtro de segundo orden. `freq` puede ser un número o una función del tiempo. */
export function filtro(tipo, b, freq, q = 0.707, dB = 0) {
  const movil = typeof freq === 'function';
  const out = new Float32Array(b.length);
  let b0, b1, b2, a1, a2, x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  const calc = (f) => {
    const w = 2 * Math.PI * Math.min(Math.max(f, 10), SR * 0.45) / SR;
    const c = Math.cos(w), al = Math.sin(w) / (2 * q);
    let a0;
    if (tipo === 'lp') { b1 = 1 - c; b0 = b2 = b1 / 2; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
    else if (tipo === 'hp') { b1 = -(1 + c); b0 = b2 = (1 + c) / 2; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
    else if (tipo === 'bp') { b0 = al; b1 = 0; b2 = -al; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
    else if (tipo === 'agudos') {
      const A = Math.pow(10, dB / 40), s = 2 * Math.sqrt(A) * al;
      b0 = A * (A + 1 + (A - 1) * c + s); b1 = -2 * A * (A - 1 + (A + 1) * c); b2 = A * (A + 1 + (A - 1) * c - s);
      a0 = A + 1 - (A - 1) * c + s; a1 = 2 * (A - 1 - (A + 1) * c); a2 = A + 1 - (A - 1) * c - s;
    } else throw new Error('Filtro desconocido: ' + tipo);
    b0 /= a0; b1 /= a0; b2 /= a0; a1 /= a0; a2 /= a0;
  };
  if (!movil) calc(freq);
  for (let i = 0; i < b.length; i++) {
    if (movil && i % 32 === 0) calc(freq(i / SR));
    const x = b[i];
    const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = x; y2 = y1; y1 = y;
    out[i] = y;
  }
  return out;
}

export function forma(b, fn) {
  for (let i = 0; i < b.length; i++) b[i] *= fn(i / SR);
  return b;
}
/** Envolvente de golpe: ataque lineal y caída exponencial. */
export const golpe = (ataque, caida) => (t) => (t < ataque ? t / ataque : Math.exp(-(t - ataque) / caida));
/** Envolvente de campana entre 0 y `dur`, con el máximo en `centro` (0..1). */
export const campana = (dur, centro = 0.5, k = 2) => (t) => {
  const x = t / dur;
  if (x <= 0 || x >= 1) return 0;
  return Math.pow(Math.sin(Math.PI * Math.pow(x, Math.log(0.5) / Math.log(centro))), k);
};

export function pico(canales) {
  let m = 0;
  for (const b of [].concat(canales)) for (let i = 0; i < b.length; i++) m = Math.max(m, Math.abs(b[i]));
  return m;
}
export function norm(b, nivel = 1) {
  const m = pico(b);
  if (m > 1e-9) for (let i = 0; i < b.length; i++) b[i] *= nivel / m;
  return b;
}
export function normRms(b, nivel = 0.1) {
  let s = 0;
  for (let i = 0; i < b.length; i++) s += b[i] * b[i];
  const r = Math.sqrt(s / b.length);
  if (r > 1e-9) for (let i = 0; i < b.length; i++) b[i] *= nivel / r;
  return b;
}
export function satura(b, k) {
  for (let i = 0; i < b.length; i++) b[i] = Math.tanh(b[i] * k);
  return b;
}

/** Resonancias de un objeto golpeado: [frecuencia, amplitud, caída en segundos]. */
export function modos(seg, lista) {
  const b = new Float32Array(muestras(seg));
  for (const [f, a, tau] of lista) {
    if (f > SR * 0.45) continue;
    const w = 2 * Math.PI * f / SR, k = Math.exp(-1 / (tau * SR));
    let e = a;
    for (let i = 0; i < b.length && e > 1e-5; i++) { b[i] += Math.sin(w * i) * e; e *= k; }
  }
  return b;
}

/** Tono de frecuencia variable. `arm` son las amplitudes de cada armónico. */
export function tono(seg, fFn, ampFn, arm = [1]) {
  const b = new Float32Array(muestras(seg));
  let fase = 0;
  for (let i = 0; i < b.length; i++) {
    const t = i / SR, f = fFn(t);
    fase += 2 * Math.PI * f / SR;
    let s = 0;
    for (let h = 0; h < arm.length; h++) if (f * (h + 1) < SR * 0.45) s += arm[h] * Math.sin(fase * (h + 1));
    b[i] = s * ampFn(t);
  }
  return b;
}

/** Burbuja: un tono corto que sube. Muchas juntas suenan a agua. */
export function burbuja(f, caida, sube = 1.5) {
  return tono(caida * 6, (t) => f * (1 + sube * t / (caida * 6)), golpe(0.0015, caida));
}

/** Suma `src` en `dst` desde el segundo `t`. */
export function suma(dst, src, t = 0, g = 1) {
  const o = Math.round(t * SR);
  const fin = Math.min(src.length, dst.length - o);
  for (let i = Math.max(0, -o); i < fin; i++) dst[o + i] += src[i] * g;
  return dst;
}

/** Lluvia de granos: chasquidos de ruido filtrado repartidos en el tiempo. */
export function granos(seg, az, { n, f: [f0, f1], dur: [d0, d1], q = 2, reparto = (x) => x, amp = () => 1 }) {
  const b = new Float32Array(muestras(seg));
  for (let k = 0; k < n; k++) {
    const x = reparto(az.n());
    const d = az.exp(d0, d1);
    const g = filtro('bp', ruido(d * 4, az), az.exp(f0, f1), q);
    forma(g, golpe(0.0004, d));
    suma(b, g, x * seg, amp(x) * az.r(0.25, 1));
  }
  return b;
}

/** Curva lenta y suave entre 0 y 1, para ráfagas y oleajes. */
export function deriva(az, ritmo) {
  const puntos = [];
  return (t) => {
    const x = t * ritmo, i = Math.floor(x);
    while (puntos.length <= i + 1) puntos.push(az.n());
    const s = (1 - Math.cos((x - i) * Math.PI)) / 2;
    return puntos[i] * (1 - s) + puntos[i + 1] * s;
  };
}

export function remuestrea(b, razon) {
  if (razon === 1) return b;
  const out = new Float32Array(Math.max(1, Math.floor(b.length / razon)));
  for (let i = 0; i < out.length; i++) {
    const x = i * razon, j = Math.floor(x);
    out[i] = (b[j] || 0) + ((b[j + 1] || 0) - (b[j] || 0)) * (x - j);
  }
  return out;
}

/** Reverberación sencilla (peines + pasatodos). No alarga el búfer. */
export function reverb(b, mezcla, canal = 0) {
  if (mezcla <= 0) return b;
  const hum = new Float32Array(b.length);
  for (const d0 of [1557, 1617, 1491, 1422, 1277, 1356]) {
    const d = d0 + canal * 23, linea = new Float32Array(d);
    let lp = 0;
    for (let i = 0, p = 0; i < b.length; i++, p = (p + 1) % d) {
      const y = linea[p];
      lp = y * 0.7 + lp * 0.3;
      linea[p] = b[i] + lp * 0.86;
      hum[i] += y / 6;
    }
  }
  for (const d0 of [225, 556]) {
    const d = d0 + canal * 23, linea = new Float32Array(d);
    for (let i = 0, p = 0; i < b.length; i++, p = (p + 1) % d) {
      const y = linea[p], x = hum[i];
      linea[p] = x + y * 0.5;
      hum[i] = y - x * 0.5;
    }
  }
  const out = new Float32Array(b.length);
  for (let i = 0; i < b.length; i++) out[i] = b[i] * (1 - mezcla * 0.5) + hum[i] * mezcla * 1.4;
  return out;
}

/** Mezcla de uno o dos canales. */
export class Mezcla {
  constructor(seg, canales) {
    this.seg = seg;
    this.ch = Array.from({ length: canales }, () => new Float32Array(muestras(seg)));
  }
  /** Coloca un sonido en el tiempo; pan va de -1 (izquierda) a 1 (derecha). */
  pon(b, t = 0, g = 1, pan = 0) {
    if (this.ch.length === 1) suma(this.ch[0], b, t, g);
    else {
      const a = (pan + 1) * Math.PI / 4;
      suma(this.ch[0], b, t, g * Math.cos(a) * Math.SQRT2);
      suma(this.ch[1], b, t, g * Math.sin(a) * Math.SQRT2);
    }
    return this;
  }
  /** Fondo continuo, generado aparte para cada canal para que suene ancho. */
  fondo(fn, g = 1) {
    this.ch.forEach((c) => suma(c, fn(this.seg), 0, g));
    return this;
  }
}

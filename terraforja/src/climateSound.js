// Los sonidos del clima de Entorno Studio, con las mismas reglas que clima/sonido.gd.
const LOOPS = ['lluvia_suave', 'lluvia_fuerte', 'viento', 'granizo', 'arena', 'fuego', 'grillos', 'pajaros', 'estruendo'], NEAR = ['trueno_cerca_1', 'trueno_cerca_2'], FAR = ['trueno_lejos_1', 'trueno_lejos_2', 'trueno_lejos_3'];
const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); }, pick = (l) => l[Math.floor(Math.random() * l.length)];
export function climateGoals(c, gust = 1) {
  const strong = smooth(0.3, 0.9, c.sonido_lluvia), blow = Math.min(1.25, Math.max(0, 0.35 + 0.5 * gust)), all = c.sonido_volumen * c.intensidad;
  const g = { lluvia_suave: Math.min(1, c.sonido_lluvia * 1.8) * Math.sqrt(1 - strong), lluvia_fuerte: c.sonido_lluvia * Math.sqrt(strong), viento: c.sonido_viento * blow, granizo: c.sonido_granizo, arena: c.sonido_arena * blow, fuego: c.sonido_fuego, grillos: c.sonido_grillos, pajaros: c.sonido_pajaros, estruendo: c.sonido_estruendo };
  for (const k of LOOPS) g[k] = (g[k] || 0) * all; return g;
}
export class ClimateSound {
  constructor() { this.on = true; this.wait = 0; this.inside = 0; }
  async load() {
    this.ctx = new AudioContext(); const limit = new DynamicsCompressorNode(this.ctx, { threshold: -4, ratio: 20, attack: 0.003, release: 0.2, knee: 0 }); limit.connect(this.ctx.destination);
    this.filter = new BiquadFilterNode(this.ctx, { type: 'lowpass', frequency: 15000 }); this.filter.connect(limit); this.voices = {}; this.buffers = {};
    const get = async (f) => { this.buffers[f] = await this.ctx.decodeAudioData(await (await fetch(`entorno/clima/${f}.ogg`)).arrayBuffer()); }; await Promise.all([...LOOPS, ...NEAR, ...FAR].map(get)); this.ready = true;
  }
  // `clima`: valores que se ven ahora, o null. `play`: si toca oírlo.
  update(dt, clima, gust, inside, play) {
    this.wait -= dt; if (this.wait > 0) return; this.wait = 0.1; this.clima = clima; this.inside = inside; const goals = clima && this.on && play ? climateGoals(clima, gust) : null, any = goals && (LOOPS.some((k) => goals[k] > 0.001) || (clima.rayos_activos && clima.sonido_truenos > 0));
    if (!any) { if (this.ctx?.state === 'running' && !this.closing) { this.fade(0); this.closing = setTimeout(() => { this.closing = null; this.ctx.suspend(); }, 700); } return; }
    if (!this.ctx) { this.load().catch((e) => { console.error(e); this.on = false; }); return; }
    if (this.closing) { clearTimeout(this.closing); this.closing = null; } if (this.ctx.state === 'suspended') this.ctx.resume(); if (!this.ready || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime; for (const k of LOOPS) {
      let v = this.voices[k]; const g = goals[k] * (1 - 0.6 * inside); if (g <= 0.001) { if (v) { v.gain.gain.setTargetAtTime(0, t, 0.15); if (v.gain.gain.value < 0.002) { v.src.stop(); delete this.voices[k]; } } continue; }
      if (!v) { const buffer = this.buffers[k], src = new AudioBufferSourceNode(this.ctx, { buffer, loop: true }), gain = new GainNode(this.ctx, { gain: 0 }); src.connect(gain).connect(this.filter); src.start(0, Math.random() * buffer.duration); v = this.voices[k] = { src, gain }; }
      v.gain.gain.setTargetAtTime(g, t, 0.15); if (k === 'viento') v.src.playbackRate.setTargetAtTime(Math.min(1.4, Math.max(0.6, 0.72 + clima.viento_fuerza * 0.008 + 0.14 * gust)), t, 0.1);
    }
    this.filter.frequency.setTargetAtTime(15000 * 0.04 ** inside, t, 0.2);
  }
  fade(v) { for (const x of Object.values(this.voices || {})) x.gain.gain.setTargetAtTime(v, this.ctx.currentTime, 0.15); }
  // El trueno llega después del rayo: cuanto más lejos, más tarde y más flojo.
  thunder() {
    const c = this.clima; if (!this.ready || !this.on || !c || this.ctx.state !== 'running') return; const v = c.sonido_truenos * c.sonido_volumen * c.intensidad * (1 - 0.4 * this.inside); if (v <= 0) return;
    const far = Math.random(), src = new AudioBufferSourceNode(this.ctx, { buffer: this.buffers[pick(far < 0.4 ? NEAR : FAR)], playbackRate: 0.92 + Math.random() * 0.14 }); src.connect(new GainNode(this.ctx, { gain: v * (1.25 - 0.7 * far) })).connect(this.filter); src.start(this.ctx.currentTime + 0.15 + 4 * far); this.struck = (this.struck || 0) + 1;
  }
}

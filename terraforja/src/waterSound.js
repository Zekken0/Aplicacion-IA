// Los sonidos del agua de Entorno Studio, con las mismas reglas que sonido_agua.gd.
const LOOPS = ['olas', 'chapoteo', 'orilla', 'corriente', 'burbujas', 'magia', 'bajo_agua'], HITS = { rompe: 3, chapuzon: 3, gota: 3, rana: 3 };
const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); }, pick = (l) => l[Math.floor(Math.random() * l.length)];

export class WaterSound {
  constructor() { this.wait = { rana: 2, rompe: 1, gota: 0 }; }
  async start() {
    if (this.ctx) { await this.ctx.resume(); return; }
    this.ctx = new AudioContext(); this.filter = new BiquadFilterNode(this.ctx, { type: 'lowpass', frequency: 15000 }); this.filter.connect(this.ctx.destination); this.loops = {}; this.hits = {};
    const load = async (f) => this.ctx.decodeAudioData(await (await fetch(`entorno/sonidos/${f}.ogg`)).arrayBuffer());
    await Promise.all([...LOOPS.map(async (n) => { const buffer = await load(n), gain = new GainNode(this.ctx, { gain: 0 }), src = new AudioBufferSourceNode(this.ctx, { buffer, loop: true }); src.connect(gain).connect(n === 'bajo_agua' ? this.ctx.destination : this.filter); src.start(0, Math.random() * buffer.duration); this.loops[n] = { gain, src }; }), ...Object.entries(HITS).map(async ([n, k]) => { this.hits[n] = await Promise.all(Array.from({ length: k }, (_, i) => load(`${n}_${i + 1}`))); })]);
  }
  stop() { this.ctx?.suspend(); }
  play(kind, volume, rate) { if (!this.hits?.[kind] || volume < 0.004) return; const s = new AudioBufferSourceNode(this.ctx, { buffer: pick(this.hits[kind]), playbackRate: rate }); s.connect(new GainNode(this.ctx, { gain: Math.min(1, volume) })).connect(this.filter); s.start(); }
  // `water` y `shore`: metros hasta el agua y hasta la orilla.
  update(dt, v, { water, shore, inside }) {
    if (!this.loops?.olas || this.ctx.state !== 'running') return;
    const near = inside ? 1 : 1 - smooth(9, 45, water), beach = 1 - smooth(3, 40, shore), power = Math.min(1, v.wave_height / 1.2), out = inside ? 0.25 : 1, t = this.ctx.currentTime;
    const goal = { olas: v.olas * near * (0.45 + 0.55 * power) * out, chapoteo: v.chapoteo * near * out, orilla: v.orilla * beach * (0.5 + 0.5 * power) * out, corriente: v.corriente * near, burbujas: v.burbujas * near, magia: v.magia * near, bajo_agua: inside ? v.bajo_agua : 0 };
    for (const n of LOOPS) { const l = this.loops[n]; if (!l) continue; l.gain.gain.setTargetAtTime(goal[n] * v.volumen, t, 0.25); l.src.playbackRate.value = v.tono; }
    this.filter.frequency.setTargetAtTime(inside ? 700 : 15000, t, 0.12);
    if (inside || near <= 0) return;
    this.wait.rana -= dt; this.wait.rompe -= dt;
    if (v.ranas > 0 && this.wait.rana <= 0) { this.wait.rana = (0.5 + Math.random() * 4.5) / (0.4 + v.ranas); this.play('rana', v.ranas * (0.35 + Math.random() * 0.55) * v.volumen * near, 0.88 + Math.random() * 0.24); }
    if (v.wave_height > 0.04 && beach > 0 && this.wait.rompe <= 0) { this.wait.rompe = 2.6 + Math.random() * 2; this.play('rompe', v.orilla * Math.min(1, 0.25 + v.wave_height * 0.6) * v.volumen * beach, 0.92 + Math.random() * 0.18); }
  }
  hit(v, force) {
    const k = Math.min(1, force / 0.5);
    if (force >= 0.1) this.play('chapuzon', v.golpes * (0.35 + 0.65 * k) * v.volumen, (1.3 - 0.45 * k) * v.tono); else this.play('gota', v.golpes * (0.06 + force * 4) * v.volumen, (0.85 + Math.random() * 0.35) * v.tono);
  }
}

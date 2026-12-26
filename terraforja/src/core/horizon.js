// Montañas lejanas alrededor del mapa. No se esculpen ni se pisan: solo dan fondo.
export const HORIZON_MODELS = {
  montana_nevada: { name: 'Muralla nevada', width: 1600, half: 400 }, montana_cascadas: { name: 'Muralla con cascadas', width: 1600, half: 400 },
  fiordo: { name: 'Fiordo', width: 2400, half: 1200 }, lago_entre_colinas: { name: 'Colinas con lago', width: 1600, half: 800 },
};
export const HORIZON_DEFAULT = { modelos: ['montana_nevada'], rodear: true, lados: { n: true, s: false, e: false, o: false }, distancia: 700, escala: 1, altura: 0 };
const ANGLE = { n: Math.PI, s: 0, e: Math.PI / 2, o: -Math.PI / 2 };

// Devuelve [{ model, p, yaw, s }]. Las murallas miran siempre hacia el mapa.
export function horizonPlaces(cfg, size) {
  const out = [], list = cfg.modelos.filter((m) => HORIZON_MODELS[m]), s = cfg.escala;
  if (!list.length) return out;
  const put = (a, R, side, k) => { const model = list[k % list.length]; out.push({ model, p: [Math.sin(a) * R + Math.cos(a) * side, cfg.altura, Math.cos(a) * R - Math.sin(a) * side], yaw: a + Math.PI, s }); };
  const width = Math.max(...list.map((m) => HORIZON_MODELS[m].width)) * s, half = Math.max(...list.map((m) => HORIZON_MODELS[m].half)) * s;
  if (cfg.rodear) {
    // En las esquinas el mapa llega a 0,71 lados del centro.
    const R = size * 0.71 + cfg.distancia + half, n = Math.max(5, Math.ceil((2 * Math.PI * R) / (width * 0.82)));
    for (let i = 0; i < n; i++) put((i / n) * Math.PI * 2, R, 0, i);
    return out;
  }
  let k = 0;
  for (const l of Object.keys(ANGLE)) {
    if (!cfg.lados[l]) continue;
    const R = size / 2 + cfg.distancia + half, n = Math.max(1, Math.ceil(size / (width * 0.82)));
    for (let i = 0; i < n; i++) put(ANGLE[l], R, (i - (n - 1) / 2) * width * 0.82, k++);
  }
  return out;
}

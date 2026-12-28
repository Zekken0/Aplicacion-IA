// Environment Settings: pestañas, efectos y valores. `m` marca los campos que guarda cada momento del día.
const n = (k, name, v, a, b, x = {}) => ({ k, n: name, t: 'n', v, a, b, ...x }), c = (k, name, v, x = {}) => ({ k, n: name, t: 'c', v, ...x }), s = (k, name, v, o) => ({ k, n: name, t: 's', v, o }), b = (k, name, v) => ({ k, n: name, t: 'b', v });
const WHERE = { todo: 'Terreno y objetos', suelo: 'Solo el terreno', objetos: 'Solo los objetos' };
export const PARTICLES = { polvo: 'Polvo', polen: 'Polen', luciernagas: 'Luciérnagas', hojas: 'Hojas', ceniza: 'Ceniza' };

export const TABS = [
  { id: 'lighting', name: 'Lighting', note: 'Sol, luz ambiental, sombras e iluminación global.', effects: [
    { id: 'directional', name: 'Directional Light', note: 'La luz del sol. Se guarda en el momento del día activo.', on: true, fields: [n('fuerza', 'Fuerza', 1, 0, 3, { m: 'sunIntensity' }), n('altura', 'Altura del sol', 45, -5, 90, { m: 'sunElevation', s: 1, u: 'grados' }), n('direccion', 'Dirección', 135, 0, 360, { m: 'sunAzimuth', s: 1, u: 'grados' }), c('color', 'Color', '#fff3dd', { m: 'sunColor' })] },
    { id: 'ambient', name: 'Ambient Light', note: 'La luz que llega del cielo y rellena las sombras.', on: true, fields: [n('fuerza', 'Fuerza', 1, 0, 3, { m: 'ambient' }), c('color', 'Tinte de la luz', '#ffffff'), c('suelo', 'Luz que sube del suelo', '#8a8272')] },
    { id: 'gi', name: 'Global Illumination', note: 'La luz rebota entre superficies y los rincones se oscurecen.', fields: [n('rebote', 'Luz rebotada', 0.6, 0, 2), n('oclusion', 'Sombra en los rincones', 1, 0, 2), n('radio', 'Alcance', 2.5, 0.3, 10, { s: 0.1, u: 'm' })] },
    { id: 'shadows', name: 'Dynamic Shadows', note: 'Sombras que se mueven con el sol. Con calidad Baja no se dibujan en el editor.', on: true, fields: [n('fuerza', 'Oscuridad', 1, 0, 1), n('suavidad', 'Suavidad del borde', 1, 0, 6, { s: 0.1 }), n('distancia', 'Distancia', 1, 0.3, 3, { s: 0.05 })] },
  ] },
  { id: 'atmosphere', name: 'Atmosphere', note: 'Cielo, niebla y profundidad ambiental.', effects: [
    { id: 'sky', name: 'Dynamic Sky', note: 'El cielo de Entorno Studio. Apagado queda un degradado liso.', on: true, fields: [n('brillo', 'Brillo', 1, 0, 3), n('saturacion', 'Saturación', 1, 0, 2), c('tinte', 'Tinte', '#ffffff')] },
    { id: 'fog', name: 'Fog', note: 'Niebla que tapa lo lejano. Se guarda en el momento del día activo.', on: true, fields: [n('cantidad', 'Cantidad', 5, 0, 200, { m: 'fog', s: 1, q: 2 }), c('color', 'Color', '#c6d8e2', { m: 'fogColor' })] },
    { id: 'volfog', name: 'Volumetric Fog', note: 'Bruma con volumen que se queda en las zonas bajas y deja ver rayos de sol.', fields: [n('densidad', 'Densidad', 0.35, 0, 2), n('altura', 'Altura', 6, -50, 200, { s: 1, u: 'm' }), n('caida', 'Grosor', 12, 1, 120, { s: 1, u: 'm' }), n('variacion', 'Jirones', 0.5, 0, 1), n('rayos', 'Rayos de sol', 0.6, 0, 2), c('color', 'Color', '#dfe8ee')] },
    { id: 'aerial', name: 'Aerial Perspective', note: 'Lo lejano se vuelve más azul y claro, y da sensación de distancia.', fields: [n('fuerza', 'Fuerza', 0.6, 0, 1), n('distancia', 'Distancia', 700, 50, 5000, { s: 10, q: 2, u: 'm' }), c('color', 'Color', '#9db8d8')] },
    { id: 'clouds', name: 'Clouds', note: 'Capa de nubes que se mueve con el viento y da sombra en el suelo.', fields: [n('cantidad', 'Cantidad', 0.5, 0, 1), n('tamano', 'Tamaño', 1, 0.3, 4, { s: 0.05 }), n('altura', 'Altura', 500, 150, 2500, { s: 10, u: 'm' }), n('opacidad', 'Opacidad', 0.85, 0, 1), n('velocidad', 'Velocidad', 1, 0, 8, { s: 0.1 }), n('sombra', 'Sombra en el suelo', 0.4, 0, 1), c('color', 'Color', '#ffffff')] },
  ] },
  { id: 'post', name: 'Post Processing', note: 'Efectos aplicados a la imagen final.', effects: [
    { id: 'bloom', name: 'Bloom', note: 'Resplandor alrededor de lo muy brillante.', fields: [n('intensidad', 'Intensidad', 0.5, 0, 2), n('umbral', 'Desde qué brillo', 0.75, 0, 2), n('radio', 'Extensión', 0.6, 0, 1)] },
    { id: 'grading', name: 'Color Grading', note: 'El tono general de la imagen.', fields: [n('contraste', 'Contraste', 1.08, 0.5, 2), n('saturacion', 'Saturación', 1.1, 0, 2), n('brillo', 'Brillo', 1, 0.3, 2), n('temperatura', 'Frío o cálido', 0, -1, 1), n('matiz', 'Verde o magenta', 0, -1, 1)] },
    { id: 'dof', name: 'Depth of Field', note: 'Desenfoca lo que queda lejos del punto enfocado.', fields: [b('auto', 'Enfocar lo que haya en el centro', 1), n('enfoque', 'Distancia de enfoque', 25, 1, 500, { s: 0.5, q: 2.5, u: 'm' }), n('rango', 'Zona nítida', 20, 1, 300, { s: 1, q: 2, u: 'm' }), n('desenfoque', 'Desenfoque', 1, 0, 3)] },
    { id: 'motion', name: 'Motion Blur', note: 'Estela al mover la cámara.', fields: [n('fuerza', 'Fuerza', 0.5, 0, 2)] },
    { id: 'vignette', name: 'Vignette', note: 'Oscurece los bordes de la imagen.', fields: [n('fuerza', 'Fuerza', 0.4, 0, 1), n('tamano', 'Zona clara', 0.55, 0, 1), n('suavidad', 'Suavidad', 0.6, 0.05, 1), c('color', 'Color', '#000000')] },
    { id: 'exposure', name: 'Exposure', note: 'La luz que entra en la cámara.', fields: [n('valor', 'Exposición', 0.3, -4, 4, { s: 0.05 })] },
  ] },
  { id: 'materials', name: 'Materials & Reflections', note: 'Apariencia y respuesta de las superficies.', effects: [
    { id: 'pbr', name: 'PBR Materials', note: 'El terreno y el pasto brillan según el sol, como en un motor de juego. Los modelos ya lo hacen.', fields: [n('brillo', 'Brillo', 1, 0, 3)] },
    { id: 'reflections', name: 'Reflections', note: 'Las superficies lisas reflejan el cielo.', fields: [n('fuerza', 'Fuerza', 0.6, 0, 2)] },
    { id: 'normal', name: 'Normal Mapping', note: 'Relieve fino sacado del dibujo de cada textura.', fields: [n('fuerza', 'Relieve', 1, 0, 4), s('donde', 'Dónde', 'suelo', WHERE)] },
    { id: 'roughness', name: 'Roughness', note: '0 es liso como un espejo; 1, totalmente mate.', fields: [n('valor', 'Rugosidad', 0.6, 0.03, 1), s('donde', 'Dónde', 'suelo', WHERE)] },
    { id: 'metallic', name: 'Metallic', note: '0 es piedra o madera; 1, metal.', fields: [n('valor', 'Metal', 0.5, 0, 1), s('donde', 'Dónde', 'objetos', WHERE)] },
  ] },
  { id: 'weather', name: 'Weather & Nature', note: 'Clima y movimiento ambiental.', effects: [
    { id: 'rain', name: 'Rain', note: 'Lluvia alrededor de la cámara.', fields: [n('cantidad', 'Cantidad', 0.5, 0, 1), n('velocidad', 'Velocidad', 1, 0.3, 3), n('tamano', 'Tamaño de la gota', 1, 0.3, 3), n('mojado', 'Suelo mojado', 0.5, 0, 1), n('charcos', 'Charcos', 0.4, 0, 1)] },
    { id: 'snow', name: 'Snow', note: 'Nieve que cae y que va cubriendo lo que mira hacia arriba.', fields: [n('cantidad', 'Cantidad', 0.5, 0, 1), n('velocidad', 'Velocidad', 1, 0.2, 3), n('tamano', 'Tamaño del copo', 1, 0.3, 3), n('cuajada', 'Nieve en el suelo', 0.6, 0, 1)] },
    { id: 'wind', name: 'Wind', note: 'Mueve el pasto, los árboles, la lluvia y las nubes.', fields: [n('fuerza', 'Fuerza', 0.4, 0, 2), n('direccion', 'Dirección', 60, 0, 360, { s: 1, u: 'grados' }), n('rachas', 'Rachas', 0.5, 0, 1)] },
    { id: 'particles', name: 'Particles', note: 'Partículas flotando en el aire.', fields: [s('tipo', 'Tipo', 'polen', PARTICLES), n('cantidad', 'Cantidad', 0.4, 0, 1), n('tamano', 'Tamaño', 1, 0.2, 4), n('velocidad', 'Velocidad', 1, 0, 4), c('color', 'Color', '#ffe9b0')] },
    { id: 'water', name: 'Water Simulation', note: 'Multiplica el movimiento de todas las aguas. Apagado, quedan quietas. Cada agua se ajusta en Agua.', on: true, fields: [n('velocidad', 'Velocidad', 1, 0, 3), n('olas', 'Altura de las olas', 1, 0, 3), n('corriente', 'Corriente', 1, 0, 3), n('espuma', 'Espuma', 1, 0, 3)] },
    { id: 'cycle', name: 'Day/Night Cycle', note: 'Pasa de un momento del día al siguiente, en el juego. Los momentos se crean en Ambiente.', cycle: true, fields: [n('segundos', 'Duración de cada momento', 60, 5, 1800, { s: 5, q: 2.5, u: 's' }), n('cambio', 'Parte en que se mezcla', 0.3, 0.05, 1)] },
  ] },
];
export const EFFECTS = TABS.flatMap((t) => t.effects);
const BY_ID = new Map(EFFECTS.map((e) => [e.id, e]));
export const effect = (id) => BY_ID.get(id);

// Estado completo: lo guardado en el mapa sobre los valores de partida.
export function readEffects(env) {
  const out = {};
  for (const e of EFFECTS) { const saved = env.efectos?.[e.id] || {}; out[e.id] = { on: !!e.on, ...Object.fromEntries(e.fields.filter((f) => !f.m).map((f) => [f.k, f.v])), ...saved }; }
  Object.assign(out.cycle, { on: env.ciclo.on, segundos: env.ciclo.segundos, cambio: env.ciclo.cambio }); return out;
}
export const hits = (fx, where) => fx.on && (fx.donde === 'todo' || fx.donde === where);
// Qué necesita el paso final de imagen: sin nada encendido no se usa y no cuesta.
export const needsPost = (f) => ['gi', 'volfog', 'aerial', 'bloom', 'grading', 'dof', 'motion', 'vignette', 'exposure'].some((k) => f[k].on);
export const moves = (f) => f.rain.on || f.snow.on || f.wind.on || f.particles.on || (f.clouds.on && f.clouds.velocidad > 0) || (f.volfog.on && f.volfog.variacion > 0);
export const windVector = (f) => { const a = (f.wind.direccion * Math.PI) / 180, k = f.wind.on ? f.wind.fuerza : 0; return [Math.sin(a) * k, -Math.cos(a) * k]; };
// Movimiento general sobre los valores de un agua.
export function tuneWaterBy(v, w) {
  const k = w.on ? w : { velocidad: 0, olas: 0, corriente: 0, espuma: w.espuma }; if (w.on && [w.velocidad, w.olas, w.corriente, w.espuma].every((x) => x === 1)) return v;
  const out = { ...v }, mul = (n, x) => { if (typeof out[n] === 'number') out[n] *= x; };
  mul('wave_height', k.olas); mul('wave_speed', k.velocidad); mul('flow_speed', k.corriente * k.velocidad); mul('caustic_speed', k.velocidad); mul('shore_foam', k.espuma); mul('crest_foam', k.espuma); return out;
}

// Ambientes de un clic. `dia` son los valores del momento activo; el resto, efectos encendidos.
// La altura de la bruma se cuenta desde el suelo del mapa.
const day = (cielo, x) => ({ cielo, clima: null, sunElevation: null, sunAzimuth: null, sunColor: null, sunIntensity: 1, ambient: 1, fog: 5, fogColor: null, mezcla: 1, ajustes: null, titulo: null, ...x });
export const PRESETS = [
  { id: 'sunny', name: 'Sunny Day', note: 'Día soleado', dia: day('Nubes de verano', { sunElevation: 52, sunIntensity: 1.15, ambient: 1.05, fog: 3 }), fx: { gi: { rebote: 0.7, oclusion: 0.9 }, aerial: { fuerza: 0.45, distancia: 1200 }, bloom: { intensidad: 0.25, umbral: 0.9 }, grading: { contraste: 1.06, saturacion: 1.18, temperatura: 0.08 }, wind: { fuerza: 0.3 }, pbr: {}, normal: {} } },
  { id: 'golden', name: 'Golden Hour', note: 'Atardecer dorado', dia: day('Atardecer', { sunElevation: 12, sunIntensity: 1.5, sunColor: '#ffc48a', ambient: 1.15, fog: 7, fogColor: '#efc3a0' }), fx: { gi: {}, volfog: { densidad: 0.1, altura: 3, caida: 10, rayos: 1.2, color: '#ffe4c6' }, aerial: { fuerza: 0.4, distancia: 1200, color: '#eec0a0' }, bloom: { intensidad: 0.6, umbral: 0.7, radio: 0.75 }, grading: { contraste: 1.06, saturacion: 1.1, brillo: 1.12, temperatura: 0.15 }, vignette: { fuerza: 0.3 }, wind: { fuerza: 0.25 }, particles: { tipo: 'polen', cantidad: 0.35, color: '#ffdf9e' }, pbr: {}, normal: {} } },
  { id: 'cloudy', name: 'Cloudy', note: 'Cielo nublado', dia: day('Cielo aborregado', { sunElevation: 42, sunIntensity: 0.45, ambient: 0.95, fog: 12, fogColor: '#b4bdc4' }), fx: { sky: { on: true, saturacion: 0.45, brillo: 0.85, tinte: '#e8edf2' }, shadows: { on: true, fuerza: 0.45, suavidad: 4 }, clouds: { cantidad: 0.85, tamano: 1.4, opacidad: 0.92, color: '#d5dade', velocidad: 1.5, sombra: 0.15 }, gi: {}, aerial: { fuerza: 0.5, distancia: 800, color: '#a9b4bd' }, grading: { contraste: 1, saturacion: 0.85, temperatura: -0.08 }, wind: { fuerza: 0.6, rachas: 0.7 }, normal: {} } },
  { id: 'foggy', name: 'Foggy Forest', note: 'Bosque con niebla', dia: day('Cielo aborregado', { sunElevation: 24, sunIntensity: 0.55, sunColor: '#cfe2f0', ambient: 1.05, fog: 45, fogColor: '#9fb6c4' }), fx: { sky: { on: true, saturacion: 0.35, brillo: 0.8, tinte: '#c4d8e6' }, shadows: { on: true, fuerza: 0.6, suavidad: 4 }, gi: { oclusion: 1.3 }, volfog: { densidad: 0.5, altura: 4, caida: 12, variacion: 0.8, rayos: 0.5, color: '#a9c0ce' }, grading: { contraste: 1.1, saturacion: 0.8, brillo: 1.1, temperatura: -0.2 }, vignette: { fuerza: 0.5, tamano: 0.4 }, wind: { fuerza: 0.12 }, particles: { tipo: 'polvo', cantidad: 0.3, color: '#c9d8e0' }, normal: {} } },
  { id: 'rainy', name: 'Rainy', note: 'Ambiente lluvioso', dia: day('Tormenta', { sunElevation: 35, sunIntensity: 0.4, sunColor: '#c5d3dd', ambient: 1.05, fog: 28, fogColor: '#7d8b94' }), fx: { sky: { on: true, saturacion: 0.5, brillo: 0.7 }, shadows: { on: true, fuerza: 0.4, suavidad: 5 }, gi: { oclusion: 1.2 }, rain: { cantidad: 0.75, mojado: 0.8, charcos: 0.55 }, reflections: { fuerza: 0.8 }, wind: { fuerza: 0.8, rachas: 0.8 }, grading: { contraste: 1.1, saturacion: 0.7, temperatura: -0.2 }, vignette: { fuerza: 0.4, tamano: 0.45 }, pbr: { brillo: 1.3 }, normal: {} } },
  { id: 'snowy', name: 'Snowy', note: 'Ambiente nevado', dia: day('Cielo aborregado', { sunElevation: 26, sunIntensity: 0.75, sunColor: '#e3ecff', ambient: 1, fog: 26, fogColor: '#b9cbe0' }), fx: { sky: { on: true, saturacion: 0.6, brillo: 0.9, tinte: '#d5e4f7' }, shadows: { on: true, fuerza: 0.75, suavidad: 2 }, gi: { rebote: 0.8 }, snow: { cantidad: 0.6, cuajada: 0.85 }, volfog: { densidad: 0.2, altura: 6, caida: 20, rayos: 1, color: '#dbe8f7' }, bloom: { intensidad: 0.35, umbral: 0.85 }, wind: { fuerza: 0.35 }, grading: { contraste: 1.08, saturacion: 0.9, temperatura: -0.22 } } },
  { id: 'night', name: 'Night', note: 'Ambiente nocturno', dia: day('Noche estrellada', { sunElevation: 38, sunIntensity: 0.55, sunColor: '#a5bfff', ambient: 1.3, fog: 14, fogColor: '#22344f' }), fx: { ambient: { on: true, color: '#9db8ff', suelo: '#4a5468' }, gi: { oclusion: 0.7 }, volfog: { densidad: 0.25, altura: 3, caida: 10, rayos: 0.3, color: '#5f7ba6' }, bloom: { intensidad: 0.7, umbral: 0.45, radio: 0.7 }, particles: { tipo: 'luciernagas', cantidad: 0.35, color: '#d4ff6a' }, grading: { contraste: 1.04, saturacion: 1, brillo: 1.35, temperatura: -0.2 }, vignette: { fuerza: 0.4, tamano: 0.45 }, wind: { fuerza: 0.15 }, normal: {} } },
  { id: 'fantasy', name: 'Fantasy', note: 'Ambiente fantástico', dia: day('Turquesa y rosa', { sunElevation: 28, sunIntensity: 0.95, sunColor: '#ffe6f6', ambient: 1.25, fog: 9, fogColor: '#c3b2ea' }), fx: { ambient: { on: true, color: '#d9c9ff', suelo: '#6fa0a8' }, gi: { rebote: 1.1 }, volfog: { densidad: 0.15, altura: 4, caida: 10, rayos: 1.2, color: '#e4ccff' }, aerial: { fuerza: 0.45, distancia: 1100, color: '#b7a2f2' }, bloom: { intensidad: 0.9, umbral: 0.6, radio: 0.85 }, particles: { tipo: 'luciernagas', cantidad: 0.6, tamano: 1.3, color: '#8ffff0' }, grading: { contraste: 1.05, saturacion: 1.25, brillo: 1.1 }, vignette: { fuerza: 0.35, color: '#2a0f45' }, wind: { fuerza: 0.3 }, reflections: { fuerza: 0.5 }, pbr: {} } },
];
// Efectos que cambia un ambiente: los que no nombra vuelven a su punto de partida. Agua, ciclo y materiales puestos a mano se respetan.
export function presetEffects(preset, ground, old = {}) {
  const out = {}; for (const k of ['water', 'roughness', 'metallic']) if (old[k]) out[k] = old[k];
  for (const [k, v] of Object.entries(preset.fx)) { out[k] = { on: true, ...v }; if (k === 'volfog') out[k].altura = Math.round(ground + (v.altura || 0)); }
  return out;
}

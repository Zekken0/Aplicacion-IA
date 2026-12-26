import { h, icon, slider, check, color, select, seg, dialog, busy, nextFrame } from './dom.js';
import { TEXTURE_SETS } from './app.js';
import { QUALITY } from './view/viewport.js';
import { SCULPT_TOOLS, STAMPS } from './core/brushes.js';
import { TYPES, PRESETS, buildPreset, generate, autoPaint, erode, coverGrass } from './core/generate.js';
import { Terrain } from './core/terrain.js';
import { hashSeed } from './core/noise.js';
import { decodePng, encodePng, applyHeightmap } from './core/png.js';
import { BUILTINS } from './assets/builtin.js';
import { exportMap, ENGINES } from './export/index.js';
import { slug } from './export/common.js';
import { presetThumb, toolThumb } from './previews.js';
import * as THREE from 'three';

const MODES = [['select', 'Objetos', '1'], ['sculpt', 'Esculpir', '2'], ['paint', 'Texturas', '3'], ['grass', 'Pasto', '4'], ['scatter', 'Sembrar', '5'], ['path', 'Caminos', '6'], ['terrain', 'Terreno', '7'], ['env', 'Ambiente', '8']];
const SIZES = { 128: '128 m, muy pequeño', 256: '256 m, pequeño', 512: '512 m, mediano', 1024: '1 km, grande', 2048: '2 km, muy grande', 4096: '4 km, enorme' };
const DETAIL = { 257: 'Ligero (257)', 513: 'Normal (513)', 1025: 'Alto (1025)' };
const lazyThumb = (make) => { const i = h('img', { alt: '' }); setTimeout(() => { try { i.src = make(); } catch (e) { console.error(e); } }, 30); return i; };
const sect = (title, ...k) => h('.sect', {}, title && h('h2', {}, title), ...k);
const randomSeed = () => Math.floor(Math.random() * 999999) + 1;
const store = { get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set: (k, v) => localStorage.setItem(k, JSON.stringify(v)) };

export function buildUI(app) {
  const root = document.getElementById('app'), gen = { type: 'colinas', seed: '1234', height: 60, scale: 3, erosion: 0.4, palette: 'templado', paint: true };
  const canvas = app.view.canvas, panel = h('aside.panel'), side = h('aside.side'), rail = h('nav.rail', { 'aria-label': 'Herramientas' }), lib = h('section.lib'), tip = h('.tip'), toasts = h('.toasts', { 'aria-live': 'polite' });
  const status = h('footer.status'), sPos = h('span'), sObj = h('span'), sHelp = h('span');
  const name = h('input.name', { type: 'text', 'aria-label': 'Nombre del mapa', onchange: () => { app.doc.name = name.value.trim() || 'Mapa'; name.value = app.doc.name; app.setDirty(); } });
  const undo = h('button.quiet', { title: 'Deshacer (Ctrl+Z)', 'aria-label': 'Deshacer', onclick: () => app.undo() }, icon('undo')), redo = h('button.quiet', { title: 'Rehacer (Ctrl+Y)', 'aria-label': 'Rehacer', onclick: () => app.redo() }, icon('redo'));
  const top = h('header.top', {}, name, h('.sep'), h('button.quiet', { onclick: () => newMap() }, 'Nuevo'), h('button.quiet', { onclick: () => openMap() }, 'Abrir'), h('button.quiet', { title: 'Ctrl+S', onclick: () => save() }, 'Guardar'), h('.sep'), undo, redo, h('.gap'),
    h('button.quiet', { title: 'Guía y atajos (F1)', onclick: () => guide() }, icon('help'), ' Guía'), h('button.quiet', { title: 'Caminar por el mapa (F5)', onclick: () => app.view.rig.startWalk() }, icon('play'), ' Probar'), h('button.primary', { title: 'Ctrl+E', onclick: () => exportDialog() }, 'Exportar'));
  const gizmo = seg({ translate: 'Mover', rotate: 'Rotar', scale: 'Escalar' }, 'translate', (m) => app.setGizmo(m)), hud = h('.hud', {}, gizmo, select({ 0: 'Libre', 0.5: 'Rejilla 0,5 m', 1: 'Rejilla 1 m', 2: 'Rejilla 2 m', 4: 'Rejilla 4 m' }, 0, (v) => app.setSnap(+v), { title: 'Ajuste a rejilla' }));
  const quality = select(Object.fromEntries(Object.entries(QUALITY).map(([k, q]) => [k, `Calidad ${q.name.toLowerCase()}`])), store.get('calidad', 'media'), (v) => { app.view.setQuality(v); store.set('calidad', v); }, { title: 'Baja la calidad si tu equipo va justo', style: 'width:auto' });
  app.view.setQuality(store.get('calidad', 'media'));
  const viewBox = canvas.parentElement; viewBox.append(hud, tip); top.insertBefore(quality, top.children[9]);
  status.append(sHelp, h('.gap'), sPos, sObj); root.append(top, rail, panel, viewBox, side, lib, status); document.body.append(toasts);

  for (const [m, label, key] of MODES) rail.append(h('button', { 'data-m': m, title: `${label} (${key})`, onclick: () => app.setMode(m) }, icon(m, ''), label));

  const run = (text, fn) => busy(text, fn).catch((e) => { console.error(e); app.toast(e.message, 'error'); });
  const save = (as) => busy('Guardando el mapa…', () => app.save(as)).catch((e) => { app.toast(`No se pudo guardar: ${e.message}`, 'error'); return false; });
  async function discard() { return !app.dirtyFlag || !window.api || window.api.confirm('Hay cambios sin guardar', 'Si continúas, se perderán.', 'Descartar cambios'); }
  async function openMap(file) { try { const f = file || (await window.api?.openProject()); if (f && (await discard())) await run('Abriendo el mapa…', () => app.open(f)); } catch (e) { app.toast(e.message, 'error'); } }

  // ---------- paneles de cada herramienta ----------
  const brushFields = (b) => [slider('Tamaño', b.radius, { min: 1, max: Math.max(60, app.doc.terrain.size / 4), step: 0.5, curve: 2, unit: 'm' }, (v) => (b.radius = v)), slider('Fuerza', b.strength, { min: 0.02, max: 1 }, (v) => (b.strength = v)), slider('Suavidad del borde', b.softness, { min: 0, max: 1 }, (v) => (b.softness = v))];
  const PANELS = {
    select() {
      const p = app.place;
      if (!app.placing) return [h('h2', {}, 'Objetos'), h('p.note', {}, 'Elige un modelo de la biblioteca de abajo y haz clic en el terreno, o arrástralo al mapa. Haz clic en un objeto para seleccionarlo.'), h('button', { onclick: importModels }, 'Importar modelos o prefabs…'), sect('Tus prefabs del motor', h('p.note', {}, 'Puedes importar .prefab de Unity, .tscn de Godot y .uasset de Unreal. Aquí se ven como una caja de referencia, y al exportar se coloca tu prefab original.')), sect(null, check('Los objetos siguen al terreno al esculpir', app.follow, (v) => (app.follow = v)))];
      return [h('h2', {}, `Colocando: ${app.placing.name}`), h('img', { src: app.placing.thumb, alt: '', style: 'width:120px;border-radius:6px;background:#3a3f3b' }), slider('Giro', ((p.yaw * 180) / Math.PI) % 360, { min: 0, max: 360, step: 1, unit: 'grados' }, (v) => (p.yaw = (v * Math.PI) / 180)), slider('Escala', app.placing.scale || 1, { min: 0.05, max: 50, step: 0.05, curve: 3 }, (v) => (app.placing.scale = v)), check('Giro al azar en cada uno', p.randomYaw, (v) => (p.randomYaw = v)), check('Inclinar según el terreno', p.align, (v) => (p.align = v)), assetCard(app.placing), h('button', { onclick: () => app.stopPlacing() }, 'Terminar (Esc)')];
    },
    sculpt() {
      const b = app.brush, tool = SCULPT_TOOLS.find((t) => t.id === b.tool);
      const cards = h('.grid.tools', {}, SCULPT_TOOLS.map((t) => h('button.card', { class: t.id === b.tool ? 'on' : '', title: t.hint, onclick: () => { b.tool = t.id; render(); } }, lazyThumb(() => toolThumb(t.id)), h('span', {}, t.name))));
      const out = [h('h2', {}, 'Esculpir'), cards, h('p.note', {}, tool.hint)];
      if (b.tool === 'stamp') out.push(h('.grid.tools', {}, STAMPS.map((s) => h('button.card', { class: s.id === b.stamp ? 'on' : '', onclick: () => { b.stamp = s.id; render(); } }, lazyThumb(() => toolThumb('stamp', s.id)), h('span', {}, s.name)))), slider('Tamaño', b.radius, { min: 2, max: app.doc.terrain.size / 2, step: 1, curve: 2, unit: 'm' }, (v) => (b.radius = v)), slider(b.stamp === 'lake' ? 'Altura (la profundidad es un cuarto)' : 'Altura', b.stampHeight, { min: 1, max: 300, step: 1, curve: 2, unit: 'm' }, (v) => (b.stampHeight = v)), slider('Giro', b.angle, { min: 0, max: 360, step: 1, unit: 'grados' }, (v) => (b.angle = v)));
      else out.push(...brushFields(b));
      if (b.tool === 'level') out.push(slider('Altura', b.target, { min: -100, max: 500, step: 0.5, unit: 'm' }, (v) => (b.target = v)));
      if (b.tool === 'terrace') out.push(slider('Alto del escalón', b.step, { min: 0.5, max: 30, step: 0.5, unit: 'm' }, (v) => (b.step = v)));
      return out;
    },
    paint() {
      const p = app.paint, L = app.doc.layers;
      return [h('h2', {}, 'Texturas del terreno'), h('.row', {}, Object.entries(TEXTURE_SETS).map(([k, s]) => h('button', { onclick: () => run('Cambiando texturas…', () => app.setStyle(k)) }, `Estilo ${s.name.toLowerCase()}`))),
        h('.stack', { style: 'gap:2px' }, L.map((l, i) => h('button.layer', { class: i === p.layer ? 'on' : '', onclick: () => { p.layer = i; render(); } }, h('img', { src: l.thumb, alt: '' }), h('span', {}, l.name)))),
        h('button', { onclick: () => textureDialog(p.layer) }, `Cambiar textura de «${L[p.layer].name}»…`), slider('Tamaño de la repetición', L[p.layer].tile, { min: 0.5, max: 60, step: 0.5, curve: 2, unit: 'm' }, (v) => app.setTile(p.layer, v)),
        sect('Pincel', ...brushFields(p)), sect('Pintura automática', h('p.note', {}, 'Pone arena junto al agua, roca en las pendientes y nieve en lo alto.'), select({ templado: 'Templado', desierto: 'Desierto', nevado: 'Nevado', volcanico: 'Volcánico' }, gen.palette, (v) => (gen.palette = v)), h('button', { onclick: autoPaintNow }, 'Pintar todo el mapa'))];
    },
    grass() {
      const g = app.grassBrush, c = app.doc.grass;
      return [h('h2', {}, 'Pasto'), h('p.note', {}, 'Arrastra para pintar pasto. Con Mayús lo borras. Solo se dibuja cerca de la cámara para no gastar GPU.'), ...brushFields(g), slider('Densidad', g.density, { min: 0.05, max: 1 }, (v) => (g.density = v)), h('.row', {}, h('button', { onclick: fillGrass }, 'Cubrir zonas de pasto'), h('button', { onclick: () => app.terrainOp('quitar pasto', (t) => { t.grass.fill(0); }) }, 'Quitar todo')),
        sect('Aspecto', slider('Altura', c.height, { min: 0.1, max: 3, step: 0.05, unit: 'm' }, (v) => app.setGrass({ height: v })), slider('Matas por m²', c.perMeter, { min: 0.2, max: 6, step: 0.1 }, (v) => app.setGrass({ perMeter: v })), color('Color de la base', c.base, (v) => app.setGrass({ base: v })), color('Color de la punta', c.tip, (v) => app.setGrass({ tip: v })))];
    },
    scatter() {
      const c = app.scatter, seed = h('input', { type: 'text', value: String(randomSeed()), 'aria-label': 'Semilla' }), choices = [...app.doc.assets.values()].filter((a) => a.kind === 'mesh' || a.kind === 'group' || a.kind === 'prefab');
      return [h('h2', {}, 'Sembrar vegetación y rocas'), h('p.note', {}, 'Marca qué modelos usar y arrastra sobre el terreno. Con Mayús los quitas.'), h('.row', {}, [['Bosque', ['tree_default', 'tree_oak', 'tree_detailed', 'plant_bush', 'mushroom_red']], ['Pinar', ['tree_pineTallA', 'tree_pineDefaultA', 'tree_pineRoundA', 'rock_smallA']], ['Rocas', ['rock_largeA', 'rock_largeB', 'rock_smallA', 'rock_smallB', 'stone_tallA']], ['Playa', ['tree_palm', 'tree_palmTall', 'tree_palmBend']]].map(([n, ids]) => h('button', { style: 'padding:6px 4px', onclick: () => run('Cargando modelos…', async () => { c.assets.clear(); for (const id of ids) if (app.catalog.models.some((m) => m.id === id)) c.assets.add((await app.ensureAsset(`cat:${id}`)).id); render(); }) }, n))),
        choices.length ? h('.grid', { style: '--cell:70px;max-height:230px;overflow-y:auto' }, choices.map((a) => h('button.card', { class: c.assets.has(a.id) ? 'on' : '', title: a.name, 'aria-pressed': c.assets.has(a.id), onclick: (e) => { c.assets.has(a.id) ? c.assets.delete(a.id) : c.assets.add(a.id); e.currentTarget.classList.toggle('on'); } }, h('img', { src: a.thumb, alt: '' }), h('span', {}, a.name)))) : h('p.note', {}, 'También puedes marcar cualquier modelo con un clic en la biblioteca de abajo.'),
        slider('Tamaño del pincel', c.radius, { min: 2, max: 200, step: 1, curve: 2, unit: 'm' }, (v) => (c.radius = v)), slider('Separación', c.spacing, { min: 0.5, max: 50, step: 0.5, curve: 2, unit: 'm' }, (v) => (c.spacing = v)), slider('Pendiente máxima', c.maxSlope, { min: 5, max: 90, step: 1, unit: 'grados' }, (v) => (c.maxSlope = v)), slider('Escala mínima', c.minScale, { min: 0.1, max: 3, step: 0.05 }, (v) => (c.minScale = v)), slider('Escala máxima', c.maxScale, { min: 0.1, max: 5, step: 0.05 }, (v) => (c.maxScale = v)), check('Inclinar según el terreno', c.align, (v) => (c.align = v)), check('Solo por encima del agua', c.aboveWater, (v) => (c.aboveWater = v)),
        sect('Sembrar todo el mapa', h('p.note', {}, 'La misma semilla reparte siempre igual.'), h('.row', {}, seed, h('button', { style: 'flex:none', title: 'Otra semilla', 'aria-label': 'Otra semilla', onclick: () => (seed.value = randomSeed()) }, icon('dice'))), h('.row', {}, h('button', { onclick: () => run('Sembrando…', () => app.scatterAll(hashSeed(seed.value))) }, 'Sembrar'), h('button', { onclick: () => app.commitObjects(new Map([...app.doc.objects.values()].filter((o) => o.scatter).map((o) => [o.id, null])), 'quitar sembrado') }, 'Quitar sembrado')))];
    },
    path() {
      const p = app.path, set = (m) => { p.mode = m; p.layer = m === 'river' ? 3 : 5; render(); };
      return [h('h2', {}, 'Caminos y ríos'), h('.grid.tools', {}, [['road', 'Camino'], ['river', 'Río']].map(([m, n]) => h('button.card', { class: p.mode === m ? 'on' : '', onclick: () => set(m) }, lazyThumb(() => toolThumb(m)), h('span', {}, n)))), h('p.note', {}, p.mode === 'river' ? 'El cauce se excava y siempre baja hacia el extremo más bajo.' : 'El suelo se nivela a lo largo del trazado.'),
        slider('Ancho', p.width, { min: 1, max: 60, step: 0.5, curve: 1.7, unit: 'm' }, (v) => (p.width = v)), slider('Transición del borde', p.edge, { min: 1, max: 60, step: 0.5, curve: 1.7, unit: 'm' }, (v) => (p.edge = v)), p.mode === 'river' && slider('Profundidad', p.depth, { min: 0.5, max: 40, step: 0.5, curve: 1.7, unit: 'm' }, (v) => (p.depth = v)), h('.field', {}, h('span', {}, 'Textura'), select(Object.fromEntries(app.doc.layers.map((l, i) => [i, l.name])), p.layer, (v) => (p.layer = +v))),
        h('p.note', {}, `Puntos marcados: ${p.points.length}`), h('.row', {}, h('button.primary', { disabled: p.points.length < 2, onclick: () => app.applyPath() }, 'Crear'), h('button', { disabled: !p.points.length, onclick: () => { p.points.pop(); app.drawPath(); render(); } }, 'Quitar punto'))];
    },
    terrain() {
      const t = app.doc.terrain, seed = h('input', { type: 'text', value: gen.seed, 'aria-label': 'Semilla', onchange: () => (gen.seed = seed.value) });
      const make = () => run('Generando el terreno…', () => { app.terrainOp('generar terreno', (x) => { generate(x, { ...gen }); if (gen.paint) autoPaint(x, { seed: gen.seed, palette: gen.palette, sea: app.doc.env.water ? app.doc.env.waterLevel : null }); }); });
      return [h('h2', {}, 'Generar con semilla'), h('.field', {}, h('span', {}, 'Tipo de relieve'), select(TYPES, gen.type, (v) => (gen.type = v))), h('.field', {}, h('span', {}, 'Semilla'), h('.row', {}, seed, h('button', { style: 'flex:none', title: 'Otra semilla', 'aria-label': 'Otra semilla', onclick: () => { gen.seed = seed.value = String(randomSeed()); make(); } }, icon('dice')))), slider('Altura', gen.height, { min: 2, max: 600, step: 1, curve: 2, unit: 'm' }, (v) => (gen.height = v)), slider('Cantidad de detalle', gen.scale, { min: 0.8, max: 10, step: 0.1 }, (v) => (gen.scale = v)), slider('Erosión', gen.erosion, { min: 0, max: 1 }, (v) => (gen.erosion = v)), check('Pintar texturas automáticamente', gen.paint, (v) => (gen.paint = v)), h('button.primary', { onclick: make }, 'Generar'), h('button', { onclick: () => variations() }, 'Ver variaciones…'),
        sect('Procesos', h('.row', {}, h('button', { onclick: () => run('Erosionando con lluvia…', () => app.terrainOp('erosión hidráulica', (x) => { erode(x, { amount: 0.5, seed: randomSeed() }); })) }, 'Erosión de lluvia'), h('button', { onclick: () => run('Suavizando…', () => app.terrainOp('suavizar todo', smoothAll)) }, 'Suavizar todo'))),
        sect('Mapa de alturas', h('p.note', {}, 'Compatible con World Machine, Gaea o cualquier PNG o RAW de 16 bits.'), h('.row', {}, h('button', { onclick: importHeightmap }, 'Importar…'), h('button', { onclick: exportHeightmap }, 'Exportar PNG'))),
        sect('Tamaño del mapa', h('.field', {}, h('span', {}, 'Lado'), select(SIZES, t.size, (v) => resize(+v, t.res))), h('.field', {}, h('span', {}, 'Detalle de la malla'), select(DETAIL, t.res, (v) => resize(t.size, +v))), h('p.note', {}, 'Cambiar el tamaño o el detalle vacía el historial de deshacer.')), sect(null, check('Ver curvas de nivel', app.view.terrainView.uniforms.uContour.value > 0, (v) => { app.view.terrainView.uniforms.uContour.value = v ? 5 : 0; app.view.invalidate(); }))];
    },
    env() {
      const e = app.doc.env, s = (label, k, o) => slider(label, e[k], o, (v) => app.setEnv({ [k]: v })), c = (label, k) => color(label, e[k], (v) => app.setEnv({ [k]: v }));
      const preset = (o) => () => { app.setEnv(o); render(); };
      return [h('h2', {}, 'Ambiente'), h('.row', {}, h('button', { onclick: preset({ sunElevation: 9, sunAzimuth: 80, fog: 14, skyColor: '#6d9ccb', fogColor: '#dcd3c8' }) }, 'Amanecer'), h('button', { onclick: preset({ sunElevation: 55, sunAzimuth: 135, fog: 6, skyColor: '#5c96cf', fogColor: '#c6d8e2' }) }, 'Día'), h('button', { onclick: preset({ sunElevation: 6, sunAzimuth: 265, fog: 12, skyColor: '#5d7fae', fogColor: '#d9b7a0' }) }, 'Tarde'), h('button', { onclick: preset({ sunElevation: 30, sunAzimuth: 135, fog: 55, skyColor: '#9aa8b0', fogColor: '#b9c2c5' }) }, 'Niebla')),
        s('Altura del sol', 'sunElevation', { min: -5, max: 90, step: 1, unit: 'grados' }), s('Dirección del sol', 'sunAzimuth', { min: 0, max: 360, step: 1, unit: 'grados' }), s('Intensidad del sol', 'sunIntensity', { min: 0, max: 6 }), s('Luz ambiente', 'ambient', { min: 0, max: 4 }), s('Niebla', 'fog', { min: 0, max: 150, step: 1, curve: 2 }), c('Color del sol', 'sunColor'), c('Color del cielo', 'skyColor'), c('Horizonte y niebla', 'fogColor'),
        sect('Entorno Studio', h('p.note', {}, e.entorno ? `En uso: ${['cielo', 'clima', 'agua'].filter((k) => e.entorno[k]).map((k) => `${k}, ${e.entorno[k].toLowerCase()}`).join('; ')}.` : 'Cielos con nubes en volumen, 67 climas y agua con olas, hechos con tu programa.'), h('.row', {}, h('button', { onclick: () => envDialog() }, e.entorno ? 'Cambiar…' : 'Elegir cielo, clima y agua…'), e.entorno && h('button', { onclick: () => run('Quitando…', async () => { await app.setEntorno({}); render(); }) }, 'Quitar'))),
        sect('Agua', check('Mostrar agua', e.water, (v) => { app.setEnv({ water: v }); render(); }), e.water && [s('Nivel', 'waterLevel', { min: -50, max: 200, step: 0.1, unit: 'm' }), s('Opacidad', 'waterOpacity', { min: 0.1, max: 1 }), c('Color', 'waterColor')])];
    },
  };
  function render() {
    if (!app.doc) return; const y = panel.scrollTop; panel.replaceChildren(...PANELS[app.mode]().flat(3).filter(Boolean)); panel.scrollTop = panel.dataset.m === app.mode ? y : 0; panel.dataset.m = app.mode;
    [...rail.children].forEach((b) => b.classList.toggle('on', b.dataset.m === app.mode)); hud.style.display = app.mode === 'select' ? '' : 'none';
    [...gizmo.children].forEach((b, i) => b.classList.toggle('on', ['translate', 'rotate', 'scale'][i] === app.view.gizmo.mode));
    tip.textContent = app.view.rig.walking ? 'WASD para caminar, Mayús para correr, Espacio para saltar, Esc para salir' : app.placing ? 'Clic para colocar, R para girar, Esc para terminar' : { path: 'Clic para marcar puntos, doble clic para crear' }[app.mode] || ''; tip.style.display = tip.textContent ? '' : 'none';
    sHelp.textContent = 'Clic derecho: mirar (con WASD vuelas) · Rueda: acercar · Botón central: desplazar · [ ]: tamaño del pincel';
  }
  function smoothAll(t) { const n = t.res, s = t.heights.slice(), g = (i, j) => s[Math.min(n - 1, Math.max(0, j)) * n + Math.min(n - 1, Math.max(0, i))]; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) t.heights[j * n + i] = (g(i, j) * 4 + g(i - 1, j) + g(i + 1, j) + g(i, j - 1) + g(i, j + 1)) / 8; }
  const autoPaintNow = () => run('Pintando…', () => app.terrainOp('pintura automática', (t) => { autoPaint(t, { seed: gen.seed, palette: gen.palette, sea: app.doc.env.water ? app.doc.env.waterLevel : null }); }));
  function fillGrass() { const e = app.doc.env, d = app.grassBrush.density; run('Sembrando pasto…', () => app.terrainOp('cubrir de pasto', (t) => { coverGrass(t, d, e.water ? e.waterLevel : null); })); }
  const resize = (size, res) => run('Cambiando el tamaño…', async () => { app.doc.terrain = app.doc.terrain.resampled(size, res); app.history.clear(); app.view.setTerrain(app.doc.terrain, app.doc.grass); app.view.setEnv(app.doc.env); app.setDirty(); app.emit('history'); app.emit('doc'); });

  async function importHeightmap() {
    const [f] = (await window.api?.pickFiles('heightmap', false)) || []; if (!f) return; const data = new Uint8Array(f.data); let map;
    if (f.ext === 'raw' || f.ext === 'r16') { const n = Math.round(Math.sqrt(data.length / 2)); if (n * n * 2 !== data.length) return app.toast('El RAW debe ser cuadrado y de 16 bits.', 'error'); map = { width: n, height: n, get: (x, y) => (data[(y * n + x) * 2] | (data[(y * n + x) * 2 + 1] << 8)) / 65535 }; }
    else { let p = decodePng(data); if (!p) { const b = await createImageBitmap(new Blob([data])), c = h('canvas', { width: b.width, height: b.height }), x = c.getContext('2d'); x.drawImage(b, 0, 0); p = { width: b.width, height: b.height, channels: 4, max: 255, data: x.getImageData(0, 0, b.width, b.height).data }; } map = { width: p.width, height: p.height, get: (x, y) => p.data[(y * p.width + x) * p.channels] / p.max }; }
    let height = 100, base = 0; const d = dialog('Importar mapa de alturas', [h('p.note', {}, `Imagen de ${map.width} × ${map.height}. Lo negro queda abajo y lo blanco arriba.`), slider('Altura de lo blanco', height, { min: 1, max: 2000, step: 1, curve: 2, unit: 'm' }, (v) => (height = v)), slider('Altura de lo negro', base, { min: -500, max: 500, step: 1, unit: 'm' }, (v) => (base = v))], { width: 440, footer: [h('button.primary', { onclick: () => { d.close(); app.terrainOp('importar mapa de alturas', (t) => { applyHeightmap(t, map, base, height - base); }); } }, 'Importar')] });
  }
  function exportHeightmap() { const t = app.doc.terrain, { min, max } = t.bounds(), r = Math.max(max - min, 0.001); download(`${slug(app.doc.name)}_alturas.png`, encodePng(t.res, t.res, 1, Uint16Array.from(t.heights, (v) => Math.round(((v - min) / r) * 65535)))); app.toast(`Alturas de ${min.toFixed(1)} a ${max.toFixed(1)} m.`, 'ok'); }
  const download = (n, bytes) => { const a = h('a', { href: URL.createObjectURL(new Blob([bytes])), download: n }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };

  // ---------- lateral: lista y propiedades ----------
  let filter = ''; const search = h('input', { type: 'search', placeholder: 'Buscar objeto…', oninput: () => { filter = search.value.toLowerCase(); outliner(); } }), list = h('.list'), props = h('.stack'), title = h('h2');
  side.append(title, search, list, props);
  function outliner() {
    const all = [...app.doc.objects.values()], loose = all.filter((o) => !o.scatter && (!filter || o.name.toLowerCase().includes(filter))), sown = new Map(); all.filter((o) => o.scatter).forEach((o) => sown.set(o.asset, (sown.get(o.asset) || 0) + 1));
    title.textContent = `Objetos (${all.length})`; sObj.textContent = `${all.length} objetos`;
    const patch = (o, p, l) => app.commitObjects(new Map([[o.id, { ...o, ...p }]]), l);
    list.replaceChildren(...loose.slice(0, 300).map((o) => h('.item', { class: app.selection.has(o.id) ? 'on' : '', onclick: (e) => { if (app.mode !== 'select') app.setMode('select'); app.stopPlacing(); app.select([o.id], e.ctrlKey || e.shiftKey); }, ondblclick: () => app.focusSelected() }, h('span', {}, o.name), h('button', { title: o.hidden ? 'Mostrar' : 'Ocultar', 'aria-label': o.hidden ? 'Mostrar' : 'Ocultar', onclick: (e) => { e.stopPropagation(); patch(o, { hidden: !o.hidden }, 'visibilidad'); } }, icon(o.hidden ? 'off' : 'eye')), h('button', { title: o.locked ? 'Desbloquear' : 'Bloquear', 'aria-label': o.locked ? 'Desbloquear' : 'Bloquear', onclick: (e) => { e.stopPropagation(); patch(o, { locked: !o.locked }, 'bloqueo'); } }, icon(o.locked ? 'lock' : 'unlock')))),
      ...(loose.length > 300 ? [h('p.note', {}, `Hay ${loose.length - 300} más. Usa el buscador.`)] : []), ...[...sown].map(([id, n]) => h('.item', { title: 'Selecciona todos los sembrados de este modelo', onclick: () => { if (app.mode !== 'select') app.setMode('select'); app.select([...app.doc.objects.values()].filter((o) => o.scatter && o.asset === id).map((o) => o.id)); } }, h('span', {}, `${app.doc.assets.get(id).name} sembrados`), h('span.note', { style: 'flex:none' }, n))), ...(all.length ? [] : [h('p.note', {}, 'Todavía no hay objetos en el mapa.')]));
  }
  const E = new THREE.Euler(), Q = new THREE.Quaternion(), deg = 180 / Math.PI;
  function properties() {
    const sel = app.selected; if (!sel.length) return props.replaceChildren();
    const o = sel[0], n = (v, f, label) => h('input', { type: 'number', step: 0.1, value: +v.toFixed(3), 'aria-label': label, onchange: (e) => Number.isFinite(+e.target.value) && f(+e.target.value) }), out = [];
    if (sel.length === 1) {
      E.setFromQuaternion(Q.fromArray(o.q), 'YXZ'); const rot = [E.x * deg, E.y * deg, E.z * deg], put = (k, i) => (v) => app.editSelected((x) => { const a = [...x[k]]; a[i] = k === 's' ? v || 0.001 : v; return { [k]: a }; }, 'editar objeto');
      out.push(h('input', { type: 'text', value: o.name, 'aria-label': 'Nombre', onchange: (e) => app.editSelected({ name: e.target.value.trim() || o.name }, 'renombrar') }), h('.xyz', {}, 'Posición', o.p.map((v, i) => n(v, put('p', i), `Posición ${'XYZ'[i]}`)), 'Rotación', rot.map((v, i) => n(v, (x) => { rot[i] = x; app.editSelected({ q: Q.setFromEuler(E.set(rot[0] / deg, rot[1] / deg, rot[2] / deg, 'YXZ')).toArray() }, 'rotar objeto'); }, `Rotación ${'XYZ'[i]}`)), 'Escala', o.s.map((v, i) => n(v, put('s', i), `Escala ${'XYZ'[i]}`))), assetCard(app.doc.assets.get(o.asset)));
    } else out.push(h('p', {}, `${sel.length} objetos seleccionados`), h('button', { onclick: () => { const i = h('input', { type: 'text', value: 'Mi prefab' }), d = dialog('Crear prefab con la selección', [h('.field', {}, h('span', {}, 'Nombre'), i)], { width: 380, footer: [h('button.primary', { onclick: () => { d.close(); app.groupSelected(i.value.trim() || 'Mi prefab'); } }, 'Crear')] }); i.select(); } }, 'Crear prefab…'));
    out.push(h('.row', {}, h('button', { title: 'Ctrl+D', onclick: () => app.duplicateSelected() }, 'Duplicar'), h('button', { title: 'G', onclick: () => app.groundSelected() }, 'Al suelo')), h('.row', {}, h('button', { title: 'F', onclick: () => app.focusSelected() }, 'Enfocar'), h('button', { title: 'Supr', onclick: () => app.deleteSelected() }, 'Eliminar'))); props.replaceChildren(h('.sect', {}, out));
  }
  // Ficha del recurso: colisión y prefab del motor que lo sustituye al exportar.
  function assetCard(a) {
    if (a.kind === 'marker' || a.kind === 'light' || a.kind === 'group') return null;
    const ref = (k, label, ph) => h('.field', {}, h('span.note', {}, label), h('input', { type: 'text', value: a.refs?.[k] || '', placeholder: ph, onchange: (e) => { a.refs = { ...a.refs, [k]: e.target.value.trim() || undefined }; app.setDirty(); } }));
    return h('details', { open: a.kind === 'prefab' }, h('summary', { style: 'cursor:pointer;padding:4px 0' }, `Recurso: ${a.name}`), h('.stack', { style: 'padding-top:6px' }, a.kind !== 'prefab' && check('Sólido (con colisión)', a.collision, (v) => { a.collision = v; app.setDirty(); }), a.kind === 'prefab' && h('.xyz', {}, 'Caja (m)', a.size.map((v, i) => h('input', { type: 'number', min: 0.1, step: 0.1, value: v, 'aria-label': `Tamaño ${i}`, onchange: async (e) => { a.size[i] = Math.max(0.05, +e.target.value || 1); a.parts = null; await app.hydrate(a); app.view.objects.dirty.add(a.id); if (app.placing === a) app.view.setGhost(a.parts); app.refreshSelection(); app.setDirty(); app.view.invalidateShadows(); } }))), h('p.note', {}, 'Si indicas un prefab de tu proyecto, se usará al exportar:'), ref('godot', 'Godot', 'res://escenas/casa.tscn'), ref('unity', 'Unity', 'Assets/Prefabs/Casa.prefab'), ref('unreal', 'Unreal', '/Game/Blueprints/BP_Casa')));
  }

  // ---------- biblioteca de modelos ----------
  let cat = 'Todo', q = '', closed = false; const libGrid = h('.grid'), tabs = h('.tabs', { role: 'tablist' });
  const items = () => [...[...app.doc.assets.values()].filter((a) => a.id.startsWith('mio:')).map((a) => ({ ref: a.id, name: a.name, cat: a.cat, thumb: a.thumb })), ...app.catalog.models.map((m) => ({ ref: `cat:${m.id}`, name: m.name, cat: m.cat, thumb: `modelos/mini/${m.id}.webp` })), ...Object.entries(BUILTINS).map(([k, b]) => ({ ref: `base:${k}`, name: b.name, cat: b.cat, thumb: builtinThumb(k) }))];
  const bt = {}; const builtinThumb = (k) => (bt[k] ||= app.builtinThumb(k));
  lib.append(h('header', {}, tabs, h('input', { type: 'search', placeholder: 'Buscar…', 'aria-label': 'Buscar modelo', oninput: (e) => { q = e.target.value.toLowerCase(); library(); } }), h('button', { onclick: () => plantDialog() }, 'Crear planta…'), h('button', { onclick: importModels }, 'Importar…'), h('button.quiet', { onclick: (e) => { closed = !closed; lib.classList.toggle('closed', closed); e.target.textContent = closed ? 'Mostrar' : 'Ocultar'; } }, 'Ocultar')), libGrid);
  function library() {
    const all = items(), cats = ['Todo', ...new Set(all.map((i) => i.cat))]; if (!cats.includes(cat)) cat = 'Todo';
    tabs.replaceChildren(...cats.map((c) => h('button', { role: 'tab', class: c === cat ? 'on' : '', onclick: () => { cat = c; library(); libGrid.scrollTop = 0; } }, c)));
    libGrid.replaceChildren(...all.filter((i) => (cat === 'Todo' || i.cat === cat) && (!q || i.name.toLowerCase().includes(q))).map((i) => h('button.card', { title: i.name, draggable: true, class: app.placing?.id === i.ref ? 'on' : '', ondragstart: (e) => { e.dataTransfer.setData('text/x-recurso', i.ref); app.startPlacing(i.ref); }, onclick: () => pickAsset(i.ref) }, h('img', { src: i.thumb, alt: '', loading: 'lazy' }), h('span', {}, i.name))));
  }
  async function pickAsset(ref) { if (app.mode !== 'scatter') return app.startPlacing(ref); try { const a = await app.ensureAsset(ref); if (a.kind !== 'marker' && a.kind !== 'light') app.scatter.assets.add(a.id); render(); } catch (e) { app.toast(e.message, 'error'); } }
  async function importModels() { const f = await window.api?.pickFiles('models', true); if (f?.length) run('Importando modelos…', () => app.importFiles(f)); }

  // ---------- biblioteca de texturas ----------
  function textureDialog(layer) {
    let style = 'Todas', kind = 'Todas', text = '', online = false, remote = null; const T = app.catalog.textures, grid = h('.grid', { style: '--cell:118px;min-height:46vh' }), credit = h('span.note', { style: 'flex:1' }), kinds = h('span');
    const use = async (patch) => { await busy('Aplicando textura…', () => app.setLayer(layer, patch)); d.close(); };
    const card = (img, n, sub, f) => h('button.card', { title: n, onclick: () => f().catch((e) => app.toast(`No se pudo usar la textura: ${e.message}`, 'error')) }, h('img', { src: img, alt: '', loading: 'lazy' }), h('span', {}, n), h('small', {}, sub));
    async function show() {
      kinds.replaceChildren(online ? '' : select(Object.fromEntries(['Todas', ...new Set(T.map((t) => t.cat))].map((c) => [c, c === 'Todas' ? 'Todos los tipos' : c])), kind, (v) => { kind = v; show(); }, { style: 'width:170px' }));
      if (!online) { const L = T.filter((t) => (style === 'Todas' || t.style === style) && (kind === 'Todas' || t.cat === kind) && (!text || (t.name + t.cat).toLowerCase().includes(text))); credit.textContent = `${L.length} texturas incluidas, todas libres (CC0)`; grid.replaceChildren(...L.map((t) => card(`texturas/mini/${t.id}.webp`, t.name, t.style, () => use({ catalog: t.id, bytes: null, name: t.name })))); return; }
      credit.textContent = 'Texturas de Poly Haven (polyhaven.com), libres CC0. Requiere internet; la búsqueda es en inglés.';
      if (!remote) { grid.replaceChildren(h('p.note', {}, 'Cargando el catálogo…')); try { remote = await window.api.polyList(); } catch (e) { grid.replaceChildren(h('p.note', {}, `No se pudo cargar el catálogo. Comprueba tu conexión e inténtalo de nuevo. (${e.message})`)); return; } if (!online) return; }
      grid.replaceChildren(...remote.filter((t) => (text ? (t.name + t.cats.join()).toLowerCase().includes(text) : t.cats.includes('terrain'))).slice(0, 150).map((t) => card(t.thumb, t.name, 'Poly Haven', async () => use({ bytes: await busy('Descargando textura…', () => window.api.polyDownload(t.id)), catalog: null, name: t.name }))));
    }
    const own = async () => { const [f] = (await window.api?.pickFiles('texture', false)) || []; if (f) use({ bytes: new Uint8Array(f.data), catalog: null, name: f.name }); };
    const d = dialog(`Textura para «${app.doc.layers[layer].name}»`, [h('.row', {}, seg({ Todas: 'Todas', Realista: 'Realistas', Estilizado: 'Estilizadas', web: 'Más en internet' }, 'Todas', (v) => { online = v === 'web'; if (!online) style = v; show(); }), kinds, h('input', { type: 'search', placeholder: 'Buscar textura…', oninput: (e) => { text = e.target.value.toLowerCase(); show(); } })), grid], { width: 1040, footer: [credit, h('button', { onclick: own }, 'Usar una imagen mía…')] }); show();
  }

  // ---------- programas propios: Generador de árboles y Entorno Studio ----------
  let lists = null; const toolData = async () => (lists ||= await (await fetch('herramientas/lista.json')).json());
  const sprite = (sheet, i, total, ratio) => { const rows = Math.ceil(total / 8); return h('.sprite', { style: `aspect-ratio:${ratio};background-image:url(herramientas/${sheet}.webp);background-size:800% ${rows * 100}%;background-position:${((i % 8) / 7) * 100}% ${rows > 1 ? (Math.floor(i / 8) / (rows - 1)) * 100 : 0}%` }); };
  const missing = async (tool) => { const ok = (await window.api?.tools())?.[tool]; if (!ok) app.toast('Esta herramienta solo está disponible en la versión de Windows.', 'warn'); return !ok; };
  async function plantDialog() {
    if (await missing('arboles')) return; const L = await toolData();
    let kind = 'modelo', group = 'Todos', text = '', pick = 0, photo = null, detail = 'medio', count = 1, height = 10; const grid = h('.grid', { style: '--cell:112px;min-height:44vh' }), groups = h('span'), chosen = h('h2'), seed = h('input', { type: 'text', value: String(randomSeed()), 'aria-label': 'Semilla' });
    const list = () => (kind === 'modelo' ? L.arboles : L.cesped), sheet = () => (kind === 'modelo' ? 'arboles' : 'cesped');
    const label = () => { chosen.textContent = photo ? `Desde la foto «${photo.name}»` : list()[pick][0]; tall.style.display = photo ? '' : 'none'; };
    const show = () => {
      const all = list(); groups.replaceChildren(select(Object.fromEntries(['Todos', ...new Set(all.map((x) => x[1]))].map((g) => [g, g])), group, (v) => { group = v; show(); }, { style: 'width:150px' }));
      grid.replaceChildren(...all.map(([n, g], i) => [n, g, i]).filter(([n, g]) => (group === 'Todos' || g === group) && (!text || n.toLowerCase().includes(text))).map(([n, g, i]) => { const c = h('button.card', { title: n, class: !photo && i === pick ? 'on' : '', onclick: () => { pick = i; photo = null; [...grid.children].forEach((x) => x.classList.toggle('on', x === c)); label(); }, ondblclick: () => make() }, sprite(sheet(), i, all.length, 1), h('span', {}, n), h('small', {}, g)); return c; })); label();
    };
    const make = async () => {
      d.close(); const base = hashSeed(seed.value) % 1000000, name = photo ? photo.name : list()[pick][0]; let first = null;
      await run('Creando la planta…', async (say) => {
        for (let i = 0; i < count; i++) { if (count > 1) await say(`Creando la planta ${i + 1} de ${count}…`); const a = await app.createPlant({ kind, index: pick, seed: base + i * 101, detail, photo: photo?.id, height }, count > 1 ? `${name} ${i + 1}` : name); if (app.mode === 'scatter') app.scatter.assets.add(a.id); first ||= a; }
      });
      if (first) { app.emit('library', 'Mis plantas'); if (app.mode === 'scatter') render(); else if (count === 1) app.startPlacing(first.id); app.toast(count > 1 ? 'Variaciones añadidas. Usa Sembrar para repartirlas.' : 'Planta añadida a la biblioteca.', 'ok'); }
    };
    const tall = slider('Altura del árbol de la foto', height, { min: 1, max: 60, step: 0.5, unit: 'm' }, (v) => (height = v));
    const d = dialog('Crear planta', h('.cols', {}, h('.stack', {}, h('.row', {}, seg({ modelo: 'Árboles', cesped: 'Césped, flores y arbustos' }, 'modelo', (v) => { kind = v; group = 'Todos'; pick = 0; photo = null; show(); }), groups, h('input', { type: 'search', placeholder: 'Buscar…', oninput: (e) => { text = e.target.value.toLowerCase(); show(); } })), grid),
      h('.stack', { style: 'position:sticky;top:0' }, chosen, h('.field', {}, h('span', {}, 'Semilla'), h('.row', {}, seed, h('button', { style: 'flex:none', title: 'Otra semilla', 'aria-label': 'Otra semilla', onclick: () => (seed.value = randomSeed()) }, icon('dice')))), h('.field', {}, h('span', {}, 'Detalle en el editor'), seg({ alto: 'Alto', medio: 'Medio', ligero: 'Ligero' }, detail, (v) => (detail = v)), h('span.note', {}, 'Es el que llega a Unity y Unreal. A Godot va siempre la versión para juegos, con viento, sonido y varios niveles de detalle.')), slider('Variaciones', count, { min: 1, max: 6, step: 1 }, (v) => (count = v)), tall,
        h('button', { onclick: async () => { const f = await window.api.pickPhoto(); if (f) { kind = 'modelo'; photo = f; show(); } } }, 'Árbol a partir de una foto…'), h('button', { onclick: () => window.api.openTool('arboles').catch((e) => app.toast(e.message, 'error')) }, 'Abrir el Generador completo'))), { width: 1060, footer: [h('button.primary', { onclick: () => make() }, 'Crear')] }); show();
  }
  async function envDialog() {
    if (await missing('entorno')) return; const L = await toolData(), sel = { cielo: null, clima: null, agua: null, ...app.doc.env.entorno }; let tab = 'cielo'; const grid = h('.grid', { style: '--cell:158px;min-height:46vh' }), sum = h('span.note', { style: 'flex:1' });
    const show = () => {
      const none = h('button.card', { class: sel[tab] ? '' : 'on', onclick: () => { sel[tab] = null; show(); } }, h('.sprite', { style: 'aspect-ratio:208/132;background:#3a3f3b' }), h('span', {}, 'Ninguno'));
      grid.replaceChildren(none, ...L[tab].map(([n], i) => h('button.card', { title: n, class: sel[tab] === n ? 'on' : '', onclick: () => { sel[tab] = n; show(); } }, sprite(tab, i, L[tab].length, '208/132'), h('span', {}, n))));
      sum.textContent = ['cielo', 'clima', 'agua'].map((k) => `${k[0].toUpperCase() + k.slice(1)}: ${sel[k] || 'ninguno'}`).join(' · ');
    };
    const d = dialog('Cielo, clima y agua', [h('.row', {}, seg({ cielo: 'Cielo', clima: 'Clima', agua: 'Agua' }, tab, (v) => { tab = v; show(); }), h('button', { style: 'flex:none', onclick: () => window.api.openTool('entorno').catch((e) => app.toast(e.message, 'error')) }, 'Abrir Entorno Studio completo')), h('p.note', {}, 'Aquí ves el cielo y su luz. La lluvia, las nubes en movimiento y las olas aparecen en el juego, y completas solo en Godot.'), grid], { width: 1040, footer: [sum, h('button.primary', { onclick: () => { d.close(); run('Preparando el entorno…', async () => { await app.setEntorno(sel); render(); }); } }, 'Aplicar')] }); show();
  }

  // ---------- galería de semillas ----------
  const thumbs = new Map(), seedKey = (p) => `${p.type}|${p.seed}|${p.height}|${p.scale}|${p.erosion}|${p.palette}|${p.sea}`;
  async function fill(jobs, alive) { for (const [img, p] of jobs) { if (!alive()) return; const k = seedKey(p); if (!thumbs.has(k)) { await nextFrame(); thumbs.set(k, presetThumb(p)); } img.src = thumbs.get(k); } }
  function newMap(first = false) {
    let picked = PRESETS.find((p) => p.group === 'Para juegos'), res = 513, style = 'realista', open = true, trees = true; const mapName = h('input', { type: 'text', value: 'Mapa nuevo' }), seed = h('input', { type: 'text', value: picked.seed }), jobs = [], cards = [], detail = select(DETAIL, res, (v) => (res = +v)), size = select(SIZES, picked.size || 512, () => {});
    const pick = (p, card) => { picked = p; seed.value = p.seed ?? ''; seed.disabled = !p.type || !!p.relief; size.value = p.size || 512; if (p.res) detail.value = res = p.res; cards.forEach((c) => c.classList.toggle('on', c === card)); };
    const make = (p) => { const img = h(p.type ? 'img' : '.ph', { alt: '' }); if (p.type) jobs.push([img, p]); const c = h('button.card.wide', { title: p.name, class: p === picked ? 'on' : '', onclick: () => pick(p, c), ondblclick: () => create() }, img, h('span', {}, p.name), h('small', {}, p.type ? p.relief ? 'Relieve tuyo' : `Semilla ${p.seed}` : 'Desde cero')); cards.push(c); return c; };
    const groups = [...new Set(PRESETS.map((p) => p.group))].map((g, i, all) => [h('h2', {}, g), h('.grid', { style: '--cell:165px' }, PRESETS.filter((p) => p.group === g).map(make), i === all.length - 1 && make({ name: 'Terreno plano', type: null }))]);
    const create = async () => {
      if (!(await discard())) return; d.close();
      await run('Creando el mapa…', async (say) => {
        const p = picked, m = +size.value, terrain = p.type ? buildPreset({ ...p, seed: seed.value }, m, res) : new Terrain(m, res), sea = terrain.seaLevel ?? null;
        const doc = app.blankDoc({ name: mapName.value.trim() || 'Mapa nuevo', terrain, style, env: { ...p.env, ...(sea !== null ? { water: true, waterLevel: Math.round(sea * 10) / 10 } : {}) } });
        Object.assign(doc.grass, p.blades); if (p.grass) coverGrass(terrain, p.grass, sea);
        if (style === 'realista') for (const [i, id] of Object.entries(p.layers || {})) doc.layers[i].catalog = id;
        await app.setDoc(doc);
        if (p.type) Object.assign(gen, { type: p.type, seed: seed.value, ...(p.relief ? { height: 60, scale: 3, erosion: 0.3 } : { height: Math.round(p.height * (m / 512) ** 0.6), scale: p.scale, erosion: p.erosion }), palette: p.palette });
        if (trees && p.trees) { await say('Sembrando vegetación…'); const c = app.scatter, keep = [c.spacing, c.assets]; c.assets = new Set(); for (const i of p.trees) c.assets.add((await app.ensureAsset(`cat:${i}`)).id); c.spacing = Math.max(7, m / 70); app.scatterAll(hashSeed(seed.value)); [c.spacing, c.assets] = keep; app.history.clear(); app.emit('history'); }
        app.setDirty(false); render();
      });
    };
    const d = dialog('Nuevo mapa', h('.cols', {}, h('.stack', {}, groups), h('.stack', { style: 'position:sticky;top:0' }, h('.field', {}, h('span', {}, 'Nombre'), mapName), h('.field', {}, h('span', {}, 'Semilla'), seed, h('span.note', {}, 'Número o palabra. Cámbiala para obtener otro mapa del mismo tipo.')), h('.field', {}, h('span', {}, 'Tamaño'), size), h('.field', {}, h('span', {}, 'Detalle'), detail), h('.field', {}, h('span', {}, 'Texturas'), seg(Object.fromEntries(Object.entries(TEXTURE_SETS).map(([k, s]) => [k, s.name])), style, (v) => (style = v))), check('Añadir árboles y rocas', trees, (v) => (trees = v)))), { width: 1060, onclose: () => (open = false), footer: [!first && h('button', { onclick: () => d.close() }, 'Cancelar'), h('button', { onclick: () => { d.close(); openMap(); } }, 'Abrir un mapa…'), h('button.primary', { onclick: create }, 'Crear mapa')].filter(Boolean) });
    fill(jobs, () => open);
  }
  function variations() {
    let open = true; const grid = h('.grid', { style: '--cell:190px' }), sea = app.doc.env.water ? app.doc.env.waterLevel : null;
    const roll = () => { const jobs = []; grid.replaceChildren(...Array.from({ length: 12 }, () => { const seed = String(randomSeed()), img = h('img', { alt: '' }); jobs.push([img, { ...gen, seed, sea, snow: 0.72 }]); return h('button.card.wide', { onclick: () => { gen.seed = seed; d.close(); run('Generando el terreno…', () => { app.terrainOp('generar terreno', (t) => { generate(t, gen); if (gen.paint) autoPaint(t, { seed, palette: gen.palette, sea }); }); render(); }); } }, img, h('span', {}, `Semilla ${seed}`)); })); fill(jobs, () => open && grid.contains(jobs[0][0])); };
    const d = dialog(`Variaciones de ${TYPES[gen.type].toLowerCase()}`, grid, { width: 900, onclose: () => (open = false), footer: [h('button', { onclick: roll }, 'Mostrar otras')] }); roll();
  }

  // ---------- exportar ----------
  function exportDialog() {
    const info = { godot: 'Escena .tscn con terreno, colisiones, pasto con viento y objetos. Si la carpeta no es un proyecto, crea uno.', unity: 'Terrain nativo con capas y pasto. Se importa desde el menú TerraForja de Unity.', unreal: 'Script que monta el mapa en el nivel, más el mapa de alturas para un Landscape nativo.', glb: 'Un único archivo 3D para Blender u otros programas.' };
    const go = (engine) => run('Exportando…', async (say) => {
      const s = slug(app.doc.name), target = await window.api.exportTarget(engine, s); if (!target) return;
      if (target.exists && !(await window.api.confirm('Ya hay un mapa exportado con este nombre', 'Se sustituirán sus archivos. Los cambios que hayas hecho dentro de ellos se perderán.', 'Sustituir'))) return;
      if (engine !== 'glb' && engine !== 'godot' && !target.found && !(await window.api.confirm(`Esa carpeta no parece un proyecto de ${ENGINES[engine]}`, 'Se exportará igualmente y podrás copiar la carpeta a tu proyecto.', 'Exportar aquí'))) return;
      const refs = [...app.doc.assets.values()].map((a) => a.refs?.[engine]).filter(Boolean), found = target.found ? await window.api.refsExist(engine, target.root, refs) : {};
      let entorno = null; if (app.doc.env.entorno && engine !== 'glb') { await say('Preparando cielo, clima y agua…'); entorno = await window.api.makeEnvironment(app.doc.env.entorno); }
      await say('Preparando modelos y texturas…'); const { files, warnings } = await exportMap(engine, app.doc, app.view.terrainView, { base: target.base, refOk: (r) => !!found[r], layerBytes: (i) => app.layerJpg(i), entorno, inProject: !!target.root });
      await say('Escribiendo archivos…'); await window.api.writeExport([...files], target.root, engine === 'godot' && !target.found ? `config_version=5\n\n[application]\n\nconfig/name=${JSON.stringify(app.doc.name)}\nrun/main_scene="${target.base}/mapa.tscn"\nconfig/features=PackedStringArray("4.3")\n` : null);
      d.close(); const steps = { godot: `Abre el proyecto en Godot y usa la escena ${target.base}/mapa.tscn. Si quieres añadir cosas en Godot, instánciala dentro de otra escena: así podrás volver a exportar sin perder tu trabajo.`, unity: 'En Unity, espera a que termine de importar y elige el menú TerraForja > Importar mapa… Después selecciona el archivo mapa.json de la carpeta exportada.', unreal: 'En Unreal, activa el plugin Python Editor Script Plugin y ejecuta importar_en_unreal.py desde Herramientas > Ejecutar script de Python. En LEEME.txt tienes los valores para un Landscape nativo.', glb: 'Ya puedes abrir el archivo en Blender o en cualquier visor.' }[engine];
      dialog(`Exportado para ${ENGINES[engine]}`, [h('p', {}, steps), h('p.note', { style: 'user-select:text;overflow-wrap:anywhere' }, target.dir), ...warnings.map((w) => h('p', { style: 'color:var(--warn)' }, w))], { width: 560, footer: [h('button.primary', { onclick: () => window.api.showFolder() }, 'Abrir carpeta')] });
    });
    const d = dialog('Exportar mapa', h('.stack', {}, Object.entries(ENGINES).map(([k, n]) => h('button', { style: 'text-align:left;padding:12px 14px', 'data-engine': k, onclick: () => go(k) }, h('h2', { style: 'font-size:14px' }, n), h('span.note', {}, info[k])))), { width: 540 });
  }

  // ---------- guía ----------
  function guide() {
    const T = [['generate', 'Empieza por una semilla', 'Es más rápido corregir un terreno con vida que partir de una llanura. Elige un relieve parecido a lo que imaginas, prueba variaciones y pasa a esculpir.'], ['raise', 'De lo grande a lo pequeño', 'Primero coloca las masas con Elevar, pincel grande (80 m o más) y poca fuerza. Después las formas medianas. El detalle fino va al final, porque cada pasada grande lo borra.'], ['stamp', 'Construye con sellos', 'Superpón varias montañas de distinto tamaño y giro en lugar de una sola. Tres sellos que se solapan parecen una cordillera; uno suelto parece un cono.'], ['erosion', 'Erosiona siempre', 'La lluvia abre barrancos y acumula sedimento al pie. Es lo que más realismo aporta. Aplícala después de las formas grandes y antes de los caminos.'], ['cliff', 'Acantilados creíbles', 'Pasa Acantilado sobre una ladera y luego Rugosidad con fuerza baja en la pared. Remata el borde superior con un toque de Suavizar.'], ['terrace', 'Estratos y mesetas', 'Terrazas con escalones de 6 a 10 m da un cañón; con 1 o 2 m, campos de cultivo. Baja la fuerza para que no queden perfectas.'], ['level', 'Zonas para jugar', 'Reserva áreas llanas con Altura fija para pueblos, combates o edificios. Un personaje suele subir hasta unos 45 grados: usa Probar para comprobarlo.'], ['river', 'Agua que tiene sentido', 'Traza los ríos de arriba abajo, siguiendo los valles. Sube después el nivel del agua en Ambiente hasta que llene el cauce.'], ['road', 'Guía la mirada', 'Un camino debe rodear las cuestas, no cruzarlas. Que apunte hacia algo reconocible a lo lejos, como una torre o un pico.'], ['smooth', 'Texturas y remate', 'Usa la pintura automática como base y corrige a mano los bordes. Mezcla dos texturas parecidas en cada zona y termina con pasto, rocas y árboles en grupos, dejando claros.']];
    const K = [['Clic derecho + WASD', 'Volar (Q y E bajan y suben)'], ['Rueda / central', 'Acercar / desplazar'], ['Alt + clic', 'Orbitar'], ['1 a 8', 'Cambiar de herramienta'], ['[ y ]', 'Tamaño del pincel'], ['Mayús', 'Invertir el pincel'], ['W, E, R', 'Mover, rotar, escalar'], ['F', 'Enfocar la selección'], ['G', 'Apoyar en el suelo'], ['Ctrl+D / Supr', 'Duplicar / eliminar'], ['Ctrl+Z / Ctrl+Y', 'Deshacer / rehacer'], ['F5', 'Probar el mapa a pie']];
    dialog('Guía de escultura', [h('.guide', {}, T.map(([id, t, x]) => [lazyThumb(() => toolThumb(id)), h('h2', {}, t), h('p', {}, x)])), h('h2', { style: 'font-size:15px' }, 'Atajos'), h('.keys', {}, K.map(([k, t]) => [h('span', {}, h('kbd', {}, k)), h('span', {}, t)])), h('p.note', {}, 'Modelos: Nature Kit de Kenney (CC0). Texturas: Poly Haven, ambientCG y OpenGameArt (CC0). Autores en CREDITOS.md.')], { width: 760 });
  }

  // ---------- eventos ----------
  app.on('toast', ({ text, kind }) => { const e = h('.toast', { class: kind }, text); toasts.append(e); while (toasts.children.length > 4) toasts.firstChild.remove(); setTimeout(() => e.remove(), kind === 'error' || kind === 'warn' ? 7000 : 2600); });
  app.on('mode', () => { render(); if (app.mode === 'select') library(); }); app.on('path layers', render); app.on('assets', () => { library(); if (app.mode === 'scatter') render(); }); app.on('library', (c) => { cat = c; library(); });
  app.on('selection objects', () => { outliner(); properties(); }); let tick = 0; app.on('transform', () => { if (!tick) tick = requestAnimationFrame(() => { tick = 0; if (!props.contains(document.activeElement)) properties(); }); });
  app.on('history', () => { undo.disabled = !app.history.undoStack.length; redo.disabled = !app.history.redoStack.length; });
  app.on('doc', () => { name.value = app.doc.name; render(); library(); outliner(); properties(); });
  app.on('cursor', (p) => { sPos.textContent = p ? `X ${p[0].toFixed(1)}  Y ${p[1].toFixed(1)}  Z ${p[2].toFixed(1)}  Pendiente ${app.doc.terrain.slopeAt(p[0], p[2]).toFixed(0)}°` : ''; });
  app.on('open-request', openMap); app.on('image-dropped', (f) => { app.setMode('paint'); app.setLayer(app.paint.layer, { bytes: new Uint8Array(f.data), catalog: null, name: f.name }); });
  addEventListener('dragover', (e) => { e.preventDefault(); if (app.placing && viewBox.contains(e.target)) app.moveGhost(e); });
  addEventListener('drop', async (e) => { e.preventDefault(); if (e.dataTransfer.files.length) { const f = await window.api?.readDropped(e.dataTransfer.files); if (f?.length) run('Importando…', () => app.importFiles(f)); } else if (e.dataTransfer.types.includes('text/x-recurso') && app.placing && viewBox.contains(e.target)) { app.dropAsset(e); app.stopPlacing(); } });
  addEventListener('keydown', (e) => {
    if (document.querySelector('dialog[open], .busy')) return; const typing = /INPUT|SELECT|TEXTAREA/.test(e.target.tagName) && e.target.type !== 'range', k = e.key.toLowerCase();
    if (e.ctrlKey || e.metaKey) { const f = { s: () => save(e.shiftKey), o: () => openMap(), n: () => newMap(), e: () => exportDialog(), ...(typing ? {} : { z: () => (e.shiftKey ? app.redo() : app.undo()), y: () => app.redo(), d: () => app.selection.size && app.duplicateSelected(), a: () => app.mode === 'select' && app.select([...app.doc.objects.values()].filter((o) => !o.scatter && !o.locked).map((o) => o.id)) }) }[k]; if (f) { e.preventDefault(); f(); } return; }
    if (e.key === 'F1') return guide(); if (e.key === 'F5') { e.preventDefault(); return app.view.rig.walking || app.view.rig.startWalk(); }
    if (typing || app.view.rig.active) return;
    const m = MODES.find((x) => x[2] === e.key); if (m) return app.setMode(m[0]);
    const b = { sculpt: app.brush, paint: app.paint, grass: app.grassBrush, scatter: app.scatter }[app.mode];
    if (b && (e.key === '[' || e.key === ']')) { b.radius = Math.min(app.doc.terrain.size / 2, Math.max(1, b.radius * (e.key === ']' ? 1.15 : 0.87))); const u = app.view.terrainView.uniforms.uBrush.value; if (u.w) { u.z = b.radius; app.view.invalidate(); } return render(); }
    if (k === 'escape') { if (app.placing) app.stopPlacing(); else if (app.mode === 'path') { app.path.points = []; app.drawPath(); render(); } else app.select([]); return; }
    if (app.mode === 'path' && k === 'enter') return app.applyPath(); if (app.mode === 'path' && k === 'backspace') { app.path.points.pop(); app.drawPath(); return render(); }
    if (app.placing && k === 'r') { app.place.yaw += Math.PI / 12; app.view.ghost.rotateY(Math.PI / 12); app.view.invalidate(); return render(); }
    if (app.mode !== 'select') return; ({ w: () => app.setGizmo('translate'), e: () => app.setGizmo('rotate'), r: () => app.setGizmo('scale'), f: () => app.focusSelected(), g: () => app.selection.size && app.groundSelected(), delete: () => app.selection.size && app.deleteSelected() })[k]?.();
  });
  document.addEventListener('pointerlockchange', render);
  window.api?.onSaveAndClose(async () => { if (await save()) window.api.closeNow(); }); window.api?.onOpenFile((f) => { document.querySelectorAll('dialog[open]').forEach((d) => d.close()); openMap(f); });
  return { newMap };
}

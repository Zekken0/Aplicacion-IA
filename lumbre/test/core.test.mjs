import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { tenderTablero } from '../core/tablero.js';
import { FUENTES, Proyecto, buscarIcono, elementoNuevo, colorLegible, idLibre, objetoDesdeIA, pantallaDesdeIA } from '../core/schema.js';
import { ESTILOS, HUDS, PLANTILLAS, agregarHUD, agregarPlantilla, aplicarEstilo, pantallaNueva, agregarSeccion, proyectoDe, proyectoEjemplo, quitarPantalla } from '../core/plantillas.js';
import { acomodar } from '../core/maletin.js';
import { aGodot, aUnreal, adornosUsados, escenaGodot, iconosUsados, tieneModelo, uxmlUnity } from '../core/exportar.js';
import { abrirProyecto, exportarProyecto, guardarProyecto, rutaSonido } from '../electron/disco.mjs';

const temporal = (t) => fs.mkdtemp(path.join(os.tmpdir(), 'lumbre-')).then((d) => { t.after(() => fs.rm(d, { recursive: true })); return d; });

test('el proyecto de ejemplo es válido y se guarda y abre igual', async (t) => {
  const d = await temporal(t), p = proyectoEjemplo();
  await guardarProyecto(d, p);
  assert.deepEqual(await abrirProyecto(d), p);
});
test('rechaza ids repetidos o que salgan de la carpeta', () => {
  const p = proyectoEjemplo();
  p.objetos[0].id = '../fuera';
  assert.equal(Proyecto.safeParse(p).success, false);
  p.objetos[0].id = p.objetos[1].id;
  assert.equal(Proyecto.safeParse(p).success, false);
});
test('los identificadores quitan acentos y no se repiten', () => {
  assert.equal(idLibre('Poción Ñandú!', new Set()), 'pocion_nandu');
  assert.equal(idLibre('Vida', new Set(['vida'])), 'vida_2');
});
test('busca iconos exactos y parecidos', () => {
  const n = ['health-potion', 'broadsword', 'potion-ball'];
  assert.equal(buscarIcono('Health Potion', n), 'health-potion');
  assert.equal(buscarIcono('red health potion', n), 'health-potion');
});
const elementoIA = { nombre: 'Vida', tipo: 'barra', ancla: 'abajo', x: 100, y: 50, ancho: 200, alto: 20, texto: '', icono: '', dato: 'jugador.vida', fuente: 'Cinzel', tamano: 0, color: 'rojo', fondo: '#000', borde: '#ffffff', grosorBorde: 1, radio: 2, valor: 3, columnas: 0, filas: 0, separacion: 0 };
test('escala las coordenadas de la IA y corrige valores fuera de rango', () => {
  const s = pantallaDesdeIA({ nombre: 'HUD', elementos: [elementoIA, elementoIA] }, { ancho: 960, alto: 540 }, { ancho: 1920, alto: 1080 }, (x) => x, 'hud');
  const [a, b] = s.elementos;
  assert.deepEqual([a.x, a.y, a.ancho, a.alto, a.valor, a.columnas, a.color, a.fondo], [200, 100, 400, 40, 1, 1, '#ffffff', '#000000']);
  assert.notEqual(a.id, b.id);
});
test('convierte un objeto de la IA', () => {
  const o = objetoDesdeIA({ nombre: 'Hacha', descripcion: '', tipo: 'arma', ranura: 'dos_manos', rareza: 'raro', icono: 'axe', nivel: 3.4, precio: -1, peso: 1, pila: 0, atributos: [{ clave: 'Daño', valor: 5 }],
    modelo: { base: 'hacha', largo: 9, ancho: 1, grosor: 1, colorPrincipal: '#ffffff80', colorSecundario: 'x', colorDetalle: '#123456', metal: 1, rugosidad: 0, brillo: 0 } }, new Set(), () => 'battle-axe');
  assert.deepEqual([o.nivel, o.precio, o.pila, o.modelo.largo, o.modelo.colorPrincipal, o.atributos[0].clave], [3, 0, 1, 3, '#ffffff', 'dano']);
});
test('escapa el texto del usuario al exportar', () => {
  const p = proyectoEjemplo(), s = p.pantallas[0];
  s.elementos.find((e) => e.tipo === 'texto').texto = 'a "b" \\ <c>';
  assert.match(escenaGodot(s, p), /text = "a \\"b\\" \\\\ <c>"/);
  assert.match(uxmlUnity(s, p), /text="a &quot;b&quot; \\ &lt;c&gt;"/);
});
test('Unreal recibe una fila por objeto', () => {
  const p = proyectoEjemplo();
  assert.equal(JSON.parse(aUnreal(p)[0].contenido)[0].Name, p.objetos[0].id);
});
test('exporta a los tres motores sin rutas rotas', async (t) => {
  const p = proyectoEjemplo();
  const binarios = { iconos: Object.fromEntries(iconosUsados(p).map((i) => [i, new Uint8Array([1])])), modelos: Object.fromEntries(p.objetos.filter(tieneModelo).map((o) => [o.id, new Uint8Array([1])])) };
  for (const motor of ['godot', 'unity', 'unreal']) {
    const d = await temporal(t), rutas = await exportarProyecto(d, motor, p, binarios);
    assert.ok(rutas.some((r) => r.endsWith('CREDITOS.txt')));
    for (const r of rutas.filter((x) => /\.(tscn|uxml)$/.test(x))) {
      const texto = await fs.readFile(path.join(d, r), 'utf8');
      for (const [, x] of texto.matchAll(/res:\/\/([^"]+)|database\/Assets\/([^')&]+)/g)) if (x) assert.ok(rutas.includes(x), x);
    }
    const ttf = await fs.readFile(path.join(d, rutas.find((r) => r.endsWith('.ttf'))));
    assert.equal(ttf.readUInt32BE(0), 0x00010000);
  }
});
test('cada categoría crea un proyecto válido que se exporta con su escena única', () => {
  for (const k of Object.keys(PLANTILLAS)) {
    const p = Proyecto.parse(proyectoDe(k, k)), archivos = aGodot(p);
    const juego = archivos.find((a) => a.ruta === 'lumbre/juego.tscn').contenido;
    for (const s of p.pantallas) assert.equal(juego.includes(`pantallas/${s.id}.tscn`), s.tipo !== 'seccion');
  }
});
test('añadir una sección reparte la ventana, y quitarla no deja referencias', () => {
  const p = proyectoDe('puzle', 'x');
  const v = agregarPlantilla(p, 'mmo') && p.pantallas.find((s) => s.tipo === 'ventana');
  const barra = v.elementos.find((e) => e.tipo === 'pestanas');
  const s = agregarSeccion(p, v, { nombre: 'Bestiario', clase: 'lista', estilo: p.estilos.find((e) => e.id === 'terror') });
  assert.equal(s.estilo, 'terror');
  assert.equal(s.elementos.find((e) => e.tipo === 'lista').categoria, 'Bestiario');
  assert.equal(barra.secciones.at(-1), s.id);
  assert.ok(s.elementos.some((e) => e.accion === 'cerrar'), 'su fondo no deja la ventana sin botón de cerrar');
  quitarPantalla(p, s.id);
  assert.ok(!barra.secciones.includes(s.id));
  quitarPantalla(p, v.id);
  assert.deepEqual(p.pantallas.map((x) => x.tipo), ['hud', 'hud']);
  Proyecto.parse(p);
});
test('todos los diseños y HUD se exportan, también en 3D', () => {
  const p = proyectoDe('mmo', 'x');
  for (const k of Object.keys(HUDS)) agregarHUD(p, k);
  for (const e of p.estilos) aplicarEstilo(pantallaNueva(p, e.nombre, { elementos: structuredClone(p.pantallas[0].elementos) }), e);
  const archivos = aGodot(Proyecto.parse(p)), de = (id) => archivos.find((a) => a.ruta === `lumbre/pantallas/${id}.tscn`).contenido;
  assert.match(de('inventario'), /metadata\/vista3d = true/);
  assert.match(de('hud_anillos'), /medidor\.gd/);
  assert.match(de('cristal'), /cristal\.gdshader/);
  assert.match(de('hud_discreto'), /metadata\/ocultar = 4/);
});
test('el maletín coloca sin solapar, gira si hace falta y omite lo que no cabe', () => {
  const o = (celdasAncho, celdasAlto) => ({ celdasAncho, celdasAlto });
  const r = acomodar([o(3, 2), o(1, 3), o(2, 1), o(4, 4)], 4, 3);
  assert.deepEqual(r.map((f) => [f.x, f.y, f.ancho, f.alto]), [[0, 0, 3, 2], [3, 0, 1, 3], [0, 2, 2, 1]]);
  assert.equal(acomodar([o(1, 3)], 3, 1)[0].girado, true);
});
test('los adornos y las fotos de objetos llegan al motor', async (t) => {
  const p = proyectoDe('expediente', 'x'), d = await temporal(t), uno = new Uint8Array([1]);
  const binarios = { iconos: Object.fromEntries(iconosUsados(p).map((i) => [i, uno])), modelos: Object.fromEntries(p.objetos.filter(tieneModelo).map((o) => [o.id, uno])), adornos: Object.fromEntries(adornosUsados(p).map((a) => [a.nombre, uno])) };
  await assert.rejects(exportarProyecto(d, 'godot', p, binarios), /Falta la imagen/);
  binarios.objetos = Object.fromEntries(p.objetos.map((o) => [o.id, uno]));
  const rutas = await exportarProyecto(d, 'godot', p, binarios);
  for (const r of rutas.filter((x) => x.endsWith('.tscn'))) for (const [, x] of (await fs.readFile(path.join(d, r), 'utf8')).matchAll(/res:\/\/([^"]+)/g)) assert.ok(rutas.includes(x), x);
});
test('secciones dentro de secciones se exportan y se quitan enteras', () => {
  const p = proyectoDe('aventura', 'x'), ids = () => p.pantallas.map((s) => s.id);
  const de = (id) => aGodot(p).find((a) => a.ruta === `lumbre/pantallas/${id}.tscn`).contenido;
  assert.match(de('inventario'), /pantallas\/armas\.tscn/);
  assert.match(de('armas'), /metadata\/filtro = "arma"/);
  assert.match(de('titulo_de_zona'), /metadata\/anuncio = true/);
  quitarPantalla(p, 'menu_de_aventura');
  assert.deepEqual(ids(), ['hud_de_aventura', 'titulo_de_zona']);
});
test('el tablero cuelga cada ficha de la suya, sin repetir ni perder ninguna', () => {
  const f = (id, enlace, icono = '') => ({ id, enlace, icono });
  const t = tenderTablero([f('caso', ''), f('nota', 'caso'), f('foto1', 'nota', 'key'), f('foto2', 'nota', 'key'), f('a', 'b'), f('b', 'a'), f('perdida', 'no_existe')]);
  assert.equal(new Set(t.map((x) => x.ficha.id)).size, 7);
  const de = (id) => t.find((x) => x.ficha.id === id);
  assert.deepEqual([de('caso').clase, de('nota').clase, de('foto1').clase], ['carpeta', 'nota', 'foto']);
  assert.equal(de('foto1').y, de('foto2').y);
  assert.equal(de('foto2').desde, 'foto1');
});
test('letras, imágenes y colores propios llegan a la exportación', async (t) => {
  const p = proyectoDe('puzle', 'x'), origen = await temporal(t), d = await temporal(t);
  await fs.mkdir(path.join(origen, 'recursos'));
  for (const x of ['letra.ttf', 'fondo.png']) await fs.writeFile(path.join(origen, 'recursos', x), 'x');
  const s = p.pantallas[0];
  s.elementos.push(elementoNuevo('texto', new Set(), { id: 'mio', fuente: 'propio/letra.ttf' }), elementoNuevo('adorno', new Set(), { id: 'fondo_mio', figura: 'imagen', imagen: 'propio/fondo.png' }));
  p.objetos[0].icono = 'propio/fondo.png'; p.rarezas.comun = '#010203';
  const uno = new Uint8Array([1]), binarios = { iconos: Object.fromEntries(iconosUsados(p).map((i) => [i, uno])), modelos: {}, objetos: {}, adornos: Object.fromEntries(adornosUsados(p).map((a) => [a.nombre, uno])) };
  await assert.rejects(exportarProyecto(d, 'godot', p, binarios), /Guarda el proyecto/);
  const rutas = await exportarProyecto(d, 'godot', p, binarios, origen);
  for (const r of ['lumbre/fuentes/propio_letra.ttf', 'lumbre/adornos/propio_fondo.png', 'lumbre/iconos/propio_fondo.png']) assert.ok(rutas.includes(r), r);
  assert.match(await fs.readFile(path.join(d, 'lumbre/objetos.json'), 'utf8'), /#010203/);
  s.elementos.at(-1).imagen = 'propio/../../x.png';
  assert.equal(Proyecto.safeParse(p).success, false);
});
test('la app empaquetada lleva todas las carpetas que usa', async () => {
  const { build, dependencies } = JSON.parse(await fs.readFile(new URL('../package.json', import.meta.url), 'utf8'));
  for (const c of ['dist', 'electron', 'core', 'sonidos']) assert.ok(build.files.includes(`${c}/**`), c);
  for (const f of Object.values(FUENTES)) assert.ok(dependencies[`@fontsource/${f.paquete}`], f.paquete);
});
test('la letra de la pestaña activa siempre se lee', () => {
  for (const e of ESTILOS) assert.notEqual(colorLegible(e.borde, e.borde), e.borde, e.id);
  assert.equal(colorLegible('#ffffff', '#000000'), '#ffffff');
});
test('abre proyectos guardados antes de haber fichas y estilos', () => {
  const p = proyectoEjemplo();
  delete p.fichas; delete p.estilos;
  for (const s of p.pantallas) { delete s.tipo; delete s.tecla; for (const e of s.elementos) delete e.secciones; }
  assert.equal(Proyecto.safeParse(p).success, true);
});
test('los sonidos no pueden salir de su carpeta', () => {
  assert.throws(() => rutaSonido('../../x.ogg', '/p'));
  assert.throws(() => rutaSonido('propio/../x.ogg', '/p'));
  assert.equal(rutaSonido('propio/a.wav', '/p'), path.join('/p', 'sonidos', 'a.wav'));
});

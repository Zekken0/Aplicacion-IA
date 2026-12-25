// Exportadores. Cada uno recibe el proyecto y devuelve [{ ruta, contenido }], sin tocar el disco.
import { CRISTAL, GD_ATRIBUTOS, GD_BASE, GD_ESCAPARATE, GD_JUEGO, GD_MALETIN, GD_MEDIDOR, GD_MINIMAPA, GD_OBJETIVOS, GD_PANEL3D, GD_PANTALLA, GD_TABLERO } from './godot.js';
import { adornoSVG, disenoPestanas, teclasSeccion, texturaSVG } from './adornos.js';
import { TARJETAS } from './tablero.js';
import { ANCLAS, CON_LETRA, FUENTES, LADOS, RAREZAS, activo, archivoPropio, colorActivo, colorContorno, colorLegible, esPropio, rejilla, slug, zona } from './schema.js';

const json = (v) => JSON.stringify(v, null, 2) + '\n';
export const tieneModelo = (o) => o.modelo.base !== 'ninguno' || o.modelo.archivo !== null;
export const archivoFuente = (f) => (esPropio(f) ? archivoPropio(f) : `${slug(f)}.ttf`);
export const archivoIcono = (i) => `iconos/${archivoPropio(i).replace(/\.\w+$/, '')}.png`;
/** Letras e imágenes que añadió el usuario: { recurso, ruta }. Los iconos propios los convierte la ventana. */
export const recursosPropios = (p) => [...new Map([...fuentesUsadas(p).filter(esPropio).map((f) => [f, `fuentes/${archivoPropio(f)}`]), ...p.pantallas.flatMap((s) => s.elementos.filter((e) => e.tipo === 'adorno' && e.figura === 'imagen' && e.imagen).map((e) => [e.imagen, `adornos/${archivoPropio(e.imagen)}`]))])].map(([recurso, ruta]) => ({ recurso, ruta }));
const conTextura = (e) => e.textura !== 'ninguna' && ['boton', 'pestanas', 'ranuras'].includes(e.tipo);
export const conFoto = (o) => o.imagen === 'modelo' && tieneModelo(o);
export function iconosUsados(p) {
  return [...new Set([...p.objetos.filter((o) => !conFoto(o)).map((o) => o.icono), ...p.pantallas.flatMap((s) => [s.tipo === 'seccion' ? s.icono : '', ...s.elementos.map((e) => ['icono', 'corazones'].includes(e.tipo) ? e.icono : '')]), ...p.fichas.map((f) => (enTablero(p, f) ? f.icono : ''))])].filter(Boolean);
}
const enTablero = (p, f) => p.pantallas.some((s) => s.elementos.some((e) => e.tipo === 'tablero' && e.categoria === f.categoria));
/** Dibujos vectoriales que la ventana convierte en PNG al exportar. */
export const adornosUsados = (p) => p.pantallas.flatMap((s) => s.elementos.flatMap((e) => {
  const n = `${s.id}__${e.id}`, g = rejilla(e), lista = [];
  const pon = (sufijo, ancho, alto, svg) => lista.push({ nombre: n + sufijo, ancho: Math.max(1, Math.round(ancho)), alto: Math.max(1, Math.round(alto)), svg });
  if (e.tipo === 'adorno' && e.figura !== 'imagen') pon('', e.ancho, e.alto, adornoSVG(e));
  if (conTextura(e)) { const [w, h] = medidaTextura(e, g); pon('__tx', w, h, texturaSVG(e.textura, Math.round(w), Math.round(h), '#ffffff')); }
  if (e.tipo === 'ranuras' && e.seleccionada === 'enso') pon('__enso', 160, 160, adornoSVG({ figura: 'enso', ancho: 160, alto: 160, color: '#ffffff' }));
  if (e.tipo === 'tablero') for (const [k, [w, h]] of Object.entries(TARJETAS)) pon(`__${k}`, w, h, adornoSVG({ figura: k, ancho: w, alto: h, color: colorTarjeta(e, k) }));
  return lista;
}));
/** Tamaño de cada pincelada: un botón, una pestaña o una casilla. */
export const medidaTextura = (e, g = rejilla(e)) => (e.tipo === 'ranuras' ? [g.an, g.al] : e.tipo === 'pestanas' ? (e.alto > e.ancho ? [e.ancho, 64] : [Math.max(60, e.ancho / Math.max(1, e.secciones.length)), e.alto]) : [e.ancho, e.alto]);
/** Carpeta del color del borde; notas y fotos, del color del fondo. */
export const colorTarjeta = (e, clase) => (clase === 'carpeta' ? e.borde : e.fondo).slice(0, 7);
export const fuentesUsadas = (p) => [...new Set(p.pantallas.flatMap((s) => s.elementos.filter((e) => CON_LETRA.includes(e.tipo)).map((e) => e.fuente)))];
/** Pantallas que muestra una barra de pestañas, sin las que ya no existan. */
export const seccionesDe = (p, e) => e.secciones.map((x) => p.pantallas.find((s) => s.id === x)).filter((s) => s?.tipo === 'seccion');
const sonidosDe = (p, s) => p.estilos.find((e) => e.id === s.estilo)?.sonidos ?? {};
export const archivoSonido = (x) => x.replace('propio/', 'propio_');
export const sonidosUsados = (p) => [...new Set(p.pantallas.flatMap((s) => Object.values(sonidosDe(p, s))))].filter(Boolean);

const fichasPlanas = (p) => p.fichas.map((f) => ({ ...f, icono: f.icono && enTablero(p, f) ? archivoIcono(f.icono) : '', foto: esPropio(f.icono) }));
const objetosPlanos = (p) => p.objetos.map((o) => ({
  id: o.id, nombre: o.nombre, descripcion: o.descripcion, tipo: o.tipo, ranura: o.ranura, rareza: o.rareza, colorRareza: p.rarezas?.[o.rareza] ?? RAREZAS[o.rareza],
  nivel: o.nivel, precio: o.precio, peso: o.peso, pila: o.pila, atributos: o.atributos,
  celdasAncho: o.celdasAncho, celdasAlto: o.celdasAlto, foto: conFoto(o) || esPropio(o.icono),
  icono: conFoto(o) ? `objetos/${o.id}.png` : o.icono ? archivoIcono(o.icono) : '', modelo: tieneModelo(o) ? `modelos/${o.id}.glb` : '',
}));

export const CREDITOS = `Recursos incluidos por Lumbre

Iconos: game-icons.net (Lorc, Delapouite y colaboradores), licencia CC BY 3.0.
  https://game-icons.net  -  https://creativecommons.org/licenses/by/3.0/
  Debes mantener este crédito en tu juego. Los iconos se han convertido a PNG.

Fuentes (${Object.keys(FUENTES).filter((f) => f !== 'Special Elite').join(', ')}): SIL Open Font License 1.1.
  https://openfontlicense.org
Fuente Special Elite: Apache License 2.0.
  https://www.apache.org/licenses/LICENSE-2.0

Sonidos: Kenney (www.kenney.nl), Creative Commons CC0. El crédito es opcional.
  Los que empiezan por "terror_" son versiones de Lumbre de esos sonidos; los "retro_" los genera Lumbre.
  Los que empiezan por "propio_" los añadiste tú: revisa su licencia. Lo mismo con tus letras e imágenes.

Los modelos base los genera Lumbre y son tuyos.
`;

/* ---------- Godot 4 ---------- */
const gstr = (s) => `"${String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
const num = (n) => String(+Number(n).toFixed(4));
function gcolor(hex) {
  const v = [1, 3, 5, 7].map((i) => hex.length > i ? parseInt(hex.slice(i, i + 2), 16) / 255 : 1);
  return `Color(${v.map(num).join(', ')})`;
}

/** Un HUD con datos «anuncio.…» solo aparece al llamar a anunciar(). */
export const esAnuncio = (s) => s.tipo === 'hud' && s.elementos.some((e) => e.dato.startsWith('anuncio.'));

/** Una tecla dibujada: cuadrado claro con la letra oscura. */
function teclaGodot(e, padre, nombre, texto, x, y, ancho, alto, fuente, caja) {
  return [`[node name="${nombre}" type="Label" parent="${padre}"]`, 'layout_mode = 0', `offset_left = ${num(x)}`, `offset_top = ${num(y)}`, `offset_right = ${num(x + ancho)}`, `offset_bottom = ${num(y + alto)}`, 'mouse_filter = 2',
    `theme_override_fonts/font = ${fuente}`, `theme_override_font_sizes/font_size = ${Math.round(alto * 0.68)}`, `theme_override_colors/font_color = ${gcolor(colorLegible('#14171a', e.colorTecla))}`, `theme_override_styles/normal = ${caja({ ...e, textura: 'ninguna', grosorBorde: 0, radio: 2, relieve: 0, sombra: 0, inclinado: 0 }, e.colorTecla)}`,
    'horizontal_alignment = 1', 'vertical_alignment = 1', `text = ${gstr(texto)}`].join('\n');
}

export function escenaGodot(s, p) {
  const ext = [], sub = [], nodos = [], secciones = [];
  const idsExt = new Map();
  const recurso = (tipo, ruta) => {
    if (!idsExt.has(ruta)) {
      idsExt.set(ruta, `r${idsExt.size + 1}`);
      ext.push(`[ext_resource type="${tipo}" path="res://lumbre/${ruta}" id="${idsExt.get(ruta)}"]`);
    }
    return `ExtResource("${idsExt.get(ruta)}")`;
  };
  const caja = (e, fondo, borde = e.grosorBorde, margen = 0) => {
    if (conTextura(e)) {
      const idTx = `caja${sub.length + 1}`;
      sub.push([`[sub_resource type="StyleBoxTexture" id="${idTx}"]`, `texture = ${recurso('Texture2D', `adornos/${s.id}__${e.id}__tx.png`)}`, `modulate_color = ${gcolor(fondo)}`].join('\n'));
      return `SubResource("${idTx}")`;
    }
    // Con dos vértices por esquina el redondeo queda en un corte recto.
    const idCaja = `caja${sub.length + 1}`;
    const lados = ['left', 'top', 'right', 'bottom'], esq = ['top_left', 'top_right', 'bottom_right', 'bottom_left'];
    sub.push([`[sub_resource type="StyleBoxFlat" id="${idCaja}"]`, `bg_color = ${gcolor(fondo)}`,
      ...lados.map((l) => `border_width_${l} = ${Math.round(borde + (l === 'bottom' && borde ? e.relieve : 0))}`), `border_color = ${gcolor(e.borde)}`,
      ...esq.map((l) => `corner_radius_${l} = ${Math.round(e.radio)}`),
      ...(e.forma === 'cortada' ? ['corner_detail = 1'] : []),
      ...(e.inclinado ? [`skew = Vector2(${num(Math.tan(e.inclinado * Math.PI / 180))}, 0)`] : []),
      ...(e.sombra ? ['shadow_color = Color(0, 0, 0, 0.35)', `shadow_size = ${Math.round(e.sombra)}`, `shadow_offset = Vector2(0, ${num(e.sombra / 3)})`] : []),
      ...(margen ? lados.map((l) => `content_margin_${l} = ${margen}.0`) : [])].join('\n'));
    return `SubResource("${idCaja}")`;
  };
  const guion = recurso('Script', 'pantalla.gd');
  for (const e of s.elementos) {
    const [ax, ay] = ANCLAS[e.ancla];
    let { x, y, ancho, alto } = e;
    const props = [], hijos = [];
    const letra = () => recurso('FontFile', `fuentes/${archivoFuente(e.fuente)}`);
    let tipo = 'Panel';
    const contorno = (...claves) => (e.contorno ? [`theme_override_constants/outline_size = ${Math.round(e.contorno * 1.3)}`, ...claves.map((k) => `theme_override_colors/${k} = ${gcolor(colorContorno(e.color))}`)] : []);
    const fuente = () => props.push(`theme_override_fonts/font = ${recurso('FontFile', `fuentes/${archivoFuente(e.fuente)}`)}`, `theme_override_font_sizes/font_size = ${Math.round(e.tamano)}`, `theme_override_colors/font_color = ${gcolor(e.color)}`, ...contorno('font_outline_color'));
    if (e.tipo === 'panel') {
      props.push(`theme_override_styles/panel = ${caja(e, e.fondo)}`);
      if (e.desenfoque) {
        const m = `cristal${sub.length + 1}`;
        sub.push([`[sub_resource type="ShaderMaterial" id="${m}"]`, `shader = ${recurso('Shader', 'cristal.gdshader')}`, `shader_parameter/radio = ${num(e.desenfoque)}`, `shader_parameter/opacidad = ${gcolor(e.fondo).split(', ').at(-1).slice(0, -1)}`, `shader_parameter/gris = ${num(e.gris)}`].join('\n'));
        props.push(`material = SubResource("${m}")`);
      }
    }
    if (['anillo', 'orbe', 'corazones'].includes(e.tipo) || (e.tipo === 'barra' && (e.segmentos > 1 || e.desdeCentro))) {
      tipo = 'Control';
      props.push(`script = ${recurso('Script', 'medidor.gd')}`, `forma = "${e.tipo}"`, `desde_centro = ${e.desdeCentro}`, `columnas = ${e.columnas}`, `imagen_borde = ${gcolor(e.borde)}`, ...(e.tipo === 'corazones' && e.icono ? [`imagen = ${recurso('Texture2D', archivoIcono(e.icono))}`] : []), `valor = ${num(e.valor)}`, `segmentos = ${e.segmentos}`, `grosor = ${num(e.grosor)}`, `hueco = ${num(e.separacion)}`, `arco = ${num(e.arco)}`, `inicio = ${num(e.inicio)}`, `color = ${gcolor(e.color)}`, `fondo = ${gcolor(e.fondo)}`);
      if (e.tipo === 'barra') props.push(`caja_vacia = ${caja(e, e.fondo)}`, `caja_llena = ${caja(e, e.color)}`);
    } else if (e.tipo === 'barra') {
      tipo = 'ProgressBar';
      props.push(`theme_override_styles/background = ${caja(e, e.fondo)}`, `theme_override_styles/fill = ${caja(e, e.color)}`,
        // Sin esto el texto oculto impone una altura mínima a las barras finas.
        'theme_override_font_sizes/font_size = 1',
        'max_value = 1.0', 'step = 0.001', `value = ${num(e.valor)}`, 'show_percentage = false');
    }
    if (e.tipo === 'texto') { tipo = 'Label'; fuente(); props.push(`text = ${gstr(e.texto)}`, 'vertical_alignment = 1', 'clip_text = true', ...(e.centrado ? ['horizontal_alignment = 1'] : [])); }
    if (e.tipo === 'boton') {
      tipo = 'Button'; fuente();
      props.push(`theme_override_colors/font_hover_color = ${gcolor(colorActivo(e))}`, `theme_override_colors/font_pressed_color = ${gcolor(colorActivo(e))}`);
      const normal = caja(e, e.fondo), encendido = caja(e, activo(e));
      props.push(`theme_override_styles/normal = ${normal}`, `theme_override_styles/hover = ${encendido}`, `theme_override_styles/pressed = ${encendido}`, 'focus_mode = 0', `text = ${gstr(e.texto)}`,
        ...(e.tecla ? ['alignment = 0', `metadata/tecla = ${gstr(e.tecla)}`] : []),
        `metadata/accion = ${gstr(e.accion)}`, ...(e.accion === 'abrir' ? [`metadata/destino = ${gstr(e.destino)}`] : []));
    }
    if (e.tipo === 'boton' && e.tecla) {
      // La tecla va dibujada delante del texto, y el texto deja su hueco.
      const lado = Math.min(e.alto * 0.62, e.tamano * 1.35), ancha = lado * Math.max(1, e.tecla.length * 0.45);
      const hueco = caja(e, e.fondo, e.grosorBorde).match(/"(.+)"/)[1], i = sub.findIndex((x) => x.includes(`id="${hueco}"`));
      sub[i] += `\ncontent_margin_left = ${num(ancha + e.tamano * 0.9)}`;
      props.splice(props.findIndex((x) => x.startsWith('theme_override_styles/normal')), 1, `theme_override_styles/normal = SubResource("${hueco}")`);
      const encendido = caja(e, activo(e)).match(/"(.+)"/)[1]; sub[sub.findIndex((x) => x.includes(`id="${encendido}"`))] += `\ncontent_margin_left = ${num(ancha + e.tamano * 0.9)}`;
      for (const k of ['hover', 'pressed']) props.splice(props.findIndex((x) => x.startsWith(`theme_override_styles/${k}`)), 1, `theme_override_styles/${k} = SubResource("${encendido}")`);
      hijos.push(teclaGodot(e, e.id, 'tecla', e.tecla, e.tamano * 0.35, (e.alto - lado) / 2, ancha, lado, letra(), caja));
    }
    if (e.tipo === 'adorno') { tipo = 'TextureRect'; const ruta = e.figura === 'imagen' ? e.imagen && `adornos/${archivoPropio(e.imagen)}` : `adornos/${s.id}__${e.id}.png`; props.push(...(ruta ? [`texture = ${recurso('Texture2D', ruta)}`] : []), 'expand_mode = 1', ...(e.figura === 'imagen' ? [`self_modulate = ${gcolor('#ffffff' + e.color.slice(7))}`] : [])); }
    if (e.tipo === 'maletin') {
      tipo = 'Control';
      const g = rejilla(e), mezcla = (n) => caja({ ...e, relieve: 0 }, activo(e).slice(0, 7) + n);
      x += g.dx; y += g.dy; ancho = g.lado * e.columnas + e.separacion * (e.columnas - 1); alto = g.lado * e.filas + e.separacion * (e.filas - 1);
      props.push(`script = ${recurso('Script', 'maletin.gd')}`, `columnas = ${e.columnas}`, `filas = ${e.filas}`, `lado = ${g.lado}.0`, `separacion = ${num(e.separacion)}`, `tamano = ${Math.round(e.tamano)}`, `color = ${gcolor(e.color)}`, `fuente = ${letra()}`,
        `caja = ${caja(e, e.fondo)}`, `caja_objeto = ${mezcla('38')}`, `caja_elegida = ${mezcla('88')}`, `color_tecla = ${gcolor(e.colorTecla)}`, 'metadata/maletin = true');
    }
    if (e.tipo === 'minimapa') { tipo = 'Control'; props.push(`script = ${recurso('Script', 'minimapa.gd')}`, `redondo = ${e.redondo}`, `alcance = ${num(e.alcance)}`, `fondo = ${gcolor(e.fondo)}`, `borde = ${gcolor(e.borde)}`, `grosor = ${num(Math.max(1, e.grosorBorde))}`, `color = ${gcolor(e.color)}`); }
    if (e.tipo === 'tablero') { tipo = 'Control'; props.push('clip_contents = true', `script = ${recurso('Script', 'tablero.gd')}`, `categoria = ${gstr(e.categoria)}`, ...Object.keys(TARJETAS).map((k) => `${k} = ${recurso('Texture2D', `adornos/${s.id}__${e.id}__${k}.png`)}`), `fuente = ${letra()}`, `tamano = ${Math.round(e.tamano)}`, `color = ${gcolor(e.color)}`, `hilo = ${gcolor(activo(e))}`); }
    if (e.tipo === 'objetivos') { tipo = 'Control'; props.push(`script = ${recurso('Script', 'objetivos.gd')}`, `categoria = ${gstr(e.categoria)}`, `titulo = ${gstr(e.texto)}`, `maximo = ${e.filas}`, `caja = ${caja(e, e.fondo)}`, `fuente = ${letra()}`, `tamano = ${Math.round(e.tamano)}`, `color = ${gcolor(e.color)}`, `acento = ${gcolor(e.acento || e.color)}`); }
    if (e.tipo === 'modelo') { tipo = 'Control'; props.push(`script = ${recurso('Script', 'escaparate.gd')}`); }
    if (e.tipo === 'atributos') {
      tipo = 'Control';
      props.push(`script = ${recurso('Script', 'atributos.gd')}`, `columnas = ${e.columnas}`, `separacion = ${num(e.separacion)}`, `tamano = ${Math.round(e.tamano)}`, `color = ${gcolor(e.color)}`, `fuente = ${letra()}`, `caja = ${caja(e, e.fondo)}`);
    }
    if (e.tipo === 'icono') {
      tipo = 'TextureRect';
      if (e.icono) props.push(`texture = ${recurso('Texture2D', archivoIcono(e.icono))}`);
      props.push(`self_modulate = ${gcolor(esPropio(e.icono) ? '#ffffff' : e.color)}`, 'expand_mode = 1', 'stretch_mode = 5');
    }
    const g = rejilla(e);
    if (e.tipo === 'ranuras') {
      tipo = 'GridContainer';
      x += g.dx; y += g.dy;
      ancho = g.an * e.columnas + e.separacion * (e.columnas - 1);
      alto = g.al * e.filas + e.separacion * (e.filas - 1);
      props.push(`columns = ${e.columnas}`, `theme_override_constants/h_separation = ${Math.round(e.separacion)}`, `theme_override_constants/v_separation = ${Math.round(e.separacion)}`);
    }
    const rico = (estilo) => [`theme_override_fonts/normal_font = ${letra()}`, `theme_override_font_sizes/normal_font_size = ${Math.round(e.tamano)}`, `theme_override_colors/default_color = ${gcolor(e.color)}`, ...contorno('font_outline_color'), `theme_override_styles/normal = ${estilo}`];
    if (e.tipo === 'detalle') { tipo = 'RichTextLabel'; props.push(...rico(caja(e, e.fondo, e.grosorBorde, 16)), 'metadata/detalle = true', `metadata/atributos = ${e.conAtributos}`, ...(e.centrado ? ['metadata/centrado = true'] : [])); }
    if (e.tipo === 'lista') {
      tipo = 'HBoxContainer';
      const estilo = caja(e, e.fondo, e.grosorBorde, 16), vacio = 'SubResource("sin_foco")';
      props.push('theme_override_constants/separation = 12', `metadata/categoria = ${gstr(e.categoria)}`);
      hijos.push([`[node name="titulos" type="ItemList" parent="${e.id}"]`, 'layout_mode = 2', 'size_flags_horizontal = 3', 'size_flags_stretch_ratio = 0.6', 'allow_search = false',
        `theme_override_fonts/font = ${letra()}`, `theme_override_font_sizes/font_size = ${Math.round(e.tamano)}`, `theme_override_colors/font_color = ${gcolor(e.color)}`, `theme_override_colors/font_selected_color = ${gcolor(e.color)}`, `theme_override_colors/font_hovered_color = ${gcolor(e.color)}`, ...contorno('font_outline_color'),
        `theme_override_styles/panel = ${estilo}`, `theme_override_styles/focus = ${vacio}`].join('\n'),
      [`[node name="texto" type="RichTextLabel" parent="${e.id}"]`, 'layout_mode = 2', 'size_flags_horizontal = 3', ...rico(estilo)].join('\n'));
      if (!sub.some((x) => x.includes('id="sin_foco"'))) sub.push('[sub_resource type="StyleBoxEmpty" id="sin_foco"]');
    }
    if (e.tipo === 'pestanas' && e.aspecto === 'normal') {
      tipo = alto > ancho ? 'VBoxContainer' : 'HBoxContainer';
      const lista = seccionesDe(p, e), normal = caja(e, e.fondo), activa = caja(e, activo(e));
      props.push('theme_override_constants/separation = 6', 'metadata/secciones = true', `metadata/teclas = PackedStringArray(${teclasSeccion(e, s.tipo === 'seccion').map(gstr).join(', ')})`);
      lista.forEach((x, i) => {
        hijos.push([`[node name="pestana_${x.id}" type="Button" parent="${e.id}"]`, 'layout_mode = 2', 'size_flags_horizontal = 3', 'size_flags_vertical = 3', 'focus_mode = 0', ...(i ? [] : ['disabled = true']),
          `theme_override_fonts/font = ${letra()}`, `theme_override_font_sizes/font_size = ${Math.round(e.tamano)}`, `theme_override_colors/font_color = ${gcolor(e.color)}`, `theme_override_colors/font_disabled_color = ${gcolor(colorActivo(e))}`, `theme_override_colors/font_hover_color = ${gcolor(colorActivo(e))}`, `theme_override_colors/font_pressed_color = ${gcolor(colorActivo(e))}`, ...contorno('font_outline_color'),
          `theme_override_styles/normal = ${normal}`, ...['hover', 'pressed', 'disabled'].map((k) => `theme_override_styles/${k} = ${activa}`), `text = ${gstr(x.nombre)}`, `metadata/seccion = ${gstr(x.id)}`].join('\n'));
        secciones.push([`[node name="${x.id}" parent="." instance=${recurso('PackedScene', `pantallas/${x.id}.tscn`)}]`, 'layout_mode = 1', ...(i ? ['visible = false'] : [])].join('\n'));
      });
    }
    if (e.tipo === 'pestanas' && e.aspecto !== 'normal') {
      tipo = 'Control';
      const lista = seccionesDe(p, e), limpio = `SubResource("sin_foco")`, marco = caja({ ...e, relieve: 0, sombra: 0 }, '#ffffff14'), punto = caja({ ...e, grosorBorde: 0, radio: 9 }, e.color);
      if (!sub.some((z) => z.includes('id="sin_foco"'))) sub.push('[sub_resource type="StyleBoxEmpty" id="sin_foco"]');
      props.push('metadata/secciones = true', `metadata/teclas = PackedStringArray(${teclasSeccion(e, s.tipo === 'seccion').map(gstr).join(', ')})`, `metadata/apagadas = ${e.aspecto === 'iconos' ? 0.6 : 0.35}`);
      const caben = (z) => ['layout_mode = 0', `offset_left = ${num(z.x)}`, `offset_top = ${num(z.y)}`, `offset_right = ${num(z.x + z.ancho)}`, `offset_bottom = ${num(z.y + z.alto)}`];
      const tintes = ['icon_normal_color', 'icon_hover_color', 'icon_pressed_color', 'icon_disabled_color', 'font_color', 'font_hover_color', 'font_pressed_color'].map((k) => `theme_override_colors/${k} = ${gcolor(e.color)}`);
      let k = 0;
      for (const z of disenoPestanas(e, lista, s.tipo === 'seccion')) {
        const i = lista.indexOf(z.seccion);
        if (z.tipo === 'titulo') {
          hijos.push([`[node name="titulo" type="Label" parent="${e.id}"]`, ...caben(z), 'mouse_filter = 2', `theme_override_fonts/font = ${letra()}`, `theme_override_font_sizes/font_size = ${Math.round(e.tamano)}`, `theme_override_colors/font_color = ${gcolor(e.color)}`, `text = ${gstr(lista[0]?.nombre ?? '')}`, 'horizontal_alignment = 1', 'vertical_alignment = 1', ...(z.sigue ? ['metadata/sigue = true'] : [])].join('\n'));
        } else if (z.tipo === 'vecina') {
          const n = lista.length, otra = lista[(z.paso + n) % n];
          hijos.push([`[node name="vecina_${z.paso < 0 ? 'antes' : 'despues'}" type="Label" parent="${e.id}"]`, ...caben(z), 'mouse_filter = 2', `theme_override_fonts/font = ${letra()}`, `theme_override_font_sizes/font_size = ${Math.round(e.tamano * 0.72)}`, `theme_override_colors/font_color = ${gcolor(e.color)}`, `text = ${gstr(otra?.nombre ?? '')}`, `horizontal_alignment = ${z.alinea}`, 'vertical_alignment = 1', `metadata/vecina = ${z.paso}`].join('\n'));
        } else if (z.tipo === 'paso') {
          const nombre = `paso_${++k}`;
          hijos.push([`[node name="${nombre}" type="Button" parent="${e.id}"]`, ...caben(z), 'focus_mode = 0', 'flat = true', `metadata/paso = ${z.paso}`, ...(z.tecla ? [] : [`theme_override_fonts/font = ${letra()}`, `theme_override_font_sizes/font_size = ${Math.round(e.tamano * 1.4)}`, ...tintes, `text = ${gstr(z.texto)}`])].join('\n'));
          if (z.tecla) hijos.push(teclaGodot(e, `${e.id}/${nombre}`, 'tecla', z.texto, 0, 0, z.ancho, z.alto, letra(), caja));
        } else {
          hijos.push([`[node name="pestana_${z.seccion.id}" type="Button" parent="${e.id}"]`, ...caben(z), 'focus_mode = 0', ...(i ? [`modulate = Color(1, 1, 1, ${e.aspecto === 'iconos' ? 0.6 : 0.35})`] : ['disabled = true']), ...tintes,
            ...(z.tipo === 'punto' ? ['normal', 'hover', 'pressed', 'disabled'].map((q) => `theme_override_styles/${q} = ${punto}`)
              : [`theme_override_styles/normal = ${limpio}`, ...['hover', 'pressed', 'disabled'].map((q) => `theme_override_styles/${q} = ${marco}`), ...(z.seccion.icono ? [`icon = ${recurso('Texture2D', archivoIcono(z.seccion.icono))}`, 'expand_icon = true', 'icon_alignment = 1'] : [`text = ${gstr(z.seccion.nombre.slice(0, 1))}`])]),
            `metadata/seccion = ${gstr(z.seccion.id)}`, `metadata/nombre = ${gstr(z.seccion.nombre)}`].join('\n'));
        }
      }
      lista.forEach((q, i) => secciones.push([`[node name="${q.id}" parent="." instance=${recurso('PackedScene', `pantallas/${q.id}.tscn`)}]`, 'layout_mode = 1', ...(i ? ['visible = false'] : [])].join('\n')));
    }
    if (e.tipo === 'ranuras' && e.contenedor !== 'ninguno') props.push(`metadata/contenedor = ${gstr(e.contenedor)}`);
    if (e.tipo === 'ranuras') props.push(...(e.filtro ? [`metadata/filtro = ${gstr(e.filtro)}`] : []), ...(e.casilla === 'punto' ? ['metadata/puntos = true'] : []), ...(e.escalonada ? ['metadata/escalonada = true'] : []), ...(e.seleccionada === 'esquinas' ? ['metadata/esquinas = true'] : []), ...(e.seleccionada === 'enso' ? [`metadata/enso = ${recurso('Texture2D', `adornos/${s.id}__${e.id}__enso.png`)}`] : []), ...(e.casilla === 'fila' ? [`metadata/letra_fila = ${letra()}`, `metadata/tamano_fila = ${Math.round(e.tamano)}`] : []), `metadata/luz = ${gcolor(e.color)}`, `metadata/acento = ${gcolor(e.acento || e.color)}`, `metadata/puesto = ${gcolor(e.colorPuesto)}`);
    const ox = x - ax * s.ancho, oy = y - ay * s.alto;
    nodos.push([`[node name="${e.id}" type="${tipo}" parent="."]`, 'layout_mode = 1', 'anchors_preset = -1',
      `anchor_left = ${num(ax)}`, `anchor_top = ${num(ay)}`, `anchor_right = ${num(ax)}`, `anchor_bottom = ${num(ay)}`,
      `offset_left = ${num(ox)}`, `offset_top = ${num(oy)}`, `offset_right = ${num(ox + ancho)}`, `offset_bottom = ${num(oy + alto)}`,
      ...(['boton', 'ranuras', 'pestanas', 'lista', 'detalle', 'maletin', 'modelo', 'tablero'].includes(e.tipo) ? [] : ['mouse_filter = 2']), ...props,
      ...(e.dato ? [`metadata/dato = ${gstr(e.dato)}`] : [])].join('\n'));
    nodos.push(...hijos);
    if (e.tipo === 'ranuras') {
      const estilo = ['caja', 'fila'].includes(e.casilla) ? caja(e, e.fondo) : caja({ ...e, textura: 'ninguna', grosorBorde: 0, relieve: 0, sombra: 0 }, '#00000000');
      for (let i = 0; i < e.columnas * e.filas; i++) {
        nodos.push([`[node name="ranura_${i}" type="Panel" parent="${e.id}"]`, `custom_minimum_size = Vector2(${g.an}, ${g.al})`, 'layout_mode = 2', `theme_override_styles/panel = ${estilo}`].join('\n'));
      }
    }
  }
  const z = zona(s);
  const raiz = [`[node name="${s.id}" type="Control"]`, 'layout_mode = 3', 'anchors_preset = 15', 'anchor_right = 1.0', 'anchor_bottom = 1.0', 'mouse_filter = 2', `script = ${guion}`,
    `metadata/sonidos = {${Object.entries(sonidosDe(p, s)).filter(([, v]) => v).map(([k, v]) => `${gstr(k)}: ${gstr(archivoSonido(v))}`).join(', ')}}`,
    ...(esAnuncio(s) ? ['metadata/anuncio = true', ...(s.ocultar ? [] : ['metadata/ocultar = 3.0'])] : []),
    ...(s.tipo === 'hud' && s.ocultar ? [`metadata/ocultar = ${num(s.ocultar)}`] : []),
    `metadata/animacion = ${num(s.animacion)}`, ...(s.tipo === 'hud' && s.apagada ? ['metadata/apagada = true'] : []),
    ...(s.tipo === 'ventana' ? ['metadata/ventana = true', `metadata/tecla = ${gstr(s.tecla)}`, `metadata/pausa = ${s.pausa}`,
      ...(s.vista === '3d' ? ['metadata/vista3d = true', `metadata/lienzo = Vector2i(${s.ancho}, ${s.alto})`, `metadata/zona = Rect2(${[z.x, z.y, z.ancho, z.alto].map(num).join(', ')})`, `metadata/lado = ${LADOS.indexOf(s.lado) - 1}`,
        `metadata/escala = ${num(s.escala)}`, `metadata/giro = ${num(s.giro)}`, `metadata/inclinacion = ${num(s.inclinacion)}`, `metadata/modelo3d = ${s.modelo3d}`] : [])] : [])].join('\n');
  return [`[gd_scene load_steps=${ext.length + sub.length + 1} format=3]`, ext.join('\n'), ...sub, raiz, ...nodos, ...secciones].join('\n\n') + '\n';
}

/** La escena que se arrastra al juego: HUD, ventanas y sistema de objetos juntos. */
export function escenaJuego(p) {
  const orden = [...p.pantallas.filter((s) => s.tipo === 'hud'), ...p.pantallas.filter((s) => s.tipo === 'ventana')];
  const ext = ['[ext_resource type="Script" path="res://lumbre/juego.gd" id="guion"]',
    ...orden.map((s, i) => `[ext_resource type="PackedScene" path="res://lumbre/pantallas/${s.id}.tscn" id="p${i}"]`)];
  const nodos = orden.map((s, i) => [`[node name="${s.id}" parent="." instance=ExtResource("p${i}")]`, ...(s.tipo === 'ventana' ? ['visible = false'] : [])].join('\n'));
  // process_mode 3: sigue respondiendo cuando una ventana pausa el juego.
  return [`[gd_scene load_steps=${ext.length + 1} format=3]`, ext.join('\n'), '[node name="Lumbre" type="CanvasLayer"]\nprocess_mode = 3\nscript = ExtResource("guion")', ...nodos].join('\n\n') + '\n';
}

export function aGodot(p) {
  return [
    { ruta: 'lumbre/objetos.json', contenido: json({ objetos: objetosPlanos(p).map((o) => ({ ...o, inicial: p.objetos.find((x) => x.id === o.id).inicial })) }) },
    { ruta: 'lumbre/fichas.json', contenido: json({ fichas: fichasPlanas(p) }) },
    { ruta: 'lumbre/base_lumbre.gd', contenido: GD_BASE },
    { ruta: 'lumbre/pantalla.gd', contenido: GD_PANTALLA },
    { ruta: 'lumbre/juego.gd', contenido: GD_JUEGO },
    { ruta: 'lumbre/panel3d.gd', contenido: GD_PANEL3D },
    { ruta: 'lumbre/maletin.gd', contenido: GD_MALETIN },
    { ruta: 'lumbre/atributos.gd', contenido: GD_ATRIBUTOS },
    { ruta: 'lumbre/tablero.gd', contenido: GD_TABLERO },
    { ruta: 'lumbre/objetivos.gd', contenido: GD_OBJETIVOS },
    { ruta: 'lumbre/minimapa.gd', contenido: GD_MINIMAPA },
    { ruta: 'lumbre/escaparate.gd', contenido: GD_ESCAPARATE },
    { ruta: 'lumbre/medidor.gd', contenido: GD_MEDIDOR },
    { ruta: 'lumbre/cristal.gdshader', contenido: CRISTAL },
    { ruta: 'lumbre/juego.tscn', contenido: escenaJuego(p) },
    ...p.pantallas.map((s) => ({ ruta: `lumbre/pantallas/${s.id}.tscn`, contenido: escenaGodot(s, p) })),
  ];
}

/* ---------- Unity (UI Toolkit) ---------- */
const xml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
function ucolor(hex) {
  const v = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return `rgba(${v.join(', ')}, ${hex.length > 7 ? num(parseInt(hex.slice(7, 9), 16) / 255) : 1})`;
}
export function uxmlUnity(s, p) {
  const px = (n) => `${num(n)}px`;
  const filas = s.elementos.map((e) => {
    const [ax, ay] = ANCLAS[e.ancla];
    const est = [`position: absolute`, `left: ${ax * 100}%`, `top: ${ay * 100}%`, `margin-left: ${px(e.x - ax * s.ancho)}`, `margin-top: ${px(e.y - ay * s.alto)}`, `width: ${px(e.ancho)}`, `height: ${px(e.alto)}`, 'padding: 0'];
    const cuadro = (fondo) => [`background-color: ${ucolor(fondo)}`, `border-width: ${px(e.grosorBorde)}`, `border-bottom-width: ${px(e.grosorBorde + (e.grosorBorde ? e.relieve : 0))}`, `border-color: ${ucolor(e.borde)}`, `border-radius: ${px(e.radio)}`];
    const letra = [`-unity-font-definition: url('project://database/Assets/Lumbre/Resources/Lumbre/fuentes/${archivoFuente(e.fuente)}')`, `font-size: ${px(e.tamano)}`, `color: ${ucolor(e.color)}`, ...(e.contorno ? [`-unity-text-outline-width: ${px(e.contorno / 2)}`, `-unity-text-outline-color: ${ucolor(colorContorno(e.color))}`] : [])];
    const nodo = (tag, estilos, attrs = '', dentro = '') => `  <ui:${tag} name="${e.id}"${e.dato ? ` view-data-key="${xml(e.dato)}"` : ''}${attrs} style="${xml([...est, ...estilos].join('; '))};">${dentro}</ui:${tag}>`;
    switch (e.tipo) {
      // UI Toolkit no tiene anillos de serie: sale como barra.
      case 'anillo': case 'corazones':
      case 'barra': return nodo('VisualElement', cuadro(e.fondo), '', `<ui:VisualElement name="relleno" style="height: 100%; width: ${num(e.valor * 100)}%; background-color: ${ucolor(e.color)};" />`);
      case 'texto': return nodo('Label', [...letra, '-unity-text-align: middle-left'], ` text="${xml(e.texto)}"`);
      case 'boton': return nodo('Button', [...cuadro(e.fondo), ...letra], ` text="${xml(e.texto)}"`);
      case 'icono': return nodo('VisualElement', e.icono ? [`background-image: url('project://database/Assets/Lumbre/Resources/Lumbre/iconos/${e.icono}.png')`, `-unity-background-image-tint-color: ${ucolor(e.color)}`] : []);
      case 'ranuras': {
        const g = rejilla(e);
        const celdas = Array.from({ length: e.filas * e.columnas }, (_, i) => `<ui:VisualElement name="ranura_${i}" style="${xml(['position: absolute',
          `left: ${px(g.dx + (i % e.columnas) * (g.an + e.separacion))}`, `top: ${px(g.dy + Math.floor(i / e.columnas) * (g.al + e.separacion))}`,
          `width: ${px(g.an)}`, `height: ${px(g.al)}`, ...cuadro(e.fondo)].join('; '))};" />`);
        return nodo('VisualElement', [], '', `\n    ${celdas.join('\n    ')}\n  `);
      }
      case 'pestanas': return nodo('VisualElement', [`flex-direction: ${e.alto > e.ancho ? 'column' : 'row'}`], '', seccionesDe(p, e).map((x) => `<ui:Button name="pestana_${x.id}" text="${xml(x.nombre)}" style="${xml(['flex-grow: 1', 'margin: 0', ...cuadro(e.fondo), ...letra].join('; '))};" />`).join(''));
      case 'orbe': case 'tablero': case 'objetivos': case 'minimapa': case 'modelo': case 'maletin': case 'atributos': return nodo('VisualElement', cuadro(e.fondo));
      case 'adorno': return nodo('VisualElement', [`background-image: url('project://database/Assets/Lumbre/Resources/Lumbre/adornos/${s.id}__${e.id}.png')`]);
      case 'lista': return nodo('ListView', [...cuadro(e.fondo), ...letra]);
      case 'detalle': return nodo('Label', [...cuadro(e.fondo), ...letra, 'white-space: normal', '-unity-text-align: upper-left']);
      default: return nodo('VisualElement', cuadro(e.fondo));
    }
  });
  return `<ui:UXML xmlns:ui="UnityEngine.UIElements">\n${filas.join('\n')}\n</ui:UXML>\n`;
}
const CS_BASE = `// Generado por Lumbre.
using System;
using System.Collections.Generic;
using UnityEngine;

namespace Lumbre
{
    [Serializable] public class Atributo { public string clave; public float valor; }

    [Serializable]
    public class Objeto
    {
        public string id, nombre, descripcion, tipo, ranura, rareza, colorRareza, icono, modelo;
        public int nivel, precio, pila;
        public float peso;
        public List<Atributo> atributos;
        public Texture2D CargarIcono() => Cargar<Texture2D>(icono);
        // Para cargar .glb instala el paquete com.unity.cloud.gltfast.
        public GameObject CargarModelo() => Cargar<GameObject>(modelo);
        static T Cargar<T>(string ruta) where T : UnityEngine.Object =>
            string.IsNullOrEmpty(ruta) ? null : Resources.Load<T>("Lumbre/" + ruta.Substring(0, ruta.LastIndexOf('.')));
    }

    public static class BaseLumbre
    {
        [Serializable] class Archivo { public List<Objeto> objetos; }
        static Dictionary<string, Objeto> indice;

        public static IReadOnlyDictionary<string, Objeto> Todos
        {
            get
            {
                if (indice != null) return indice;
                indice = new Dictionary<string, Objeto>();
                var texto = Resources.Load<TextAsset>("Lumbre/objetos").text;
                foreach (var o in JsonUtility.FromJson<Archivo>(texto).objetos) indice[o.id] = o;
                return indice;
            }
        }
    }
}
`;
export function aUnity(p) {
  return [
    { ruta: 'Lumbre/Resources/Lumbre/objetos.json', contenido: json({ objetos: objetosPlanos(p) }) },
    { ruta: 'Lumbre/Resources/Lumbre/fichas.json', contenido: json({ fichas: fichasPlanas(p) }) },
    { ruta: 'Lumbre/BaseLumbre.cs', contenido: CS_BASE },
    ...p.pantallas.map((s) => ({ ruta: `Lumbre/Resources/Lumbre/pantallas/${s.id}.uxml`, contenido: uxmlUnity(s, p) })),
  ];
}

/* ---------- Unreal ---------- */
const H_UNREAL = `// Generado por Lumbre. Copia este archivo a Source/<TuProyecto>/ y compila.
// Después importa objetos_datatable.json como DataTable con la fila FLumbreObjeto.
#pragma once
#include "CoreMinimal.h"
#include "Engine/DataTable.h"
#include "LumbreTipos.generated.h"

USTRUCT(BlueprintType)
struct FLumbreObjeto : public FTableRowBase
{
	GENERATED_BODY()
	UPROPERTY(EditAnywhere, BlueprintReadOnly) FString Nombre;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) FString Descripcion;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) FName Tipo;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) FName Ranura;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) FName Rareza;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) int32 Nivel = 0;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) int32 Precio = 0;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) float Peso = 0.f;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) int32 Pila = 1;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) TMap<FName, float> Atributos;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) FString Icono;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) FString Modelo;
};
`;
export function aUnreal(p) {
  const filas = objetosPlanos(p).map((o) => ({
    Name: o.id, Nombre: o.nombre, Descripcion: o.descripcion, Tipo: o.tipo, Ranura: o.ranura, Rareza: o.rareza, Nivel: o.nivel, Precio: o.precio,
    Peso: o.peso, Pila: o.pila, Atributos: Object.fromEntries(o.atributos.map((a) => [a.clave, a.valor])), Icono: o.icono, Modelo: o.modelo,
  }));
  return [
    { ruta: 'LumbreUnreal/objetos_datatable.json', contenido: json(filas) },
    { ruta: 'LumbreUnreal/fichas.json', contenido: json({ fichas: fichasPlanas(p) }) },
    { ruta: 'LumbreUnreal/LumbreTipos.h', contenido: H_UNREAL },
    // UMG guarda sus widgets en binario, así que por ahora las pantallas van como datos.
    ...p.pantallas.map((s) => ({ ruta: `LumbreUnreal/pantallas/${s.id}.json`, contenido: json(s) })),
  ];
}

export const MOTORES = {
  godot: { nombre: 'Godot 4', generar: aGodot, recursos: 'lumbre' },
  unity: { nombre: 'Unity', generar: aUnity, recursos: 'Lumbre/Resources/Lumbre' },
  unreal: { nombre: 'Unreal', generar: aUnreal, recursos: 'LumbreUnreal' },
};

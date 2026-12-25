// Exportadores. Cada uno recibe el proyecto y devuelve [{ ruta, contenido }], sin tocar el disco.
import { ANCLAS, FUENTES, RAREZAS, rejilla, slug } from './schema.js';

const json = (v) => JSON.stringify(v, null, 2) + '\n';
export const tieneModelo = (o) => o.modelo.base !== 'ninguno' || o.modelo.archivo !== null;
export const archivoFuente = (f) => `${slug(f)}.ttf`;
export function iconosUsados(p) {
  return [...new Set([...p.objetos.map((o) => o.icono), ...p.pantallas.flatMap((s) => s.elementos.map((e) => e.tipo === 'icono' ? e.icono : ''))])].filter(Boolean);
}
export const fuentesUsadas = (p) => [...new Set(p.pantallas.flatMap((s) => s.elementos.filter((e) => ['texto', 'boton'].includes(e.tipo)).map((e) => e.fuente)))];

const objetosPlanos = (p) => p.objetos.map((o) => ({
  id: o.id, nombre: o.nombre, descripcion: o.descripcion, tipo: o.tipo, ranura: o.ranura, rareza: o.rareza, colorRareza: RAREZAS[o.rareza],
  nivel: o.nivel, precio: o.precio, peso: o.peso, pila: o.pila, atributos: o.atributos,
  icono: o.icono ? `iconos/${o.icono}.png` : '', modelo: tieneModelo(o) ? `modelos/${o.id}.glb` : '',
}));

export const CREDITOS = `Recursos incluidos por Lumbre

Iconos: game-icons.net (Lorc, Delapouite y colaboradores), licencia CC BY 3.0.
  https://game-icons.net  -  https://creativecommons.org/licenses/by/3.0/
  Debes mantener este crédito en tu juego. Los iconos se han convertido a PNG.

Fuentes (${Object.keys(FUENTES).join(', ')}): SIL Open Font License 1.1.
  https://openfontlicense.org

Los modelos base los genera Lumbre y son tuyos.
`;

/* ---------- Godot 4 ---------- */
const gstr = (s) => `"${String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
const num = (n) => String(+Number(n).toFixed(4));
function gcolor(hex) {
  const v = [1, 3, 5, 7].map((i) => hex.length > i ? parseInt(hex.slice(i, i + 2), 16) / 255 : 1);
  return `Color(${v.map(num).join(', ')})`;
}

export function escenaGodot(s) {
  const ext = [], sub = [], nodos = [];
  const idsExt = new Map();
  const recurso = (tipo, ruta) => {
    if (!idsExt.has(ruta)) {
      idsExt.set(ruta, `r${idsExt.size + 1}`);
      ext.push(`[ext_resource type="${tipo}" path="res://lumbre/${ruta}" id="${idsExt.get(ruta)}"]`);
    }
    return `ExtResource("${idsExt.get(ruta)}")`;
  };
  const caja = (e, fondo, borde = e.grosorBorde) => {
    const idCaja = `caja${sub.length + 1}`;
    const lados = ['left', 'top', 'right', 'bottom'], esq = ['top_left', 'top_right', 'bottom_right', 'bottom_left'];
    sub.push([`[sub_resource type="StyleBoxFlat" id="${idCaja}"]`, `bg_color = ${gcolor(fondo)}`,
      ...lados.map((l) => `border_width_${l} = ${Math.round(borde)}`), `border_color = ${gcolor(e.borde)}`,
      ...esq.map((l) => `corner_radius_${l} = ${Math.round(e.radio)}`)].join('\n'));
    return `SubResource("${idCaja}")`;
  };
  const guion = recurso('Script', 'pantalla.gd');
  for (const e of s.elementos) {
    const [ax, ay] = ANCLAS[e.ancla];
    let { x, y, ancho, alto } = e;
    const props = [];
    let tipo = 'Panel';
    const fuente = () => props.push(`theme_override_fonts/font = ${recurso('FontFile', `fuentes/${archivoFuente(e.fuente)}`)}`, `theme_override_font_sizes/font_size = ${Math.round(e.tamano)}`, `theme_override_colors/font_color = ${gcolor(e.color)}`);
    if (e.tipo === 'panel') props.push(`theme_override_styles/panel = ${caja(e, e.fondo)}`);
    if (e.tipo === 'barra') {
      tipo = 'ProgressBar';
      props.push(`theme_override_styles/background = ${caja(e, e.fondo)}`, `theme_override_styles/fill = ${caja(e, e.color)}`,
        // Sin esto el texto oculto impone una altura mínima a las barras finas.
        'theme_override_font_sizes/font_size = 1',
        'max_value = 1.0', 'step = 0.001', `value = ${num(e.valor)}`, 'show_percentage = false');
    }
    if (e.tipo === 'texto') { tipo = 'Label'; fuente(); props.push(`text = ${gstr(e.texto)}`, 'vertical_alignment = 1', 'clip_text = true'); }
    if (e.tipo === 'boton') {
      tipo = 'Button'; fuente();
      const normal = caja(e, e.fondo), activo = caja(e, e.borde);
      props.push(`theme_override_styles/normal = ${normal}`, `theme_override_styles/hover = ${activo}`, `theme_override_styles/pressed = ${activo}`, `text = ${gstr(e.texto)}`);
    }
    if (e.tipo === 'icono') {
      tipo = 'TextureRect';
      if (e.icono) props.push(`texture = ${recurso('Texture2D', `iconos/${e.icono}.png`)}`);
      props.push(`self_modulate = ${gcolor(e.color)}`, 'expand_mode = 1', 'stretch_mode = 5');
    }
    const g = rejilla(e);
    if (e.tipo === 'ranuras') {
      tipo = 'GridContainer';
      x += g.dx; y += g.dy;
      ancho = g.lado * e.columnas + e.separacion * (e.columnas - 1);
      alto = g.lado * e.filas + e.separacion * (e.filas - 1);
      props.push(`columns = ${e.columnas}`, `theme_override_constants/h_separation = ${Math.round(e.separacion)}`, `theme_override_constants/v_separation = ${Math.round(e.separacion)}`);
    }
    const ox = x - ax * s.ancho, oy = y - ay * s.alto;
    nodos.push([`[node name="${e.id}" type="${tipo}" parent="."]`, 'layout_mode = 1', 'anchors_preset = -1',
      `anchor_left = ${num(ax)}`, `anchor_top = ${num(ay)}`, `anchor_right = ${num(ax)}`, `anchor_bottom = ${num(ay)}`,
      `offset_left = ${num(ox)}`, `offset_top = ${num(oy)}`, `offset_right = ${num(ox + ancho)}`, `offset_bottom = ${num(oy + alto)}`,
      ...(['boton', 'ranuras'].includes(e.tipo) ? [] : ['mouse_filter = 2']), ...props,
      ...(e.dato ? [`metadata/dato = ${gstr(e.dato)}`] : [])].join('\n'));
    if (e.tipo === 'ranuras') {
      const estilo = caja(e, e.fondo);
      for (let i = 0; i < e.columnas * e.filas; i++) {
        nodos.push([`[node name="ranura_${i}" type="Panel" parent="${e.id}"]`, `custom_minimum_size = Vector2(${g.lado}, ${g.lado})`, 'layout_mode = 2', `theme_override_styles/panel = ${estilo}`].join('\n'));
      }
    }
  }
  const raiz = [`[node name="${s.id}" type="Control"]`, 'layout_mode = 3', 'anchors_preset = 15', 'anchor_right = 1.0', 'anchor_bottom = 1.0', 'mouse_filter = 2', `script = ${guion}`].join('\n');
  return [`[gd_scene load_steps=${ext.length + sub.length + 1} format=3]`, ext.join('\n'), ...sub, raiz, ...nodos].join('\n\n') + '\n';
}

const GD_PANTALLA = `extends Control
## Pantalla generada por Lumbre. Cambia lo que muestra con:
##   $hud_principal.poner("jugador.vida", 0.5)
##   $inventario.poner_objeto("mochila", 0, "espada_del_alba", 1)

signal ranura_pulsada(rejilla: String, indice: int)
signal boton_pulsado(id: String)

const BaseLumbre = preload("res://lumbre/base_lumbre.gd")

func _ready() -> void:
	for hijo in get_children():
		if hijo is Button:
			hijo.pressed.connect(func(): boton_pulsado.emit(String(hijo.name)))
		elif hijo is GridContainer:
			for ranura in hijo.get_children():
				ranura.gui_input.connect(_en_ranura.bind(String(hijo.name), ranura.get_index()))

## Barras: valor de 0 a 1. Textos y botones: cualquier valor.
func poner(dato: String, valor: Variant) -> void:
	for hijo in get_children():
		if hijo.get_meta("dato", "") != dato:
			continue
		if hijo is ProgressBar:
			hijo.value = float(valor)
		elif hijo is Label or hijo is Button:
			hijo.text = str(valor)

## Con id vacío deja la ranura libre.
func poner_objeto(rejilla: String, indice: int, id: String, cantidad: int = 1) -> void:
	var ranura := get_node(rejilla).get_child(indice)
	for viejo in ranura.get_children():
		ranura.remove_child(viejo)
		viejo.queue_free()
	var objeto := BaseLumbre.objeto(id)
	if objeto.is_empty():
		return
	ranura.tooltip_text = "%s\\n%s" % [objeto.nombre, objeto.descripcion]
	if objeto.icono != "":
		var icono := TextureRect.new()
		icono.texture = load("res://lumbre/" + objeto.icono)
		icono.self_modulate = Color(objeto.colorRareza)
		icono.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		icono.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
		icono.mouse_filter = Control.MOUSE_FILTER_IGNORE
		ranura.add_child(icono)
		icono.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT, Control.PRESET_MODE_MINSIZE, 6)
	if cantidad > 1:
		var numero := Label.new()
		numero.text = str(cantidad)
		numero.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
		numero.vertical_alignment = VERTICAL_ALIGNMENT_BOTTOM
		numero.mouse_filter = Control.MOUSE_FILTER_IGNORE
		ranura.add_child(numero)
		numero.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT, Control.PRESET_MODE_MINSIZE, 4)

func _en_ranura(evento: InputEvent, rejilla: String, indice: int) -> void:
	if evento is InputEventMouseButton and evento.pressed and evento.button_index == MOUSE_BUTTON_LEFT:
		ranura_pulsada.emit(rejilla, indice)
`;
const GD_BASE = `extends RefCounted
## Catálogo de objetos generado por Lumbre.
##   const BaseLumbre = preload("res://lumbre/base_lumbre.gd")
##   var espada = BaseLumbre.objeto("espada_del_alba")

const DATOS: JSON = preload("res://lumbre/objetos.json")
static var _indice: Dictionary = {}

static func objeto(id: String) -> Dictionary:
	if _indice.is_empty():
		for o in DATOS.data.objetos:
			_indice[o.id] = o
	return _indice.get(id, {})

static func todos() -> Array:
	return DATOS.data.objetos

## Crea una instancia 3D del modelo, o null si el objeto no tiene.
static func modelo(id: String) -> Node3D:
	var o := objeto(id)
	if o.is_empty() or o.modelo == "":
		return null
	return load("res://lumbre/" + o.modelo).instantiate()
`;
export function aGodot(p) {
  return [
    { ruta: 'lumbre/objetos.json', contenido: json({ objetos: objetosPlanos(p) }) },
    { ruta: 'lumbre/base_lumbre.gd', contenido: GD_BASE },
    { ruta: 'lumbre/pantalla.gd', contenido: GD_PANTALLA },
    ...p.pantallas.map((s) => ({ ruta: `lumbre/pantallas/${s.id}.tscn`, contenido: escenaGodot(s) })),
  ];
}

/* ---------- Unity (UI Toolkit) ---------- */
const xml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
function ucolor(hex) {
  const v = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return `rgba(${v.join(', ')}, ${hex.length > 7 ? num(parseInt(hex.slice(7, 9), 16) / 255) : 1})`;
}
export function uxmlUnity(s) {
  const px = (n) => `${num(n)}px`;
  const filas = s.elementos.map((e) => {
    const [ax, ay] = ANCLAS[e.ancla];
    const est = [`position: absolute`, `left: ${ax * 100}%`, `top: ${ay * 100}%`, `margin-left: ${px(e.x - ax * s.ancho)}`, `margin-top: ${px(e.y - ay * s.alto)}`, `width: ${px(e.ancho)}`, `height: ${px(e.alto)}`, 'padding: 0'];
    const cuadro = (fondo) => [`background-color: ${ucolor(fondo)}`, `border-width: ${px(e.grosorBorde)}`, `border-color: ${ucolor(e.borde)}`, `border-radius: ${px(e.radio)}`];
    const letra = [`-unity-font-definition: url('project://database/Assets/Lumbre/Resources/Lumbre/fuentes/${archivoFuente(e.fuente)}')`, `font-size: ${px(e.tamano)}`, `color: ${ucolor(e.color)}`];
    const nodo = (tag, estilos, attrs = '', dentro = '') => `  <ui:${tag} name="${e.id}"${e.dato ? ` view-data-key="${xml(e.dato)}"` : ''}${attrs} style="${xml([...est, ...estilos].join('; '))};">${dentro}</ui:${tag}>`;
    switch (e.tipo) {
      case 'barra': return nodo('VisualElement', cuadro(e.fondo), '', `<ui:VisualElement name="relleno" style="height: 100%; width: ${num(e.valor * 100)}%; background-color: ${ucolor(e.color)};" />`);
      case 'texto': return nodo('Label', [...letra, '-unity-text-align: middle-left'], ` text="${xml(e.texto)}"`);
      case 'boton': return nodo('Button', [...cuadro(e.fondo), ...letra], ` text="${xml(e.texto)}"`);
      case 'icono': return nodo('VisualElement', e.icono ? [`background-image: url('project://database/Assets/Lumbre/Resources/Lumbre/iconos/${e.icono}.png')`, `-unity-background-image-tint-color: ${ucolor(e.color)}`] : []);
      case 'ranuras': {
        const g = rejilla(e);
        const celdas = Array.from({ length: e.filas * e.columnas }, (_, i) => `<ui:VisualElement name="ranura_${i}" style="${xml(['position: absolute',
          `left: ${px(g.dx + (i % e.columnas) * (g.lado + e.separacion))}`, `top: ${px(g.dy + Math.floor(i / e.columnas) * (g.lado + e.separacion))}`,
          `width: ${px(g.lado)}`, `height: ${px(g.lado)}`, ...cuadro(e.fondo)].join('; '))};" />`);
        return nodo('VisualElement', [], '', `\n    ${celdas.join('\n    ')}\n  `);
      }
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
    { ruta: 'Lumbre/BaseLumbre.cs', contenido: CS_BASE },
    ...p.pantallas.map((s) => ({ ruta: `Lumbre/Resources/Lumbre/pantallas/${s.id}.uxml`, contenido: uxmlUnity(s) })),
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

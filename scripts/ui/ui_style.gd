class_name UIStyle
extends RefCounted
## Paleta y tipografías de la interfaz (menú, mapa, HUD). Úsalo desde código para
## que todo comparta el mismo estilo. El tema de los nodos está en
## res://resources/ui/tema_medieval.tres (lo usa todo el proyecto por defecto).
##
## Tipografías (licencia SIL OFL, ver assets/fonts/):
##  - Cinzel: mayúsculas romanas grabadas en piedra. Títulos, pestañas y nombres.
##  - Alegreya: texto de libro antiguo, muy legible. Descripciones y textos largos.
##  - Alegreya SC (versalitas): rótulos pequeños, teclas y avisos.

# --- Interfaz (sobre fondo oscuro) ------------------------------------------------
const PARCHMENT := Color(0.86, 0.80, 0.67)
const PARCHMENT_DIM := Color(0.63, 0.58, 0.49)
const GOLD := Color(0.86, 0.68, 0.38)
const BRONZE := Color(0.45, 0.35, 0.22)
const PANEL := Color(0.065, 0.058, 0.052, 0.93)

# --- Mapa (tinta sobre pergamino) ----------------------------------------------------
const INK := Color(0.17, 0.12, 0.08)
const PAPER := Color(0.80, 0.72, 0.56)
const BLOOD := Color(0.55, 0.11, 0.07)
const FOREST := Color(0.30, 0.32, 0.22)
const FOREST_DARK := Color(0.21, 0.23, 0.16)
const ROOF := Color(0.47, 0.25, 0.17)
const STONE := Color(0.60, 0.57, 0.50)
const ROAD := Color(0.67, 0.57, 0.42)

# --- Fuentes -------------------------------------------------------------------------
const FONT_TITLE := preload("res://resources/ui/fonts/titulo.tres")
const FONT_HEADING := preload("res://resources/ui/fonts/cabecera.tres")
const FONT_BODY := preload("res://resources/ui/fonts/texto.tres")
const FONT_BOLD := preload("res://resources/ui/fonts/texto_negrita.tres")
const FONT_ITALIC := preload("res://resources/ui/fonts/cursiva.tres")
const FONT_SMALLCAPS := preload("res://resources/ui/fonts/versalitas.tres")
const FONT_SMALLCAPS_BOLD := preload("res://resources/ui/fonts/versalitas_negrita.tres")

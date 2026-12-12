@tool
class_name ScatterLayer
extends Resource
## Una capa de vegetación u objetos que [ForestGenerator] reparte por el terreno.
##
## Las instancias se dibujan con MultiMesh por bloques (una llamada de dibujo por
## variante y bloque), así miles de matas de hierba cuestan muy poco.

## Nombre descriptivo (solo para el editor y los mensajes).
@export var layer_name: String = "Capa"
@export var enabled: bool = true
## Modelos importados (glTF/FBX). Se reparten al azar entre ellos.
@export var scenes: Array[PackedScene] = []
## Símbolo con el que aparece en el mapa del menú (NINGUNO = no se dibuja).
@export_enum("Ninguno", "Pino", "Árbol muerto", "Árbol", "Roca", "Arbusto") var map_symbol: int = 0

@export_group("Reparto")
## Instancias por cada 100 m² (antes de aplicar la máscara de ruido).
@export_range(0.0, 200.0, 0.01) var density: float = 1.0
## Radio máximo desde el centro del mapa.
@export var max_radius: float = 100.0
## Distancia al claro o camino más cercano (m): negativa = puede entrar en ellos.
@export var min_open_distance: float = 2.0
@export var max_open_distance: float = 1000.0
## Puede crecer dentro de los claros (solo evita el camino).
@export var allow_in_clearings: bool = false
## Agrupa las instancias en manchas: 0 = uniforme, 1 = solo en las manchas más densas.
@export_range(0.0, 1.0, 0.01) var clumping: float = 0.0
## Separación mínima con otras instancias que "ocupan" sitio (troncos, rocas).
@export var min_spacing: float = 0.0
## Si ocupa sitio, las capas con min_spacing la evitan.
@export var occupies_space: bool = false
## Pendiente máxima del terreno (grados).
@export_range(0.0, 90.0, 1.0) var max_slope_degrees: float = 35.0

@export_group("Transformación")
@export var scale_min: float = 1.0
@export var scale_max: float = 1.0
## Inclinación aleatoria máxima (grados).
@export_range(0.0, 45.0, 0.5) var tilt_degrees: float = 0.0
## Orienta la instancia según la pendiente (rocas, piedras).
@export var align_to_ground: bool = false
## Hunde la base en el suelo (m, por unidad de escala) para que no flote en pendientes.
@export var sink: float = 0.0

@export_group("Aspecto")
## Multiplica el color de los materiales (para oscurecer el estilo del pack).
@export var tint: Color = Color(1, 1, 1)
## Tinte aparte para hojas y hierba (si no es blanco).
@export var foliage_tint: Color = Color(1, 1, 1)
## Saturación de hojas/hierba: 0 = gris, 1 = colores originales del pack.
@export_range(0.0, 1.5, 0.05) var foliage_saturation: float = 1.0
## Movimiento por viento de hojas/hierba (0 = sin viento).
@export var wind_strength: float = 0.0
@export var cast_shadow: bool = true

@export_group("Rendimiento")
## Distancia a la que deja de dibujarse (0 = siempre).
@export var visibility_range: float = 0.0
## Tramo final en el que se desvanece (con difuminado) antes de desaparecer.
@export var visibility_fade: float = 0.0
## Tamaño de los bloques (m). Bloques pequeños = mejor descarte fuera de cámara.
@export var chunk_size: float = 32.0

@export_group("Colisión")
## Radio del cilindro de colisión (m, por unidad de escala). 0 = sin colisión.
@export var collision_radius: float = 0.0
@export var collision_height: float = 4.0

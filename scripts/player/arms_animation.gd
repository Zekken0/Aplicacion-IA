class_name ArmsAnimation
extends Resource
## Una animación de los brazos en primera persona. Dos formas de definirla:
##  - [member keyframes]: poses hechas a mano para primera persona (recomendado). Cada
##    pose dice dónde están la espada y el escudo; los brazos se colocan solos.
##  - [member source]: una animación de Mixamo (FBX "Without Skin"), que se convierte
##    al esqueleto de los brazos. Se usa solo si no hay keyframes.
## En ambos casos se "hornea" al cargar el juego: en partida no cuesta nada extra.

## Nombre con el que se reproduce. Nombres especiales: "idle", "walk", "attack".
@export var anim_name: StringName = &"attack"
## Poses de primera persona, ordenadas por tiempo. Si hay alguna, se ignora [member source].
@export var keyframes: Array[ArmsKeyframe] = []
## Escena importada (FBX/GLB de Mixamo) que contiene la animación.
@export var source: PackedScene
## Nombre de la animación dentro del archivo (Mixamo usa "mixamo_com").
@export var source_animation_name: StringName = &"mixamo_com"
@export var loop: bool = false
## Al terminar se queda en el último fotograma hasta que se suelte (p. ej. bloquear).
@export var hold_last_frame: bool = false
## Momento clave (s, a velocidad 1): el impacto de un ataque. -1 = sin evento.
@export var event_time: float = -1.0
## Multiplicador de velocidad (>1 = más rápida).
@export_range(0.1, 3.0, 0.05) var speed: float = 1.0
## Tiempo de transición al empezar esta animación (s).
@export_range(0.0, 1.0, 0.01) var blend_in: float = 0.12
## Amplitud del movimiento de las manos (modo relativo). <1 = gestos más contenidos.
@export_range(0.0, 2.0, 0.05) var motion_scale: float = 1.0
## Desplaza cada mano durante toda la animación (m; X = derecha, Y = arriba,
## Z = adelante, vistos desde la cámara). Útil para centrar el escudo al bloquear.
@export var left_hand_offset: Vector3 = Vector3.ZERO
@export var right_hand_offset: Vector3 = Vector3.ZERO
## Inclina el movimiento hacia arriba (grados). En modo absoluto sirve para subir unas
## manos que en Mixamo quedan bajas (tercera persona).
@export_range(-60.0, 60.0, 1.0) var view_pitch_degrees: float = 0.0
## Gira los brazos a izquierda/derecha (grados).
@export_range(-60.0, 60.0, 1.0) var view_yaw_degrees: float = 0.0
## Recorta el principio/final de la animación (s, a velocidad 1). 0 = sin recorte.
@export var trim_start: float = 0.0
@export var trim_end: float = 0.0

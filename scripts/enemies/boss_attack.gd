class_name BossAttack
extends Resource
## Datos de un ataque de jefe. Se crean como archivos .tres (resources/bosses/...)
## y se asignan al array "attacks" del BossController en el Inspector.
##
## Los tiempos (hit_times, root_motion_*) están en segundos de la animación a
## velocidad 1: si cambias [member speed], el golpe se sigue sincronizando solo.

@export var attack_name: StringName = &"attack"
## Escena (FBX/GLB) que contiene la animación del ataque.
@export var animation_source: PackedScene
## Multiplicador de velocidad de la animación (>1 = ataque más rápido).
@export_range(0.1, 3.0, 0.05) var speed: float = 1.0

@export_group("Selección")
## El jefe solo elige este ataque si el jugador está entre estas distancias (m).
@export var min_range: float = 0.0
@export var max_range: float = 2.6
## Probabilidad relativa frente a otros ataques disponibles.
@export_range(0.0, 10.0, 0.1) var weight: float = 1.0
## Tiempo (s) antes de poder repetir ESTE ataque.
@export var cooldown: float = 0.0
## Ángulo máximo (grados) entre el frente del jefe y el jugador para empezar.
@export_range(0.0, 180.0, 1.0) var max_start_angle: float = 30.0

@export_group("Golpe")
@export var damage: float = 25.0
## Momentos de impacto dentro de la animación (s a velocidad 1). Admite varios golpes.
@export var hit_times: PackedFloat32Array = PackedFloat32Array([0.9])
## Alcance del golpe medido desde el jefe (m).
@export var hit_range: float = 3.3
## Semiángulo de la zona de impacto (grados). 180 = alrededor de todo el cuerpo.
@export_range(0.0, 180.0, 1.0) var hit_angle: float = 75.0
## Golpe bajo: no impacta si el jugador está en el aire (se esquiva saltando).
@export var avoidable_by_jumping: bool = false
## Fracción de la velocidad de giro que mantiene antes del primer impacto.
@export_range(0.0, 1.0, 0.05) var windup_tracking: float = 0.35

@export_group("Efectos")
## Efecto visual de Vfx en cada impacto, aunque no alcance al jugador
## (p. ej. "slam" para el salto, "spin_dust" para el giro). Vacío = ninguno.
@export var impact_effect: StringName = &""
## Distancia delante del jefe a la que aparece el efecto (m).
@export var impact_forward: float = 1.5
## Banco de Sfx que suena en el impacto (vacío = ninguno).
@export var impact_sound: StringName = &""
## Sacudida de cámara del jugador si está cerca (0 = ninguna).
@export var impact_shake: float = 0.0

@export_group("Desplazamiento (root motion)")
## Usa el desplazamiento horizontal de la cadera de la animación para mover al jefe.
@export var use_root_motion: bool = false
## Escala el desplazamiento para caer junto al jugador (saltos, embestidas).
@export var root_motion_fit_target: bool = false
## Momento en el que se fija el objetivo (p. ej. el despegue del salto).
@export var root_motion_lock_time: float = 0.0
## Momento hasta el que se aplica la escala (p. ej. el aterrizaje).
@export var root_motion_fit_until: float = 0.0
## Distancia a la que intenta quedarse del jugador al terminar el desplazamiento.
@export var root_motion_stop_distance: float = 1.6
## Límites de la escala del desplazamiento.
@export var root_motion_min_scale: float = 0.5
@export var root_motion_max_scale: float = 4.0

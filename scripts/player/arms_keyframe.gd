class_name ArmsKeyframe
extends Resource
## Una pose de los brazos en primera persona, definida por dónde están las ARMAS.
##
## Se indica la posición y el giro de cada arma vistos desde la cámara; los brazos se
## colocan solos (IK de dos huesos) para sujetarlas. Así es fácil animar pensando en
## lo que se ve en pantalla: "la espada abajo a la derecha, apuntando al frente".
##
## Espacio de la cámara: X = derecha, Y = arriba, -Z = adelante (metros).
## Giro 0 = arma vertical (punta/borde superior arriba) con el filo o la cara del
## escudo mirando al frente. Los grados son Euler (Y, X, Z):
##  - X negativo inclina la punta hacia delante, positivo hacia la cámara.
##  - Y gira sobre el eje vertical (positivo = la cara mira a la izquierda).
##  - Z positivo inclina la punta hacia la izquierda.

## Momento de esta pose (s, a velocidad 1).
@export var time: float = 0.0
## Cómo se llega a esta pose desde la anterior.
@export_enum("Lineal", "Suave", "Acelerando", "Frenando") var ease: int = 1

@export_group("Mano derecha (espada)")
## Punto de agarre de la espada (centro del puño).
@export var right_position: Vector3 = Vector3(0.2, -0.17, -0.24)
@export var right_rotation_degrees: Vector3 = Vector3.ZERO

@export_group("Mano izquierda (escudo)")
## Punto de agarre del escudo (el asa).
@export var left_position: Vector3 = Vector3(-0.2, -0.2, -0.2)
@export var left_rotation_degrees: Vector3 = Vector3.ZERO


const EASE_LINEAR := 0
const EASE_SMOOTH := 1
const EASE_IN := 2
const EASE_OUT := 3


## Aplica la curva de esta pose a un avance lineal 0..1.
func apply_ease(u: float) -> float:
	match ease:
		EASE_SMOOTH:
			return smoothstep(0.0, 1.0, u)
		EASE_IN:
			return u * u
		EASE_OUT:
			return 1.0 - (1.0 - u) * (1.0 - u)
	return u


func get_position(side: String) -> Vector3:
	return right_position if side == "R" else left_position


func get_rotation_degrees(side: String) -> Vector3:
	return right_rotation_degrees if side == "R" else left_rotation_degrees

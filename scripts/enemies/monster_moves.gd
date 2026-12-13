class_name MonsterMoves
extends RefCounted
## Biblioteca de movimientos hechos a mano para monstruos humanoides con un arma en
## la mano derecha (Imp, Puglin...). Devuelve poses para HumanoidRigAnimator.
##
## Todo está en grados respecto a la pose T (ver humanoid_rig_animator.gd):
##   X + = inclinar hacia delante, Z = abrir/cerrar de lado, Y = girar.
## Cada monstruo ajusta su carácter con "hunch" (cuánto se encorva) y "weight"
## (cuánto se balancea al andar), sin duplicar animaciones.

const R := preload("res://scripts/enemies/humanoid_rig_animator.gd")


## Postura base de guardia: encorvado, rodillas flexionadas, arma preparada.
static func stance(hunch: float = 1.0) -> Dictionary:
	var p := {}
	p[&"hips"] = Vector3(0.0, -0.03, 0.0)
	p[&"spine_01"] = Vector3(6.0 * hunch, 0.0, 0.0)
	p[&"spine_02"] = Vector3(8.0 * hunch, 0.0, 0.0)
	p[&"spine_03"] = Vector3(6.0 * hunch, 0.0, 0.0)
	p[&"neck_01"] = Vector3(-8.0 * hunch, 0.0, 0.0)
	p[&"Head"] = Vector3(-8.0 * hunch, 0.0, 0.0)
	R.sym(p, "clavicle", Vector3(0.0, 0.0, -4.0))
	# Brazo izquierdo: suelto, garra un poco adelantada.
	R.side(p, "upperarm", false, Vector3(-12.0, 0.0, -68.0))
	R.side(p, "lowerarm", false, Vector3(0.0, -35.0, 0.0))
	R.side(p, "hand", false, Vector3(0.0, 0.0, -10.0))
	# Brazo derecho: empuña el arma con el codo doblado.
	R.side(p, "upperarm", true, Vector3(-18.0, 0.0, -62.0))
	R.side(p, "lowerarm", true, Vector3(0.0, -70.0, 0.0))
	R.side(p, "hand", true, Vector3(0.0, 0.0, 0.0))
	# Piernas abiertas y flexionadas.
	R.sym(p, "thigh", Vector3(-14.0, 0.0, 5.0))
	R.sym(p, "calf", Vector3(24.0, 0.0, 0.0))
	R.sym(p, "foot", Vector3(-10.0, 0.0, -5.0))
	return p


## Capa aditiva de respiración para el reposo (t en segundos).
static func breathe(t: float) -> Dictionary:
	var s := sin(t * 2.2)
	var p := {}
	p[&"spine_02"] = Vector3(2.0 * s, 0.0, 0.0)
	p[&"spine_03"] = Vector3(1.5 * s, 0.0, 0.0)
	p[&"Head"] = Vector3(-1.5 * s, 3.0 * sin(t * 0.7), 0.0)
	R.sym(p, "upperarm", Vector3(-2.0 * s, 0.0, 2.0 * s))
	p[&"hips"] = Vector3(0.0, -0.008 * (s * 0.5 + 0.5), 0.0)
	return p


## Capa aditiva de paso. phase avanza 2π por zancada completa.
static func gait(phase: float, weight: float = 1.0) -> Dictionary:
	var s := sin(phase)
	var c := cos(phase)
	var p := {}
	# Piernas: la que va adelante (X negativo) se dobla al pasar y se estira al apoyar.
	p[&"thigh_l"] = Vector3(-30.0 * s, 0.0, 0.0)
	p[&"thigh_r"] = Vector3(30.0 * s, 0.0, 0.0)
	p[&"calf_l"] = Vector3(38.0 * maxf(0.0, c), 0.0, 0.0)
	p[&"calf_r"] = Vector3(38.0 * maxf(0.0, -c), 0.0, 0.0)
	p[&"foot_l"] = Vector3(12.0 * s, 0.0, 0.0)
	p[&"foot_r"] = Vector3(-12.0 * s, 0.0, 0.0)
	# Brazos a contratiempo (el del arma se mueve menos).
	p[&"upperarm_l"] = Vector3(22.0 * s, 0.0, 0.0)
	p[&"upperarm_r"] = Vector3(-10.0 * s, 0.0, 0.0)
	# Tronco: gira y se balancea de lado; la cadera sube y baja dos veces por zancada.
	p[&"spine_01"] = Vector3(4.0, 6.0 * s, 3.0 * s * weight)
	p[&"spine_03"] = Vector3(0.0, -8.0 * s, 0.0)
	p[&"Head"] = Vector3(0.0, 4.0 * s, -2.0 * s * weight)
	p[&"pelvis"] = Vector3(0.0, -5.0 * s, 4.0 * s * weight)
	p[&"hips"] = Vector3(0.0, -0.035 * absf(s) * weight, 0.0)
	return p


## Ataque: golpe de arriba abajo con el arma. Devuelve fotogramas clave en
## tiempo NORMALIZADO (0..1); el que llama decide la duración real.
## IMPACT es el momento del golpe dentro de esa escala.
const IMPACT := 0.55

static func attack_keys(hunch: float = 1.0) -> Array:
	var base := stance(hunch)
	# Preparación: tronco atrás y girado, arma alzada por encima de la cabeza.
	var windup := base.duplicate()
	windup[&"spine_01"] = Vector3(-4.0, 12.0, 0.0)
	windup[&"spine_02"] = Vector3(-8.0, 12.0, 0.0)
	windup[&"spine_03"] = Vector3(-6.0, 8.0, 0.0)
	windup[&"Head"] = Vector3(4.0, -20.0, 0.0)
	R.side(windup, "upperarm", true, Vector3(-40.0, 0.0, 70.0))
	R.side(windup, "lowerarm", true, Vector3(0.0, -60.0, 50.0))
	R.side(windup, "hand", true, Vector3(0.0, 0.0, 30.0))
	R.side(windup, "upperarm", false, Vector3(-55.0, 0.0, -70.0))
	R.side(windup, "lowerarm", false, Vector3(0.0, -30.0, 0.0))
	windup[&"thigh_l"] = Vector3(-30.0, 0.0, 6.0)
	windup[&"calf_l"] = Vector3(30.0, 0.0, 0.0)
	windup[&"hips"] = Vector3(0.0, -0.01, -0.04)
	# Golpe: todo el peso hacia delante, el arma baja delante del cuerpo.
	var strike := base.duplicate()
	strike[&"spine_01"] = Vector3(14.0, -14.0, 0.0)
	strike[&"spine_02"] = Vector3(18.0, -12.0, 0.0)
	strike[&"spine_03"] = Vector3(10.0, -8.0, 0.0)
	strike[&"Head"] = Vector3(-18.0, 14.0, 0.0)
	# Brazo bajado (Z) y lanzado hacia delante (X); la muñeca apunta el arma al frente.
	R.side(strike, "upperarm", true, Vector3(-70.0, 8.0, -82.0))
	R.side(strike, "lowerarm", true, Vector3(0.0, -8.0, 0.0))
	R.side(strike, "hand", true, Vector3(85.0, 0.0, 0.0))
	R.side(strike, "upperarm", false, Vector3(20.0, 0.0, -70.0))
	strike[&"thigh_l"] = Vector3(-40.0, 0.0, 6.0)
	strike[&"calf_l"] = Vector3(45.0, 0.0, 0.0)
	strike[&"thigh_r"] = Vector3(10.0, 0.0, -4.0)
	strike[&"calf_r"] = Vector3(20.0, 0.0, 0.0)
	strike[&"hips"] = Vector3(0.0, -0.08, 0.08)
	return [
		[0.0, base],
		[0.40, windup],
		[0.48, windup],
		[IMPACT, strike],
		[0.75, strike],
		[1.0, base],
	]


## Reacción a un golpe: se dobla hacia atrás y gira la cabeza (aditiva, w 0..1).
static func flinch() -> Dictionary:
	var p := {}
	p[&"spine_01"] = Vector3(-10.0, 0.0, 6.0)
	p[&"spine_02"] = Vector3(-10.0, 0.0, 4.0)
	p[&"Head"] = Vector3(-15.0, 15.0, 0.0)
	R.sym(p, "upperarm", Vector3(0.0, 0.0, 15.0))
	p[&"hips"] = Vector3(0.0, 0.0, -0.05)
	return p


## Muerte: se le doblan las rodillas y cae de espaldas (t normalizado 0..1).
static func death_keys(hunch: float = 1.0) -> Array:
	var base := stance(hunch)
	var buckle := base.duplicate()
	buckle[&"spine_01"] = Vector3(20.0, 0.0, 10.0)
	buckle[&"spine_02"] = Vector3(18.0, 0.0, 0.0)
	buckle[&"Head"] = Vector3(25.0, 0.0, 10.0)
	R.sym(buckle, "thigh", Vector3(-60.0, 0.0, 10.0))
	R.sym(buckle, "calf", Vector3(90.0, 0.0, 0.0))
	R.sym(buckle, "upperarm", Vector3(0.0, 0.0, -80.0))
	buckle[&"hips"] = Vector3(0.0, -0.35, 0.0)
	# Tendido: el controlador inclina el modelo entero hacia atrás (ver
	# fall_angle()); aquí solo se relaja el cuerpo, piernas estiradas y brazos abiertos.
	var down := base.duplicate()
	down[&"hips"] = Vector3.ZERO
	down[&"spine_01"] = Vector3(-6.0, 0.0, 0.0)
	down[&"spine_02"] = Vector3(-4.0, 0.0, 0.0)
	down[&"spine_03"] = Vector3(0.0, 0.0, 0.0)
	down[&"neck_01"] = Vector3(0.0, 0.0, 0.0)
	down[&"Head"] = Vector3(-10.0, 35.0, 0.0)
	R.sym(down, "upperarm", Vector3(0.0, 0.0, -25.0))
	R.sym(down, "lowerarm", Vector3(0.0, -20.0, 0.0))
	R.sym(down, "hand", Vector3.ZERO)
	R.sym(down, "thigh", Vector3(-12.0, 0.0, 10.0))
	R.sym(down, "calf", Vector3(18.0, 0.0, 0.0))
	R.sym(down, "foot", Vector3(20.0, 0.0, 0.0))
	return [[0.0, base], [0.35, buckle], [1.0, down]]


## Cuánto se inclina el modelo entero hacia atrás al morir (0..1 de 90°), para el
## mismo t normalizado que death_keys(): primero se dobla, luego se desploma.
static func fall_angle(t: float) -> float:
	return smoothstep(0.3, 0.75, t)

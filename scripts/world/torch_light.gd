class_name TorchLight
extends Node3D
## Antorcha o farol: luz cálida que parpadea con ruido suave.
## Sin sombras (las luces omnidireccionales con sombra son caras); con un alcance
## corto basta para iluminar la pared y el suelo alrededor.

## Energía media de la luz.
@export var energy: float = 1.6
## Cuánto varía la energía al parpadear (0-1).
@export_range(0.0, 1.0) var flicker: float = 0.25
@export var flicker_speed: float = 7.0
## Luz y llama se apagan si la cámara está más lejos que esto (0 = nunca).
@export var max_distance: float = 45.0
## Brasas que suben de la llama (las antorchas sí, los faroles cerrados no).
@export var with_embers: bool = true

@onready var _light: OmniLight3D = $Light
@onready var _flame: Node3D = get_node_or_null("Flame")

var _noise := FastNoiseLite.new()
var _time := 0.0
var _base_flame_scale := Vector3.ONE


func _ready() -> void:
	_noise.seed = get_instance_id()
	_noise.frequency = 1.0
	_time = randf() * 100.0
	_light.light_energy = energy
	if max_distance > 0.0:
		# El motor deja de procesar la luz lejos de la cámara (no gasta nada).
		_light.distance_fade_enabled = true
		_light.distance_fade_begin = max_distance
		_light.distance_fade_length = 6.0
	if _flame and with_embers:
		# Brasas que suben de la llama (pocas partículas, se ocultan lejos).
		Vfx.make_torch_embers(self, _flame.position + Vector3.UP * 0.12)
	if _flame:
		_base_flame_scale = _flame.scale
		var mi := _flame as MeshInstance3D
		if mi:
			mi.set_instance_shader_parameter("seed", randf())


func _process(delta: float) -> void:
	_time += delta * flicker_speed
	var n := _noise.get_noise_1d(_time)  # -1..1
	_light.light_energy = energy * (1.0 + n * flicker)
	if _flame:
		_flame.scale = _base_flame_scale * (1.0 + n * flicker * 0.4)

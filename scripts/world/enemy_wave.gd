class_name EnemyWave
extends Resource
## Una oleada de monstruos para una [WaveArena].

## Monstruos que salen (repite una escena para que salgan varios iguales).
@export var enemies: Array[PackedScene] = []
## Texto que se muestra al empezar (vacío = "Oleada N de M").
@export var title: String = ""

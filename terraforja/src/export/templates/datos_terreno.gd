@tool
extends Resource
## Datos del terreno exportados por TerraForja.
@export var resolucion := 513
@export var tamano := 512.0
@export var minimo := 0.0
@export var maximo := 0.0
@export var alturas: PackedByteArray
@export var pesos_a: PackedByteArray
@export var pesos_b: PackedByteArray
@export var pasto: PackedByteArray

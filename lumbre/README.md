# Lumbre

Aplicación de escritorio para crear el contenido de tus juegos: objetos (armas, armaduras, pociones), sus modelos 3D base, e interfaces como HUD e inventarios. Exporta a Godot 4, Unity y Unreal.

## Abrirla

Necesitas [Node.js](https://nodejs.org) 22 o posterior.

```bash
npm install
```

```bash
npm start
```

`npm test` pasa las pruebas y `npm run dist` crea el instalador de tu sistema.

## IA

«Desde una imagen» convierte la captura de un HUD en elementos editables, y «Crear con IA» hace un objeto a partir de texto o una foto. Ambas usan la API de Claude con tu propia clave, que se paga por uso:

1. Crea una clave en [platform.claude.com](https://platform.claude.com).
2. En Lumbre, abre Ajustes, pégala y pulsa «Cargar modelos».
3. Elige un modelo y guarda.

La clave se cifra con el almacén seguro de tu sistema. También sirve la variable `ANTHROPIC_API_KEY`.

## Usar lo exportado en Godot

```gdscript
const BaseLumbre = preload("res://lumbre/base_lumbre.gd")

func _ready():
	var hud = preload("res://lumbre/pantallas/hud_principal.tscn").instantiate()
	add_child(hud)
	hud.poner("jugador.vida", 0.5)
	hud.poner_objeto("barra_accion", 0, "pocion_de_vida", 5)
	add_child(BaseLumbre.modelo("espada_del_alba"))
```

No edites los archivos de `res://lumbre/`: se reemplazan al volver a exportar. Instancia o hereda las escenas desde las tuyas.

## Estructura

| Carpeta | Contenido |
|---|---|
| `core/` | Datos y exportadores, sin dependencias de la ventana |
| `electron/` | Ventana, disco e IA |
| `src/` | Interfaz y modelos 3D |
| `test/` | Pruebas |

El proyecto se guarda como una carpeta con `lumbre.json` y los modelos importados en `modelos/`.

Consulta el [plan](PLAN.md) para ver lo que sigue.

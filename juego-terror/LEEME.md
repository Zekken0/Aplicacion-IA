# Valdesombra

Juego de terror en primera persona para **Godot 4.5** o posterior (renderizador Forward+).

Tomás recibe una carta de su hermana Clara, enfermera en un pueblo cerrado desde 1961. Tres niveles, cada uno en su propia escena y con pantalla de carga: **el camino**, **Valdesombra** y **el sanatorio**.

## Abrirlo

1. Abre Godot, pulsa **Importar** y elige `project.godot`.
2. La primera vez tarda uno o dos minutos en importar los recursos. Si salen avisos rojos, reinicia el proyecto (Proyecto > Recargar): son archivos que aún no estaban importados.
3. Pulsa **F5**.

## Controles

| Tecla | Acción |
|---|---|
| WASD y ratón | Moverse y mirar |
| Mayús | Correr (hace ruido y cansa) |
| C | Agacharse (casi sin ruido) |
| E | Usar, leer, abrir, esconderse |
| F / R | Linterna / cambiar pilas |
| Tab | Objetos, objetivos y archivos |
| Esc | Pausa y ajustes |

## Cambiar cosas

- **Niveles:** `niveles/*.tscn` son escenas normales; edítalas a mano. Los guiones de `herramientas/` las construyen desde cero: si los ejecutas, **sustituyen** la escena.
- **Jugador:** velocidad, zancada y duración de las pilas, al principio de `guiones/jugador.gd`. La fuerza del tambaleo está en Ajustes.
- **Criatura:** `paso`, `carrera` y la ronda, en el nodo `Enlutada` de cada nivel.
- **Interfaz, objetos y textos:** abre `herramientas/lumbre` con Lumbre y vuelve a exportar a esta carpeta.
- **Criatura, iglesia y coche:** los modelos de Bob están en `herramientas/bob/*.pipe`.
- **Plano del pueblo:** se hizo con `mapa_cenital/`.

## Rendimiento

La calidad se cambia en Ajustes: *Baja* quita la niebla con volumen y las sombras de contacto y dibuja a menos resolución. Si vas a publicarlo, lee `CREDITOS.txt`.

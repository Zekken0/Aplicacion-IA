# ClimaForge

Aplicación de escritorio (C++17) para diseñar climas en 3D y llevarlos a tu juego.
Por ahora exporta a **Godot 4.2 o posterior** (probado con 4.3); Unity y Unreal llegarán después.

![ClimaForge](docs/captura.png)

## Qué puedes hacer

- Partir de **68 climas** con buscador y miniaturas: cielo, noche, lluvia, tormentas, nieve y hielo, niebla, polvo y humo, viento y estaciones, y fantasía.
- Combinar todas las **capas de partículas** que quieras (gotas, discos, copos, granizo, hojas, pétalos, escombros, destellos, humo), con
  densidad, velocidad, viento, vaivén, tamaño, colores, brillo, parpadeo...
- Cubrir el suelo de nieve, mojarlo y llenarlo de charcos, sin tocar los materiales de tu juego.
- Ajustar cielo, nubes, estrellas, luna, aurora, arcoíris, tornado, sol, niebla, viento con ráfagas, rayos e imagen final.
- Escucharlo: lluvia, viento que sigue las ráfagas, truenos, granizo, arena, fuego, grillos, pájaros y estruendo.
- Verlo en tiempo real, deshacer/rehacer y guardar en archivos `.clima` (JSON).

![Catálogo de climas](docs/catalogo.jpg)

## Usarlo en Godot

1. Pulsa **Exportar a Godot** y elige la carpeta de tu proyecto (la que tiene `project.godot`).
2. Abre `res://climas/<nombre>_demo.tscn` y pulsa F6 para verlo.
3. En tu juego, arrastra `res://climas/<nombre>.tscn` a tu escena. Todo se puede seguir editando en el inspector.

```gdscript
$Tormenta.aparecer(4.0)      # entra poco a poco
$Tormenta.desaparecer(4.0)
$Tormenta.intensidad = 0.5
$Tormenta.rayo.connect(func(azimut): print("¡Rayo!"))
$Tormenta/Sonido.interior = 1.0  # apaga el sonido al entrar en una casa
$Tormenta.viento             # viento actual, para mover árboles o banderas
```

Al volver a exportar un clima con el mismo nombre se reemplaza su escena, y siempre se actualiza `climas/_base`.

### Lluvia que choca

Cada capa tiene un grupo **Choque**: no cae bajo techo y puede salpicar en el suelo y los tejados. En Godot usa las
mallas visibles, sin colisionadores. En el nodo del clima puedes ajustar:

- `mascara_choque`: qué capas de render paran la lluvia.
- `refresco_choque`: cada cuánto se actualiza (bájalo si hay techos que se mueven).

Las partículas usan la capa de render 20: no la quites del `cull_mask` de tu cámara ni pongas en ella tus objetos.

### Sonido

El nodo `Sonido` del clima lee los volúmenes del grupo **Sonido** y suena al ejecutar el juego, no en el editor. Usa un bus
de audio propio, `Clima`, para que puedas darle su control de volumen. El trueno llega después del rayo, según lo lejos que
caiga. Los sonidos están sintetizados por ClimaForge (`src/sonido.cpp`), sin grabaciones de terceros, y ocupan unos 16 MB
en total, compartidos por todos los climas. Para usar los tuyos, cambia las rutas de `sonido.gd`: al volver a
exportar se restaura el contenido de `climas/_base`.

### Limitaciones actuales

- El choque mira la escena desde arriba: con viento fuerte, la lluvia inclinada no entra por los lados de un techo.
- Las superficies transparentes (cristal, agua) no paran la lluvia.
- La nieve y el agua del suelo se pintan sobre todo lo que mire hacia arriba, también personajes.
- El tornado es un fondo en el horizonte: no se puede llegar hasta él.
- Son climas para escenas 3D.
- En el renderizador *Compatibilidad*, Godot ilumina los objetos con sombras algo más claros que en la vista previa.

## Compilar

Hace falta CMake 3.20+, un compilador de C++17 e internet la primera vez (descarga GLFW, Dear ImGui, nlohmann/json,
portable-file-dialogs y miniaudio).

```bash
cmake -B build
cmake --build build --config Release
ctest --test-dir build -C Release
```

- **Windows**: Visual Studio 2022 con "Desarrollo para el escritorio con C++". El programa queda en `build/Release/`.
- **Linux**: `sudo apt install xorg-dev libwayland-dev libxkbcommon-dev libgl1-mesa-dev zenity` (zenity abre los diálogos de archivo).
- **Windows desde Linux** (MinGW-w64): `cmake -B build-win -DCMAKE_TOOLCHAIN_FILE=cmake/mingw.cmake`

También funciona sin ventana: `ClimaForge mi.clima --exportar ruta/al/proyecto`.

## Código

| Ruta | Contenido |
|---|---|
| `src/clima.h` | Todos los parámetros, declarados una sola vez (de ahí salen interfaz, guardado y exportación) |
| `src/presets.cpp` | Climas de partida |
| `src/exportador.*` | Exportadores; aquí se añadirán Unity y Unreal |
| `src/simulacion.*`, `src/vista.*` | Movimiento y vista previa OpenGL |
| `src/sonido.*`, `src/audio.*` | Síntesis de los sonidos y su reproducción en la vista previa |
| `src/interfaz.*` | Interfaz |
| `godot/` | Scripts y shaders que se exportan. Los `*_comun.gdshaderinc` los usa también la vista previa |

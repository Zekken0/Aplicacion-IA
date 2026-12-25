# <img src="assets/logo.png" width="48" alt=""> Entorno Studio

Aplicación de escritorio para Windows (C++ y OpenGL) para crear **cielos**, **materiales** y **agua** y llevarlos a tu motor de videojuegos.

| Sección | Qué hace |
|---|---|
| Cielo | Atmósfera, sol, luna, estrellas y nubes con volumen que se mueven, cambian de forma y dan sombra al suelo. También copos a gran altura, remolinos alrededor del sol, eclipses y pinceladas; torres de nubes gigantes, mar de nubes, luz por detrás, rayos de sol y contorno de tinta. Estilos realistas y estilizados. |
| Clima (dentro de Cielo) | 67 climas de ClimaForge: lluvia, nieve, tormentas, tornados, niebla, polvo, hojas, auroras... Se combinan con cualquier cielo. |
| Shaders | Materiales de realista a dibujo animado, con cada ajuste explicado al pasar el ratón. Admite tus modelos `.obj`. |
| Agua | Olas, transparencia, refracción, espuma, burbujas en la orilla, salpicaduras con gotas, luz en el fondo, vista bajo el agua y flotación. A lo lejos se simplifica sola para gastar menos. Cada estilo tiene su sonido. |
| Exportar | Godot 4, Unity y Unreal. |


Cada estilo se elige por su imagen en la pestaña **Estilos**, ordenado por categorías, con una explicación de por qué funciona y cuándo usarlo. En **Ajustes** se retoca. El orden y los textos están en `src/catalog.cpp`; si cambias un estilo, rehaz sus miniaturas con `EntornoStudio --miniaturas assets/miniaturas superficie` (o `cielo`, `agua`, `clima`) y vuelve a compilar.

## Uso

Abre `EntornoStudio.exe`: no necesita instalación. Requiere una tarjeta gráfica con OpenGL 3.3.

En **Agua**, haz clic en la superficie para golpearla o pulsa *Soltar objetos*.

### Llevarlo a Godot

1. En *Exportar*, elige la carpeta de tu juego (donde está `project.godot`), marca lo que quieras y pulsa **Añadir a mi juego**.
2. En Godot, arrastra `entorno/entorno.tscn` a tu escena: lleva el cielo, el clima y el agua ya montados.
3. Para el material, arrastra `entorno/superficie_material.tres` encima de tu objeto.

Solo se escribe en la carpeta `entorno` del juego. Si eliges una carpeta sin juego, se crea un proyecto de prueba.

## Qué incluye cada exportación

| | Godot 4 | Unity | Unreal |
|---|---|---|---|
| Cielo | Animado | Animado | Imagen HDR |
| Material | Sí | Sí | Lista de valores |
| Agua | Completa, con física y sonido | Superficie: sin refracción, gotas, física ni vista submarina | Lista de valores |
| Sombra de las nubes | Sí | No | No |
| Clima | Completo: partículas, rayos, nieve, charcos, viento y sonido | Solo los colores del cielo | Solo la imagen del cielo |

Godot se ha probado con la versión 4.5.1 en los modos Forward+ y Compatibility. Los shaders de Unity solo se han comprobado con un compilador HLSL, no dentro de Unity.

## Compilar

Con Visual Studio 2022 (componente de C++) o cualquier compilador C++17 y CMake:

```
cmake -S . -B build
cmake --build build --config Release
ctest --test-dir build -C Release
```

Desde Linux para Windows: añade `-DCMAKE_TOOLCHAIN_FILE=cmake/mingw.cmake` (necesita `mingw-w64`).

## Código de terceros

En `third_party`: GLFW (zlib), Dear ImGui (MIT) y stb y miniaudio (dominio público / MIT). Los sonidos del agua se generan con `python3 tools/sonidos.py`: no son grabaciones. Tipografía DejaVu Sans, con su licencia en `assets`.

Las pinceladas de sombra y `aventura_textura.gdshader` se basan en [BoTW Toon Shader](https://godotshaders.com/?p=2834) de NekotoArts (CC0).

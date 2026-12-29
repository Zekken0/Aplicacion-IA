# TerraForja

Editor de mapas para videojuegos en Windows: esculpe el terreno, píntalo, siembra vegetación, coloca tus modelos y exporta la escena a Godot 4, Unity o Unreal Engine 5.

## Instalar

En GitHub, abre **Actions > TerraForja para Windows**, entra en la última ejecución en verde y descarga **TerraForja-Windows**. Dentro hay un instalador y una versión portable que no necesita instalación. El programa no está firmado, así que Windows puede mostrar un aviso de SmartScreen: *Más información > Ejecutar de todas formas*.

Para ejecutarlo desde el código hace falta [Node.js 22](https://nodejs.org):

```bash
npm install
npm start
```

`npm run dist` crea el instalador en `release/` y `npm test` pasa las pruebas.

## Qué incluye

- **Semillas**: galería de 29 mapas con vista previa: tus montañas, mapas para juegos (aventura, terror, ciudad, arena de monstruos), lugares del mundo (Noruega, Nueva Zelanda, Irlanda) y relieves clásicos.
- **Escultura**: elevar, hundir, lagos, suavizar, aplanar, altura fija, rugosidad, terrazas, acantilado, desgaste y ocho sellos, más erosión de lluvia.
- **Caminos y ríos**: se trazan por puntos. Los ríos se llenan de agua y siempre bajan.
- **Sembrar y Pasto**: los 70 árboles, 132 plantas y 41 rocas del Generador de árboles 0.18, con todos sus ajustes, sus proyectos (`.arbol`, `.cesped`, `.roca`), árboles desde una foto y pintura o texto sobre rocas y troncos.
- **Ambiente**: momentos del día con configuración propia (sol, cielo, clima y niebla), que se guardan por separado y pueden ir cambiando solos. 33 cielos y 67 climas de Entorno Studio con todos sus ajustes (sol, colores, nubes, viento, noche, lluvia, rayos, aurora…), que se ven en vivo, más 61 cielos listos (12 noches lindas y 12 tenebrosas) y un generador al azar. Los rayos se ven y el clima se oye también en el editor.
- **28 árboles «De cuento»** hechos con el Generador (abetos, pinos silvestres, abedules, copas en nube, arces, bambú y trópico), con siete grupos listos para sembrar.
- **Bosques ligeros**: de cerca, el modelo completo; a media distancia, el ligero; a lo lejos, una foto del árbol desde ocho lados. También en Unity y Unreal; Godot ya lo hacía.
- **Árboles sólidos**: en Probar y en los tres motores se choca con el tronco, no con las hojas. Se apaga por modelo con «Sólido (con colisión)».
- **Environment Settings** (Entorno): ocho ambientes de un clic (Sunny Day, Golden Hour, Cloudy, Foggy Forest, Rainy, Snowy, Night y Fantasy) y 26 efectos en cinco pestañas, cada uno con su interruptor y sus valores.
- **Zonas y objetos con ambiente propio**: cajas invisibles (casa, taberna, cueva, bosque, mazmorra o vacía) que se mezclan al entrar, y luz, material, emisión y fuego por objeto.
- **Agua**: mar general y todas las zonas, lagos y ríos que quieras, cada uno con su nivel, estilo (19 de Entorno Studio), corriente y sonido. Se llena un hueco con un clic o se dibuja el contorno.
- **Bordes**: el mapa acaba en su tamaño y el terreno sigue en baja resolución hasta el horizonte, con paredes invisibles opcionales y tus montañas de fondo.
- **Texturas**: 278 texturas CC0 realistas y estilizadas, catálogo en línea de Poly Haven y tus propias imágenes. Ocho capas por mapa.
- **Modelos**: tus archivos GLB, GLTF, FBX, OBJ, DAE y STL, y accesorios CC0 de Kenney (puentes, vallas, tiendas...).
- **Prefabs del motor**: importa `.prefab`, `.tscn` o `.uasset`. Se ven como una caja, y al exportar se coloca el prefab original.
- **Probar** (F5): haz clic donde quieras empezar y recorre el mapa a pie, nadando, buceando (C) o andando sobre el agua (F), con su sonido.

La guía de escultura y los atajos están dentro de la app (F1).

## Exportar

| Motor | Qué se genera | Qué hacer después |
|---|---|---|
| Godot 4.3 o posterior | `mapas/<mapa>/mapa.tscn` con terreno, colisión, pasto y objetos | Abrir la escena |
| Unity 2021.3 o posterior | `Assets/TerraForja/<mapa>` y un importador | Menú **TerraForja > Importar mapa...** y elegir `mapa.json` |
| Unreal Engine 5 | `TerraForja/<mapa>` con mallas, mapa de alturas y script | Ejecutar `importar_en_unreal.py` desde el editor (ver `LEEME.txt`) |
| Otros | Un único `.glb` | Abrirlo en Blender u otro programa |

## Rendimiento

- Solo se dibuja cuando algo cambia: en reposo no usa la GPU.
- El terreno va por bloques con cinco niveles de detalle, y al esculpir solo se actualizan los bloques tocados.
- Los objetos iguales se dibujan juntos, con una versión ligera a partir de 55 m, y el pasto solo cerca de la cámara.
- El agua se mueve a 20 imágenes por segundo y se detiene a los 8 segundos sin tocar nada, o antes si el equipo va justo.
- Si el equipo no llega a unos 30 fps, la resolución interna baja sola. Hay tres niveles de calidad.

## Programas integrados

`herramientas/` contiene `GeneradorArboles.exe` y `EntornoStudio.exe`, que la app ejecuta por línea de comandos (`electron/tools.cjs`). Solo funcionan en Windows; para probarlos en Linux, define `TERRAFORJA_WINE` con la ruta de un script que llame a Wine.

| | Godot | Unity | Unreal |
|---|---|---|---|
| Plantas creadas | Versión para juegos: viento, sonido y niveles de detalle | Modelo con el detalle elegido | Modelo con el detalle elegido |
| Cielo y agua | Completos | Cielo animado y superficie de agua (Built-in y URP) | Imagen HDR y lista de valores |
| Momentos y ciclo | Una escena por momento en `ambiente/` y `ciclo_dia.gd` | `CicloAmbiente.cs`: cielo, sol y niebla | Solo el momento activo |
| Clima | Completo | Solo colores del cielo | Solo imagen del cielo |
| Montañas de fondo | Escena original, con cascadas | Malla con color | Malla con color |

En Godot, cada mapa es una carpeta completa con rutas relativas: puedes copiarla a otro proyecto, moverla o cambiarle el nombre. Cópiala entera y, si ya existía, la exportación la sustituye.

## Recursos

Las texturas y los modelos de terceros son CC0. La lista de autores está en [CREDITOS.md](CREDITOS.md). `tools/recursos.py`, `tools/paquetes.py`, `tools/ajustes.py`, `tools/arboles_extra.py`, `tools/entorno.py` y `tools/cielo.py`, en ese orden, preparan la biblioteca. Los árboles, piedras y montañas de `public/paquetes` y los dos programas de `herramientas/` son del autor del proyecto.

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

- **Semillas**: galería de 29 mapas con vista previa: para juegos (aventura, terror, ciudad, arena de monstruos), lugares del mundo (Noruega, Nueva Zelanda, Irlanda) y relieves clásicos. La misma semilla da siempre el mismo mapa.
- **Escultura**: elevar, suavizar, aplanar, altura fija, rugosidad, terrazas, acantilado, desgaste y siete sellos, incluido uno de lago, más erosión de lluvia.
- **Texturas**: 278 texturas CC0 realistas y estilizadas, catálogo en línea de Poly Haven y tus propias imágenes. Ocho capas por mapa.
- **Pasto, vegetación, caminos y ríos**, con pincel o por todo el mapa.
- **Modelos**: 300 modelos CC0 de Kenney y tus archivos GLB, GLTF, FBX, OBJ, DAE y STL.
- **Generador de árboles integrado**: 56 árboles y 114 plantas con semilla, variaciones y árboles a partir de una foto (*Crear planta…*).
- **Entorno Studio integrado**: 33 cielos, 67 climas y 19 aguas (*Ambiente > Entorno Studio*).
- **Montañas propias**: cuatro relieves como mapa, dos como sello y las escenas originales como fondo.
- **Prefabs del motor**: importa `.prefab`, `.tscn` o `.uasset`. Se ven como una caja, y al exportar se coloca el prefab original.
- **Ambiente**: sol, niebla y agua. **Probar** (F5) permite recorrer el mapa a pie.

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
- Los objetos iguales se dibujan juntos, y el pasto solo cerca de la cámara.
- Si el equipo no llega a unos 30 fps, la resolución interna baja sola. Hay tres niveles de calidad.

## Programas integrados

`herramientas/` contiene `GeneradorArboles.exe` y `EntornoStudio.exe`, que la app ejecuta por línea de comandos (`electron/tools.cjs`). Solo funcionan en Windows; para probarlos en Linux, define `TERRAFORJA_WINE` con la ruta de un script que llame a Wine.

| | Godot | Unity | Unreal |
|---|---|---|---|
| Plantas creadas | Versión para juegos: viento, sonido y niveles de detalle | Modelo con el detalle elegido | Modelo con el detalle elegido |
| Cielo y agua | Completos | Cielo animado y superficie de agua (Built-in y URP) | Imagen HDR y lista de valores |
| Clima | Completo | Solo colores del cielo | Solo imagen del cielo |
| Montañas de fondo | Escena original, con cascadas | Malla con color | Malla con color |

En Godot, las carpetas `montanas`, `naturaleza` y `construcciones` van en la raíz del proyecto y no se sustituyen si ya existen. `entorno` sí se sustituye en cada exportación.

## Recursos

Las texturas y los modelos de terceros son CC0. La lista de autores está en [CREDITOS.md](CREDITOS.md). `tools/recursos.py` y después `tools/paquetes.py` preparan la biblioteca. Los árboles, piedras y montañas de `public/paquetes` y los dos programas de `herramientas/` son del autor del proyecto.

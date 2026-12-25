# Plan de Lumbre

## Hecho (0.1)

- Catálogo de objetos con rareza, ranura, atributos y más de 4000 iconos.
- Diez modelos base con proporciones, colores y materiales ajustables, e importación de `.glb`.
- Editor de interfaces: paneles, barras, textos, botones, iconos y rejillas de inventario.
- Interfaz a partir de una imagen y objeto a partir de texto o foto.
- Exportación a Godot 4 (escenas completas), Unity (UXML) y Unreal (DataTable y recursos).

## Siguiente

1. **Afinar la IA con capturas reales.** Probar HUD de varios estilos y pedir cambios por texto sobre una pantalla ya creada.
2. **Marcos con imagen.** Bordes decorados (9 cortes) además de los de color; los packs de Kenney son un buen punto de partida.
3. **Biblioteca de modelos.** Explorar e importar packs CC0 de Quaternius y KayKit, y combinar piezas de armadura.
4. **Lógica de inventario en Godot.** Arrastrar entre ranuras, apilar, equipar y guardar partida.
5. **Sistemas de MMO.** Tablas de botín, recetas, tiendas y conjuntos; después, exportar el catálogo para el servidor.
6. **Unity y Unreal.** Probar en los editores reales y convertir las pantallas en widgets UMG.

## Límites actuales

- La IA elige y ajusta un modelo base; no esculpe una malla nueva desde una foto.
- Las pantallas usan formas y colores, no texturas recortadas de la referencia.
- La exportación se ha comprobado cargándola en Godot 4.5.1. La de Unity y Unreal solo tiene pruebas de estructura.

## Recursos y licencias

| Recurso | Licencia | Uso |
|---|---|---|
| [game-icons.net](https://game-icons.net/about.html) | CC BY 3.0, con crédito | Incluido |
| Cinzel, MedievalSharp, Pirata One, Orbitron, Rajdhani, Exo 2, Press Start 2P | OFL 1.1 | Incluido |
| [Kenney UI Pack](https://www.kenney.nl/assets/ui-pack) | CC0 | Propuesto |
| [Quaternius Fantasy Props](https://quaternius.com/packs/fantasypropsmegakit.html) y [trajes modulares](https://quaternius.com/packs/modularcharacteroutfitsfantasy.html) | CC0 | Propuesto |
| [KayKit](https://kaylousberg.itch.io/kaykit) | CC0 | Propuesto |

Referencias de diseño, sin código copiado: [screenshot-to-code](https://github.com/abi/screenshot-to-code) (imagen a interfaz), [GLoot](https://github.com/peter-kish/gloot) e [Inventory Forge](https://github.com/Menkos/inventory-forge) (inventarios en Godot).

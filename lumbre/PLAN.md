# Plan de Lumbre

## Hecho (0.2)

- Categorías de juego: MMO y rol, terror y puzle.
- Ventanas con secciones a elegir (inventario, misiones, historia o cualquier otra) y estilos editables.
- Sonidos por estilo, con biblioteca propia e importación.
- Objetos con icono, atributos y modelo 3D: diez bases ajustables, `.glb` importados o forjados con Bob.
- IA: pantalla desde una imagen, objeto desde texto o foto, y modelo detallado con autocorrección.
- Godot: una sola escena con HUD, ventanas e inventario funcionando, y guardado de partida.
- Unity (UXML) y Unreal (DataTable y recursos), sin lógica de inventario.

## Siguiente

1. **Probar la IA con una clave real:** capturas de HUD de varios estilos y modelos de Bob.
2. **Mecánicas por categoría:** combinar objetos y casillas de varios tamaños (terror); tiendas, botín y recetas (MMO).
3. **Marcos con imagen** además de los de color, y edición de una pantalla pidiéndole cambios a la IA.
4. **Más categorías:** aventura gráfica, disparos, granja.
5. **Biblioteca de modelos** CC0 de Quaternius y KayKit.
6. **Unity y Unreal:** llevar la lógica de inventario y crear widgets UMG.

## Límites actuales

- El inventario se maneja con ratón y teclado; falta el mando.
- Bob exporta colores y materiales lisos: sus texturas no llegan al juego.
- Las pantallas usan formas y colores, no texturas recortadas de la referencia.
- La exportación se ha probado en Godot 4.5.1. La de Unity y Unreal solo tiene pruebas de estructura.

## Recursos y licencias

| Recurso | Licencia | Uso |
|---|---|---|
| [game-icons.net](https://game-icons.net/about.html) | CC BY 3.0, con crédito | Incluido |
| Cinzel, MedievalSharp, Pirata One, Orbitron, Rajdhani, Exo 2, Press Start 2P | OFL 1.1 | Incluido |
| Sonidos de Kenney: [Interface Sounds](https://opengameart.org/content/interface-sounds) y [50 RPG sound effects](https://opengameart.org/content/50-rpg-sound-effects) | CC0 | Incluido |
| [Kenney UI Pack](https://www.kenney.nl/assets/ui-pack) | CC0 | Propuesto |
| [Quaternius Fantasy Props](https://quaternius.com/packs/fantasypropsmegakit.html) y [trajes modulares](https://quaternius.com/packs/modularcharacteroutfitsfantasy.html) | CC0 | Propuesto |
| [KayKit](https://kaylousberg.itch.io/kaykit) | CC0 | Propuesto |

Referencias de diseño, sin código copiado: [screenshot-to-code](https://github.com/abi/screenshot-to-code) (imagen a interfaz), [GLoot](https://github.com/peter-kish/gloot) e [Inventory Forge](https://github.com/Menkos/inventory-forge) (inventarios en Godot).

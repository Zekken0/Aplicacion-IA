# Plan de Lumbre

## Hecho (0.6)

- Categorías de juego: MMO y rol, terror y puzle.
- Ventanas con secciones a elegir (inventario, misiones, historia o cualquier otra) y estilos editables.
- Terror moderno: maletín con objetos de varias casillas, atajos, atributos en barras, secciones con iconos o carrusel y HUD de anillo con munición.
- Metroidvania y mundo abierto: filigranas, orbe, corazones, minimapa real, avisos, amuletos, categorías y objetos en 3D.
- Suspense y samurái: tablero de casos, objetivos, pinceladas, madera, papel, postura, jefe y muerte.
- Letras, imágenes e iconos propios, y todos los colores y teclas editables.
- Veinte diseños, claros, oscuros y transparentes, con vista previa sobre fondos de prueba.
- Ventanas en 3D a un lado de la pantalla o junto al personaje, con el modelo del objeto.
- Anillos, barras por segmentos, formas inclinadas y HUD que se oculta solo.
- Sonidos por estilo, con biblioteca propia e importación.
- Objetos con icono, atributos y modelo 3D: diez bases ajustables, `.glb` importados o forjados con Bob.
- IA: pantalla desde una imagen, objeto desde texto o foto, y modelo detallado con autocorrección.
- Godot: una sola escena con HUD, ventanas e inventario funcionando, y guardado de partida.
- Unity (UXML) y Unreal (DataTable y recursos), sin lógica de inventario.

## Siguiente

1. **Probar la IA con una clave real:** capturas de HUD de varios estilos y modelos de Bob.
2. **Mecánicas por categoría:** fabricar combinando objetos y examinarlos en 3D (terror); tiendas, botín y recetas (MMO).
3. **Marcos con imagen** además de los de color, y edición de una pantalla pidiéndole cambios a la IA.
4. **Más categorías** con [Interface In Game](https://interfaceingame.com/games/) como referencia: aventura gráfica, disparos, granja.
5. **Biblioteca de modelos** CC0 de Quaternius y KayKit.
6. **Unity y Unreal:** llevar la lógica de inventario y crear widgets UMG.

## Límites actuales

- El difuminado del cristal solo se ve en paneles planos; en 3D quedan transparentes.
- En Unity los anillos y corazones salen como barras, las ventanas 3D salen planas, y el minimapa, el maletín, el tablero, los objetivos y el modelo 3D quedan vacíos.
- El inventario se maneja con ratón y teclado; falta el mando.
- Bob exporta colores y materiales lisos: sus texturas no llegan al juego.
- La IA reconstruye una captura con formas y colores; las imágenes las añades tú.
- La exportación se ha probado en Godot 4.5.1. La de Unity y Unreal solo tiene pruebas de estructura.

## Recursos y licencias

| Recurso | Licencia | Uso |
|---|---|---|
| [game-icons.net](https://game-icons.net/about.html) | CC BY 3.0, con crédito | Incluido |
| Special Elite | Apache 2.0 | Incluido |
| Anton, Caveat Brush, Shippori Mincho, Barlow, Fira Sans, Cormorant Garamond, Cinzel Decorative, Fredoka, Bangers | OFL 1.1 | Incluido |
| Cinzel, MedievalSharp, Pirata One, Orbitron, Rajdhani, Exo 2, Press Start 2P | OFL 1.1 | Incluido |
| Sonidos de Kenney: [Interface Sounds](https://opengameart.org/content/interface-sounds) y [50 RPG sound effects](https://opengameart.org/content/50-rpg-sound-effects) | CC0 | Incluido |
| [Kenney UI Pack](https://www.kenney.nl/assets/ui-pack) | CC0 | Propuesto |
| [Quaternius Fantasy Props](https://quaternius.com/packs/fantasypropsmegakit.html) y [trajes modulares](https://quaternius.com/packs/modularcharacteroutfitsfantasy.html) | CC0 | Propuesto |
| [KayKit](https://kaylousberg.itch.io/kaykit) | CC0 | Propuesto |

Referencias de diseño, sin código ni arte copiado: [screenshot-to-code](https://github.com/abi/screenshot-to-code) (imagen a interfaz), [GLoot](https://github.com/peter-kish/gloot) e [Inventory Forge](https://github.com/Menkos/inventory-forge) (inventarios en Godot).

Terror moderno, solo como referencia de composición: [interfaz de Resident Evil Requiem](https://interfaceingame.com/games/resident-evil-requiem/), [inventario de Resident Evil Village](https://wccftech.com/new-resident-evil-village-video-details-inventory-currency-first-person/). Los dibujos, modelos, nombres y textos son de Lumbre.

Suspense y samurái, solo como referencia de composición: [Alan Wake 2](https://interfaceingame.com/games/alan-wake-ii/) y [Sekiro](https://interfaceingame.com/games/sekiro-shadows-die-twice/).

Metroidvania y mundo abierto, solo como referencia de composición: [Hollow Knight](https://interfaceingame.com/games/hollow-knight/) y [Breath of the Wild](https://interfaceingame.com/games/the-legend-of-zelda-breath-of-the-wild/).

Ideas de HUD: [interfaz dentro del mundo en Dead Space](https://www.gfinityesports.com/article/the-unsung-hero-of-dead-space-why-diegetic-hud-design-is-crucial-for-ultimate-immersion), [Persona 5 y NieR: Automata](https://www.thegamer.com/games-with-stylish-great-user-interfaces-ui-hud-menus/), [inventarios memorables](https://www.gamesradar.com/greatest-inventories-in-video-games) y [vida en círculo](https://gamedeveloper.com/audio/6-examples-of-ui-design-that-every-game-developer-should-study).

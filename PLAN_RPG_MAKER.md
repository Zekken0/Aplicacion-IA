# Valdeniebla 2D — Plan para RPG Maker

Objetivo: rehacer en **RPG Maker (MZ recomendado)** el RPG dark fantasy que hicimos en
Godot, en 2D con vista cenital, conservando su esencia: tono sombrío, música, mundo,
clases de objetos, rarezas, encantamientos, botín, oleadas y el jefe Maw.

El proyecto de Godot sigue guardado en la rama `rpg-fase1`. Este plan vive en la rama
`rpgmaker`, donde irá también el proyecto de RPG Maker.

---

## 1. Decisiones pendientes (las tomas tú)

| Decisión | Opciones | Recomendación |
|---|---|---|
| Versión | MZ / MV | **MZ**: más moderno, mejor rendimiento, admite tiles de 32 px sin plugins |
| Combate | Por turnos (nativo) / En tiempo real (plugin ABS) | **Por turnos** para empezar: todo es nativo y estable; las ideas de la parada y las oleadas encajan bien. El ABS se puede añadir después |
| Tamaño de tile | 48 px (estándar MZ) / 32 px | Depende del pack gráfico: **32 px** si usamos Dungeon Crawl (CC0); **48 px** si usamos el Dark Fantasy Resource Pack oficial |
| Presupuesto | 0 € / algo de dinero | Con 0 € se puede todo; con ~20 € el pack oficial Dark Fantasy da coherencia visual inmediata |

---

## 2. La esencia que conservamos

- **Tono:** niebla, colores apagados, antorchas como única luz cálida. Paleta: negros
  pardos, piedra gris, verde musgo, rojo sangre; oro y bronce solo en la interfaz.
- **Tipografías (OFL, ya en el proyecto de Godot):** Cinzel (títulos), Alegreya
  (texto), Alegreya SC (rótulos). MZ permite fuentes propias en `fonts/`.
- **Interfaz:** ventanas de cuero oscuro con borde de bronce y texto pergamino, como
  el menú de Godot. Windowskin propio (lo dibujo yo si no encontramos uno libre).
- **Música (tuya):** `ambiente_tranquilo` (aldea), `ambiente_oscuro` (bosque y
  praderas), `combate_jefe` + `combate_jefe_final` (Maw). Ya están en `.ogg`, que es
  el formato de MZ. Conservamos los mismos puntos de bucle.
- **Mundo:** aldea amurallada de **Valdeniebla** con 4 puertas → **Bosque de Umbría** y
  **Colinas Grises** → **Cueva del Devorador** (sala de oleadas + cámara de Maw).
  El mapa dibujado que hiciste con Google se reutiliza como mapa del menú.
- **Personajes y criaturas:** caballero protagonista, diablillos, puglins, arañas
  cazadoras y **Maw, el Devorador** (con fase de furia al 50 %).

---

## 3. Cómo se traduce cada sistema a RPG Maker

| Sistema en Godot | En RPG Maker | Cómo |
|---|---|---|
| Ranuras Casco, Coraza, Guantes, Botas, Espada, Escudo | **Tipos de equipo** de la base de datos | Nativo |
| Categorías de espada (corta, larga, mandoble, estoque, maldita) | **Tipos de arma** | Nativo |
| Rarezas (común → ultra rara) con colores | Etiqueta `<Rareza: Épica>` en la nota del objeto | Plugin propio: nombre coloreado, marco del icono y brillo en épicos o más |
| Encantamientos por clase, ranuras y transferencia | Objetos únicos con ranuras | Plugin propio (`DF_Encantamientos`): cada arma o armadura es una instancia con sus encantamientos; escena para incrustar y transferir |
| Estadísticas (daño, armadura, crítico, velocidad, estamina) | Parámetros y rasgos de la base de datos | Nativo (ATK, DEF, CRI, AGI, coste de TP) |
| Efectos: sangrado, escarcha, robo de vida, espinas | Estados y rasgos | Nativo + pequeño plugin para robo de vida y espinas |
| Bloqueo y **parada** (20 %, devuelve el daño) | Comando *Defender* con probabilidad de contraataque reflejado | Plugin propio (`DF_Parada`) |
| **Poción de Sangre** (cura 45) | Objeto consumible | Nativo (reutilizamos el icono que hicimos) |
| **Botín** 25 % poción, equipo raro | Botín de enemigo (3 huecos con 1/N) | Poción nativa (1/4 = 25 %); equipo por rareza ponderada con plugin `DF_Botin` |
| Muralla y puertas que frenan a los monstruos | Mapas separados: los encuentros solo existen fuera | Nativo |
| **Oleadas** antes del jefe | Batallas encadenadas por eventos, con el rastrillo cerrado | Eventos (sin plugin) |
| Maw reaparece a los 5 min | Interruptor local + temporizador real | Plugin pequeño `DF_Reaparicion` |
| Pedestal que cura | Evento: *Recuperar todo* | Nativo |
| Mapa con zoom | Escena de mapa en el menú con la imagen dibujada | Plugin propio `DF_MapaMundo` |
| Registro de cierres (F9) | Captura de errores a un archivo de texto | Plugin propio `DF_Registro` |
| Pantalla de carga | Precarga de imágenes y audio al iniciar | Plugin propio `DF_Precarga` |

### Plugins que escribiría yo (JavaScript, prefijo `DF_`)
1. `DF_Registro`: errores y sucesos a `registro/`, igual que en Godot.
2. `DF_Rarezas`: colores, marcos y brillo de los iconos.
3. `DF_Encantamientos`: objetos únicos, ranuras, incrustar y transferir por clase.
4. `DF_Botin`: tabla por rareza y probabilidades por enemigo en sus notas.
5. `DF_Parada`: probabilidad de parada al defender y daño devuelto.
6. `DF_Reaparicion`: jefes y enemigos de mapa con tiempo de reaparición.
7. `DF_MapaMundo`: el mapa dibujado con zoom y marcadores.
8. `DF_Interfaz`: ventanas, fuentes y menú con el estilo de Godot.

Se pueden combinar con los **plugins gratuitos de VisuStella** (Core Engine e Items &
Equips Core), pero empezaría sin ellos para no depender de sus condiciones de uso.

---

## 4. Recursos encontrados

Licencias: **CC0** = uso libre sin crédito obligatorio. **CC BY** = uso libre con
crédito. **Pago** = hay que comprarlo. Todas las licencias se revisan en la página
antes de usar nada.

### Gráficos del mundo (tiles, personajes, monstruos)
| Recurso | Qué trae | Licencia | Enlace |
|---|---|---|---|
| **Dungeon Crawl 32x32 tiles** | +3000 tiles: suelos, muros, mazmorras, monstruos, objetos y efectos; muy dark fantasy | CC0 | https://opengameart.org/content/dungeon-crawl-32x32-tiles |
| Dungeon Crawl 32x32 (suplemento) | +3000 tiles más | CC0 | https://opengameart.org/content/dungeon-crawl-32x32-tiles-supplemental |
| Dark Swamp Pack | Tiles de pantano oscuro en formato MZ/MV, 48 px | Gratis, uso comercial | https://hypnobius.itch.io/dark-swamp-pack |
| Grand Fantasy Tileset | Tileset general MZ/MV | Gratis, uso comercial | https://udonfloof.itch.io/grand-fantasy-tileset |
| Pixel Fantasy Tiles MZ | Tiles MZ | Gratis, uso comercial (con excepciones) | https://cazwolf.itch.io/pixel-fantasy-tiles-mz |
| GalacticGod MZ Free Material | Battlers de monstruos para MZ | Gratis, uso comercial | https://galacticgod.itch.io/rpg-maker-mz-free-material-01 |
| **RPG Maker MZ Dark Fantasy Resource Pack** (oficial) | 15 tilesets, 8 personajes, 5 temas de música y un windowskin | Pago (~20 €) | https://store.onstove.com/en/games/3023 (también en Steam) |

> Con 0 €: **Dungeon Crawl (CC0) a 32 px** cubre aldea, bosque, cueva y monstruos con el
> mismo estilo. MZ permite cambiar el tamaño de tile en *Base de datos → Sistema 2*.

### Iconos
| Recurso | Qué trae | Licencia | Enlace |
|---|---|---|---|
| **496 pixel art icons for medieval/fantasy RPG** (7Soul) | Armas, armaduras, pociones, gemas, anillos | Dominio público / CC0 | https://opengameart.org/node/39455 |
| Fantasy RPG Dark Icons | Iconos oscuros de habilidades | Revisar en la página | https://opengameart.org/content/fantasy-rpg-dark-icons |
| game-icons.net | +4000 iconos vectoriales (habilidades, estados, encantamientos) | CC BY 3.0 (crédito) | https://game-icons.net |
| Icono de la Poción de Sangre | El que hicimos para Godot | Nuestro | rama `rpg-fase1` |

### Efectos (animaciones de batalla)
| Recurso | Qué trae | Licencia | Enlace |
|---|---|---|---|
| Pixel art sword slash effect | Tajo de espada | CC0 | https://opengameart.org/content/pixel-art-sword-slash-effect |
| Blood slash hit animation | Golpe con sangre | CC0 | https://opengameart.org/node/81933 |
| Hit Animation (Sinestesia) | Impacto, 16 fotogramas | CC0 (pide crédito) | https://opengameart.org/content/hit-animation-frame-by-frame |
| Efectos de Dungeon Crawl | Hechizos y explosiones pequeños | CC0 | (incluidos en el pack de tiles) |

MZ también trae sus propias animaciones (Effekseer), que podemos teñir de rojo y
negro para la furia de Maw, la escarcha y el sangrado.

### Combate en tiempo real (si lo eliges)
| Plugin | Estado | Enlace |
|---|---|---|
| Action Battle System (KUBATAIGA) | El más mantenido; de pago (~10 $) | https://kubataiga.itch.io/action-battle-system-plugin-rpg-maker-mz |
| ZeldaABS | Nativo de MZ; revisar precio | https://nothousegames.itch.io/zeldaabs-plugin-advanced |

### Lo que reutilizamos de Godot
- Las 4 pistas de música (tuyas).
- Las fuentes Cinzel y Alegreya (OFL).
- El mapa dibujado y el icono de la poción.
- Los sonidos del pack "400 Sounds", **pendiente de confirmar su licencia**.
- Textos: nombres, descripciones y lore de las 15 piezas de equipo, los 11
  encantamientos y el jefe.

---

## 5. Fases

1. **Base:** proyecto MZ, fuentes, windowskin, títulos y registro de errores.
   Base de datos: tipos de equipo, tipos de arma, las 15 piezas, la poción y los
   estados.
2. **Valdeniebla:** mapa de la aldea con muralla, plaza, taberna, herrería, pedestal y
   música. Tú pintas el mapa y yo hago eventos y diálogos.
3. **Bosque y combate:** mapas exteriores, encuentros con diablillos, puglins y
   arañas, botín y pociones.
4. **Sistemas propios:** rarezas, encantamientos, parada y mapa del mundo.
5. **Cueva del Devorador:** túneles, sala de oleadas, rastrillos y Maw con su fase de
   furia y reaparición a los 5 min.
6. **Pulido y exportación:** créditos, prueba completa y exportación para Windows.

---

## 6. Cómo trabajaremos

- Tú creas el proyecto en RPG Maker y lo subes a la rama `rpgmaker`.
- Yo escribo plugins (`js/plugins/DF_*.js`) y la base de datos (`data/*.json`)
  directamente en el repositorio.
- Tú pintas los mapas en el editor y pruebas con F5/F8; me pasas los errores de la
  consola (F8) o el archivo del registro.
- Archivo `CREDITOS.txt` con todos los recursos y sus licencias desde el principio.

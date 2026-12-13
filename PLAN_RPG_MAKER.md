# Valdeniebla 2D — Plan para RPG Maker VX Ace

Objetivo: rehacer en **RPG Maker VX Ace** el RPG dark fantasy que hicimos en Godot, en
2D con vista cenital y **combate por turnos**, usando **solo recursos gratuitos**, y
conservando su esencia: tono sombrío, música, mundo, clases de objetos, rarezas,
encantamientos, botín, oleadas y el jefe Maw.

El proyecto de Godot sigue guardado en la rama `rpg-fase1`. Este plan vive en la rama
`rpgmaker`, donde irá también el proyecto de VX Ace.

---

## 1. Decisiones tomadas

| Decisión | Elección | Consecuencia |
|---|---|---|
| Programa | **RPG Maker VX Ace** | Se amplía con **scripts en Ruby (RGSS3)**, no con plugins JS. Tiles de **32 px** nativos, iconos de **24 px** |
| Combate | **Por turnos** (nativo, vista frontal) | Los enemigos se ven como imágenes (*battlers*); el grupo no se dibuja en batalla, salvo que añadamos un script de vista lateral más adelante |
| Presupuesto | **0 €** | Gráficos Dungeon Crawl (CC0), iconos CC0, scripts gratuitos con crédito y lo que dibuje yo |
| Resolución | **640×480** (máximo de VX Ace) | Un script de una línea (`Graphics.resize_screen(640, 480)`); por defecto es 544×416 |

---

## 2. La esencia que conservamos

- **Tono:** niebla, colores apagados, antorchas como única luz cálida. Paleta: negros
  pardos, piedra gris, verde musgo, rojo sangre; oro y bronce solo en la interfaz.
  En VX Ace: comando *Tintar pantalla* por mapa (oscuridad), una niebla como imagen
  en movimiento y luces de antorcha con un script de luces.
- **Tipografías (OFL):** Cinzel (títulos), Alegreya (texto), Alegreya SC (rótulos).
  VX Ace carga fuentes TTF de la carpeta `Fonts/` del proyecto; se fijan por script
  (`Font.default_name`).
- **Interfaz:** ventanas de cuero oscuro con borde de bronce y texto pergamino, como
  el menú de Godot. **Windowskin** propio de 128×128 (lo dibujo yo) y colores de
  rareza para los nombres.
- **Música (tuya):** `ambiente_tranquilo` (aldea), `ambiente_oscuro` (bosque y
  colinas), `combate_jefe` + `combate_jefe_final` (Maw). VX Ace reproduce `.ogg` y
  respeta las etiquetas **LOOPSTART / LOOPLENGTH** dentro del archivo: así
  conservamos los mismos puntos de bucle limpios que en Godot, sin intro lenta.
- **Mundo:** aldea amurallada de **Valdeniebla** con 4 puertas → **Bosque de Umbría** y
  **Colinas Grises** → **Cueva del Devorador** (sala de oleadas + cámara de Maw).
  El mapa dibujado de Google se reutiliza como mapa del menú.
- **Criaturas:** diablillos, puglins, arañas cazadoras y **Maw, el Devorador**, con
  fase de furia al 50 %.

---

## 3. Cómo se traduce cada sistema a VX Ace

| Sistema en Godot | En VX Ace | Cómo |
|---|---|---|
| Ranuras Casco, Coraza, Guantes, Botas, Espada, Escudo | VX Ace trae 5 ranuras (arma, escudo, cabeza, cuerpo, accesorio) | Script propio `DF_Ranuras` (hecho): Guantes y Botas como ranuras propias, sin depender de scripts de terceros |
| Categorías de espada (corta, larga, mandoble, estoque, maldita) | **Tipos de arma** (*Términos*) | Nativo |
| Rarezas (común → ultra rara) con colores | Etiqueta `<rareza: epica>` en la nota del objeto | Script propio `DF_Rarezas`: nombre coloreado, marco del icono y brillo en épicos o más |
| Encantamientos por clase, ranuras y transferencia | Cada pieza es un objeto único con ranuras | Base: **Hime Instance Items** (cada arma o armadura es una copia propia). Encima, script propio `DF_Encantamientos`: ranuras, regla de misma clase y escena para incrustar y transferir |
| Estadísticas (daño, armadura, crítico, velocidad, estamina) | Parámetros y rasgos | Nativo: ATK, DEF, rasgo *Prob. crítico*, AGI y TP como estamina |
| Sangrado, escarcha, robo de vida, espinas | Estados y rasgos | Nativo (sangrado = daño por turno, escarcha = −AGI) + script pequeño para robo de vida y espinas |
| Bloqueo y **parada** (20 %, devuelve el daño) | Comando *Defender* | Script propio `DF_Parada`: al defender, probabilidad de parada que anula el golpe y lo devuelve |
| **Poción de Sangre** (cura 45) | Objeto consumible | Nativo, con el icono que hicimos (reducido a 24 px) |
| **Botín** 25 % poción, equipo raro | *Botín* del enemigo (3 huecos de 1/N) | Poción nativa (1/4 = 25 %); equipo por rareza ponderada con `DF_Botin` |
| Muralla y puertas que frenan a los monstruos | Mapas separados: dentro de la aldea no hay encuentros | Nativo |
| **Oleadas** antes del jefe | Batallas encadenadas por eventos con el rastrillo cerrado | Eventos, sin script |
| Maw reaparece a los 5 min | Interruptor local + tiempo de juego | Script pequeño `DF_Reaparicion` |
| Pedestal que cura | Evento: *Recuperar todo* | Nativo |
| Mapa con zoom | Escena de mapa en el menú con la imagen dibujada | Script propio `DF_MapaMundo` |
| Registro de cierres (F9) | Errores de Ruby a un archivo de texto | Script propio `DF_Registro` |

### Scripts que escribiría yo (Ruby, prefijo `DF_`)
1. `DF_Base`: resolución 640×480, fuentes y colores de la interfaz.
2. `DF_Registro`: errores y sucesos a `registro/`, igual que en Godot.
3. `DF_Rarezas`: colores, marcos y brillo de los iconos.
4. `DF_Encantamientos`: ranuras, incrustar y transferir por clase.
5. `DF_Botin`: tabla por rareza y probabilidades por enemigo en sus notas.
6. `DF_Parada`: probabilidad de parada al defender y daño devuelto.
7. `DF_Reaparicion`: Maw y enemigos de mapa con tiempo de reaparición.
8. `DF_MapaMundo`: el mapa dibujado con zoom y marcadores.

---

## 4. Recursos gratuitos

Licencias: **CC0** = uso libre sin crédito obligatorio. **CC BY** = uso libre con
crédito. Antes de meter cualquier recurso en el proyecto reviso su licencia en la
página y la anoto en `CREDITOS.txt`.

### Gráficos del mundo (tiles, personajes, monstruos)
| Recurso | Qué trae | Licencia | Enlace |
|---|---|---|---|
| **Dungeon Crawl 32x32 tiles** | +3000 tiles: suelos, muros, mazmorras, monstruos, objetos y efectos; muy dark fantasy | CC0 | https://opengameart.org/content/dungeon-crawl-32x32-tiles |
| Dungeon Crawl 32x32 (suplemento) | +3000 tiles más | CC0 | https://opengameart.org/content/dungeon-crawl-32x32-tiles-supplemental |

Dungeon Crawl tiene **32 px, el tamaño nativo de VX Ace**, así que no hay que
escalar nada. Lo que sí hay que hacer es **reordenarlo en las hojas de VX Ace**
(A1–A5 para suelos y muros con bordes automáticos, B–E para objetos). Eso lo hago yo
con un script de Python, y también genero los autotiles de suelo, agua y muro que el
pack no trae en ese formato. Sus monstruos sirven como *battlers* (ampliados ×2–×3 en
pixel art) y como personajes de mapa.

### Iconos (IconSet de 24×24)
| Recurso | Qué trae | Licencia | Enlace |
|---|---|---|---|
| **496 pixel art icons for medieval/fantasy RPG** (7Soul) | Armas, armaduras, pociones, gemas, anillos | Dominio público / CC0 | https://opengameart.org/node/39455 |
| game-icons.net | +4000 iconos (habilidades, estados, encantamientos) | CC BY 3.0 (crédito) | https://game-icons.net |
| Icono de la Poción de Sangre | El que hicimos para Godot | Nuestro | rama `rpg-fase1` |

Los junto en un único `IconSet.png` de 16 columnas, oscurecidos para el tono del
juego. Los iconos que no queden bien a 24 px los redibujo.

### Efectos (animaciones de batalla)
| Recurso | Qué trae | Licencia | Enlace |
|---|---|---|---|
| Pixel art sword slash effect | Tajo de espada | CC0 | https://opengameart.org/content/pixel-art-sword-slash-effect |
| Blood slash hit animation | Golpe con sangre | CC0 | https://opengameart.org/node/81933 |
| Hit Animation (Sinestesia) | Impacto, 16 fotogramas | CC0 (pide crédito) | https://opengameart.org/content/hit-animation-frame-by-frame |

VX Ace usa hojas de animación de celdas de 192×192; las convierto yo. Además
reutilizamos las animaciones que trae el RTP de VX Ace, teñidas de rojo y negro.

### Scripts gratuitos de la comunidad
| Script | Para qué | Condiciones | Enlace |
|---|---|---|---|
| Yanfly Ace Equip Engine (Yanfly Engine Ace) | Ya no hace falta: las ranuras las resuelve `DF_Ranuras` | Gratis, también comercial; crédito "Yanfly" | https://www.rpgmaker.net/scripts/93 · condiciones: https://yanfly.moe/wiki/Yanfly |
| **Hime Instance Items** | Cada pieza de equipo es única (base de los encantamientos) | Gratis, también comercial (condiciones de HimeWorks desde 2015) | https://himeworks.com/?p=2322 · https://www.himeworks.com/terms-of-use/ |
| Hime Item Affixes | Alternativa: prefijos y sufijos que modifican objetos | Igual que el anterior | https://himeworks.com/?p=2357 |
| CSCA Light Effects | Luces de antorcha en los mapas (necesita CSCA Core) | Gratis; **revisar condiciones antes de usarlo** | https://casper-gaming.itch.io/csca-light-effects |
| Basic Fog System | Hasta 3 nieblas por mapa | **Revisar condiciones** | https://rpgmaker.net/scripts/411 |

Si las condiciones de las luces o la niebla no convencen, se hace igual sin scripts:
oscuridad con *Tintar pantalla* y niebla/luces como imágenes encima del mapa
(https://rpgmaker.net/forums/topics/13127). Las imágenes de niebla las dibujo yo.

### Lo que reutilizamos de Godot
- Las 4 pistas de música (tuyas), con sus puntos de bucle.
- Las fuentes Cinzel y Alegreya (OFL).
- El mapa dibujado y el icono de la poción.
- Los sonidos del pack "400 Sounds", **pendiente de confirmar su licencia**.
- Textos: nombres, descripciones y lore de las 15 piezas de equipo, los 11
  encantamientos y el jefe.

---

## 5. Fases

1. **Base:** fuentes, windowskin, resolución, pantalla de título y registro de errores.
   Base de datos: tipos de arma y de equipo, las 15 piezas, la poción, los estados,
   los enemigos y los grupos de enemigos. Tileset de Dungeon Crawl convertido e
   IconSet.
2. **Valdeniebla:** mapa de la aldea con muralla, plaza, taberna, herrería, pedestal y
   música. Tú pintas el mapa y yo hago eventos y diálogos.
3. **Bosque y combate:** mapas exteriores, encuentros con diablillos, puglins y
   arañas, botín y pociones.
4. **Sistemas propios:** rarezas, encantamientos, parada y mapa del mundo.
5. **Cueva del Devorador:** túneles, sala de oleadas, rastrillos y Maw con su fase de
   furia y reaparición a los 5 min.
6. **Pulido y distribución:** créditos, prueba completa y *Archivo → Comprimir datos
   del juego* marcando **incluir el RTP**, para que se pueda jugar en un PC sin VX Ace.

---

## 6. Cómo trabajaremos

- **Tú:** creas un proyecto nuevo y vacío en VX Ace y lo subes a la rama `rpgmaker`
  (o me pasas la carpeta en un `.zip`). Pintas los mapas en el editor y pruebas.
- **Yo:**
  - Los **scripts** van como archivos `.rb` en `scripts_df/`, con instrucciones para
    pegarlos en el *Editor de scripts* (encima de *Main*). Si prefieres, los inyecto
    directamente en `Data/Scripts.rvdata2`.
  - La **base de datos** (`Data/*.rvdata2`) la genero con Ruby: armas, armaduras,
    objetos, enemigos, estados y tilesets. **Mientras yo toco la base de datos, no
    tengas el proyecto abierto en el editor**: al guardar, el editor sobrescribiría
    mis cambios.
  - Gráficos: tilesets, IconSet, windowskin, battlers y animaciones en `Graphics/`.
- **Pruebas:** VX Ace no se puede ejecutar aquí. Reviso la sintaxis de Ruby y que los
  datos se carguen, pero las partidas de prueba las haces tú. Para ver errores, en el
  editor activa *Juego → Mostrar consola* antes de probar, y pásame lo que salga o el
  archivo de `registro/`.
- **Créditos:** `CREDITOS.txt` con todos los recursos y sus licencias desde el primer día.

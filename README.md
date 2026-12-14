# RPG Medieval Oscuro — Fase 1 (prototipo)

Probado con **Godot 4.8** (necesita 4.5 o superior). Abrir la carpeta → `F5`.

## Controles
| Acción | Tecla |
|---|---|
| Moverse | W A S D |
| Correr (gasta estamina) | Shift |
| Saltar | Espacio |
| Agacharse | Ctrl |
| Atacar | Clic izquierdo |
| Bloquear (mantener) | Clic derecho |
| Interactuar / recoger botín | E (o pasar por encima) |
| Beber poción de curación | R (o clic derecho sobre ella en la mochila) |
| Liberar / capturar ratón | Escape (clic para recapturar) |
| Menú (pausa, abre en Inventario) | Tab |
| Inventario | I |
| Mapa | M |
| Prueba: lote de objetos a la mochila | F6 |
| Abrir carpeta de registros | F9 |
| Mapa: zoom | Rueda del ratón, Q / E, doble clic |
| Mapa: mover | Arrastrar con el ratón, WASD o flechas |
| Mapa: centrar en ti | C |

## Pantalla de título (`scenes/ui/TitleScreen.tscn`, escena principal)
- Fondo con el mapa dibujado, niebla animada y la música del bosque.
- **Nueva partida** (reinicia el inventario y pasa a la pantalla de carga), **Ajustes**,
  **Créditos** y **Salir del juego** (pide un segundo toque para confirmar).
- Botón Atrás de Android / Escape: cierra el panel abierto o pide salir.

## Ajustes (Autoload `Ajustes`, `scripts/systems/settings.gd`)
- Se guardan en `user://ajustes.cfg`. Están en el título y en la pestaña **Ajustes** del menú,
  que además tiene **Salir al título** y **Salir del juego**.
- Calidad (Automática / Baja / Media / Alta): resolución 3D, antialiasing, sombras, distancia
  de visión y cantidad de hierba. En automático: Baja en el móvil, Alta en el PC.
- Controles táctiles (Automático / Siempre / Nunca), sensibilidad táctil y de ratón, invertir
  eje, tamaño y opacidad de los botones, volumen de música y efectos, mostrar FPS.
- **Colocar botones…** (solo en partida y con controles táctiles): pausa el juego y deja
  arrastrar cada botón y el joystick. Guardar / Restablecer / Cancelar. Se guarda en
  `posiciones_botones` como fracción de la pantalla (vale para cualquier resolución). Si el
  joystick se ha colocado a mano, se activa tocando cerca de su sitio en vez de en la mitad izquierda.

## Controles táctiles (`scripts/ui/touch_controls.gd`)
- **Mitad izquierda:** joystick que aparece donde pones el dedo. **Resto de la pantalla:** girar la cámara.
- Botones a la derecha: atacar, bloquear (mantener), saltar, correr (se queda activo hasta
  que sueltas el joystick), poción, agacharse e interactuar (solo aparece cuando hay algo).
- Arriba a la derecha: mapa, inventario y menú.
- Inventario: doble toque = equipar / quitar / beber; mantén y arrastra = mover.
- Mapa: pellizca con dos dedos para el zoom, arrastra para moverte.
- Botón Atrás del móvil: abre o cierra el menú. Si sales de la app, el juego se pausa.
- **Auto-apuntado** (activo en el móvil; en Ajustes se puede forzar o quitar): al atacar o
  bloquear, la cámara gira hacia la criatura viva más cercana que tengas delante o a los
  lados (hasta 7 m, sin muros en medio) y el golpe entra aunque la mira no esté justo encima.
  Se ajusta en el Inspector del jugador, grupo "Auto-apuntado".

## Android
- El proyecto usa el renderizador **Compatibilidad (OpenGL ES 3)** en el móvil: no usa Vulkan.
- Preajuste de exportación **"Android"** (solo arm64-v8a, horizontal, pantalla completa).
- `android/valdeniebla_pruebas.keystore` es una clave **solo de pruebas**
  (usuario `valdeniebla`, contraseña `android`). Para publicar en Google Play crea una propia.
- **Instalar el APK:** pásalo al móvil, ábrelo y acepta "Instalar apps desconocidas" para
  el explorador de archivos. Si ya tenías otra versión firmada con otra clave, desinstálala antes.
- **Exportar tú mismo desde Godot:** necesitas el SDK de Android (Android Studio) y un JDK 17+;
  configúralos en *Editor → Configuración del editor → Exportar → Android*, instala las
  plantillas de exportación y en *Proyecto → Exportar → Android* pon la clave en
  *Keystore → Release* con la contraseña `android`.

## Pantalla de carga (`scenes/ui/LoadingScreen.tscn`)
Al pulsar F5 primero aparece la pantalla de carga, que hace todo lo pesado antes de
dejarte jugar, para que no haya tirones la primera vez que ves algo:
1. Carga el nivel en un hilo aparte, con barra de progreso.
2. Genera el bosque, la aldea, la muralla y la cueva con el nivel congelado.
3. Precarga todos los sonidos y prepara el menú (mapa e inventario).
4. **Calienta el render:** una cámara recorre la aldea, las puertas, el bosque, la
   montaña y el interior de la cueva mirando en todas direcciones, y lanza una vez cada
   efecto y cada tipo de enemigo (y el destello del jefe). Así se compilan los
   sombreadores y se suben las texturas ahora, no en mitad de un combate.
5. Descongela el nivel y se desvanece.

Godot guarda los sombreadores compilados, así que la segunda vez carga más rápido.
Para probar solo el nivel sin carga, abre `TestArena.tscn` y pulsa F6. Los puntos de
vista del calentamiento están en `VIEWPOINTS` de `scripts/systems/loading_screen.gd`.

## Escenario: bosque sombrío (`scenes/levels/TestArena.tscn`)
Generado por `scripts/world/forest_generator.gd` (nodo `Forest`) con los modelos del
*Stylized Nature MegaKit* de Quaternius (CC0), oscurecidos para un ambiente medieval.

- **Inicio:** en la calle de la aldea, mirando al norte. El pedestal está en la plaza:
  mirarlo y pulsar E **recupera toda la vida y la estamina** (se puede usar siempre).
- **Camino de tierra** que cruza la aldea y sigue al norte hasta la **montaña del jefe**;
  al sur sale del pueblo hacia el bosque.
- Bosque de árboles muertos y pinos, algún árbol retorcido, rocas, helechos, setas y
  hierba seca. Colinas alrededor y niebla ocultan el horizonte; una pared invisible
  (radio 84 m) impide salir.
- **Editar:** en el Inspector del nodo `Forest` cambia `world_seed`, las colinas, los
  claros (`clearings`: x, z, radio) y el camino (`path_points`) y marca `regenerate`.
  Cada capa de vegetación es un `.tres` en `resources/world/forest/` (densidad, escala,
  tinte, saturación, viento, distancia de dibujado, colisión...).
- **Rendimiento:** terreno de una sola malla con colisión `HeightMapShape3D`; vegetación
  con `MultiMesh` por bloques (una llamada de dibujo por variante y bloque); la hierba
  desaparece con difuminado a 28-42 m y no proyecta sombras; colisión de troncos y rocas
  con cilindros simples. Se genera al cargar en ~0.15 s.

## Muralla de la aldea (`scripts/world/village_wall.gd`, nodo `MurallaAldea`)
- Muralla de piedra de **3 m** con almenas y contrafuertes que rodea toda la aldea
  (rectángulo redondeado; centro, tamaño y radio de esquina en el Inspector).
- **Cuatro puertas** (`gates`): norte (hacia la montaña), sur, este y oeste, con torres,
  dintel y hojas de madera abiertas.
- **Los monstruos no pueden entrar:** en cada puerta hay una barrera invisible en la capa
  de física 5 **"BarreraEnemigos"**. Los enemigos la tienen en su máscara (19) y el
  jugador no, así que tú pasas y ellos se quedan fuera.
- El bosque no pone árboles ni hierba sobre la muralla (grupo
  `scatter_blocker_provider`). Se dibuja con 3 `MultiMesh` (piedra, madera, hierro).

## Montaña y cueva del jefe (`scripts/world/cave_mountain.gd`, nodos `Montana` y `Cueva`)
- **Montaña** al norte de la aldea, hecha de bultos de roca facetados y picos (CSG
  horneado al cargar en una sola malla con colisión, ~0.2 s y ~4.500 triángulos).
  Bultos, picos, rocas de la entrada, túneles y salas se editan en el Inspector.
- **Recorrido:** boca de la cueva → túnel descendente → **rastrillo** → **antesala de
  oleadas** → segundo túnel → **rastrillo del jefe** → **cámara de Maw** (unos 8 m bajo
  tierra). Al entrar baja la luz del exterior y la cueva se ilumina con antorchas.
- **Oleadas** (`scripts/world/wave_arena.gd`, nodo `Cueva/SalaOleadas`): al pisar la
  antesala se cierra el rastrillo de entrada y salen 3 oleadas (`EnemyWave`, editables):
  1. tres puglins; 2. diablillo, araña y dos puglins; 3. dos diablillos, dos arañas y un
  puglin. Al limpiar la última se abren **los dos rastrillos**.
- Las oleadas se superan **una sola vez**: después los rastrillos quedan abiertos para
  siempre (se guarda con la partida). Si mueres a mitad, la sala se reinicia.
- Los monstruos de las oleadas sueltan poción con un 50 % de probabilidad
  (`wave_potion_chance`).
- La cámara de Maw tiene una luz cálida central, un relleno frío y antorchas más fuertes.

## Jefe de prueba: Maw (`scenes/enemies/Boss_Maw.tscn`)
- Modelo y animaciones de Mixamo en `assets/boss/`.
- Detecta al jugador a 16 m **con línea de visión** (los muros lo ocultan) y lo persigue.
- 400 de vida. **Fase 2** al 50 %: más rápido y ataques más seguidos.
- Si el jugador huye fuera de su zona o muere, vuelve a su sitio y recupera la vida.
- Vive en la cámara del fondo de la cueva. Al morir se desploma y **reaparece a los
  5 minutos** (`respawn_delay` = 300 s; el tiempo se detiene con el juego en pausa).

### Ataques (`resources/bosses/maw/*.tres`, editables en el Inspector)
| Ataque | Cuándo lo usa | Daño | Notas |
|---|---|---|---|
| Horizontal | 0–2.6 m | 25 | Barrido frontal. Velocidad ×1.3 |
| Giro bajo 360° | 0–3 m (cada 5 s máx.) | 30 | Golpea alrededor. **Se esquiva saltando** |
| Salto | 4.5–11 m (cada 8 s máx.) | 35 | Salta hacia el jugador y golpea al caer (3.5 m alrededor) |

Para **añadir un ataque nuevo**: duplica un `.tres`, cambia `animation_source`, los
tiempos de impacto (`hit_times`) y las distancias, y añádelo al array `attacks` del jefe.
`speed` acelera o frena la animación sin descuadrar los golpes.

### Animaciones opcionales ya preparadas
En el Inspector del jefe hay huecos para `idle_animation_source`, `hit_animation_source`
(reacción al golpe) y `death_animation_source`. Basta con arrastrar el FBX de Mixamo;
si están vacíos se usa una pose de guardia y una caída procedural.

## Enemigo estándar: araña cazadora (`scenes/enemies/Spider.tscn`)
- Modelo `assets/enemies/spider/huntsman_spider.fbx` (sin esqueleto). Las patas se
  animan con `assets/shaders/spider_legs.gdshader`: paso alterno en diagonal, patas
  delanteras arriba al preparar el mordisco y encogidas al morir.
- IA (`scripts/enemies/spider_controller.gd`): merodea cerca de su sitio, te ve a
  14 m (o te nota a 4 m aunque no te vea), te persigue, se prepara 0.45 s y embiste
  con un mordisco de 12 de daño. Un golpe la frena un instante; si te alejas o mueres
  vuelve a su sitio y se cura. 60 de vida (3 espadazos). Al morir reaparece a los 30 s
  si estás lejos. Barra de vida flotante al combatir.
- Cinco arañas en `TestArena/Enemigos` (oeste, este, un nido de dos al suroeste y
  otra al sureste). Todo se ajusta en el Inspector de cada una.

## Monstruos con arma: Diablillo y Puglin (`scenes/enemies/Imp.tscn`, `Puglin.tscn`)
- Modelos del *Bestiary* de Quaternius (`assets/enemies/imp|puglin/`), con esqueleto
  pero **sin animaciones**: se animan por código.
  - `scripts/enemies/humanoid_rig_animator.gd`: aplica poses a cualquier esqueleto
    humanoide con nombres estilo Unreal (pelvis, spine_01..., upperarm_l...). Una pose
    son giros en grados respecto a la pose T; el lado derecho se refleja solo.
  - `scripts/enemies/monster_moves.gd`: los movimientos (reposo que respira, paso,
    mazazo de arriba abajo, reacción al golpe y caída de espaldas). Se mezclan con
    suavidad; `hunch`, `stride_length` y `sway` dan a cada monstruo su carácter.
- IA (`scripts/enemies/monster_enemy.gd`), igual que la araña: merodea, te ve a 15 m,
  te persigue, prepara el golpe (puedes verlo venir y bloquearlo) y lo descarga con
  un paso adelante. Si le golpeas mientras prepara, lo interrumpes.
  - **Diablillo**: 90 de vida (5 espadazos), mazazo de 16, lento y pesado.
  - **Puglin**: 45 de vida (3 espadazos), golpe de 6, rápido; van en grupo.
- Variantes de color (`color_variant`), apagadas para el tono del mundo.
- En `TestArena/Enemigos`: dos diablillos al oeste, uno al este, un campamento de tres
  puglins al este de la aldea y otro puglin al sur.
- La barra de vida flotante es común a todos los enemigos: `enemy_health_bar.gd`.

## Brazos en primera persona (`scripts/player/first_person_arms.gd`)

- Modelo: `assets/player/arms/arms.gltf` (licencia CC-BY 4.0, ver `CREDITS.md`).
- **Animaciones hechas para primera persona** (`resources/player/arms/arms_*.tres`:
  `idle`, `attack`, `block`, `jump`). Cada una es una lista de poses (`ArmsKeyframe`)
  que dicen **dónde están la espada y el escudo vistos desde la cámara**; los brazos se
  colocan solos con IK de dos huesos (`arms_pose_baker.gd`) y se hornean al cargar.
  - Posición en metros desde la cámara (X derecha, Y arriba, −Z adelante) y giro en
    grados (0 = arma vertical, filo o cara del escudo al frente).
  - `ease` de cada pose: Lineal, Suave, Acelerando (golpes) o Frenando (preparaciones).
  - Reposo: espada abajo a la derecha con la punta al frente; escudo atado al
    antebrazo izquierdo, de canto y casi fuera de cuadro. Solo entra en pantalla al
    bloquear (clic derecho).
  - **Ataque actual: el tajo de Mixamo** (`Sword_And_Shield_Slash`), con el impacto a
    los 0.65 s (`event_time` 0.85 a velocidad 1.3). Reposo, bloqueo y salto siguen
    siendo poses hechas a mano. El tajo propio anterior está en el historial de git.
  - Para retocarlas: abre el `.tres`, despliega `keyframes` y cambia posiciones,
    giros o tiempos. `speed` acelera o frena toda la animación.
- También se pueden usar animaciones de Mixamo (campo `source`, si `keyframes` está
  vacío): se convierten con `mixamo_arms_retargeter.gd`. Los FBX siguen en
  `assets/player/animations/`.
- **Espada y escudo** (`scenes/player/weapons/`): cada arma es un `WeaponModel` que
  coloca la malla con la empuñadura en el origen, la punta hacia +Y y el filo hacia +Z.
  En el nodo `Arms` (grupo "Armas"):
  - `*_grip_style`: **Puño** (espada: la hoja sale por el lado del pulgar) o
    **Correas** (escudo: atado al antebrazo, con la cara hacia el dorso de la mano).
  - `*_grip_position` / `*_grip_rotation_degrees` afinan el agarre.
  - `model_offset` mueve hombros y brazos respecto a la cámara.
- **Bloqueo:** de frente reduce el daño un 75 % y gasta 15 de estamina por golpe; sin
  estamina la guardia se rompe. Por la espalda no protege.
- **Parada (parry):** cada golpe bloqueado tiene un 20 % de ser una parada; si
  levantas el escudo justo antes del golpe (0.3 s), sube al 60 %. En una parada no
  recibes daño ni gastas estamina, el golpe se devuelve entero al atacante y los
  enemigos normales se tambalean (el jefe no). Se ajusta en el Inspector del jugador
  (grupo "Bloqueo": `parry_chance`, `parry_window`, `parry_timed_chance`,
  `parry_reflect_ratio`).
- El golpe del jugador se aplica en el momento del impacto de la animación (`event_time`).

## Aldea (`scenes/levels/Village.tscn`)
Pueblo pequeño hecho con el *Medieval Village MegaKit* (casas modulares) y el
*Fantasy Props MegaKit* (objetos), ambos de Quaternius (CC0).

- **Seis casas** a los lados de la calle: taberna, casa del herrero, casa del mercader,
  casa estrecha, casa grande y un torreón de tres plantas.
- **La taberna se puede visitar:** puerta abierta, mesa con bancos, cama, barriles,
  estantería, arcón y luz de velas. Las demás casas son macizas (más baratas).
- **Plaza empedrada** con el mercado (puesto, carro, cajas de fruta, barriles, sacos).
- **Herrería** al aire libre junto a la taberna (yunque, piedra de afilar, banco de
  trabajo, armero y muñeco de entrenamiento).
- **Antorchas y faroles** con llama animada y luz cálida que parpadea; las ventanas
  brillan como si hubiera gente dentro.

### Cómo editarla
- **Casas:** cada una es un nodo `VillageHouse` (`scripts/world/village_house.gd`) dentro
  de `Village/Casas`. En el Inspector cambias ancho y fondo (en celdas de 2 m), número de
  plantas, piedra o yeso en planta baja y altas, posición de la puerta, si se puede
  entrar, chimenea, proporción de ventanas, contraventanas y una semilla de variación.
  La casa se rehace al momento en el editor.
- **Objetos:** son los modelos `.gltf` tal cual dentro de `Village/Objetos` (exterior) e
  `Village/InteriorTaberna`: muévelos, cópialos o arrastra otros desde
  `assets/props/models/` o `assets/village/models/`. Cada objeto recibe una caja de
  colisión automática (salvo los muy bajos, como platos o monedas).
- **Luces:** `scenes/world/Torch.tscn` (antorcha de pared) y `scenes/world/Lantern.tscn`
  (farol), dentro de `Village/Luces`.
- **Vegetación:** el bosque no pone árboles ni hierba dentro de las casas ni en la
  plaza. Para despejar otra zona añade un nodo `ScatterBlocker` y marca `regenerate` en
  el nodo `Forest`.

### Rendimiento de la aldea
- `StaticMeshBatcher` (`scripts/world/static_mesh_batcher.gd`) junta al empezar todas
  las piezas: ~750 superficies de las casas quedan en 46 (una malla por casa) y los
  objetos en ~30. En el editor no junta nada, para poder editar.
- Genera niveles de detalle (LOD) de cada casa: de lejos se dibujan simplificadas,
  también en las sombras.
- Los muebles de la taberna no proyectan sombra y dejan de dibujarse a más de 30 m.
- Las luces de las antorchas no tienen sombras y se apagan solas a más de 45 m.
- Texturas reducidas a 1024 px y desaturadas para el tono sombrío.

## Menú y mapa (`scenes/ui/GameMenu.tscn`)
Menú de pausa con estética medieval. Su primera sección es el **mapa**; Inventario,
Diario y Ajustes están preparadas (desactivadas, "Próximamente").

- **Tipografía** (licencia SIL OFL, `assets/fonts/`): *Cinzel* para títulos, pestañas
  y nombres de lugares; *Alegreya* para textos y descripciones; *Alegreya SC*
  (versalitas) para rótulos y teclas. Variantes listas en `resources/ui/fonts/`.
- **Tema** `resources/ui/tema_medieval.tres` (por defecto en todo el proyecto):
  paneles de cuero oscuro con filo de bronce, oro para lo activo, pergamino para el
  texto. Variantes: `MenuTab`, `FramePanel`, `MapFrame`, `KeyCap`, `TitleLabel`,
  `ZoneLabel`, `SectionLabel`, `BodyLabel`, `ItalicLabel`, `HintLabel`, `KeyLabel`.
  Colores y fuentes para código en `scripts/ui/ui_style.gd`.
- **El mapa se dibuja solo** a partir del mundo real (`scripts/ui/world_map_baker.gd`):
  relieve sombreado y curvas de nivel del terreno, camino, cada árbol y roca del
  bosque, las casas con su tejado y la plaza empedrada; fuera del límite, tierras
  sin explorar rayadas. Se hornea una vez al cargar el nivel (~2048 px).
- **Vegetación a plumilla** (`scripts/ui/map_icons.gd`): pinos por pisos con rayado de
  sombra, árboles de copa festoneada, árboles muertos ramificados, rocas y arbustos,
  con trazo de tinta irregular, aguada de acuarela y sombra rayada en el suelo. De lejos
  se usa una capa horneada; al acercarte, los árboles visibles se dibujan en vivo
  (`live_vegetation_threshold`), así el trazo siempre se ve nítido.
- **Mapa dibujado a mano** (`assets/ui/map/mapa_dibujado.jpg`): si el nodo `GameMenu`
  tiene una imagen en `drawn_map`, se usa como fondo en lugar del mapa generado. Debe
  ser una vista cenital con el norte arriba; `drawn_map_rect` indica qué zona del mundo
  cubre (por defecto 205 × 205 m centrados). Los lugares con `drawn_on_map` activado
  ya están rotulados en la imagen y no se repite su nombre. Para volver al mapa
  generado, deja `drawn_map` vacío.
- **Nombres nítidos a cualquier zoom** (`scripts/ui/world_map_view.gd`): de lejos se
  ven las comarcas; al acercarte aparecen lugares de interés y luego los edificios.
  Brújula, barra de escala y la flecha del jugador.
- **Lugares:** nodos `MapMarker` (en `TestArena/MarcadoresMapa`): título, descripción,
  tipo (región, asentamiento, edificio, peligro, interés) y radio de zona. El panel
  lateral muestra la zona donde estás y la descripción del lugar bajo el ratón.

## Niveles y competencias (Autoload `Progreso`, `scripts/systems/progression.gd`)
- Experiencia al matar: Puglin 12, Araña 18, Diablillo 30, Maw 250 (campo `xp_reward`
  de cada enemigo en el Inspector). Para pasar del nivel N al siguiente hacen falta
  `80 × N^1,4` puntos de experiencia (80, 211, 373…). Nivel máximo 50.
- Cada nivel da **2 puntos de competencia**; si no se gastan, se acumulan.
- Se gastan en el **pedestal de la aldea**: al tocarlo cura y abre el *Altar de las
  Competencias* (`scripts/ui/competencias_panel.gd`). Con + y − se reparten los puntos y
  nada cambia hasta pulsar *Confirmar*. Rango máximo de cada competencia: 25.

| Competencia | Cada punto da |
|---|---|
| Salud | +8 de vida máxima |
| Armadura | +2 de armadura |
| Destreza | +1,5 % de probabilidad de parada y +1 % de velocidad al moverte |
| Estamina | +8 de estamina máxima |
| Fuerza | +1,5 de daño por golpe |
| Crítico | +1 % de probabilidad de crítico |
| Suerte | +4 % de probabilidad de botín (relativa) |
| Velocidad de ataque | +2 % de rapidez de los golpes |

- El HUD muestra el nivel, la barra de experiencia, los puntos sin gastar y "+X exp" al matar.

## Partida guardada (Autoload `Partida`, `scripts/systems/save_game.gd`)
- Guarda cada 5 minutos de juego (el reloj se para con el menú abierto) y además al subir
  de nivel, al gastar puntos, al superar las oleadas, al vencer al jefe, al salir al
  título o del juego y cuando Android manda la app a segundo plano.
- Guarda: posición y orientación, vida y estamina, nivel, experiencia, puntos y
  competencias, mochila y equipo (con encantamientos) y si las oleadas ya se superaron.
- El jefe y los monstruos no se guardan: al continuar vuelven a estar vivos.
- Archivo: `user://partida.json` (en Windows `%APPDATA%\Godot\app_userdata\RPG Medieval
  Oscuro - Fase 1\partida.json`). Se escribe en un temporal y se renombra, para que un
  cierre a mitad no lo estropee.
- Pantalla de título: *Continuar* (con el nivel y la fecha) si hay partida; *Nueva
  partida* pide un segundo toque porque la sobrescribe.

## Pociones y botín
- **Poción de Sangre** (`resources/catalog/items/pocion_sangre.tres`, icono en
  `assets/ui/items/pocion_sangre.png`): recupera 45 de vida. Se apila hasta 10 por casilla.
  Empiezas con 2. Se bebe con **R** o con clic derecho en la mochila (no se gasta con la
  vida llena). El HUD muestra cuántas te quedan encima de la barra de vida.
- **Botín** (`scripts/items/loot_table.gd` y `loot_drop.gd`): al morir, cada monstruo
  tira los dados. Cae al suelo con un haz de luz del color de su rareza; se recoge
  pasando por encima o con E, y desaparece a los 3 minutos.

  | Enemigo | Poción | Pieza de equipo |
  |---|---|---|
  | Diablillo, Puglin | 25 % | 4 % |
  | Araña | 25 % | 3 % |
  | Maw (jefe) | 100 % | 60 %, con más opciones de rarezas altas |

  La pieza se elige por rareza (común 50, poco común 30, rara 14, épica 5, ultra rara 1).
  Todo se ajusta en el Inspector de cada enemigo, grupo **"Botín"**.

## Exportar el juego para Windows
El proyecto trae el preajuste **"Windows Desktop"** (`export_presets.cfg`), que crea un
único `.exe` con todo dentro en `builds/windows/Valdeniebla.exe`.
1. En Godot: *Editor → Gestionar plantillas de exportación → Descargar e instalar*
   (una sola vez, ~1 GB, misma versión que tu Godot).
2. *Proyecto → Exportar…* → selecciona "Windows Desktop" → **Exportar proyecto**.
   Desmarca "Exportar con depuración" para la versión normal.
3. Ejecuta el `.exe`. Los registros siguen en `%APPDATA%\Godot\app_userdata\RPG Medieval
   Oscuro - Fase 1\` (F9 abre la carpeta).

## Inventario y equipo (`scripts/systems/inventory_manager.gd`, Autoload `InventoryManager`)
- **Datos** (`scripts/items/`): `ItemData` (objeto base: clase, categoría de espada, rareza,
  estadísticas, ranuras, habilidad y lore), `EnchantmentData` (encantamiento ligado a una clase)
  e `ItemInstance` (el objeto concreto que llevas: ranuras desbloqueadas, encantamientos y bono
  de botín).
- **Catálogo** (`resources/catalog/`): 15 objetos (7 espadas, entre ellas la ultra rara
  *Ceniza del Devorador*; cascos, corazas, guantes, botas y escudos) y 11 encantamientos.
  Todo editable en el Inspector; para añadir uno, duplica un `.tres` y súmalo a `catalog.tres`.
- **Mochila** de 30 huecos (6×5) y 6 ranuras de equipo. Señales: `inventory_changed`,
  `equipment_changed`, `stats_recalculated`, `inventory_toggled`.
- **Regla de encantamientos:** solo se incrustan o transfieren entre objetos de la **misma clase**
  y si el destino tiene una ranura libre. `transfer_enchantment()` devuelve `{ok, reason}`.
- **Efecto en el combate:** daño, velocidad de ataque, crítico (×1.75), coste de estamina y
  armadura (reducción = armadura / (armadura + 100)) se aplican al jugador. Efectos activos:
  sangrado, escarcha (ralentiza al jefe), robo de vida, espinas y fortaleza (bloquear gasta menos).
- **Interfaz** (`scenes/ui/InventoryUI.tscn`, pestaña *Inventario* del menú): clic derecho
  equipa o quita, arrastrar mueve, **Shift + soltar** sobre otro objeto de la misma clase le
  transfiere su primer encantamiento. El tooltip muestra estadísticas base y totales,
  ranuras, habilidad y lore.
- Al pasar el ratón por un objeto **épico o ultra raro** aparecen destellos de escarcha (más en
  la ultra rara); el resto de casillas solo se resaltan en dorado. Solo se procesan mientras hay destellos vivos, así que no cuestan nada con el ratón fuera.
- El modelo de espada en la mano es siempre el mismo, cambie la espada equipada.

## Efectos visuales y sonido (Autoloads `Vfx` y `Sfx`)
- **`Vfx.spawn(efecto, posición, normal)`** (`scripts/systems/vfx.gd`): `hit`, `crit`,
  `hit_world`, `block`, `guard_break`, `frost`, `bleed`, `slam`, `spin_dust`, `enrage`,
  `boss_death`, `magic`. Mezcla los impactos de Binbun (tintados) con partículas
  propias hechas con texturas de Brackeys (`assets/vfx/textures/`). Además:
  `lifesteal_orb()`, `make_enrage_aura()` y `make_torch_embers()`.
- **`Sfx.play(banco)` / `Sfx.play_at(banco, posición)`** (`scripts/systems/sfx.gd`):
  cada banco (constante `BANKS`) tiene varias variantes, volumen y variación de tono
  para que no suene repetido. `Sfx.set_ambient()` para bucles de ambiente.
- **Todas las partículas son CPUParticles3D.** En Godot 4.8 con Vulkan las
  GPUParticles3D daban errores "Parameter particles is null" (particles_storage.cpp) y
  cierres, incluso con el jugador quieto. `Vfx._cpu_only()` convierte también las de
  las escenas de Binbun al instanciarlas. Los efectos se retiran con `Vfx.retire()`.
- **Buses de audio:** `Musica`, `Efectos` y `Ambiente` (viento), listos para Ajustes.
- **Dónde suena / se ve cada cosa:**
  - Jugador: silbido de la espada justo antes del golpe; golpe en carne con sangre,
    crítico con destello y sacudida; golpe contra el escenario con chispa y polvo;
    bloqueo con chispas en el escudo y choque metálico; guardia rota; quejidos al
    recibir daño; muerte.
  - Encantamientos: escarcha (cristales azules), sangrado (gotas en cada tic) y robo
    de vida (orbe que vuela del jefe a ti).
  - Jefe: pisadas pesadas, silbido antes de cada ataque, onda de choque con rocas al
    caer del salto, polvo en el giro bajo, furia con rayos rojos y aura, y al morir
    humo oscuro y brasas.
  - Mundo: brasas en las antorchas (no en los faroles), viento según la zona (fuerte
    en el bosque, suave en la aldea, casi nada contra el jefe), cristal del pedestal.
  - Pasos según el suelo: hierba en el bosque, grava en la aldea, madera dentro de
    casas y sobre muebles; aterrizajes fuertes suenan más.
  - Menú: abrir, cerrar, cambiar de pestaña, mapa, equipar armas y armaduras, mover
    objetos, encantar, botín (F6) y un brillo al pasar por objetos épicos.
- **Ataques del jefe:** en cada `BossAttack` (grupo "Efectos") se eligen
  `impact_effect`, `impact_forward`, `impact_sound` e `impact_shake`.
- **Superficie de los pasos:** meta `surface` (`grass`, `wood`...) en un
  `StaticBody3D`; `StaticMeshBatcher` la pone con `footstep_surface`.

## Registro de partida y cierres (Autoload `Registro`, `scripts/systems/crash_log.gd`)
- Escribe `user://registro/partida_actual.txt`; en Windows:
  `%APPDATA%\Godot\app_userdata\RPG Medieval\registro\` (F9 abre la carpeta).
- Guarda el equipo (GPU, driver, renderizador), cada 3 s FPS/memoria/VRAM/nodos, los
  sucesos (menú, inventario, efectos, ataques del jefe, muertes) y **todos los errores
  del motor y de GDScript con su traza**. Cada línea se guarda al momento.
- Si la partida no termina con `=== FIN LIMPIO ===`, al siguiente arranque se guarda
  como `cierre_inesperado_<fecha>.txt` (se conservan los 5 últimos). Ojo: parar el
  juego desde el editor (F8) también cuenta como cierre brusco.
- Si el motor se cae por dentro, el informe de cierre incluye además el final del log
  de Godot de esa partida (`user://logs/`), con el motivo y la traza del motor.
- Para añadir sucesos: `Registro.note("texto")`.

## Música (`scripts/systems/music_director.gd`, `assets/music/`)
- **Por zonas:** cada `MapMarker` con radio puede tener `music`. Valdeniebla usa
  *ambiente_tranquilo* y el bosque *ambiente_oscuro*; gana la zona más pequeña.
- **Cambios de zona sin mezclar:** se apaga la pista actual, un segundo de silencio y
  entra la nueva. La zona actual aguanta 3 m de margen y el cambio debe mantenerse
  1.2 s, así no salta al pisar el borde. Al volver a una zona sigue por donde iba.
- **Jefe:** al entrar en combate el ambiente se corta en 0.5 s y la música del jefe
  empieza directamente en su parte fuerte. Al derrotarlo el bucle se corta y suena el
  cierre de la pieza; después silencio y vuelve el ambiente. Si huyes o mueres se
  desvanece.
- **Bucles** cortados en compases que encajan y sin chasquidos (detalles en
  `assets/music/LEEME.txt`). Bus de audio `Musica` (−4 dB) listo para un control de
  volumen en Ajustes.

## Notas de rendimiento
- Renderizador **Forward+** (Vulkan). Para equipos muy modestos se puede cambiar a
  *Mobile* en `Proyecto > Configuración > Rendering > Renderer`.
- Para medir FPS reales sin límite: desactivar V-Sync en
  `Display > Window > V-Sync Mode`.
- Geometría con `MeshInstance3D` + formas de colisión primitivas (sin CSG),
  materiales sin texturas (shader procedural), sombras de 2 cascadas a 50 m,
  niebla densa que oculta el horizonte y cámara con `far = 150`.

## Iconos de objetos (`assets/ui/items/`)
- La mayoría son ilustraciones pintadas con Gemini a partir de `tools/prompts_iconos.md`
  (recortadas a 256 px, sin el marco). Las que aún faltan (espada del viajero, hoja del
  bandido, estoque, mandoble y yelmo del cuervo) siguen siendo los dibujos por código.
- Conjunto épico del Carnero Abisal (yelmo, coraza, guanteletes y botas) y la poción
  épica Elixir Abisal (80 de vida y toda la estamina; cae con un 15 % de la probabilidad
  de la poción).
- Pintados por código con `tools/pintar_iconos.py` (Python + Pillow), 256 px con fondo transparente.
- Mismo estilo para todos: contorno de tinta, sombreado por planos y brillo.
- La rareza se nota en el dibujo: común gastado y con manchas; poco común limpio con un
  detalle; raro con ribetes dorados, gema azul y contorno de luz; épico con aura púrpura y
  runas; ultra rara con aura dorada y carmesí, rayos, brasas y venas incandescentes.
- Para un objeto nuevo: añade su función en el script, ejecútalo y asigna el PNG en el
  campo `icon` de su `.tres` (si no tiene icono, el juego dibuja una silueta genérica).

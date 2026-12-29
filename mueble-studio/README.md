# Furniture & Home Studio

Aplicación de escritorio para Windows que construye casas y crea muebles e interiores en 3D. Es un único `.exe` de unos 22 MB:
no se instala y no lleva Electron, usa el componente WebView2 que ya incluye Windows 10 y 11.

## Qué hace

- **Casas completas:** habitaciones en hasta cuatro plantas con muros compartidos, escaleras que abren solas el hueco de arriba, seis formas de tejado, chimeneas, fachada, terreno y nueve clases de cerca con puertas y portones. Se ve entera o cortada por plantas, y se exporta en GLB, STL, OBJ o `.pipe`.
- **Puertas y ventanas a gusto:** se elige el modelo por su dibujo y se pulsa en la pared, en habitaciones, casas, muros libres y castillos; luego se arrastran. Hay 24 puertas y 22 ventanas por estética, más las de castillo.
- **Pantalla de inicio con imágenes:** casas, casas de montaña, de bosque, abandonadas y en ruinas, castillos, edificios por piezas y habitaciones, cada cosa en su grupo. Los materiales se eligen también por su imagen.
- **Piscinas y estanques sin agua:** solo la forma y el hueco, que se abre de verdad en el terreno.
- **Abandono y ruina:** cualquier casa puede quedar abandonada (tablas en las ventanas, cristales rotos, agujeros en el tejado), derrumbada (muros caídos, vigas a la vista, escombros) o a medio construir. Se elige cuánto, y la misma semilla rompe siempre igual.
- **Casas de bosque y ambiente:** troncos, en A, de cuento, guardabosques, moderna y cubierta de musgo; leñera, hoguera, tocón, tronco caído, setas, cerca rota y material de obra. Los árboles no se incluyen.
- **Estilos y generador:** casas medievales, rústicas, modernas, futuristas y nueve de montaña (chalet alpino, refugio de piedra, casa negra nórdica, neozelandesa, refugio, de campo, del norte, con tejado de hierba y de piedra) a partir de una semilla (la misma semilla da siempre la misma casa), o el estilo aplicado a una casa ya hecha sin tocar plano ni muebles.
- **Paquete para juegos:** ZIP con tres niveles de detalle en GLB, colisiones, una malla por material, pivote en el suelo y guía para Unity, Unreal Engine o Godot; la casa entera, un objeto o cada objeto por separado.
- **Cambio suave de lejos a cerca en Godot 4:** cada modelo trae `_juego.tscn`, que junta sus niveles y los funde por puntos durante unos metros (`web/js/suave.js`). Vale en Forward+, Móvil y Compatibilidad
- **Se abre:** puertas, ventanas, cajones, neveras, hornos, tapas y verjas tienen bisagra o guía y hueco por dentro. En la app, botón «Abrir» o tecla E. El botón «Pasear» recorre a pie casas, habitaciones y castillos; en las casas se choca con los mismos volúmenes que en el juego. Al pasear y en Godot hay que apuntar a la perilla o al tirador (`web/js/asas.js` los localiza) y mantener la tecla hasta llenar un círculo. En Godot, el nudo «Abribles» de `_juego.tscn` (`web/js/abribles.js`) los abre al acercarse y pulsar E; en otros motores van en nudos `Abre_001`… con el origen en su bisagra y una animación por hueco. En los sólidos lo cuenta `mv` (ver `gira`, `abate` y `corre` en `web/js/solids.js`)
- **Suena:** cada cosa tiene su sonido al abrir y cerrar (`web/js/sonidos.js`), en la app y en Godot. `tools/sonidos.py` mezcla `web/audio/` con grabaciones CC0 de OpenGameArt: [100 CC0 SFX](https://opengameart.org/content/100-cc0-sfx) y [#2](https://opengameart.org/content/100-cc0-sfx-2), [80 CC0 RPG SFX](https://opengameart.org/content/80-cc0-rpg-sfx), [100 CC0 metal and wood SFX](https://opengameart.org/content/100-cc0-metal-and-wood-sfx), [Chain winch sounds](https://opengameart.org/content/chain-winch-sounds), [Iron Door](https://opengameart.org/content/iron-door) y [50 RPG sound effects, de Kenney](https://opengameart.org/content/50-rpg-sound-effects)
- **Se enciende:** lámparas, fuegos, pantallas y neones (`web/js/luces.js`), uno a uno con «Encender» o la tecla E y todo a la vez con «Apagar luces» o la L. El estado se guarda con el proyecto y sale en los renders. En Godot cada luz es un nudo `Luz_…` con su `OmniLight3D`; «Abribles» limita cuántas alumbran a la vez. El interruptor y el fuego son grabaciones CC0: [interruptor](https://opengameart.org/content/light-switch-turn-on-and-off-sfx-0), [chimenea](https://opengameart.org/content/fireplace-sound-loop) y [crepitar](https://opengameart.org/content/fire-crackling).
- **Se carga al acercarse (Godot):** lejos solo queda `_LOD2` con una foto de cada habitación en su ventana (`web/js/vistas.js`). Los niveles detallados y cada habitación (`interior/`) entran y salen solos con `carga_cerca.gd` (`web/js/cerca.js`), que además dibuja solo las salas que se ven por puertas y ventanas. Las texturas van en una carpeta común, comprimidas para la tarjeta gráfica (`web/js/compartidas.js`).
- **Escaleras (`web/js/escaleras.js`):** diez formas (recta, con rellano, en L, compensada, dos tramos, en U, curva, herradura, imperial y caracol) y seis estilos. Una sola descripción da peldaños, barandilla, hueco de arriba, salida y la rampa lisa por la que sube el personaje. `web/js/paso.js` coloca las de las casas generadas y comprueba que se llega andando a cada puerta.
- **Decoración (`web/js/arte.js`):** cuadros con 16 obras del Art Institute of Chicago (CC0) o con una imagen propia, esculturas y 121 objetos escaneados de [Poly Haven](https://polyhaven.com/license) (CC0) preparados con `tools/objetos.py` en `web/objetos`. Cada parte admite otro material, color o textura.
- **Luz y materiales:** cada acabado lleva relieve, rugosidad y oclusión; ruido procedural por zonas en la app y en Godot; sombra de los rincones guardada en la casa; sol con penumbra. El ZIP de Godot trae `ambiente.tscn` (`web/js/ambiente.js`).
- **Sin parpadeos:** cuando dos piezas comparten una cara en el mismo plano, `web/js/despega.js` separa la pequeña uno o dos milímetros. `node tools/parpadeo.cjs <dirección> castillos|casas|objetos` busca las que queden.
- **Luces (`web/js/lamparas.js` y las escaneadas de `web/js/arte.js`):** de techo, pie, mesa, pared, jardín, neones y fuegos. Cada una declara con `registra` qué parte brilla y de dónde sale la luz.
- **Interruptores (`web/js/interruptores.js`):** encienden y apagan las lámparas de su habitación, en la app y en Godot (`$Abribles.pulsar(n)`). Las casas generadas los llevan junto a la puerta.
- **Sofás, sillones y comedores (`web/js/asientos.js`):** actuales, de casa de siempre y medievales. Un comedor junta cualquier mesa con cualquier modelo de silla. Las telas de `web/img/telas` son fotos de Poly Haven (CC0) aclaradas para teñirlas; mimbre y rejilla son dibujos propios.
- **Cocinas y baños (`web/js/cocinabano.js`):** módulos con cuatro tipos de frente, cocinas completas que se componen con ellos según el ancho, y piezas de baño actuales, clásicas y medievales. Los azulejos de `web/img/azulejos` valen para paredes, frentes y suelos: cinco son fotos de Poly Haven (CC0) y seis, dibujos propios.
- **Televisores que reproducen (`web/js/tele.js`, `videos.js`, `pantallas.js`, `cinta.js`, `telegodot.js`):** cada tele lleva un vídeo o un enlace. Los vídeos se guardan en la carpeta de datos (`videos.go`), no en el proyecto. Para Godot, `cinta.js` los pasa a un recurso con fotogramas WebP y sonido PCM que lee `tele.gd`; las páginas web usan el complemento [Godot CEF](https://github.com/dsh0416/godot-cef) si está instalado.
- **Colisiones en Godot:** paredes, suelos, escaleras y cerca van en `_colision.glb`, siempre puesto aunque la cámara esté lejos. `cambio_suave.gd` las pone en la capa de física que mira el personaje, y las entradas llevan una rampa invisible (`umbrales` en `juego.js`).
- **Camas:** la del catálogo combina cabecero, pies, apoyo y ropa; las de forma propia están en `web/js/camas.js`
- **Acabado en Blender** (4.2 o posterior, si está instalado): FBX con niveles de detalle y colisiones, cantos suavizados, canal UV para mapas de luz, una sola textura por modelo con oclusión, rugosidad y metal, y escena editable que se abre en Blender.
- **Piezas modulares:** 16 piezas (muros, puertas, ventanas, arcos, pilares, suelos, escaleras y tejados) que encajan en una cuadrícula. Se colocan con clics o se levanta un edificio completo, en seis estilos. Se exportan el edificio, cada pieza por separado y `montaje.json` con la posición de cada una.
- **Muros libres:** se dibujan con clics en cualquier ángulo, se curvan arrastrando un punto y admiten puertas, arcos y ventanas; cerrados pueden llevar suelo, hasta cuatro plantas y tejado en punta, de cúpula o plano. Las habitaciones tienen también puertas, pasos y ventanas en arco.
- **Terreno con relieve:** cinco formas de partida y un pincel para subir, bajar, alisar o allanar. El suelo se allana solo bajo la casa, y la cerca y el jardín lo siguen. El suelo solo se ve en la app: al exportar sale todo a su altura, pero sin terreno.
- **Hora del día:** sol, cielo y lámparas cambian con la hora, en la vista y en los renders.
- **Peso para juegos:** Detallado, Equilibrado, Ligero o Mínimo. Quita caras ocultas, limita materiales, reduce texturas y pinta los niveles lejanos con una paleta de un solo material; una tabla compara triángulos, materiales y memoria antes de exportar.
- **Mi biblioteca:** objetos y conjuntos propios, guardados aparte del proyecto (`biblioteca.json`) para usarlos en cualquiera.
- **14 plantas de interior** con hojas de fotos reales, maceta a elegir y una sola textura compartida, sin transparencias.
- **Más de 200 objetos para casa y jardín:** muebles, electrónica, teléfonos, clima, cocina, baño, iluminación, decoración, lavadero, trabajo y ocio, con buscador y medidas ajustables.
- **Crear desde una imagen:** una foto se convierte en silueta 3D, objeto torneado (jarrones, lámparas), cuadro, póster, pantalla de televisor o alfombra. Todo se calcula en el equipo; no reconstruye la parte que la foto no enseña.
- **Materiales:** maderas, lacas, metales, telas, cuero, piedra y vidrio, con el color que quieras en cada parte.
- **Relieve y desgaste:** todas las superficies tienen relieve; la casa puede estar nueva, usada, vieja o abandonada, con más o menos musgo, y cada objeto puede llevar su propio estado: grietas, desconchones, óxido, pátina, madera agrisada. Se exporta con mapas de normales, rugosidad y metal.
- **Texturas propias:** una foto o el ZIP de una web de texturas sobre cualquier parte de un objeto, el suelo o las paredes, con tamaño, giro, tinte, brillo y relieve ajustables. Hay enlaces a cuatro páginas de texturas gratuitas.
- **Habitaciones:** medidas, suelo, color de paredes, puertas y ventanas.
- **Colocación visual:** se arrastran los muebles; se pegan o cuelgan de la pared, se apoyan sobre otros muebles y los acompañan, no salen de la habitación y avisa si se solapan.
- **Exportación:** cada mueble en GLB, STL, OBJ o script `.pipe`, y la habitación entera en GLB.

| Atajo | Acción |
|---|---|
| Arrastrar mueble / aro naranja | Mover / girar (con Mayús, sin ajuste) |
| R, Mayús+R | Girar 15° |
| Pegar o soltar una imagen | Crear un objeto con ella |
| Flechas | Mover 5 cm (con Mayús, 1 cm) |
| Ctrl+Z, Ctrl+Y | Deshacer, rehacer |
| Ctrl+D, Supr | Duplicar, eliminar |
| Doble clic / Esc | Editar en el taller / volver |

El proyecto se guarda solo en `%AppData%\FurnitureHomeStudio`.

## El motor bob

[Bob 1.2.1](https://github.com/Bndrwe/bob) (licencia MIT) va dentro del `.exe` y se usa para los renders fotorrealistas y para
generar STL y OBJ con mallas cerradas comprobadas. En Windows es `bob-gpu`: calcula la luz con una tarjeta NVIDIA o AMD
compatible y, si no la hay, con el procesador (hace falta AVX2, de 2013 en adelante). No necesita WSL. Su uso con tarjeta en
Windows es experimental según sus autores; si falla a mitad de una imagen, la termina el procesador. Las huellas de
[motor/SHA256SUMS](motor/SHA256SUMS) son las publicadas en la versión oficial.

## Desarrollo

Hace falta Go 1.22 o posterior y, para las pruebas, Node 22 en Linux.

```bash
go run . -serve -port 8123
```

```bash
node --test
```

Si cambia el catálogo, con la app servida en el puerto 8123 hay que rehacer las miniaturas:

```bash
node tools/miniaturas.cjs
```

Y si cambian los estilos, los ejemplos o los materiales, las tarjetas de inicio y las muestras:

```bash
node tools/portadas.cjs
```

```bash
GOOS=windows GOARCH=amd64 go build -trimpath -ldflags "-s -w -H windowsgui" -o dist/FurnitureHomeStudio.exe .
```

- `web/js/catalog.js` y `casa.js`: los muebles y el resto de objetos. `images.js`, `imagetools.js`, `textures.js`: imágenes y texturas importadas. `exterior.js`: jardín, vallas, tejado y escaleras.
   Cada uno devuelve sólidos neutros (`solids.js`) que sirven tanto para la vista 3D (`meshes.js`) como para bob (`pipe.js`).
- `web/js/project.js`: formato del proyecto. `house.js`: muros, tejados, forjados y cercado; se apoya en `rects.js`. `panelcasa.js`: sus controles.
- `web/js/plantas.js` y `hojas.js`: plantas de interior. `web/img/hojas.jpg` la genera `tools/hojas.py` con hojas de [Poly Haven](https://polyhaven.com/license) (CC0): Calathea Orbifolia 01, Anthurium Botany 01, Potted Plant 01 y 02, Pachira Aquatica 01 y Fern 02. La sansevieria y la haworthia son dibujos propios.
- `web/js/huecos.js` y `vanos.js`: modelos de puertas y ventanas de casa y de castillo. `colocahuecos.js`: ponerlas y arrastrarlas. `panelhuecos.js`: sus controles. `piscina.js`: vasos y huecos del terreno. `portadas.js` y `paleta.js`: tarjetas de inicio, muestras de materiales y secciones plegables.
- `web/js/generador.js`: estilos y casas por semilla. `epocas.js`: objetos medievales y futuristas. `juego.js`: paquete para motores de juego.
- `web/js/superficies.js`: color, relieve y rugosidad de cada superficie y su desgaste, sin depender del navegador. `taller.js`: el worker que las calcula. `acabados.js`: los materiales que las usan.
- `web/js/studio.js`: escena, cámara y arrastre. `web/js/app.js`: interfaz.
- `main.go`, `engine.go`, `sistema_windows.go`: servidor local, bob y ventana.
- `winres/`: icono y manifiesto. Si cambian: `go run github.com/tc-hib/go-winres@v0.3.3 make --arch amd64`.
- `web/vendor`: three.js r170 (MIT).

## Próximas fases

1. Hecho: estilos, generador por semilla y paquete para juegos.
2. Hecho: Blender en segundo plano (`blender.go`, `motor/blender.py`). Se prueba con `tools/prueba_blender.cjs` y `tools/comprueba_blender.py`.
3. Hecho: superficies con relieve, rugosidad y desgaste, calculadas en segundo plano.
4. Hecho: piezas modulares (`modular.js`, `kit.js`, `panelkit.js`), conjuntos (`conjunto.js`) y biblioteca (`libros.js`, `biblioteca.js`).
5. Hecho: formas libres (`trazo.js`, `relieve.js`, `luz.js`, `panellibre.js`) y exportación ligera (`ligero.js`).

## Castillos

Modo **Castillo**: `web/js/castillo.js` define las piezas (torres, murallas, puertas, palacios, puentes, peñones…) y `web/js/castillos.js` las reparte según estilo, tamaño y semilla. Cada pieza es un objeto normal; los sólidos con `fino` desaparecen en los niveles de detalle lejanos y con el detalle «Ligero».

### Por dentro

- `web/js/dentro.js`: muros huecos, plantas, escaleras y ventanas abiertas de torres, homenajes y palacios. `web/js/salas.js` decide qué piezas se vacían, aparta las vecinas que estorban (`despejar`), orienta las puertas y amuebla. `web/js/paseo.js` es el paseo a pie.
- El corte por planta (`p.corte`) solo sirve para mirar: no se guarda.
- Las piezas muy pequeñas o muy tapadas por otras se quedan macizas. En los niveles de detalle lejanos todas van macizas.

### Acabado realista

`web/img/realista/` y `web/img/castillo/` tienen 14 texturas de [Poly Haven](https://polyhaven.com/license) (CC0): Medieval Blocks 03 y 05, Castle Wall Slates, Old Stone Wall, Mossy Stone Wall, Castle Brick 07, Clay Roof Tiles 03, Roof 07, Grey Roof Tiles 02, Grey Roof 01, Rock Face 03, Monastery Stone Floor, Cobblestone Floor 08 y Weathered Planks. Las prepara `tools/realista.py <carpeta con las descargas>`.

Las de `web/img/castillo/` son paños de 4,5 a 8 m recompuestos a partir de esas fotos para que las piedras no se repitan, con manchas de humedad y color igualado. `web/js/patina.js` añade en el color de los vértices la sombra de los rincones, la humedad del pie y los chorretones bajo las almenas; multiplica a la textura y viaja en GLB y FBX. En la textura única de Blender va ya incluida. Al exportar, el último nivel de casas y castillos conserva la textura de sus materiales principales, y el peñón se queda fuera salvo que se pida.

## Aspecto y remates

- `web/js/aspecto.js`: los cinco aspectos (`project.aspecto`). Cada uno cambia los acabados por su variante: `f_` foto, `e_` pintado, `c_` plano. Todo pasa por `vestido` y `surfaceOf`, así que vista, bob, Blender y paquetes salen iguales.
- `web/js/lente.js`: sombras por escalones, contorno, oclusión ambiental y cielo de la vista. `web/js/panelaspecto.js` es el selector.
- `web/js/remates.js`: cumbreras, tabicas, canalones, bajantes, dinteles, recercados, zócalo, cortinas y apliques. Se quitan con `house.remates` y `house.canalones`; las ruinas no los llevan.
- En los paquetes para juegos, Toon y Cartoon llevan una malla `_contorno` (la forma del revés, algo mayor).
- `web/img/foto/`: texturas y cielos de [Poly Haven](https://polyhaven.com/license) (CC0). `tools/aspectos.cjs` regenera la muestra del selector.

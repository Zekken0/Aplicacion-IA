# Lumbre

Aplicación de escritorio para crear el contenido de tus juegos: objetos (armas, armaduras, pociones), sus modelos 3D base, e interfaces como HUD e inventarios. Exporta a Godot 4, Unity y Unreal.

## Abrirla

Necesitas [Node.js](https://nodejs.org) 22 o posterior.

```bash
npm install
```

```bash
npm start
```

`npm test` pasa las pruebas, `npm run dist` crea el instalador de tu sistema y `npm run zip` prepara la versión de Windows que se abre sin instalar nada.

## Crear un juego

1. **Nuevo** y elige categoría: MMO y rol, tres de terror, metroidvania, aventura en mundo abierto, suspense, samurái o puzle. Puedes mezclarlas después con «Nueva pantalla».
2. **Objetos:** datos, icono, modelo 3D y cuántos lleva el jugador al empezar.
3. **Historia y misiones:** fichas agrupadas en las categorías que quieras.
4. **Interfaces:** mueve y edita cada pieza. En una ventana, «Añadir sección» crea pestañas (misiones, historia, bestiario…) con el mismo estilo u otro.
5. **Diseño:** elige entre 20 (cristal, transparente, pergamino, holograma, caricatura, claro, madera, rebelde…). «Editar estilo» cambia letra, colores, transparencia, forma, relieve y sonidos. Puedes usar tus propios `.ogg` o `.wav`.
6. **Ver en el juego:** enseña la interfaz sobre un fondo de prueba o una captura de tu juego.
7. **Exportar.**

### Todo se puede cambiar

Los diseños son un punto de partida. Selecciona cualquier pieza y cambia lo que quieras; con «Editar estilo» lo cambias de golpe en todas las pantallas que lo usan.

| Quieres cambiar | Dónde |
|---|---|
| Tipo de letra | «Letra»: elige una incluida o «Añadir mi letra» (.ttf, .otf) |
| Fondos y marcos | Un adorno: su color, su dibujo o «Una imagen mía» |
| Iconos | «Elegir icono»: más de 4000, o «Usar mi imagen» |
| Colores | Los de cada pieza, incluidos lo elegido, lo equipado y el dibujo de las teclas |
| Rarezas | «Su color», en la ficha de un objeto |
| Teclas | En cada ventana, botón y barra de pestañas |
| Sonidos | «Editar estilo», con los tuyos si quieres |
| Animación al abrir | En el panel de cada ventana o HUD |

Tus archivos se copian a la carpeta `recursos/` del proyecto.

### Maletín

Las categorías «Terror táctico» y «Terror con maletín» usan una rejilla donde cada objeto ocupa varias casillas, que eliges en su ficha. Con «Foto del modelo 3D» el objeto se ve como es, no como un icono. En el juego:

| Acción | Control |
|---|---|
| Mover, juntar o intercambiar | Arrastrar |
| Girar | R o clic derecho mientras arrastras |
| Usar | Doble clic, clic derecho o F |
| Asignar atajo | Elegir un objeto y pulsar 1 a 9 |
| Ordenar, descartar | H, X |
| Cambiar de sección | Q y E |

`$Lumbre.maletin_tamano = Vector2i(12, 8)` lo amplía durante la partida. Las teclas de los botones se cambian en el editor.

### Metroidvania y mundo abierto

- **Minimapa:** muestra tu mundo real, en 2D o 3D, al llamar a `$Lumbre.seguir($Jugador)`.
- **Corazones, máscaras y orbe:** `poner("jugador.vida", 0.75)`. Con `poner("jugador.vida.total", 6)` cambias cuántos hay.
- **Avisos:** `$Lumbre.anunciar("Bosque Susurrante", "Zona descubierta")` muestra un título que aparece y se va. Un tercer texto, el id de un objeto, enseña su dibujo.
- **Categorías:** una rejilla puede mostrar solo un tipo de objeto. Q y E cambian de sección; Z y C, de categoría.
- **Equipar sin sacar de la mochila:** si no hay rejilla de equipo, lo equipado se marca donde está. Caben tres accesorios.
- **Tu personaje en el menú:** `$Lumbre.personaje = preload("res://jugador.tscn")` lo muestra en lugar del objeto elegido. Debe ser una escena 3D.
- **Botones propios** (guardar, salir…): `$Lumbre.boton_pulsado.connect(func(id): …)`.

### Suspense y samurái

- **Tablero de casos:** muestra las fichas de una categoría como fotos y notas unidas con hilo. En cada ficha eliges de cuál cuelga y qué foto lleva. Al llamar a `$Lumbre.desbloquear("radio")`, la pista se clava sola.
- **Objetivos:** una lista corta con lo siguiente que hay que hacer. Avanza con `$Lumbre.completar("id", 0)`.
- **HUD que esperan apagados,** como el del jefe o la pantalla de muerte: `$Lumbre.mostrar_hud("jefe")` y `$Lumbre.mostrar_hud("jefe", false)`.
- **Barra de postura:** marca «Crece desde el centro» en cualquier barra.

### Ventanas en 3D

Una ventana puede aparecer girada en el espacio, a un lado y sin tapar toda la pantalla, con el modelo del objeto elegido dando vueltas. Se ajustan lado, tamaño, giro e inclinación. Funciona en juegos 2D y 3D.

## IA

«Desde una imagen» convierte la captura de un HUD en elementos editables, «Crear con IA» hace un objeto a partir de texto o una foto, y «Forjar con IA» diseña un modelo 3D detallado. Usan la API de Claude con tu propia clave, que se paga por uso:

1. Crea una clave en [platform.claude.com](https://platform.claude.com).
2. En Lumbre, abre Ajustes, pégala y pulsa «Cargar modelos».
3. Elige un modelo y guarda.

La clave se cifra con el almacén seguro de tu sistema. También sirve la variable `ANTHROPIC_API_KEY`.

## Modelos detallados con Bob

[Bob](https://github.com/Bndrwe/bob) construye modelos 3D a partir de un guion de texto. No viene con Lumbre: en Ajustes, pulsa «Elegir programa» y señala tu `bob-gpu-windows-x86_64.exe`. Guarda el proyecto y en cualquier objeto tendrás:

- **Forjar con IA:** la IA escribe el guion, Bob lo construye y la IA corrige los errores y pule el resultado.
- **Editar guion:** cámbialo a mano y vuelve a forjar, sin gastar IA.

## En Godot

Exporta a la carpeta de tu proyecto y arrastra `res://lumbre/juego.tscn` a tu escena principal. Ya incluye HUD, ventanas con su tecla, pestañas, sonidos, y un inventario donde arrastrar, apilar, equipar, usar y soltar. Desde tu código:

```gdscript
$Lumbre.poner("jugador.vida", 0.5)      # barras de 0 a 1, o textos
$Lumbre.dar("pocion_de_vida", 3)
$Lumbre.abrir("inventario")
$Lumbre.seguir($Jugador)                # las ventanas 3D salen junto al personaje (Node3D)
$Lumbre.total("defensa")                # suma de lo equipado
$Lumbre.desbloquear("la_fragua_apagada")
$Lumbre.completar("la_fragua_apagada", 0)
var partida = $Lumbre.guardar_partida() # y cargar_partida(partida)

$Lumbre.objeto_usado.connect(func(id): print("Usó ", id))
$Lumbre.equipo_cambiado.connect(func(ranura, id): print(ranura, " = ", id))
```

Lumbre avisa de que se usó una poción; curar al jugador lo decide tu juego. No edites los archivos de `res://lumbre/`: se reemplazan al volver a exportar.

## Estructura

| Carpeta | Contenido |
|---|---|
| `core/` | Datos y exportadores, sin dependencias de la ventana |
| `electron/` | Ventana, disco e IA |
| `src/` | Interfaz y modelos 3D |
| `sonidos/` | Biblioteca de sonidos |
| `test/` | Pruebas |

El proyecto se guarda como una carpeta con `lumbre.json` y los modelos, sonidos, letras e imágenes que añadas en `modelos/`, `sonidos/` y `recursos/`.

Con `LUMBRE_BOB=<ruta de Bob>`, `npm test` también ejecuta Bob. Con pantalla, `test/prueba_godot.gd` comprueba dentro de Godot un proyecto MMO recién exportado.

Consulta el [plan](PLAN.md) para ver lo que sigue.

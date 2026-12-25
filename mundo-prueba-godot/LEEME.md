# Valle de los Cerezos

Mundo de prueba para **Godot 4.8** hecho con tus aplicaciones:

| Aplicación | Qué aporta |
|---|---|
| GeneradorArboles 0.14.1 | 34 árboles exportados con «Exportar para Godot» (cambian de detalle con un fundido suave), 6 hierbas, 7 flores y 6 arbustos |
| Furniture & Home Studio | 4 casas amuebladas, el castillo, el puente, el embarcadero y los objetos de la aldea |
| Entorno Studio | 4 cielos, clima, sonido, sombra de las nubes y el agua con física |

El terreno, las montañas del fiordo, el viento de las plantas y el personaje son propios de este proyecto.

## Abrirlo

1. En Godot 4.8 pulsa **Importar** y elige `project.godot`. La primera vez tarda un poco: prepara las texturas.
2. Pulsa **F5**. Para retocar el valle, abre `mundo/mundo.tscn`.

## Controles

| Tecla | Acción |
|---|---|
| WASD, ratón | Caminar y mirar |
| Mayús / Espacio | Correr / saltar, y subir al nadar |
| F | Volar (E sube, Q baja) |
| Clic | Lanzar una pelota: flota en el lago |
| 1 2 3 4 | Atardecer, día, pétalos, aurora |
| C / G / H | Paseo de cámara / hierba / ayuda |
| Esc | Soltar el ratón; otra vez, salir |

## Biomas

Cada clase de árbol tiene su rincón, con su hierba, sus flores y su color de suelo: cerezos junto a la aldea, abedules,
pinar, arces rojos, robledal, hayas de otoño, palmeral, sabana de acacias, bosque encantado, almendros, pohutukawas,
pinos altos y frondosos. Además hay sauces en el lago, cipreses camino del castillo y álamos dorados hacia la huerta.

Para mover un bioma o cambiar sus árboles, edita su línea en `BIOMAS`, dentro de `herramientas/construir_mundo.gd`,
y sigue los pasos de «Rehacer el valle».

## Probar tus modelos

Copia cualquier `.glb` de tus aplicaciones en `pruebas/` y ejecuta el juego: aparece en la explanada, al este del
lago, con su nombre, medidas y triángulos. Los archivos `_LOD1`, `_LOD2`, `_impostor` y `_colision` se omiten.

Para colocar más cosas en el valle, arrastra las escenas de `naturaleza/arboles/` y `construcciones/`.

Para otro cielo, exporta desde Entorno Studio y sustituye `ambientes/<nombre>_cielo.tres` por el nuevo
`cielo_environment.tres`; la dirección y el color del sol están en `ambientes/<nombre>_cielo.tscn`.

## Montañas sueltas para otros mundos

En `montanas/` hay cuatro paisajes ya montados para arrastrar a cualquier escena. Mira `montanas/LEEME.md`.

## Si va lento

- La tecla G quita la hierba, que es lo que más pesa.
- Oculta el nodo `BosqueLejano` de `mundo/mundo.tscn`: son los árboles de las laderas del fiordo.
- En *Proyecto > Ajustes > Renderizado* quita el MSAA o baja la escala 3D.
- En `entorno/cielo.gdshader` pon `NUBES_RAPIDAS` a 1.

## Rehacer el valle

`herramientas/construir_mundo.gd` coloca todo. **Sustituye `mundo/mundo.tscn`**, así que guarda antes tus cambios.

```
godot --headless --path . --script herramientas/preparar_naturaleza.gd   (solo si cambias hierbas, flores o arbustos)
godot --headless --path . --import
godot --headless --path . --script herramientas/crear_prefabs.gd
godot --path . --script herramientas/construir_mundo.gd
```

**Árboles:** en GeneradorArboles usa «Exportar para Godot» y copia todos los archivos en `naturaleza/arboles/`. El valle
busca las escenas `<nombre>_juego.tscn`. En este proyecto los shaders `arbol_*.gdshader` llevan dos retoques marcados con
«añadido para este mundo» (luz a través de las hojas y `claridad`); si los sustituyes, los árboles se verán algo más oscuros.

**Hierbas:** `preparar_naturaleza.gd` les quita el cuadrado de tierra que traen debajo.

**Montañas:** las esculpe `herramientas/relieve_fiordo.c`, un programa aparte en C. Su resultado ya está en `mundo/fiordo/`;
no hace falta tocarlo salvo que quieras otra forma.

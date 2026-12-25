# Valle de los Cerezos

Mundo de prueba para **Godot 4.8** hecho con tus aplicaciones:

| Aplicación | Qué aporta |
|---|---|
| GeneradorArboles | 7 clases de árbol (10 variantes), 3 de hierba, 7 de flor y 3 de arbusto, con sus niveles de detalle |
| Furniture & Home Studio | 4 casas amuebladas, el castillo, el puente, el embarcadero y los objetos de la aldea |
| Entorno Studio | 4 cielos, clima, sonido, sombra de las nubes y el agua con física |

El terreno, el viento de las plantas y el personaje son propios de este proyecto.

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

## Probar tus modelos

Copia cualquier `.glb` de tus aplicaciones en `pruebas/` y ejecuta el juego: aparece en la explanada, al este del
lago, con su nombre, medidas y triángulos. Los archivos `_LOD1`, `_LOD2`, `_impostor` y `_colision` se omiten.

Para colocar más cosas en el valle, arrastra las escenas de `naturaleza/arboles/` y `construcciones/`.

Para otro cielo, exporta desde Entorno Studio y sustituye `ambientes/<nombre>_cielo.tres` por el nuevo
`cielo_environment.tres`; la dirección y el color del sol están en `ambientes/<nombre>_cielo.tscn`.

## Si va lento

- La tecla G quita la hierba, que es lo que más pesa.
- En *Proyecto > Ajustes > Renderizado* quita el MSAA o baja la escala 3D.
- En `entorno/cielo.gdshader` pon `NUBES_RAPIDAS` a 1.

## Rehacer el valle

`herramientas/construir_mundo.gd` coloca todo. **Sustituye `mundo/mundo.tscn`**, así que guarda antes tus cambios.

```
godot --headless --path . --script herramientas/preparar_naturaleza.gd   (solo si cambias árboles o plantas)
godot --headless --path . --import
godot --headless --path . --script herramientas/crear_prefabs.gd
godot --path . --script herramientas/construir_mundo.gd
```

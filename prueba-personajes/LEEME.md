# Prueba de personajes (Godot 4.8)

Abre `project.godot` con Godot 4.8 y pulsa F5. La primera vez tarda un poco mientras importa los modelos.

| Control | Acción |
|---|---|
| WASD / flechas | Mover (el personaje gira hacia donde camina) |
| Shift | Correr |
| Ratón | Girar la cámara |
| Rueda, `+` / `-` | Zoom |
| Q / E | Bajar / subir la cámara |
| Tab | Cambiar de personaje |
| H | Ocultar la ayuda |
| Esc / clic | Soltar / capturar el ratón |

También hay controles asignados para mando.

## Archivos que no están en Git
Los modelos no se suben al repositorio. Colócalos con estos nombres exactos:
- `personajes/YOONG/YOONG-game.glb`
- `personajes/RIHAN/RIHAN-game.glb`
- `personajes/YOONG-2/YOONG-2-game.glb`
- `personajes/YOONG-2-rubia/YOONG-2-game rubia.glb`
- `animaciones/Caminar_mujer.fbx`
- `animaciones/Correr_lento.fbx`

## Añadir otro personaje
1. Copia el `.glb` dentro de `personajes/`.
2. Doble clic en él, selecciona `Skeleton3D` y en *Retarget > Bone Map* carga `humanoid/mapa_glb.tres`
   (huesos `mixamorigHips`) o `humanoid/mapa_mixamo_fbx.tres` (huesos `mixamorig_Hips`).
3. Si no está en pose T, activa *Rest Fixer > Fix Silhouette* y añade al filtro
   `LeftFoot`, `RightFoot`, `LeftToes` y `RightToes`.
4. En la pestaña Importar, desactiva *Generate LODs*, pon `scripts/importar_personaje.gd` como *Import Script* y reimporta.
5. Abre `escenas/jugador.tscn` y arrástralo a la lista **Personajes** del nodo Jugador.

`animaciones/reposo.tres` es provisional, hecha a partir de la animación de caminar.
Puedes cambiarla en el nodo Jugador.

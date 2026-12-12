# RPG Medieval Oscuro — Fase 1 (prototipo)

Probado con **Godot 4.8** (compatible desde 4.3). Abrir la carpeta → `F5`.

## Controles
| Acción | Tecla |
|---|---|
| Moverse | W A S D |
| Correr (gasta estamina) | Shift |
| Saltar | Espacio |
| Agacharse | Ctrl |
| Atacar | Clic izquierdo |
| Interactuar | E |
| Liberar / capturar ratón | Escape (clic para recapturar) |

## Arena de pruebas (`scenes/levels/TestArena.tscn`)
- **Centro:** pedestal interactuable (mirarlo y pulsar E).
- **Este:** rampas de 15°, 25°, 35° (transitables) y 50° (no transitable).
- **Oeste:** escaleras de 0.20 m y 0.30 m (se suben andando) y 0.45 m (hay que saltar).
- **Norte:** patio amurallado con columnata y el **jefe Maw** (ver abajo).
- **Sureste:** túnel de 1.3 m de alto (solo agachado).
- **Suroeste:** cajas de 0.5 / 0.9 / 1.4 / 1.9 m para probar saltos.

## Jefe de prueba: Maw (`scenes/enemies/Boss_Maw.tscn`)
- Modelo y animaciones de Mixamo en `assets/boss/` (caminar y ataque horizontal).
- Detecta al jugador a 16 m **con línea de visión** (los muros lo ocultan), persigue y
  ataca con un barrido frontal (25 de daño, impacto a los 0.9 s de la animación).
- 400 de vida. **Fase 2** al 50 %: más rápido y ataques más seguidos.
- Si el jugador huye fuera de su zona o muere, vuelve a su sitio y recupera la vida.
- Al morir se desploma y **reaparece a los 8 s** (`respawn_after_death`, para pruebas).
- Todos los valores se ajustan en el Inspector del nodo `BossMaw`.
- Faltan animaciones de reposo, daño y muerte: se pueden bajar de Mixamo con el mismo
  personaje y añadirlas igual que `anim_walk.fbx`.

## Notas de rendimiento
- Renderizador **Forward+** (Vulkan). Para equipos muy modestos se puede cambiar a
  *Mobile* en `Proyecto > Configuración > Rendering > Renderer`.
- Para medir FPS reales sin límite: desactivar V-Sync en
  `Display > Window > V-Sync Mode`.
- Geometría con `MeshInstance3D` + formas de colisión primitivas (sin CSG),
  materiales sin texturas (shader procedural), sombras de 2 cascadas a 50 m,
  niebla densa que oculta el horizonte y cámara con `far = 150`.

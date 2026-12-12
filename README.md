# RPG Medieval Oscuro — Fase 1 (prototipo)

Abrir la carpeta con **Godot 4.3 o superior** → `F5`.

## Controles
| Acción | Tecla |
|---|---|
| Moverse | W A S D |
| Correr (gasta estamina) | Shift |
| Saltar | Espacio |
| Agacharse | Ctrl |
| Interactuar | E |
| Liberar / capturar ratón | Escape (clic para recapturar) |

## Arena de pruebas (`scenes/levels/TestArena.tscn`)
- **Centro:** pedestal interactuable (mirarlo y pulsar E).
- **Este:** rampas de 15°, 25°, 35° (transitables) y 50° (no transitable).
- **Oeste:** escaleras de 0.20 m y 0.30 m (se suben andando) y 0.45 m (hay que saltar).
- **Norte:** patio amurallado con columnata, portón con dintel y altar.
- **Sureste:** túnel de 1.3 m de alto (solo agachado).
- **Suroeste:** cajas de 0.5 / 0.9 / 1.4 / 1.9 m para probar saltos.

## Notas de rendimiento
- Renderizador **Forward+** (Vulkan). Para equipos muy modestos se puede cambiar a
  *Mobile* en `Proyecto > Configuración > Rendering > Renderer`.
- Para medir FPS reales sin límite: desactivar V-Sync en
  `Display > Window > V-Sync Mode`.
- Geometría con `MeshInstance3D` + formas de colisión primitivas (sin CSG),
  materiales sin texturas (shader procedural), sombras de 2 cascadas a 50 m,
  niebla densa que oculta el horizonte y cámara con `far = 150`.

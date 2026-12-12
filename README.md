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
| Bloquear (mantener) | Clic derecho |
| Interactuar | E |
| Liberar / capturar ratón | Escape (clic para recapturar) |

## Escenario: bosque sombrío (`scenes/levels/TestArena.tscn`)
Generado por `scripts/world/forest_generator.gd` (nodo `Forest`) con los modelos del
*Stylized Nature MegaKit* de Quaternius (CC0), oscurecidos para un ambiente medieval.

- **Inicio:** claro con el pedestal interactuable (mirarlo y pulsar E).
- **Camino de tierra** hacia el norte hasta el **claro del jefe Maw**; continúa al sur.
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

## Jefe de prueba: Maw (`scenes/enemies/Boss_Maw.tscn`)
- Modelo y animaciones de Mixamo en `assets/boss/`.
- Detecta al jugador a 16 m **con línea de visión** (los muros lo ocultan) y lo persigue.
- 400 de vida. **Fase 2** al 50 %: más rápido y ataques más seguidos.
- Si el jugador huye fuera de su zona o muere, vuelve a su sitio y recupera la vida.
- Al morir se desploma y **reaparece a los 8 s** (`respawn_after_death`, para pruebas).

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

## Brazos en primera persona (`scripts/player/first_person_arms.gd`)

- Modelo: `assets/player/arms/arms.gltf` (licencia CC-BY 4.0, ver `CREDITS.md`).
- Animaciones de Mixamo (FBX "Without Skin") en `assets/player/animations/`, configuradas en
  `resources/player/arms/arms_*.tres`: `idle`, `attack`, `block`, `jump`.
- Se convierten al esqueleto de los brazos al cargar (`mixamo_arms_retargeter.gd`).
  En **modo relativo** (por defecto) la pose de primera persona del modelo es la base y de
  Mixamo se copia el movimiento respecto al primer fotograma de `idle`, así las manos
  siempre quedan a la vista. Los dedos copian la forma exacta de Mixamo.
- Ajustes por animación en el Inspector: `speed`, `motion_scale` (amplitud del gesto),
  `event_time` (momento del impacto del ataque), `blend_in`, `hold_last_frame`.
- Para añadir una animación nueva: duplica un `.tres`, cambia `source` y `anim_name`,
  y añádelo a la lista `animations` del nodo `Player/Head/Camera3D/Arms`.
- **Espada y escudo** (`scenes/player/weapons/`): cada arma es un `WeaponModel` que
  coloca la malla con la empuñadura en el origen, la punta hacia +Y y el filo hacia +Z.
  Se enganchan a las muñecas y los dedos se cierran en puño automáticamente.
  En el nodo `Arms` (grupo "Armas") se cambian las armas y se afina el agarre
  (`*_grip_position`, `*_grip_rotation_degrees`) y la guardia del escudo al bloquear.
- `left_hand_offset` / `right_hand_offset` (por animación) desplazan la mano; el
  bloqueo los usa para llevar el escudo al centro.
- **Bloqueo:** de frente reduce el daño un 75 % y gasta 15 de estamina por golpe; sin
  estamina la guardia se rompe. Por la espalda no protege.
- El golpe del jugador se aplica en el momento del impacto de la animación (`event_time`).

## Notas de rendimiento
- Renderizador **Forward+** (Vulkan). Para equipos muy modestos se puede cambiar a
  *Mobile* en `Proyecto > Configuración > Rendering > Renderer`.
- Para medir FPS reales sin límite: desactivar V-Sync en
  `Display > Window > V-Sync Mode`.
- Geometría con `MeshInstance3D` + formas de colisión primitivas (sin CSG),
  materiales sin texturas (shader procedural), sombras de 2 cascadas a 50 m,
  niebla densa que oculta el horizonte y cámara con `far = 150`.

# VFX Studio 11

Editor de efectos de partículas para aprender y producir: 222 prefabs por capas, 154 materiales, 17 mundos, 6 modelos 3D, cámara cinematográfica,
106 texturas, 7 acabados de superficie, 355 sonidos y ayuda en cada parámetro.

## Ejecutar

```bash
pip install -r requirements.txt
```

```bash
python main.py
```

Necesita Python 3.10 o superior y una gráfica con OpenGL 3.3.

## Crear el .exe

En Windows:

```bash
pip install pyinstaller
```

```bash
python build.py
```

El resultado queda en `dist/VFX Studio.exe`. GitHub Actions también lo compila en cada cambio
(pestaña **Actions → VFX Studio → Artifacts**).

## Usar los efectos en Godot

**Exportar a Godot** crea una escena `.tscn` y una carpeta de texturas. Copia ambas juntas en tu proyecto.

- Versión: Godot 4.3 o superior. Probado con 4.4.1.
- Renderizador **Forward+** o **Mobile**: el modo Compatibilidad no dibuja las estelas.
- Para que brille como en la vista previa, activa **Glow** en tu `WorldEnvironment`.
- En el renderizador *Compatibility*, Glow y la refracción no se llevan bien: aparece un aro oscuro. Usa Forward+ o quita las capas de refracción.
- Desde código: `efecto.loop = false`, `efecto.autoplay = false` y `efecto.play()` en el momento del golpe.

- Combos: conecta la señal `hit(index, hit_name)` para aplicar daño o sonido en cada golpe.
  `camera_shake`, `hit_stop` e `impact_frames` se pueden desactivar (la pausa cambia `Engine.time_scale` un instante).
- Refracción: en Godot solo dobla los objetos opacos; los demás efectos se dibujan por encima, sin deformarse.
- Sonido: cada sonido se exporta como `AudioStreamPlayer3D`, con sus variantes. Cambia `sound_bus` a «SFX» (créalo en tu proyecto)
  para que el jugador pueda ajustar los efectos aparte de la música. `sound_enabled` lo desactiva.
- Cráteres: como el suelo de tu escena taparía el hueco, este se simula con sombra. Si tu terreno tiene un
  agujero real debajo, pon `above_ground` en `false` en el material de la capa.

La conversión es aproximada: la turbulencia, el frenado y el estirado de Godot usan fórmulas distintas,
y la mezcla «Suave» se exporta como aditiva.

## Variantes de densidad para juegos

En **Herramientas → Ajustar presupuesto de partículas…**, elige cuántas partículas
configuradas puede tener el efecto. VFX Studio reparte el presupuesto entre las capas
sin eliminarlas y muestra una comparación antes de aplicar el cambio. Conserva las
capas de una sola partícula, materiales, tiempos y sonidos. También cuenta las capas
ocultas porque se exportan a Godot. Usa Deshacer para comparar o Guardar como… para
conservar ambas versiones. Es una estimación de densidad, no un perfil de FPS:
revisa el aspecto y mide el rendimiento en el dispositivo final.

## Animación de escala con punto intermedio

En «Aspecto y tamaño» de cada capa se ve la curva real. Ajusta **Momento de
escala intermedia** (0 % desactiva) y **Escala intermedia** para expandir y
contraer en la misma partícula. El botón «Probar pulso de escala» aplica una
curva editable y reversible. En «Herramientas → Aprender: pulso de resonancia»
hay un ejercicio original con cuatro capas, editable y exportable a Godot.
Las curvas nuevas se exportan como curvas de escala con la clave intermedia;
los proyectos que no la usan conservan el formato previo.

## Ampliar

| Quiero… | Archivo |
|---|---|
| Añadir un prefab | `vfx/prefabs.py` y después `python tools/make_thumbs.py "Nombre"` |
| Añadir un combo o destruir terreno | `vfx/combos.py` |
| Añadir un estilo de juego | `vfx/estilos.py` |
| Añadir un material | `vfx/materials.py` |
| Añadir un efecto realista o una base | `vfx/realistas.py` |
| Añadir una textura | PNG en `data/textures` (o `tools/make_textures.py`) y el nombre en `TEXTURES` de `vfx/properties.py` |
| Añadir sonidos incluidos | `tools/import_sounds.py` |
| Cambiar combinaciones de sonido | `RECIPES` en `vfx/sound.py` |
| Cambiar qué suena en cada prefab | `vfx/soundtrack.py` |
| Cambiar textos de ayuda | `vfx/properties.py` |
| Cambiar la guía | `vfx/guides.py` |

Tus efectos, materiales y audios importados están en `%APPDATA%\VFX Studio`.

## Licencias de los recursos

Los efectos de «Estilo anime», «Estilo soulslike» y «Acción y leyendas» son diseños propios inspirados en el lenguaje visual
de juegos conocidos. No incluyen archivos, logotipos ni símbolos de esos juegos.

Las simulaciones de fuego, humo y explosiones, y parte de las texturas, son recursos **CC0 (dominio público)** de Unity Labs,
Kenney, OpenGameArt y ambientCG, igual que los sonidos. La lista completa, con enlaces, está en `data/CREDITOS.md`.

## Pruebas

```bash
python -m pytest tests
```

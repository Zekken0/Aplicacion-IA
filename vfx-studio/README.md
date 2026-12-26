# VFX Studio 2

Editor de efectos de partículas para aprender y producir: 40 prefabs por capas, 57 materiales,
43 texturas propias y ayuda en cada parámetro.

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
- Desde código: `efecto.loop = false`, `efecto.autoplay = false` y `efecto.play()` en el momento del golpe.

La conversión es aproximada: la turbulencia, el frenado y el estirado de Godot usan fórmulas distintas,
y la mezcla «Suave» se exporta como aditiva.

## Ampliar

| Quiero… | Archivo |
|---|---|
| Añadir un prefab | `vfx/prefabs.py` y después `python tools/make_thumbs.py "Nombre"` |
| Añadir un material | `vfx/materials.py` |
| Añadir una textura | `tools/make_textures.py` y el nombre en `TEXTURES` de `vfx/properties.py` |
| Cambiar textos de ayuda | `vfx/properties.py` |
| Cambiar la guía | `vfx/guides.py` |

Tus efectos y materiales guardados están en `%APPDATA%\VFX Studio`.

## Pruebas

```bash
python -m pytest tests
```

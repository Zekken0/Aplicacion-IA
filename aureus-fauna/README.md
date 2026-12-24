# Aureus Fauna

- `criaturas.json`: las 24 especies del catálogo de la beta v0.2 (extraídas de `criaturas.db`).
- `modelos/lobo_aureo.pipe`: prototipo del lobo para bob. `--set anim=1` activa la caminata, `--set cam=1` la vista lateral.
- `modelos/lobo_aureo.glb`: modelo con esqueleto y caminata. El pelaje solo aparece en los renders de bob, no en el GLB.
- `referencias/`: fotos de iNaturalist con licencia CC0 o CC BY, reducidas a 640 px. Autor, licencia y enlace en `fuentes.json`.

## bob

[bob v1.3](https://github.com/Bndrwe/bob/releases/tag/v1.3) (MIT) no se incluye en el repo. Descarga el binario de tu sistema y comprueba su `SHA256SUMS`.

    bob eval --render lobo.png lobo_aureo.pipe
    bob eval --set anim=1 --out lobo.glb lobo_aureo.pipe

## Aves y peces

Investigación, medidas y referencias en [GUIA_AVES_PECES.md](GUIA_AVES_PECES.md).

## Modelos hechos

| Archivo en `modelos/` | Especie | Triángulos | Huesos | Animaciones |
|---|---|---|---|---|
| `atun.glb` | Atún aleta amarilla (*Thunnus albacares*) | 31 584 | 15 | `nadar` |
| `aguila.glb` | Águila real (*Aquila chrysaetos*) | 170 340 | 10 | `planear`, `aletear` |

Los `.png` y `.gif` del mismo nombre son capturas del visor. El plumaje usa textura con recorte transparente, que bob v1.3 no representa.

`visor.html` los muestra en 3D. Necesita internet (three.js) y un servidor local:

    python -m http.server --directory aureus-fauna

y abrir `http://localhost:8000/visor.html`.

## Generador

`generador/` construye los modelos con Python (numpy, scipy, pillow). `comun.py` son las herramientas compartidas; `atun.py` y `aguila.py`, cada especie.

    python aureus-fauna/generador/exportar.py            # todos
    python aureus-fauna/generador/exportar.py aguila     # uno

Coincidencia con la silueta de referencia (área común / área total): atún 0,93 de perfil; águila 0,88 en planta (aproximada: no descuenta los bordes transparentes de las plumas).

Son estimaciones, no medidas: la posición de las articulaciones del ala, los ángulos del aleteo y los colores (elegidos a partir de fotos).

## Estilos

El primero es el realista. Pendientes: anime, toon y estilizado.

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

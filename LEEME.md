# Valdeniebla — RPG Maker VX Ace

Versión 2D del RPG dark fantasy de Godot (rama `rpg-fase1`). Plan completo en
`PLAN_RPG_MAKER.md`.

## Abrir
Abre `Game.rvproj2` con RPG Maker VX Ace. Necesita el RTP de VX Ace instalado (viene
con el programa).

## Fase 1 (hecha)
- **Pantalla:** 640×480, fuentes Cinzel y Alegreya (carpeta `Fonts/`), ventanas de
  cuero y bronce (`Graphics/System/Window.png`), título propio.
- **Iconos:** `Graphics/System/IconSet.png` (24×24, 16 por fila):
  - fila 0 estados · fila 1 armas · fila 2 armaduras · fila 3 objetos
  - filas 4-5 mejoras y penalizaciones (las usa el motor) · fila 6 habilidades
  - fila 7 encantamientos
- **Música:** `Audio/BGM` con los puntos de bucle dentro del `.ogg` (LOOPSTART /
  LOOPLENGTH). `Audio/ME/combate_jefe_final.ogg` suena al vencer a Maw.
- **Base de datos:**
  - 7 armas y 8 armaduras del catálogo de Godot, con rareza en la nota.
  - Poción de Sangre: cura 135 PV.
  - Estados: Sangrado, Escarcha, Veneno, Aturdido y Furia.
  - Enemigos: Puglin, Diablillo, Araña Cazadora y Maw.
  - 10 grupos, oleadas incluidas. Maw se enfurece al 50 %.

## Scripts propios (`Materiales`, encima de Main)
Los originales están también en `scripts_df/`.

| Script | Qué hace |
|---|---|
| `DF_Base` | Resolución, fuentes, nombres coloreados por rareza, equipo inicial, centrado de enemigos y cierre musical de jefes |
| `DF_Ranuras` | Ranuras de Guantes y Botas. En el editor se crean como *Accesorio* con `<ranura: guantes>` o `<ranura: botas>` en la nota |
| `DF_Registro` | Diario en `registro/partida_actual.txt` y `cierre_inesperado_<fecha>.txt` si el juego se cierra de golpe |

## Notas de los objetos
- `<rareza: común | poco común | rara | épica | ultra rara>`: color del nombre.
- `<ranuras: N>`: ranuras de encantamiento (se usarán en la fase 4).
- `<habilidad: Título|Descripción>`: texto de la habilidad especial.

## Importante
Si yo modifico la base de datos, **cierra el editor antes de descargar los cambios**.
Si el editor está abierto y guardas, sobrescribe mis cambios.

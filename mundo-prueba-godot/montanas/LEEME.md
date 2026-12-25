# Montañas para arrastrar

Abre tu escena en Godot y arrastra desde `montanas/` la que quieras:

| Escena | Qué es | Tamaño |
|---|---|---|
| `montana_cascadas.scn` | Muralla verde de cumbre ancha, con cascadas | 1600 × 700 m |
| `montana_nevada.scn` | Muralla más alta, roca azulada y nieve en la cresta | 1600 × 700 m |
| `fiordo.scn` | Fiordo completo entre macizos, con su agua | 2400 × 2400 m |
| `lago_entre_colinas.scn` | Lago espejo entre colinas verdes, con árboles y piedras | 1600 × 1600 m |

- Puedes moverlas, girarlas, repetirlas y escalarlas por igual en los tres ejes. La altura 0 es el nivel del agua.
- En las dos murallas, la cara con cascadas mira hacia +Z: gírala hacia tu mundo.
- Sube el valor **Far** de tu cámara a unos 4000, o las verás cortadas.
- Todas tienen colisión: se puede caminar por encima. El agua es solo visual; para nadar usa la de Entorno Studio.

## Cambiar su aspecto

Abre el archivo `<nombre>_material.tres` y mueve estos valores en el inspector: `nieve_desde` (altura de la nieve),
`bosque_hasta`, `bosque_cantidad`, `color_bosque`, `color_pasto` y `color_roca`. El agua se ajusta en `<nombre>_agua.tres`.
Para quitar los árboles pintados en 3D, oculta el nodo `Bosque` (clic derecho sobre la escena > Hijos editables).

## Llevarlas a otro proyecto

Copia el contenido del ZIP `MontanasParaGodot` en la carpeta de tu proyecto, sin cambiar los nombres de las carpetas.

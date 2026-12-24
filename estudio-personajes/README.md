# Estudio de Personajes

Aplicación de escritorio para crear personajes, monstruos, armas y efectos 2D y 2.5D y animarlos en 8 direcciones. Funciona sin internet, salvo la opción «Crear desde una imagen».

## Secciones
- **Personajes:** 26 perfiles (caballero oscuro, valquiria, samurái, nigromante, archimago, cazador de monstruos, herrero…) sobre 12 cuerpos.
- **Monstruos:** 17 criaturas con esqueleto propio (dragón, hidra, cerbero, grifo, escorpión, espectro…) y 16 monstruos humanoides (liche, segador, minotauro, hombre lobo, gólem…).
- **Armas:** 68 diseños (espadas, dagas, armas de asta, hachas, arcos, báculos, objetos de cultivo, escudos y herramientas) con 12 materiales, 7 efectos, guardas, adornos y emblemas. Se animan, se exportan como hoja o icono y se le ponen en la mano a cualquier personaje.
- **Efectos:** 83 efectos (golpes, tajos, elementos, magia, humo, dibujados a mano y en píxeles) que se editan por capas, se exportan como hoja, GIF o icono y se añaden a los movimientos de personajes, monstruos y armas. Admite hojas de sprites propias.
- **Ataques propios:** cada tipo de arma y cada cuerpo de monstruo tiene de 3 a 5 ataques (estocada, siega, lluvia de flechas, coletazo, aliento, telaraña…) con sus efectos, que se ven en movimiento, se pueden modificar y se rehacen al cambiar de arma.
- **Defensa y esquiva:** bloquear, mantener la guardia (en bucle), desviar, saltar atrás, esquivar a los lados, agacharse, voltereta y mortal, según el cuerpo y el arma. Cada criatura se defiende a su manera y las defensas se pueden encadenar en un combo.
- **Reacciones a golpes:** golpe leve, retroceder, golpe por la espalda, caer, quedar en el suelo (en bucle), levantarse, aturdido y electrocutado. «Caer», «En el suelo» y «Levantarse» encajan fotograma con fotograma, y cada criatura reacciona según su cuerpo.
- **Combos:** de 2 a 6 ataques encadenados sin volver al reposo, con ritmo y remate ajustables. En la hoja de sprites cada golpe lleva su etiqueta. Cada golpe tiene su efecto y el último añade un remate según el tipo de ataque.
- **Dos acabados:** épico (figuras esculpidas con luz, metal, cuero, pelaje y escamas) y sencillo (el dibujo plano de las primeras versiones).

Cada sección tiene su propio proyecto, historial y archivo.

## Flujo
1. **Base:** eliges un perfil, el acabado, uno de los 11 estilos de dibujo, la inclinación de cámara, proporciones, ropa y colores.
2. **Dibujar:** pintas encima, calcas un boceto o importas piezas PNG/PSD. Puedes llevar el dibujo a las demás direcciones.
3. **Articulaciones:** corriges hombros, codos, rodillas… si tu dibujo cambia las proporciones.
4. **Animar:** añades movimientos listos o creas poses. Se animan las 8 direcciones a la vez.
5. **Exportar:** hoja de sprites PNG con JSON (formato de Aseprite) o GIF.

## Crear desde una imagen (opcional)
Gemini mira una foto o un dibujo y elige cuerpo, ropa, equipo y colores; el programa monta con eso una base editable. No genera imágenes. Necesita una clave propia de Gemini, que se cifra con el llavero del sistema (sin llavero, solo se recuerda hasta cerrar). La imagen se envía a Google con `store: false`.

## Desarrollo
Necesita Node 22 o posterior.

- `npm install` y `npm start`: abrir la aplicación.
- `npm test`: pruebas del núcleo.
- `npm run test:app`: recorrido completo; requiere Playwright instalado.
- `npm run dist`: crear el instalador para tu sistema (`dist/`).

## Código
- `src/core.mjs`: esqueletos 3D proyectados a piezas 2D, interpolación y hoja de sprites.
- `src/moves.mjs`: movimientos listos de cada esqueleto.
- `src/reactions.mjs`: poses al recibir golpes, caer y levantarse.
- `src/defense.mjs`: poses de defensa y esquiva de cada cuerpo; `attacks.mjs` las convierte en movimiento.
- `src/attacks.mjs`: ataques por arma y por cuerpo, con el cálculo de brazos y piernas, la estela que sigue al arma y sus efectos.
- `src/base.mjs`: herramientas de dibujo, estilos y cuerpos humanoides, desde cualquier dirección.
- `src/filters.mjs`: filtros de acabado al exportar (nítido, suave, pixelado, paletas, contorno y color).
- `src/sculpt.mjs`: motor que convierte volúmenes 3D en piezas 2D con materiales, luz y contorno.
- `src/epic.mjs`, `src/beasts.mjs`: humanoides y criaturas del acabado épico.
- `src/forge.mjs`: armas, escudos y herramientas por piezas.
- `src/vfx.mjs`: motor y catálogo de efectos. Cada fotograma depende solo del tiempo, así que se ve igual a cualquier velocidad.
- `src/vfx-tex.mjs`: texturas CC0 de los efectos. Autores y licencias en [RECURSOS.md](RECURSOS.md).
- `src/creatures.mjs`: criaturas y catálogo de perfiles y monstruos.
- `src/vision.mjs`: qué se pregunta a la IA y cómo se convierte la respuesta en una base. `gemini.js`: conexión y clave.
- `src/app.mjs`: interfaz. `main.js` y `preload.js`: ventana, menús y archivos.

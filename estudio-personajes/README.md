# Estudio de Personajes

Aplicación de escritorio para crear personajes 2D y 2.5D y animarlos en 8 direcciones. No usa IA ni internet.

## Flujo
1. **Base:** eliges un cuerpo, la inclinación de cámara (lateral a muy cenital) y los colores.
2. **Dibujar:** pintas encima, calcas un boceto o importas piezas PNG/PSD. Puedes llevar el dibujo a las demás direcciones.
3. **Articulaciones:** corriges hombros, codos, rodillas… si tu dibujo cambia las proporciones.
4. **Animar:** añades movimientos listos o creas poses. Se animan las 8 direcciones a la vez.
5. **Exportar:** hoja de sprites PNG con JSON (formato de Aseprite) o GIF.

## Desarrollo
Necesita Node 22 o posterior.

- `npm install` y `npm start`: abrir la aplicación.
- `npm test`: pruebas del núcleo.
- `npm run test:app`: recorrido completo; requiere Playwright instalado.
- `npm run dist`: crear el instalador para tu sistema (`dist/`).

## Código
- `src/core.mjs`: esqueleto 3D proyectado a piezas 2D, interpolación, plantillas y hoja de sprites.
- `src/base.mjs`: cuerpos base dibujados desde cualquier dirección.
- `src/app.mjs`: interfaz. `main.js` y `preload.js`: ventana, menús y archivos.

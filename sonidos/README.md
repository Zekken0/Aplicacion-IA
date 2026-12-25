# Forja de Sonidos

Aplicación de escritorio para Windows que crea sonidos para juegos y los guarda en una biblioteca por categorías: pasos, agua, viento y clima, golpes, aves y animales, ambientes, objetos y magia, e interfaz.

- **Síntesis**: 58 sonidos ajustables que se generan en el propio equipo, sin internet ni coste.
- **IA**: describe el sonido con texto y lo genera [ElevenLabs](https://elevenlabs.io). Necesita una clave propia, que se pone en Ajustes y se guarda cifrada. Consume créditos de esa cuenta; revisa su licencia antes de publicar un juego comercial.
- **Biblioteca**: buscar, renombrar, marcar favoritos, importar audio, arrastrar sonidos a otro programa y exportar WAV en carpetas por categoría.

Los efectos sueltos salen en mono (para poder situarlos en 3D) y los bucles en estéreo.

## Instalador

GitHub Actions lo compila con cada cambio en esta carpeta: pestaña **Actions** → última ejecución de «Forja de Sonidos» → **Artifacts**. No está firmado, así que Windows puede mostrar un aviso de SmartScreen.

## Desarrollo

Requiere Node.js 22.12 o posterior.

```
npm install
npm start      # abre la app
npm test       # pruebas
npm run dist   # crea el instalador en dist/ (en Windows)
```

- `sintesis/`: motor de audio. Para añadir un sonido basta con una receta más en `recetas.js`.
- `main/`: ventana, archivos y conexión con ElevenLabs.
- `ui/`: interfaz.

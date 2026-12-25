# Forja de Sonidos

Aplicación de escritorio para Windows que reúne, crea y organiza sonidos para juegos en una biblioteca por categorías.

- **Por tipo de juego**: 14 géneros (aventura, terror, plataformas, rol, disparos…), cada uno con la lista de sonidos que suele necesitar. Marca lo que ya tienes y añade gratis lo que falta.
- **Paquetes gratis**: 2.361 sonidos y músicas de 56 paquetes de [OpenGameArt](https://opengameart.org), todos con licencia CC0. Autor y enlace de cada uno en `paquetes/indice.json`.
- **Síntesis**: 122 sonidos ajustables que se generan en el propio equipo, sin internet ni coste.
- **IA**: describe el sonido con texto y lo genera [ElevenLabs](https://elevenlabs.io). Necesita una clave propia, que se pone en Ajustes y se guarda cifrada. Consume créditos de esa cuenta; revisa su licencia antes de publicar un juego comercial.
- **Suno**: abre [suno.com](https://suno.com) en una ventana aparte; las canciones que descargas allí entran solas en la biblioteca. Los permisos de uso dependen de tu plan de Suno.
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

- `sintesis/`: motor de audio, recetas y listas por género (`generos.js`).
- `paquetes/`: sonidos CC0 incluidos. Se construyen con `herramientas/paquetes.py`.
- `main/`: ventana, archivos, ElevenLabs y ventana de Suno.
- `ui/`: interfaz.

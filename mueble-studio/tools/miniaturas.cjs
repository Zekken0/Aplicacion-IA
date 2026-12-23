// Regenera web/img/catalogo.webp, la hoja de miniaturas del catálogo. Se ejecuta con la app servida:
//   go run . -serve -port 8123    y, en otra terminal,    node tools/miniaturas.cjs
const { chromium } = require('playwright'), { writeFileSync } = require('node:fs'), { join } = require('node:path');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage();
  await p.goto(process.argv[2] || 'http://127.0.0.1:8123/'); await p.waitForFunction(() => window.__studio?.project);
  const [url, n] = await p.evaluate(async () => {
    const { CARDS, normalizeItem } = await import('./js/catalog.js'), S = 176, cols = 12, c = document.createElement('canvas');
    c.width = S * cols; c.height = S * Math.ceil(CARDS.length / cols); const g = c.getContext('2d');
    const { holding, surfacesReady } = await import('./js/acabados.js'), L = CARDS.map(d => normalizeItem({ type: d.id }, 0));
    await holding(async () => { __studio.thumbnails(L, 8); await surfacesReady(); }); // primero se piden las texturas
    __studio.thumbnails(CARDS.map(d => normalizeItem({ type: d.id }, 0)), S).forEach((t, i) => g.drawImage(t, i % cols * S, Math.floor(i / cols) * S));
    return [c.toDataURL('image/webp', .86), CARDS.length];
  });
  const f = join(__dirname, '../web/img/catalogo.webp'), data = Buffer.from(url.split(',')[1], 'base64'); writeFileSync(f, data); console.log(n, 'miniaturas,', Math.round(data.length / 1024), 'KB'); await b.close();
})();

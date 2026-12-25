// Regenera web/img/aspectos.webp, la muestra de cada aspecto. Uso: node tools/aspectos.cjs URL
const { chromium } = require('playwright'), { writeFileSync } = require('fs'), { join } = require('path');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 1000, height: 700 } });
  await p.goto(process.argv[2] || 'http://127.0.0.1:8123/'); await p.waitForFunction(() => window.__studio?.empezar);
  const u = await p.evaluate(async () => {
    const { PORTADAS } = await import('./js/portadas.js'), { ASPECTOS } = await import('./js/aspecto.js'), { surfacesReady } = await import('./js/acabados.js'), s = window.__studio, W = 240, H = 160, c = document.createElement('canvas'); c.width = W * ASPECTOS.length; c.height = H; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; document.getElementById('inicio').close(); s.empezar(PORTADAS.findIndex(q => q.id === 'Casa del guardabosques'), 7);
    for (let i = 0; i < ASPECTOS.length; i++) { s.project.aspecto = ASPECTOS[i]; s.setProject(s.project); s.tween = null; s.frameView(false); s.camera.position.lerp(s.controls.target, .32); s.camera.position.y *= .7; await surfacesReady(); await new Promise(r => setTimeout(r, 1200)); s.refresh(); const m = await createImageBitmap(await s.snapshot(960)), k = Math.max(W / m.width, H / m.height), w = W / k, h = H / k; g.drawImage(m, (m.width - w) / 2, (m.height - h) / 2, w, h, i * W, 0, W, H); }
    return c.toDataURL('image/webp', .86);
  });
  writeFileSync(join(__dirname, '../web/img/aspectos.webp'), Buffer.from(u.split(',')[1], 'base64')); await b.close();
})();

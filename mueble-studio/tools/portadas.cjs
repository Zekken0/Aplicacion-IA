// Regenera web/img/portadas.webp (tarjetas de inicio) y web/img/materiales.webp (muestras). Con la app servida:
//   go run . -serve -port 8123    y, en otra terminal,    node tools/portadas.cjs [url] [portadas|materiales]
const { chromium } = require('playwright'), { writeFileSync } = require('node:fs'), { join } = require('node:path'), solo = process.argv[3];
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 1500, height: 600 } });
  p.on('pageerror', e => console.log('error', e.message)); await p.goto(process.argv[2] || 'http://127.0.0.1:8123/'); await p.waitForFunction(() => window.__studio?.empezar);
  const save = (n, url) => { const d = Buffer.from(url.split(',')[1], 'base64'); writeFileSync(join(__dirname, '../web/img', n), d); console.log(n, Math.round(d.length / 1024), 'KB'); };
  if (solo !== 'portadas') save('materiales.webp', await p.evaluate(async () => {
    const T = await import('three'), { MUESTRAS, COLS } = await import('./js/paleta.js'), { itemMeshes, floorMaterial, floorTex, mergeSolids } = await import('./js/meshes.js'), { box } = await import('./js/solids.js'), { holding, surfacesReady } = await import('./js/acabados.js'), { MATERIAL } = await import('./js/materials.js'), s = window.__studio, S = 120, c = document.createElement('canvas'); c.width = S * COLS; c.height = S * Math.ceil(MUESTRAS.length / COLS); const g = c.getContext('2d');
    const make = m => MATERIAL[m.id] === m ? itemMeshes({ cuerpo: [box(1, .5, 1, 0, 0, -.5, .06)] }, { type: 'mesa', m: { cuerpo: { id: m.id, color: m.color } } }) : [new T.Mesh(mergeSolids([box(1, 1, .4, 0, 0, -.2, .02)], floorTex({ floor: m.id })).rotateX(Math.PI / 2), floorMaterial({ floor: m.id, floorColor: m.color }))];
    await holding(async () => { MUESTRAS.forEach(make); await surfacesReady(); }); const H = [s.room, s.house, s.plot, s.stuff, s.helpers, s.pad].map(o => { const v = o.visible; o.visible = false; return [o, v]; }), cam = new T.PerspectiveCamera(20, 1, .1, 20); cam.position.set(.35, .45, 2.9); cam.lookAt(0, 0, .2); s.renderer.setPixelRatio(1); s.renderer.setSize(S, S, false);
    MUESTRAS.forEach((m, i) => { const q = new T.Group(); q.add(...make(m)); s.scene.add(q); s.renderer.shadowMap.needsUpdate = true; s.renderer.render(s.scene, cam); g.fillStyle = '#dfe7e5'; g.fillRect(i % COLS * S, Math.floor(i / COLS) * S, S, S); g.drawImage(s.canvas, i % COLS * S, Math.floor(i / COLS) * S); q.removeFromParent(); }); H.forEach(([o, v]) => o.visible = v); s.resize(); return c.toDataURL('image/webp', .84);
  }));
  if (solo !== 'materiales') save('portadas.webp', await p.evaluate(async () => {
    const { PORTADAS, COLUMNAS } = await import('./js/portadas.js'), { surfacesReady, holding } = await import('./js/acabados.js'), s = window.__studio, W = 300, H = 200, c = document.createElement('canvas'); document.getElementById('inicio').close(); c.width = W * COLUMNAS; c.height = H * Math.ceil(PORTADAS.length / COLUMNAS); const g = c.getContext('2d');
    for (let i = 0; i < PORTADAS.length; i++) { await holding(async () => { s.empezar(i, 7); await surfacesReady(); }); s.frameView(false); s.controls.update(); const d = s.controls.target.clone(); s.camera.position.lerp(d, PORTADAS[i].grupo === 'castillo' || PORTADAS[i].grupo === 'pieza' ? .04 : .1); s.refresh(); await new Promise(r => setTimeout(r, 350)); const b = await createImageBitmap(await s.snapshot()), k = Math.max(W / b.width, H / b.height), w = W / k, h = H / k; g.imageSmoothingQuality = 'high'; g.drawImage(b, (b.width - w) / 2, (b.height - h) / 2, w, h, i % COLUMNAS * W, Math.floor(i / COLUMNAS) * H, W, H); }
    return c.toDataURL('image/webp', .82);
  }));
  await b.close();
})();

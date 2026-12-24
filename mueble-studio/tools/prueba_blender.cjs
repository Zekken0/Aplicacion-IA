// Recorre en la app la conexión con Blender. Uso: node prueba_blender.cjs <puerto> <carpeta de salida> [canal del navegador]
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const [port, dir, channel] = process.argv.slice(2);
(async () => {
  fs.mkdirSync(dir, { recursive: true });
  const b = await chromium.launch({ channel, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), pg = await b.newPage({ viewport: { width: 1366, height: 900 }, acceptDownloads: true }), err = []; pg.on('pageerror', e => err.push(e.message));
  const ok = (n, v, x = '') => { console.log(v ? 'ok ' : 'MAL', n, x); if (!v) process.exitCode = 1; }, status = () => pg.textContent('#d-cuerpo .estado p'), shot = n => pg.screenshot({ path: path.join(dir, n + '.png') });
  await pg.goto(`http://127.0.0.1:${port}/`); await pg.waitForFunction(() => window.__studio?.project && document.body.dataset.modo);
  if (await pg.locator('#inicio[open]').count()) await pg.click('#ini-cerrar'); await pg.click('#modo-casa'); await pg.click('#pestanas [data-p=construir]'); await pg.click('#g-estilos [data-id=Medieval]'); await pg.selectOption('#g-tam', 'Pequeña'); await pg.selectOption('#g-plantas', '1'); await pg.fill('#g-semilla', '7'); await pg.click('text=Usar semilla');
  await pg.click('#exportar'); await pg.waitForSelector('#con-blender .juego', { timeout: 90000 }); const found = await pg.locator('#b-biselar, #j-biselar').count(); ok('Blender encontrado', found, (await pg.textContent('#con-blender p'))); if (!found) { await shot('sin-blender'); await b.close(); return; }
  await pg.locator('#con-blender').scrollIntoViewIfNeeded(); await shot('panel');
  const get = async (label, name, max) => { const t = Date.now(), [d] = await Promise.all([pg.waitForEvent('download', { timeout: max }), pg.click(`#con-blender button:has-text("${label}")`)]); await d.saveAs(path.join(dir, name)); await pg.waitForFunction(() => /^Guardado/.test(document.querySelector('#d-cuerpo .estado p').textContent)); ok(name, true, `${((Date.now() - t) / 1000).toFixed(0)} s · ${await status()}`); };
  await get('La casa con niveles', 'unity.zip', 150000);
  await pg.click('#con-blender button:has-text("La casa con niveles")'); await pg.waitForFunction(() => /Blender/.test(document.querySelector('#d-cuerpo .estado p').textContent), null, { timeout: 60000 }); await shot('progreso'); await pg.click('text=Cancelar'); await pg.waitForFunction(() => /Cancelado/.test(document.querySelector('#d-cuerpo .estado p').textContent)); ok('cancelar', true); await pg.waitForTimeout(1500);
  await pg.click('#con-blender button:has-text("La casa en Blender")'); await pg.waitForFunction(() => /Abriendo Blender|No se pudo/.test(document.querySelector('#d-cuerpo .estado p').textContent), null, { timeout: 90000 }); ok('abrir en Blender', /Abriendo/.test(await status()), await status());
  await pg.keyboard.press('Escape'); await pg.evaluate(() => { const s = window.__studio, r = s.project.rooms.find(r => r.items.some(i => i.type === 'mesalarga')); return r.name; });
  await pg.evaluate(() => { const s = window.__studio; s.select(s.project.yard.find(i => i.type === 'pozo' || i.type === 'barril' || i.type === 'carro').id); }); await pg.click('#exportar'); await pg.waitForSelector('#j-hornear'); await pg.selectOption('#j-motor', 'Unreal Engine'); await pg.check('#j-hornear'); await get('igual de completo', 'objeto.zip', 120000);
  ok('sin errores', !err.length, err.slice(0, 3).join(' | ')); await b.close();
})().catch(e => { console.log('FALLO', e.message.slice(0, 600)); process.exit(1); });

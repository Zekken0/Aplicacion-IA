// Prueba de extremo a extremo en la aplicación real. Necesita Playwright y pantalla (en Linux: xvfb-run -a).
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url), { _electron } = require('playwright');
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), out = process.env.SHOTS ?? fs.mkdtempSync(path.join(os.tmpdir(), 'estudio-'));
const app = await _electron.launch({ executablePath: process.env.APP_BIN ?? require('electron'), args: [...(process.env.APP_BIN ? [] : [root]), ...(process.platform === 'linux' ? ['--no-sandbox'] : [])] });
const w = await app.firstWindow(), errors = []; w.on('pageerror', (e) => errors.push(e.message)); w.on('console', (m) => m.type() === 'error' && errors.push(m.text())); w.on('dialog', (d) => d.accept());
w.setDefaultTimeout(12000); await w.waitForSelector('#compass button');
const shot = (n) => w.screenshot({ path: path.join(out, n + '.png') }), click = (n) => w.getByRole('button', { name: n, exact: true }).click();
const saveTo = (f) => app.evaluate(({ dialog }, p) => { dialog.showSaveDialog = async () => ({ canceled: false, filePath: p }); }, f);
const at = async (x, y) => w.evaluate(([x, y]) => { const c = document.querySelector('#view'), r = c.getBoundingClientRect(), [s, vx, vy] = c.dataset.view.split(',').map(Number); return [r.left + vx + x * s, r.top + vy + y * s]; }, [x, y]);
const stroke = async (...pts) => { const [a, ...r] = pts; await w.mouse.move(...await at(...a)); await w.mouse.down(); for (const p of r) await w.mouse.move(...await at(...p), { steps: 6 }); await w.mouse.up(); };

await click('Caballero'); await click('Cómic'); await click('Guerrero'); await w.getByRole('combobox', { name: 'Cuerpo' }).selectOption('heroico'); await click('Contorno'); await w.waitForTimeout(2500); await shot('1-base');
await click('Dibujar encima');
await stroke([240, 330], [272, 350]); await stroke([240, 350], [272, 330]);
await w.getByText('dibujado').first().waitFor(); await shot('2-dibujo');
await click('Llevar a las demás direcciones'); assert.ok(await w.locator('#compass i:visible').count() >= 3, 'el dibujo llega a otras direcciones');
await click('Deshacer'); assert.equal(await w.locator('#compass i:visible').count(), 1); await click('Rehacer');
// Boceto: figura sobre fondo blanco, repartida en piezas
const png = await w.evaluate(() => { const c = document.createElement('canvas'); c.width = 200; c.height = 420; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 200, 420); g.fillStyle = '#7a4fb0'; g.beginPath(); g.arc(100, 60, 42, 0, 7); g.fill(); g.fillRect(55, 105, 90, 120); g.fillRect(30, 110, 22, 120); g.fillRect(148, 110, 22, 120); g.fillRect(62, 228, 34, 180); g.fillRect(104, 228, 34, 180); return c.toDataURL().split(',')[1]; });
await click('Espalda'); await click('Añadir boceto para calcar'); await w.locator('#filepick').setInputFiles({ name: 'boceto.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
await click('Repartir en piezas'); assert.ok(await w.getByText('dibujado').count() >= 9, 'el boceto se reparte entre las partes del cuerpo'); await shot('3-boceto'); await click('Deshacer');
// PSD con nombres
const psd = await w.evaluate(() => { const mk = (x, y, cw, ch, col, name) => { const c = document.createElement('canvas'); c.width = cw; c.height = ch; const g = c.getContext('2d'); g.fillStyle = col; g.fillRect(0, 0, cw, ch); return { name, canvas: c, left: x, top: y }; }; const b = new Uint8Array(window.agPsd.writePsd({ width: 200, height: 400, children: [mk(60, 100, 80, 120, '#284', 'Torso'), mk(60, 0, 80, 95, '#eb9', 'Cabeza'), mk(30, 100, 25, 110, '#284', 'Brazo'), mk(65, 220, 30, 180, '#246', 'Pierna derecha')] })); return [...b]; });
await click('Importar piezas (PNG o PSD)'); await w.locator('#filepick').setInputFiles({ name: 'p.psd', mimeType: 'image/vnd.adobe.photoshop', buffer: Buffer.from(psd) }); await w.getByText('4 capas importadas; 4 reconocidas').waitFor(); await click('Deshacer');
await click('Frente'); await click('Revisar articulaciones'); await stroke([256, 200], [262, 206]); await shot('4-articulaciones'); await click('Deshacer');
await w.locator('[data-step=anim]').click(); await click('Añadir todos'); await w.waitForTimeout(400); await w.locator('.list').getByRole('button', { name: 'Caminar' }).click(); await click('Frente derecha'); await w.waitForTimeout(250); await click('Pausa'); await shot('5-animar');
const keys = await w.locator('.key').count(); await w.locator('.tl-row').getByRole('button', { name: 'Cabeza', exact: true }).click(); await w.getByRole('slider', { name: 'Abrir' }).fill('20'); assert.ok(await w.locator('.key').count() >= keys);
await w.locator('.steps, #steps').getByRole('button', { name: 'Exportar' }).click(); await w.waitForTimeout(300); await shot('6-exportar');
const sheet = path.join(out, 'heroe.png'); await saveTo(sheet); await w.click('#exp-sheet'); await w.getByText('Guardado: 10 hojas').waitFor({ timeout: 40000 });
const json = JSON.parse(fs.readFileSync(path.join(out, 'heroe_Caminar.json'))), png2 = fs.readFileSync(path.join(out, 'heroe_Caminar.png'));
assert.equal(json.meta.image, 'heroe_Caminar.png'); assert.equal(json.meta.frameTags.length, 8); assert.equal(png2.readUInt32BE(16), json.meta.size.w); assert.equal(png2.readUInt32BE(20), json.meta.size.h);
await saveTo(path.join(out, 'heroe.gif')); await w.click('#exp-gif'); await w.getByText('Guardado: heroe.gif').waitFor(); assert.equal(fs.readFileSync(path.join(out, 'heroe.gif')).subarray(0, 6).toString(), 'GIF89a');
const proj = path.join(out, 'heroe.personaje'); await saveTo(proj); await click('Guardar'); await w.getByText('Guardado: heroe.personaje').waitFor();
await w.locator('#name').fill('Otro'); await w.locator('#name').press('Tab');
await app.evaluate(({ dialog }, p) => { dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [p] }); }, proj); await click('Abrir'); await w.waitForFunction(() => document.querySelector('#name').value === 'Mi personaje');
assert.ok(await w.locator('#compass i:visible').count() >= 3, 'el dibujo se conserva al reabrir');
const bad = path.join(out, 'malo.personaje'); fs.writeFileSync(bad, '{"a":1}'); await app.evaluate(({ dialog }, p) => { dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [p] }); }, bad); await click('Abrir'); await w.getByText('no es un proyecto válido').waitFor(); assert.equal(await w.locator('#name').inputValue(), 'Mi personaje');
// Sección de monstruos: proyecto propio y esqueleto distinto
await click('Monstruos'); assert.equal(await w.locator('#name').inputValue(), 'Mi monstruo'); await w.waitForTimeout(2500); await click('Dragón'); await shot('7-monstruos');
await w.locator('[data-step=anim]').click(); await click('Añadir todos'); await w.waitForTimeout(300); assert.ok(await w.locator('.tl-row').getByText('Ala derecha').count()); await shot('8-dragon');
await w.locator('[data-step=base]').click(); for (const m of ['Araña', 'Serpiente', 'Slime', 'Murciélago', 'Orco', 'Lobo']) await click(m);
await w.locator('[data-step=export]').click(); await saveTo(path.join(out, 'lobo.png')); await w.getByLabel('Alto en píxeles').selectOption('48'); await w.getByRole('combobox', { name: 'Movimientos' }).selectOption('juntos'); await w.click('#exp-sheet'); await w.getByText('Guardado: lobo.png').waitFor({ timeout: 60000 });
assert.ok(JSON.parse(fs.readFileSync(path.join(out, 'lobo.json'))).meta.frameTags.length >= 40);
await saveTo(path.join(out, 'lobo.personaje')); await click('Guardar'); await w.getByText('Guardado: lobo.personaje').waitFor();
await click('Personajes'); assert.equal(await w.locator('#name').inputValue(), 'Mi personaje'); assert.ok(await w.locator('#compass i:visible').count() >= 3, 'cada sección conserva su trabajo');
await app.evaluate(({ dialog }, p) => { dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [p] }); }, path.join(out, 'lobo.personaje')); await click('Abrir'); await w.waitForFunction(() => document.querySelector('#name').value === 'Mi monstruo');
assert.deepEqual(errors.filter((e) => !e.includes('proyecto válido')), []);
await app.close(); console.log('Prueba completa correcta. Resultados en', out);

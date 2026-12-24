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

await click('Caballero'); await click('Cómic'); await click('Guerrero'); await w.getByRole('combobox', { name: 'Cuerpo' }).selectOption('heroico'); await click('Contorno'); await w.waitForTimeout(6000); await shot('1-base'); await click('Sencillo');
await click('Dibujar encima');
await stroke([240, 330], [272, 350]); await stroke([240, 350], [272, 330]);
await w.getByText('dibujado').first().waitFor(); await shot('2-dibujo');
// Herramientas: cada una debe cambiar el dibujo donde corresponde
const pixel = async (x, y) => { const [px, py] = await at(x, y); return w.evaluate(([px, py]) => { const c = document.querySelector('#view'), r = c.getBoundingClientRect(); return [...c.getContext('2d').getImageData((px - r.left) * devicePixelRatio, (py - r.top) * devicePixelRatio, 1, 1).data].slice(0, 3); }, [px, py]); };
const color = (c) => w.locator('#left input[type=color]').evaluate((e, c) => { e.value = c; e.dispatchEvent(new Event('input')); e.dispatchEvent(new Event('change')); }, c);
const undoAll = async (n) => { for (let i = 0; i < n; i++) await click('Deshacer'); };
await color('#00ff00'); await click('Rectángulo'); await stroke([244, 330], [268, 350]); await w.mouse.move(5, 5); assert.deepEqual(await pixel(256, 340), [0, 255, 0], 'rectángulo relleno');
await click('Mover'); await stroke([256, 340], [256, 360]); await w.mouse.move(5, 5); assert.notDeepEqual(await pixel(256, 333), [0, 255, 0], 'mover desplaza el dibujo'); await undoAll(2);
await click('Pincel'); for (const b of ['lapiz', 'aerografo', 'pixel', 'redondo']) { await w.getByRole('combobox', { name: 'Punta' }).selectOption(b); await stroke([240, 335], [270, 345], [250, 355]); } await undoAll(4);
await w.getByLabel('Simetría izquierda-derecha').check(); const arm = await w.evaluate(() => document.querySelectorAll('#right .list small').length); await w.getByLabel('Grosor').fill('12'); await stroke([206, 325], [206, 332]); await w.mouse.move(5, 5);
assert.deepEqual(await pixel(206, 328), [0, 255, 0]); assert.deepEqual(await pixel(306, 328), [0, 255, 0], 'la simetría pinta el otro lado'); assert.equal(await w.locator('#right .list small').count(), arm + 2, 'y lo guarda en la pieza contraria'); await shot('2b-simetria'); await undoAll(1); await w.getByLabel('Simetría izquierda-derecha').uncheck();
await w.locator('#right .list').getByRole('button', { name: 'Cabeza', exact: true }).click(); await click('Borrador'); await w.getByLabel('Elegir pieza al tocar').check(); await stroke([256, 272], [262, 272]); await w.locator('#toast').getByRole('button', { name: 'Editar la base' }).click(); const skin = await pixel(256, 272); await stroke([250, 272], [262, 272]); await w.mouse.move(5, 5); assert.notDeepEqual(await pixel(256, 272), skin, 'borra la base convertida'); await undoAll(2);
await click('Pincel'); await color('#c8453b');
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
// Filtros: la vista previa cambia y el archivo pixelado sale en bloques exactos
await click('Nítido'); await w.waitForTimeout(150); await shot('6b-nitido'); await click('Pixelado'); await w.getByRole('combobox', { name: 'Paleta' }).selectOption('consola'); await w.getByLabel('Contorno').fill('1'); await w.waitForTimeout(200); await shot('6c-pixel');
await w.getByRole('combobox', { name: 'Movimientos' }).selectOption('uno'); await saveTo(path.join(out, 'px.png')); await w.click('#exp-sheet'); await w.getByText('Guardado: px.png').waitFor();
const blocks = await w.evaluate(async (b64) => { const i = new Image(); i.src = 'data:image/png;base64,' + b64; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d'); g.drawImage(i, 0, 0); const d = new Uint32Array(g.getImageData(0, 0, c.width, c.height).data.buffer), set = new Set(d); let bad = 0; for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[y * c.width + x] !== d[(y - y % 3) * c.width + x - x % 3]) bad++; return { bad, colors: set.size, w: c.width % 3 }; }, fs.readFileSync(path.join(out, 'px.png')).toString('base64'));
assert.deepEqual(blocks, { bad: 0, colors: 6, w: 0 }, 'bloques de 3 × 3; 4 verdes, contorno y transparente');
const proj = path.join(out, 'heroe.personaje'); await saveTo(proj); await click('Guardar'); await w.getByText('Guardado: heroe.personaje').waitFor();
await w.locator('#name').fill('Otro'); await w.locator('#name').press('Tab');
await app.evaluate(({ dialog }, p) => { dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [p] }); }, proj); await click('Abrir'); await w.waitForFunction(() => document.querySelector('#name').value === 'Mi personaje');
assert.ok(await w.locator('#compass i:visible').count() >= 3, 'el dibujo se conserva al reabrir'); await w.locator('[data-step=export]').click(); assert.equal(await w.getByRole('button', { name: 'Pixelado' }).getAttribute('aria-pressed'), 'true', 'los filtros se guardan con el proyecto');
// Un proyecto anterior a la 0.5 no guarda el acabado: debe abrirse con el sencillo, no cambiar de aspecto
const old = JSON.parse(fs.readFileSync(proj)); delete old.base.detail; delete old.base.hide; const oldFile = path.join(out, 'antiguo.personaje'); fs.writeFileSync(oldFile, JSON.stringify(old)); await app.evaluate(({ dialog }, p) => { dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [p] }); }, oldFile);
await click('Abrir'); await w.waitForTimeout(500); await w.locator('[data-step=base]').click(); assert.equal(await w.getByRole('button', { name: 'Sencillo', exact: true }).getAttribute('aria-pressed'), 'true', 'el proyecto antiguo conserva su acabado'); await w.locator('[data-step=export]').click();
const bad = path.join(out, 'malo.personaje'); fs.writeFileSync(bad, '{"a":1}'); await app.evaluate(({ dialog }, p) => { dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [p] }); }, bad); await click('Abrir'); await w.getByText('no es un proyecto válido').waitFor(); assert.equal(await w.locator('#name').inputValue(), 'Mi personaje');
// Sección de monstruos: proyecto propio y esqueleto distinto
await click('Monstruos'); assert.equal(await w.locator('#name').inputValue(), 'Mi monstruo'); await click('Dragón'); await w.waitForTimeout(8000); await shot('7-monstruos');
await w.locator('[data-step=anim]').click(); await click('Añadir todos'); await w.waitForTimeout(300); assert.ok(await w.locator('.tl-row').getByText('Ala derecha').count()); await shot('8-dragon');
await w.locator('[data-step=base]').click(); for (const m of ['Araña', 'Serpiente', 'Limo devorador', 'Murciélago vampiro', 'Hidra', 'Escorpión', 'Orco', 'Lobo huargo']) await click(m);
await w.locator('[data-step=export]').click(); await saveTo(path.join(out, 'lobo.png')); await w.getByLabel('Alto en píxeles').selectOption('48'); await w.getByRole('combobox', { name: 'Movimientos' }).selectOption('juntos'); await w.click('#exp-sheet'); await w.getByText('Guardado: lobo.png').waitFor({ timeout: 60000 });
assert.ok(JSON.parse(fs.readFileSync(path.join(out, 'lobo.json'))).meta.frameTags.length >= 40);
await saveTo(path.join(out, 'lobo.personaje')); await click('Guardar'); await w.getByText('Guardado: lobo.personaje').waitFor();
await click('Personajes'); assert.equal(await w.locator('#name').inputValue(), 'Mi personaje'); assert.ok(await w.locator('#compass i:visible').count() >= 3, 'cada sección conserva su trabajo');
await app.evaluate(({ dialog }, p) => { dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [p] }); }, path.join(out, 'lobo.personaje')); await click('Abrir'); await w.waitForFunction(() => document.querySelector('#name').value === 'Mi monstruo');
// Crear desde una imagen, con la red sustituida: no se llama a Google
const reply = { hay_personaje: true, kind: 'personaje', species: 'ninguna', body: 'atletica', outfit: 'vestido', hair: 'mono', skin: '#8d5a3b', hairColor: '#2b2326', top: '#7a3fa0', bottom: '#33335c', boots: '#3a2433', accent: '#e0b040', eyes: '#2f6a4a', headgear: 'nada', back: 'capa', item: 'baston', offhand: 'nada', headK: 110, bulk: 95, legK: 100, vista: 'frente', caja: [0, 0, 1000, 1000], faltan: ['gafas redondas'] };
await app.evaluate(({ net }, reply) => { globalThis.sent = []; globalThis.next = []; net.fetch = async (url, o) => { globalThis.sent.push({ url, key: o.headers['x-goog-api-key'], body: JSON.parse(o.body) }); const s = globalThis.next.shift() ?? 200; if (s === 'espera') return new Promise((_, no) => o.signal.addEventListener('abort', () => no(new Error('abort')))); return new Response(JSON.stringify(s === 200 ? { status: 'completed', steps: [{ type: 'thought' }, { type: 'model_output', content: [{ type: 'text', text: JSON.stringify(reply) }] }] } : [{ error: { message: 'API key not valid. Please pass a valid API key.' } }]), { status: s }); }; }, reply);
const nextIs = (...l) => app.evaluate((_e, l) => { globalThis.next = l; }, l), sent = () => app.evaluate(() => globalThis.sent), dlg = w.locator('#ai'), press = (n) => dlg.getByRole('button', { name: n, exact: true }).click();
await w.locator('[data-step=base]').click(); await click('Crear desde una imagen (IA)'); await shot('9a-clave'); await w.locator('#ai-key').fill('clave-de-prueba'); await press('Guardar clave');
const [fc] = await Promise.all([w.waitForEvent('filechooser'), press('Elegir imagen')]); await fc.setFiles(path.join(out, '1-base.png'));
await nextIs(400); await press('Crear personaje'); await dlg.getByText('no reconoce la clave').waitFor(); assert.equal((await sent()).length, 1, 'una clave mala no se reintenta');
await nextIs('espera'); await press('Crear personaje'); await dlg.getByText('está mirando').waitFor(); await press('Cancelar'); assert.equal(await dlg.isVisible(), false);
await click('Crear desde una imagen (IA)'); const [fc2] = await Promise.all([w.waitForEvent('filechooser'), press('Elegir imagen')]); await fc2.setFiles(path.join(out, '1-base.png'));
await nextIs(503, 200); await press('Crear personaje'); await dlg.getByText('gafas redondas').waitFor(); await shot('9b-propuesta');
const calls = (await sent()).slice(-2); assert.deepEqual(calls.map((c) => c.body.model), ['gemini-helium', 'gemini-3.5-flash-lite']); assert.equal(calls[0].body.store, false); assert.equal(calls[0].key, 'clave-de-prueba'); assert.ok(calls[0].body.input[1].data.startsWith('/9j/'), 'se envía un JPEG');
await press('Usar este personaje'); assert.equal(await w.locator('#name').inputValue(), 'Mi personaje', 'pasa a la sección que toca'); assert.equal(await w.getByRole('combobox', { name: 'Ropa' }).inputValue(), 'vestido'); await shot('9c-creado');
await w.locator('[data-step=dibujo]').click(); assert.ok(await w.getByLabel('Mostrar boceto').isChecked()); await click('Deshacer'); await w.locator('[data-step=base]').click(); assert.notEqual(await w.getByRole('combobox', { name: 'Ropa' }).inputValue(), 'vestido', 'se puede deshacer');
assert.deepEqual(errors.filter((e) => !e.includes('proyecto válido')), []);
await app.close(); console.log('Prueba completa correcta. Resultados en', out);

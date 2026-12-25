// Tras «npm run dist»: comprueba que el programa empaquetado lleva todo lo que necesita.
import { createRequire } from 'node:module';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
const asar = createRequire(createRequire(import.meta.url).resolve('electron-builder/package.json'))('@electron/asar');

const archivo = 'dist/win-unpacked/resources/app.asar';
if (!existsSync(archivo)) throw new Error('No existe ' + archivo);
const dentro = new Set(asar.listPackage(archivo).map((f) => f.split(path.sep).join('/')));
const paquetes = JSON.parse(readFileSync('paquetes/indice.json', 'utf8'));
const hacen = ['main/main.js', 'main/suno.js', 'main/preload.cjs', 'ui/index.html', 'sintesis/generos.js', 'paquetes/indice.json',
  ...paquetes.flatMap((p) => p.sonidos.map((s) => `paquetes/${p.id}/${s.archivo}`))];
const faltan = hacen.filter((f) => !dentro.has('/' + f));
if (faltan.length) throw new Error(`Faltan ${faltan.length} archivos en el instalador, por ejemplo ${faltan[0]}`);
console.log(`Correcto: ${hacen.length} archivos comprobados`);

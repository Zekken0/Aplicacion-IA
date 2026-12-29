// Huellas de las escenas de Godot que crearon versiones anteriores. Con ellas el programa sabe si una escena sigue tal
// como salio (y se puede poner al dia) o si la has cambiado tu (y no se toca).
//     node huellas.js <carpeta con exportar.js, catalogo.json, voces.json y conducta.json de esa version>
const fs = require('fs'), path = require('path'), crypto = require('crypto'), Modulo = require('module');
const huella = t => crypto.createHash('sha1').update(t).digest('hex').slice(0, 10), F = path.join(__dirname, 'huellas.json');
module.exports = { huella };
if (require.main === module) {
  const d = path.resolve(process.argv[2]), lee = f => { try { return JSON.parse(fs.readFileSync(path.join(d, f), 'utf8')); } catch { return null; } }, r = path.join(__dirname, 'exportar.js'), m = new Modulo(r, module);
  m.filename = r; m.paths = module.paths; m._compile(fs.readFileSync(path.join(d, 'exportar.js'), 'utf8') + "\nmodule.exports.t = { escena, escenaLejos: typeof escenaLejos === 'undefined' ? null : escenaLejos, vozDe: typeof vozDe === 'undefined' ? null : vozDe };", r);
  const { escena, escenaLejos, vozDe } = m.exports.t, V = lee('voces.json'), Q = lee('conducta.json'), H = new Set(fs.existsSync(F) ? JSON.parse(fs.readFileSync(F, 'utf8')) : []), n = H.size;
  for (const x of lee('catalogo.json')) for (const id of [x.id, x.id + '_anime']) {
    if (!vozDe) H.add(huella(escena(id, 'aureus_fauna', x.clips.at(-1))));
    if (!vozDe && escenaLejos) H.add(huella(escenaLejos(id, 'aureus_fauna', x)));
    if (vozDe) for (const v of [null, vozDe(V, x.id, false), vozDe(V, x.id, true)]) for (const q of [null, Q?.[x.id]]) { H.add(huella(escena(id, 'aureus_fauna', x, v, q))); H.add(huella(escenaLejos(id, 'aureus_fauna', x, v, q))); }
  }
  fs.writeFileSync(F, JSON.stringify([...H].sort())); console.log(`${H.size - n} huellas nuevas, ${H.size} en total`);
}

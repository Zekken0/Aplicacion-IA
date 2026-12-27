// Reglas para reconocer proyectos de cada motor y traducir rutas de prefabs.
const { existsSync, readdirSync } = require('node:fs');
const path = require('node:path');

const insideDir = (dir, p) => { const r = path.relative(dir, p); return r === '' || (!r.startsWith('..') && !path.isAbsolute(r)); };
const isRoot = {
  godot: (d) => existsSync(path.join(d, 'project.godot')),
  unity: (d) => existsSync(path.join(d, 'Assets')) && existsSync(path.join(d, 'ProjectSettings')),
  unreal: (d) => { try { return readdirSync(d).some((f) => f.endsWith('.uproject')); } catch { return false; } },
};
function findRoot(engine, dir) {
  for (let d = path.resolve(dir); ; d = path.dirname(d)) { if (isRoot[engine](d)) return d; if (d === path.dirname(d)) return null; }
}
const posix = (p) => p.split(path.sep).join('/');

// Archivo de prefab -> referencia que entiende el motor.
function refFor(file) {
  const ext = path.extname(file).toLowerCase(), dir = path.dirname(file);
  if (['.prefab', '.fbx', '.obj'].includes(ext)) { const r = findRoot('unity', dir), rel = r && posix(path.relative(r, file)); if (rel?.startsWith('Assets/')) return { unity: rel }; }
  if (['.tscn', '.scn', '.glb', '.gltf', '.fbx'].includes(ext)) { const r = findRoot('godot', dir); if (r) return { godot: 'res://' + posix(path.relative(r, file)) }; }
  if (ext === '.uasset') { const r = findRoot('unreal', dir), rel = r && posix(path.relative(path.join(r, 'Content'), file)); if (rel && !rel.startsWith('..')) return { unreal: '/Game/' + rel.slice(0, -7) }; }
  return {};
}
// Referencia -> archivo en disco, para comprobar que existe.
function refPath(engine, root, ref) {
  if (engine === 'godot' && ref.startsWith('res://')) return path.join(root, ref.slice(6));
  if (engine === 'unity' && ref.startsWith('Assets/')) return path.join(root, ref);
  if (engine === 'unreal' && ref.startsWith('/Game/')) return path.join(root, 'Content', ref.slice(6) + '.uasset');
  return null;
}
// Windows no distingue mayúsculas, pero Godot sí: se usa el nombre tal como está en el disco.
function realName(dir, name) { try { const l = readdirSync(dir); return l.includes(name) ? name : l.find((f) => f.toLowerCase() === name.toLowerCase()) || name; } catch { return name; } }
function projectInfo(engine, dir, slug) {
  if (engine === 'glb') return { dir, root: null, found: true };
  const root = findRoot(engine, dir);
  if (engine === 'godot') { const r = root || dir, folder = realName(r, 'mapas'), map = realName(path.join(r, folder), slug); return { dir: path.join(r, folder, map), root: r, found: !!root, base: `res://${folder}/${map}` }; }
  if (engine === 'unity') return { dir: root ? path.join(root, 'Assets', 'TerraForja', slug) : path.join(dir, 'TerraForja', slug), root, found: !!root };
  return { dir: path.join(root || dir, 'TerraForja', slug), root, found: !!root };
}
module.exports = { insideDir, findRoot, refFor, refPath, projectInfo };

// Deja el mapa de Godot completo dentro de su carpeta y con rutas relativas: se puede copiar a otro
// proyecto, renombrar o mover sin que Godot diga que faltan dependencias.
const text = (b) => (typeof b === 'string' ? b : new TextDecoder().decode(b));
const dirOf = (f) => f.split('/').slice(0, -1);
export function relative(from, to) { const a = dirOf(from), b = to.split('/'); let i = 0; while (i < a.length && i < b.length - 1 && a[i] === b[i]) i++; return [...a.slice(i).map(() => '..'), ...b.slice(i)].join('/'); }

export function makePortable(files, base) {
  const out = new Map(), names = new Set([...files.keys()].map((f) => f.replace(/^raiz:/, ''))), root = `${base}/`;
  // Ruta dentro del mapa, o null si es algo del proyecto del usuario, que se deja como está.
  const inside = (p) => (p.startsWith(root) && names.has(p.slice(root.length)) ? p.slice(root.length) : p.startsWith('res://') && names.has(p.slice(6)) ? p.slice(6) : null);
  for (const [key, bytes] of files) {
    const f = key.replace(/^raiz:/, '');
    // Los identificadores (uid) son únicos por archivo: al haber una copia por mapa, los pone Godot.
    if (f.endsWith('.uid')) continue;
    if (f.endsWith('.import')) { out.set(f, text(bytes).replace(/^(uid|path[\w.]*)=.*\n/gm, '').replace(/^\[deps\][\s\S]*?(?=^\[params\]|(?![\s\S]))/m, '')); continue; }
    if (!/\.(tscn|tres|gd|gdshader|gdshaderinc)$/.test(f)) { out.set(f, bytes); continue; }
    let s = text(bytes);
    if (/\.(tscn|tres)$/.test(f)) s = s.replace(/^\[(?:ext_resource|gd_scene|gd_resource)[^\n]*/gm, (l) => l.replace(/ uid="uid:\/\/[^"]*"/, ''));
    // Dos mapas no pueden registrar la misma clase con el mismo nombre.
    if (f.endsWith('.gd')) s = s.replace(/^class_name .*\n/m, '');
    out.set(f, s.replace(/res:\/\/[^"'\s]+/g, (p) => { const q = inside(p); return q ? relative(f, q) : p; }));
  }
  return out;
}

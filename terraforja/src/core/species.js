// Vegetación por ambiente, siempre del Generador de árboles (y tus piedras).
const R = 'cat:propio_rocas';
export const SETS = {
  bosque: { name: 'Bosque', realista: ['gen:modelo:7', 'gen:modelo:10', 'gen:modelo:9', 'gen:cesped:34'], estilizado: ['gen:modelo:3', 'gen:modelo:1', 'gen:modelo:2', 'gen:cesped:33'] },
  pinar: { name: 'Pinar', realista: ['gen:modelo:8', R], estilizado: ['gen:modelo:4', R] },
  palmeras: { name: 'Playa', realista: ['gen:modelo:33', 'gen:modelo:34', 'gen:cesped:34'], estilizado: ['gen:modelo:51', 'gen:modelo:53'] },
  oscuro: { name: 'Terror', realista: ['gen:modelo:26', 'gen:modelo:13', 'gen:cesped:65'], estilizado: ['gen:modelo:26', 'gen:modelo:13', 'gen:cesped:65'] },
  flores: { name: 'Flores', realista: ['gen:cesped:18', 'gen:cesped:15', 'gen:cesped:62'], estilizado: ['gen:cesped:16', 'gen:cesped:11', 'gen:cesped:19'] },
  profundo: { name: 'Bosque profundo', realista: ['gen:modelo:56', 'gen:modelo:59', 'gen:modelo:66', 'gen:cesped:126', 'gen:cesped:117'], estilizado: ['gen:modelo:68', 'gen:modelo:69', 'gen:cesped:130', 'gen:cesped:131'] },
  rocas: { name: 'Rocas', realista: ['gen:roca:0', 'gen:roca:3', R], estilizado: ['gen:roca:25', 'gen:roca:26'] },
};
// Modelos de versiones anteriores que ya no están: su equivalente en el generador.
export function replacement(key) {
  if (/palm/.test(key)) return 'gen:modelo:33';
  if (/pine|^pino/.test(key)) return 'gen:modelo:8';
  if (/^tree|^roble/.test(key)) return 'gen:modelo:7';
  if (/bush|cactus/.test(key)) return 'gen:cesped:34';
  if (/flower/.test(key)) return 'gen:cesped:18';
  if (/grass|plant|mushroom|lily|hanging|crop/.test(key)) return 'gen:cesped:62';
  return R;
}

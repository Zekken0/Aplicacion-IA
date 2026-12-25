// Worker: calcula superficies fuera del hilo de la ventana.
import { surface, prepara } from './superficies.js';
let cola = Promise.resolve();
onmessage = ({ data: { n, spec, only } }) => { cola = cola.then(async () => { await prepara(spec.kind); const r = surface(spec, undefined, only); postMessage({ n, ...r }, [r.color, r.normal, r.orm].filter(Boolean).map(a => a.buffer)); }); };

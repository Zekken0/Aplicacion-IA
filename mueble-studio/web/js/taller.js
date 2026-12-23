// Worker: calcula superficies fuera del hilo de la ventana.
import { surface } from './superficies.js';
onmessage = ({ data: { n, spec, only } }) => { const r = surface(spec, undefined, only); postMessage({ n, ...r }, [r.color, r.normal, r.orm].filter(Boolean).map(a => a.buffer)); };

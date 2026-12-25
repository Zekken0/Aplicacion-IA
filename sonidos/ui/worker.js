import { genera } from '../sintesis/index.js';
self.onmessage = ({ data: { n, receta, valores, semilla } }) => {
  try {
    const s = genera(receta, valores, semilla);
    self.postMessage({ n, s }, s.canales.map((c) => c.buffer));
  } catch (e) { self.postMessage({ n, error: e.message }); }
};

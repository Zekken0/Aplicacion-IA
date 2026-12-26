// Dos piezas con una cara en el mismo plano parpadean: la gráfica no sabe cuál pintar encima. Aquí se buscan esos pares
// y se saca un pelo la cara más pequeña. Solo se mueven los vértices que están en ese plano, así que nada se abre.
// Deja en cada sólido `em`: [[nx, ny, nz, d, cuánto]], que aplica mergeSolids (meshes.js).
const CERCA = .0013;
/**
 * caras(s): triángulos del sólido ya colocado, en un Float32Array. paso: cuánto se separa cada capa; sin él, según el tamaño.
 */
export function despega(solidos, caras, paso = 0) {
  if (solidos.length < 2) return; const cubos = new Map(), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  solidos.forEach((s, id) => {
    delete s.em; const P = caras(s); if (!P) return;
    for (let i = 0; i < P.length; i += 9) {
      const ax = P[i], ay = P[i + 1], az = P[i + 2], ux = P[i + 3] - ax, uy = P[i + 4] - ay, uz = P[i + 5] - az, vx = P[i + 6] - ax, vy = P[i + 7] - ay, vz = P[i + 8] - az; let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const l = Math.hypot(x, y, z); if (l < 6e-5) continue; x /= l; y /= l; z /= l;
      if (ax < lo[0]) lo[0] = ax; if (ay < lo[1]) lo[1] = ay; if (az < lo[2]) lo[2] = az; if (ax > hi[0]) hi[0] = ax; if (ay > hi[1]) hi[1] = ay; if (az > hi[2]) hi[2] = az;
      const d = x * ax + y * ay + z * az; if (z < -.99 && Math.abs(d) < .003) continue; // lo que apoya en el suelo no se ve
      const k = ((Math.round(x * 60 + .13) + 64) * 128 + Math.round(y * 60 + .13) + 64) * 128 + Math.round(z * 60 + .13) + 64; let L = cubos.get(k); if (!L) cubos.set(k, L = []);
      const A = Math.abs(x) + 2e-3, B = Math.abs(y) + 1e-3, C = Math.abs(z), e = A >= B && A >= C ? 0 : B >= C ? 1 : 2, // con ventaja fija: a 45 grados todas eligen igual
        f = e === 0 ? 1 : 0, g = e === 2 ? 1 : 2, q = [P[i + f], P[i + g], P[i + 3 + f], P[i + 3 + g], P[i + 6 + f], P[i + 6 + g]];
      L.push({ id, n: [x, y, z], d, a: l / 2, e, q, x0: Math.min(q[0], q[2], q[4]), x1: Math.max(q[0], q[2], q[4]), y0: Math.min(q[1], q[3], q[5]), y1: Math.max(q[1], q[3], q[5]), c: Math.abs([x, y, z][e]) });
    }
  });
  paso ||= Math.min(.004, Math.max(.0006, Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) * .0003)); const hecho = new Set();
  const planos = []; for (const [k, L] of cubos) { L.sort((a, b) => a.d - b.d); for (let i = 0, j = 1; j <= L.length; j++) if (j === L.length || L[j].d - L[j - 1].d > CERCA) { if (j - i > 1) planos.push([k, L.slice(i, j)]); i = j; } } // caras seguidas, plano a plano
  for (const [k, T] of planos) {
    if (T.every(t => t.id === T[0].id)) continue; T.sort((a, b) => a.x0 - b.x0); const V = new Map();
    for (let i = 0; i < T.length; i++) for (let j = i + 1; j < T.length && T[j].x0 < T[i].x1 - 1e-4; j++) {
      const a = T[i], b = T[j]; if (a.id === b.id || a.e !== b.e || a.y0 > b.y1 - 1e-4 || b.y0 > a.y1 - 1e-4 || Math.abs(a.d - b.d) > CERCA || V.get(a.id)?.has(b.id)) continue; if (a.n[0] * b.n[0] + a.n[1] * b.n[1] + a.n[2] * b.n[2] < .99995 || comun(a.q, b.q) / a.c < 5e-5) continue;
      for (const [p, q] of [[a, b], [b, a]]) { V.has(p.id) || V.set(p.id, new Set()); V.get(p.id).add(q.id); }
    }
    if (!V.size) continue; const S = new Map(); for (const t of T) if (V.has(t.id)) { const s = S.get(t.id) || { a: 0, d: t.d, n: t.n }; s.a += t.a; s.d = Math.max(s.d, t.d); S.set(t.id, s); }
    const capa = new Map(), top = Math.max(...[...S.values()].map(s => s.d)); for (const [id, s] of [...S].sort((p, q) => q[1].a - p[1].a || p[0] - q[0])) { let r = 0; while ([...V.get(id)].some(o => capa.get(o) === r)) r++; capa.set(id, r); if (!r) continue; const m = `${id}|${k}|${Math.round(s.d * 500)}`; if (hecho.has(m)) continue; hecho.add(m); (solidos[id].em ||= []).push([...s.n, s.d, top - s.d + r * paso]); }
  }
}
/** Superficie común de dos triángulos en el plano. */
function comun(A, B) {
  const sg = q => (q[2] - q[0]) * (q[5] - q[1]) - (q[3] - q[1]) * (q[4] - q[0]), v = q => sg(q) < 0 ? [[q[0], q[1]], [q[4], q[5]], [q[2], q[3]]] : [[q[0], q[1]], [q[2], q[3]], [q[4], q[5]]], C = v(B); let P = v(A);
  for (let i = 0; i < 3 && P.length; i++) { const [ax, ay] = C[i], [bx, by] = C[(i + 1) % 3], O = []; for (let j = 0; j < P.length; j++) { const p = P[j], q = P[(j + 1) % P.length], x = (bx - ax) * (p[1] - ay) - (by - ay) * (p[0] - ax), y = (bx - ax) * (q[1] - ay) - (by - ay) * (q[0] - ax); if (x >= 0) O.push(p); if (x * y < 0) { const t = x / (x - y); O.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); } } P = O; }
  let s = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; s += p[0] * q[1] - p[1] * q[0]; } return Math.abs(s) / 2;
}
/** Mueve un punto según lo apuntado en su sólido. */
export function empuja(em, p) {
  const x = p[0], y = p[1], z = p[2]; let a = 0, b = 0, c = 0; for (const [i, j, k, d, m] of em) if (Math.abs(i * x + j * y + k * z - d) < CERCA) { const f = m - (a * i + b * j + c * k); if (f > 1e-6) { a += i * f; b += j * f; c += k * f; } } p[0] += a; p[1] += b; p[2] += c;
}

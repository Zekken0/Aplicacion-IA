// Modelos base de objetos modernos. Miden cerca de un metro para verse bien en el visor; el cañón apunta a +X.
export function modernos(THREE, { silueta, cil, torno }) {
  const Q = Math.PI / 2;
  const caja = (x, y, z) => new THREE.BoxGeometry(x, y, z);
  const aro = (r, g, arco = Math.PI * 2) => new THREE.TorusGeometry(r, g, 10, 32, arco);
  return {
    pistola(a, m) {
      const e = [m.largo, m.ancho, m.grosor], P = (g, t, p = [0, 0, 0], r = [0, 0, 0]) => a(g, t, p.map((v, i) => v * e[i]), r, e);
      P(silueta([[-0.5, 0.2], [0.5, 0.2], [0.54, 0.24], [0.54, 0.38], [0.5, 0.41], [-0.47, 0.41], [-0.52, 0.36]], 0.13, 0.014), 'principal');
      P(silueta([[-0.46, 0.08], [0.46, 0.1], [0.48, 0.18], [-0.5, 0.18]], 0.115, 0.012), 'secundario');
      P(silueta([[-0.46, 0.1], [-0.17, 0.1], [-0.23, -0.18], [-0.29, -0.46], [-0.58, -0.44], [-0.53, -0.2]], 0.115, 0.022), 'secundario');
      P(silueta([[-0.27, -0.48], [-0.61, -0.46], [-0.61, -0.52], [-0.27, -0.54]], 0.13, 0.01), 'principal');
      P(aro(0.115, 0.018), 'secundario', [-0.03, -0.005, 0]);
      P(silueta([[-0.06, 0.08], [-0.02, 0.08], [-0.03, -0.03], [-0.07, -0.06]], 0.03, 0.006), 'detalle');
      P(cil(0.045, 0.045, 0.08), 'detalle', [0.55, 0.31, 0], [0, 0, Q]);
      for (let i = 0; i < 6; i++) P(caja(0.014, 0.15, 0.166), 'secundario', [-0.44 + i * 0.035, 0.31, 0]);
      P(caja(0.18, 0.06, 0.168), 'detalle', [0.05, 0.35, 0]);
      P(caja(0.04, 0.045, 0.03), 'detalle', [0.47, 0.44, 0]); P(caja(0.05, 0.05, 0.09), 'detalle', [-0.44, 0.44, 0]);
      for (let i = 0; i < 5; i++) P(caja(0.2, 0.012, 0.168), 'detalle', [-0.37 - i * 0.018, 0.0 - i * 0.085, 0], [0, 0, -0.1]);
    },
    revolver(a, m) {
      const e = [m.largo, m.ancho, m.grosor], P = (g, t, p = [0, 0, 0], r = [0, 0, 0]) => a(g, t, p.map((v, i) => v * e[i]), r, e);
      P(cil(0.055, 0.055, 0.72), 'principal', [0.4, 0.31, 0], [0, 0, Q]);
      P(silueta([[0.05, 0.13], [0.72, 0.2], [0.76, 0.25], [0.76, 0.4], [0.05, 0.4]], 0.05, 0.012), 'principal');
      P(silueta([[-0.34, 0.12], [0.08, 0.1], [0.08, 0.17], [-0.24, 0.17], [-0.24, 0.4], [0.08, 0.4], [0.08, 0.45], [-0.32, 0.44], [-0.4, 0.3]], 0.1, 0.012), 'principal');
      P(cil(0.135, 0.135, 0.29, 24), 'detalle', [-0.09, 0.28, 0], [0, 0, Q]);
      for (let i = 0; i < 6; i++) { const g = (i / 6) * Math.PI * 2; P(cil(0.028, 0.028, 0.3, 10), 'secundario', [-0.09, 0.28 + Math.cos(g) * 0.135, Math.sin(g) * 0.135], [0, 0, Q]); }
      P(silueta([[-0.4, 0.26], [-0.22, 0.12], [-0.3, -0.08], [-0.38, -0.36], [-0.6, -0.36], [-0.56, -0.1], [-0.5, 0.1]], 0.1, 0.035), 'secundario');
      P(aro(0.1, 0.017), 'principal', [-0.1, 0.03, 0]);
      P(silueta([[-0.13, 0.1], [-0.09, 0.1], [-0.1, 0.0], [-0.14, -0.03]], 0.03, 0.006), 'detalle');
      P(silueta([[-0.42, 0.34], [-0.36, 0.42], [-0.44, 0.54], [-0.52, 0.52], [-0.44, 0.44]], 0.035, 0.008), 'detalle');
      P(silueta([[0.66, 0.4], [0.75, 0.4], [0.75, 0.47]], 0.02, 0.005), 'detalle');
    },
    escopeta(a, m) {
      const e = [m.largo, m.ancho, m.grosor], P = (g, t, p = [0, 0, 0], r = [0, 0, 0]) => a(g, t, p.map((v, i) => v * e[i]), r, e);
      P(cil(0.045, 0.045, 1.35), 'principal', [0.72, 0.2, 0], [0, 0, Q]); P(cil(0.038, 0.038, 1.15), 'principal', [0.62, 0.095, 0], [0, 0, Q]);
      P(silueta([[-0.42, 0.02], [0.12, 0.02], [0.12, 0.27], [-0.32, 0.27], [-0.46, 0.18]], 0.11, 0.014), 'principal');
      P(silueta([[-0.44, 0.19], [-0.4, 0.02], [-0.6, -0.1], [-1.32, -0.28], [-1.36, 0.1], [-0.78, 0.1], [-0.6, 0.14]], 0.09, 0.026), 'secundario');
      P(silueta([[-1.33, -0.29], [-1.39, -0.29], [-1.42, 0.11], [-1.36, 0.11]], 0.11, 0.012), 'detalle');
      P(cil(0.075, 0.075, 0.42, 24), 'secundario', [0.62, 0.095, 0], [0, 0, Q]);
      for (let i = 0; i < 8; i++) P(cil(0.081, 0.081, 0.016, 24), 'detalle', [0.45 + i * 0.048, 0.095, 0], [0, 0, Q]);
      P(aro(0.09, 0.015), 'principal', [-0.24, -0.05, 0]); P(caja(0.03, 0.1, 0.03), 'detalle', [-0.24, -0.02, 0]);
      P(caja(0.2, 0.07, 0.142), 'detalle', [-0.06, 0.18, 0]); P(new THREE.SphereGeometry(0.018, 12, 8), 'detalle', [1.37, 0.255, 0]);
      P(cil(0.052, 0.052, 0.05), 'detalle', [1.17, 0.095, 0], [0, 0, Q]);
    },
    cuchillo(a, m) {
      const e = [m.largo, m.ancho, m.grosor], P = (g, t, p = [0, 0, 0], r = [0, 0, 0]) => a(g, t, p.map((v, i) => v * e[i]), r, e);
      P(silueta([[-0.05, -0.08], [0.62, -0.08], [0.78, -0.02], [0.92, 0.09], [0.6, 0.09], [0.5, 0.065], [-0.05, 0.065]], 0.012, 0.012), 'principal');
      P(silueta([[0.02, -0.02], [0.52, -0.02], [0.49, 0.015], [0.02, 0.015]], 0.03, 0.003), 'detalle');
      P(silueta([[-0.09, -0.15], [-0.04, -0.15], [-0.04, 0.13], [-0.09, 0.13]], 0.07, 0.01), 'detalle');
      P(silueta([[-0.09, -0.075], [-0.3, -0.06], [-0.5, -0.085], [-0.62, -0.06], [-0.62, 0.06], [-0.5, 0.07], [-0.09, 0.06]], 0.06, 0.022), 'secundario');
      for (let i = 0; i < 6; i++) P(caja(0.014, 0.12, 0.108), 'detalle', [-0.17 - i * 0.062, 0, 0]);
      P(cil(0.065, 0.065, 0.05), 'detalle', [-0.66, 0, 0], [0, 0, Q]);
    },
    municion(a, m) {
      const e = [m.ancho, m.largo, m.grosor], P = (g, t, p = [0, 0, 0], r = [0, 0, 0]) => a(g, t, p.map((v, i) => v * e[i]), r, e);
      for (let i = 0; i < 5; i++) {
        const x = (i - 2) * 0.19;
        P(cil(0.075, 0.075, 0.34), 'detalle', [x, 0, 0]); P(cil(0.082, 0.082, 0.025), 'principal', [x, -0.18, 0]); P(cil(0.066, 0.075, 0.03), 'secundario', [x, 0.18, 0]);
        P(torno([[0.066, 0], [0.062, 0.08], [0.04, 0.16], [0, 0.19]], 20), 'principal', [x, 0.19, 0]);
      }
    },
    frasco(a, m) {
      const e = [m.ancho, m.largo, m.grosor], P = (g, t, p = [0, 0, 0], r = [0, 0, 0]) => a(g, t, p.map((v, i) => v * e[i]), r, e);
      P(torno([[0, -0.5], [0.23, -0.5], [0.26, -0.46], [0.26, 0.12], [0.2, 0.24], [0.11, 0.3], [0.11, 0.36], [0, 0.36]]), 'principal');
      P(torno([[0, 0.34], [0.14, 0.34], [0.14, 0.5], [0.12, 0.52], [0, 0.52]]), 'secundario');
      for (let i = 0; i < 18; i++) { const g = (i / 18) * Math.PI * 2; P(caja(0.012, 0.14, 0.012), 'principal', [Math.cos(g) * 0.142, 0.42, Math.sin(g) * 0.142]); }
      P(new THREE.CylinderGeometry(0.266, 0.266, 0.38, 32, 1, true, -1.1, 2.2), 'detalle', [0, -0.16, 0]);
      P(caja(0.18, 0.06, 0.02), 'secundario', [0, -0.16, 0.265]); P(caja(0.06, 0.18, 0.02), 'secundario', [0, -0.16, 0.265]);
    },
    hierba(a, m) {
      const e = [m.ancho, m.largo, m.grosor], P = (g, t, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]) => a(g, t, p.map((v, i) => v * e[i]), r, e.map((v, i) => v * s[i]));
      const hoja = () => silueta([[0, 0], [0.09, 0.1], [0.11, 0.22], [0.06, 0.36], [0, 0.44], [-0.06, 0.36], [-0.11, 0.22], [-0.09, 0.1]], 0.008, 0.008);
      P(torno([[0, -0.5], [0.2, -0.5], [0.26, -0.2], [0.29, -0.2], [0.29, -0.14], [0, -0.14]]), 'secundario');
      for (let i = 0; i < 3; i++) P(cil(0.012, 0.018, 0.6, 8), 'principal', [(i - 1) * 0.07, 0.1, 0], [0, 0, (1 - i) * 0.16]);
      for (let i = 0; i < 17; i++) { const g = i * 2.399, y = -0.08 + i * 0.032, s = 0.95 - i * 0.022; P(hoja(), i % 4 ? 'principal' : 'detalle', [Math.cos(g) * 0.04, y, Math.sin(g) * 0.04], [0.25, 0, Math.cos(g) * (1.25 - i * 0.05)], [s, s, 1]); }
    },
    arco(a, m) {
      const e = [m.ancho, m.largo, m.grosor], P = (g, t, p = [0, 0, 0], r = [0, 0, 0]) => a(g, t, p.map((v, i) => v * e[i]), r, e);
      const pala = (s) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0.02, 0.1], [0.12, 0.35], [0.06, 0.62], [-0.12, 0.84], [-0.1, 0.94]].map(([x, y]) => new THREE.Vector3(x, y * s, 0))), 24, 0.032, 8);
      for (const s of [1, -1]) { P(pala(s), 'secundario'); P(cil(0.042, 0.042, 0.05), 'detalle', [0.085, 0.24 * s, 0], [0, 0, -0.4 * s]); P(new THREE.SphereGeometry(0.045, 12, 8), 'detalle', [-0.1, 0.94 * s, 0]); }
      P(cil(0.045, 0.045, 0.26), 'principal', [0.02, 0, 0]); P(cil(0.005, 0.005, 1.86, 6), 'detalle', [-0.11, 0, 0]);
    },
    manzana(a, m) {
      const e = [m.ancho, m.largo, m.grosor];
      a(torno([[0, -0.36], [0.12, -0.42], [0.32, -0.32], [0.45, -0.02], [0.42, 0.24], [0.24, 0.38], [0.08, 0.32], [0, 0.26]], 36), 'principal', [0, 0, 0], [0, 0, 0], e);
      a(cil(0.018, 0.026, 0.26, 8), 'secundario', [0.03 * m.ancho, 0.42 * m.largo, 0], [0, 0, -0.25], e);
      a(silueta([[0, 0], [0.12, 0.07], [0.3, 0.06], [0.2, -0.05]], 0.01, 0.01), 'detalle', [0.04 * m.ancho, 0.44 * m.largo, 0], [0.3, 0, 0.35], e);
    },
    seta(a, m) {
      const e = [m.ancho, m.largo, m.grosor];
      a(torno([[0, -0.5], [0.13, -0.5], [0.17, -0.42], [0.11, -0.2], [0.12, 0.08], [0, 0.08]]), 'secundario', [0, 0, 0], [0, 0, 0], e);
      a(torno([[0.1, 0.02], [0.42, -0.04], [0.5, 0.04], [0.42, 0.24], [0.2, 0.42], [0, 0.47]], 36), 'principal', [0, 0, 0], [0, 0, 0], e);
      for (const [x, y, z, q] of [[0.05, 0.42, 0.14, 0.07], [0.26, 0.26, 0.24, 0.075], [-0.25, 0.28, 0.24, 0.065], [-0.05, 0.22, 0.4, 0.07], [0.42, 0.12, 0.12, 0.05], [-0.42, 0.12, 0.1, 0.05]]) a(new THREE.SphereGeometry(q, 14, 10), 'detalle', [x * m.ancho, y * m.largo, z * m.grosor], [0, 0, 0], [m.ancho, m.largo * 0.7, m.grosor * 0.7]);
    },
    gema(a, m) {
      const e = [m.ancho, m.largo, m.grosor], cara = (g) => { const f = g.toNonIndexed(); f.computeVertexNormals(); return f; };
      a(cara(new THREE.CylinderGeometry(0.24, 0.36, 0.22, 6)), 'principal', [0, 0.36 * m.largo, 0], [0, 0, 0], e);
      a(cara(new THREE.CylinderGeometry(0.36, 0.36, 0.34, 6)), 'principal', [0, 0.08 * m.largo, 0], [0, 0, 0], e);
      a(cara(new THREE.CylinderGeometry(0.36, 0.08, 0.42, 6)), 'principal', [0, -0.3 * m.largo, 0], [0, 0, 0], e);
    },
    katana(a, m) {
      const e = [m.ancho, m.largo, m.grosor], P = (g, t, p = [0, 0, 0], r = [0, 0, 0]) => a(g, t, p.map((v, i) => v * e[i]), r, e);
      const filo = []; for (let i = 0; i <= 14; i++) { const t = i / 14; filo.push([-0.045 + 0.12 * t * t, 1.5 * t]); }
      P(silueta([...filo, [0.12, 1.6], ...filo.toReversed().map(([x, y]) => [x + 0.075, y])], 0.014, 0.012), 'principal');
      P(cil(0.13, 0.13, 0.025, 28), 'detalle', [0, -0.02, 0]); P(cil(0.048, 0.044, 0.52, 16), 'secundario', [0, -0.3, 0]);
      for (let i = 0; i < 7; i++) for (const s of [1, -1]) P(new THREE.BoxGeometry(0.05, 0.05, 0.02), 'detalle', [0, -0.09 - i * 0.068, 0.042 * s], [0, 0, Q / 2]);
      P(cil(0.052, 0.05, 0.04, 16), 'detalle', [0, -0.57, 0]);
    },
    shuriken(a, m) {
      const e = [m.ancho, m.largo, m.grosor], p = [];
      for (let i = 0; i < 4; i++) { const g = i * Q; p.push([Math.cos(g) * 0.5, Math.sin(g) * 0.5], [Math.cos(g + 0.5) * 0.17, Math.sin(g + 0.5) * 0.17], [Math.cos(g + 1.07) * 0.17, Math.sin(g + 1.07) * 0.17]); }
      a(silueta(p, 0.03, 0.02), 'principal', [0, 0, 0], [0, 0, 0], e); a(aro(0.075, 0.025), 'detalle', [0, 0, 0.02], [0, 0, 0], e); a(cil(0.06, 0.06, 0.08), 'secundario', [0, 0, 0], [Q, 0, 0], e);
    },
    linterna(a, m) {
      const e = [m.largo, m.ancho, m.grosor], P = (g, t, p = [0, 0, 0], r = [0, 0, 0]) => a(g, t, p.map((v, i) => v * e[i]), r, e);
      P(cil(0.1, 0.1, 0.85, 28), 'secundario', [-0.12, 0, 0], [0, 0, Q]); P(cil(0.2, 0.11, 0.24, 28), 'principal', [0.4, 0, 0], [0, 0, -Q]); P(cil(0.205, 0.205, 0.06, 28), 'principal', [0.54, 0, 0], [0, 0, Q]);
      P(cil(0.17, 0.17, 0.02, 28), 'detalle', [0.572, 0, 0], [0, 0, Q]); P(cil(0.108, 0.108, 0.05, 28), 'principal', [-0.56, 0, 0], [0, 0, Q]); P(caja(0.1, 0.04, 0.06), 'detalle', [0.12, 0.105, 0]);
      for (let i = 0; i < 10; i++) P(cil(0.106, 0.106, 0.014, 28), 'principal', [-0.46 + i * 0.045, 0, 0], [0, 0, Q]);
    },
    calabaza(a, m) {
      const e = [m.ancho, m.largo, m.grosor], P = (g, t, p = [0, 0, 0], r = [0, 0, 0]) => a(g, t, p.map((v, i) => v * e[i]), r, e);
      P(torno([[0, -0.52], [0.2, -0.5], [0.34, -0.34], [0.34, -0.14], [0.2, 0.04], [0.13, 0.12], [0.2, 0.22], [0.2, 0.34], [0.1, 0.46], [0.05, 0.52], [0, 0.52]], 36), 'principal');
      P(cil(0.05, 0.045, 0.1), 'secundario', [0, 0.56, 0]); for (let i = 0; i < 3; i++) P(aro(0.135, 0.018), 'detalle', [0, 0.09 + i * 0.03, 0], [Q, 0, 0]); P(new THREE.TorusGeometry(0.16, 0.016, 8, 24, Math.PI), 'detalle', [0.14, 0.12, 0.05], [0, 0, -2.2]);
    },
    pila(a, m) {
      const e = [m.ancho, m.largo, m.grosor], P = (g, t, p = [0, 0, 0]) => a(g, t, p.map((v, i) => v * e[i]), [0, 0, 0], e);
      for (const x of [-0.18, 0.18]) { P(cil(0.15, 0.15, 0.56, 28), 'secundario', [x, -0.08, 0]); P(cil(0.152, 0.152, 0.2, 28), 'detalle', [x, 0.28, 0]); P(cil(0.055, 0.055, 0.07), 'principal', [x, 0.41, 0]); P(cil(0.15, 0.15, 0.03, 28), 'principal', [x, -0.37, 0]); }
    },
    llave(a, m) {
      const e = [m.ancho, m.largo, m.grosor], P = (g, t, p = [0, 0, 0], r = [0, 0, 0]) => a(g, t, p.map((v, i) => v * e[i]), r, e);
      P(cil(0.035, 0.035, 0.7), 'principal', [0, -0.1, 0]); P(aro(0.17, 0.035), 'principal', [0, 0.4, 0]); P(aro(0.075, 0.02), 'detalle', [0, 0.4, 0]);
      for (const g of [0, 1, 2, 3]) P(cil(0.016, 0.016, 0.1), 'detalle', [Math.cos(g * Q) * 0.12, 0.4 + Math.sin(g * Q) * 0.12, 0], [0, 0, g * Q + Q]);
      P(cil(0.055, 0.055, 0.05), 'detalle', [0, 0.2, 0]);
      P(caja(0.18, 0.05, 0.035), 'principal', [0.1, -0.4, 0]); P(caja(0.13, 0.05, 0.035), 'principal', [0.08, -0.31, 0]); P(caja(0.04, 0.14, 0.035), 'principal', [0.17, -0.37, 0]);
    },
  };
}

// El resto de la casa: electrónica, cocina, baño, clima, luz, decoración, lavadero, trabajo y ocio.
// D(id, nombre, categoría, montaje, [ancho, fondo, alto], partes, construir, opciones)
//   montaje: 'suelo' | 'pared' | 'techo' | 'encima' (sobre un mueble)
//   partes:  [clave, etiqueta, material, color?]; una etiqueta vacía no se puede editar
import { box as B, loft, cyl, leg, rodX, rodY, rodZ, cushion, disc, lathe, basin, fit, poly, prism } from './solids.js';

export const num = (k, label, def, min, max, step = .01, unit = 'cm') => ({ k, label, t: 'num', def, min, max, step, unit });
export const int = (k, label, def, min, max) => ({ k, label, t: 'num', def, min, max, step: 1, unit: '' });
export const sel = (k, label, ...opts) => ({ k, label, t: 'sel', opts, def: opts[0] });
export const bool = (k, label, def) => ({ k, label, t: 'bool', def });
export const seq = n => Array.from({ length: n }, (_, i) => i);
export const four = (x, y) => [[-x, -y], [x, -y], [-x, y], [x, y]];
const cm = v => Math.round(v * 100) / 100;
export const CASA = [];
export function D(id, name, cat, mount, [w, d, h], slots, build, o = {}) {
  const lo = o.lo || .6, hi = o.hi || 1.7, R = v => [v, Math.max(.01, cm(v * lo)), cm(v * hi)];
  const redondo = o.size && !/p\.d/.test(String(o.size)) && !(o.more?.fix && /p\.d/.test(String(o.more.fix))); // el fondo es igual al ancho
  CASA.push({
    id, name, cat, mount, build, size: o.size || (p => [p.w, p.d, p.h]), ...o.more,
    params: [num('w', 'Ancho', ...R(w)), ...(redondo ? [] : [num('d', 'Fondo', ...R(d))]), num('h', 'Alto', ...R(h)), ...(o.params || [])],
    slots: slots.map(([k, label, def, color]) => ({ k, label, def, color, fixed: !label })),
  });
}
const top = p => p.h, NEGRO = '#17191b', GRIS = '#8e9496', BLANCO = '#f4f4f1', ON = '#8fd0ff';
const patas4 = (w, d, h, r = .02, m = .05) => four(w / 2 - m, d / 2 - m).map(([x, y]) => leg([x, y, h], [x, y, 0], r, r * .75));

// ================================================================ Electrónica
D('televisor', 'Televisor', 'Electrónica', 'encima', [1.23, .24, .75], [['marco', 'Marco', 'plastico', NEGRO], ['pantalla', 'Pantalla', 'plastico', '#0b1016'], ['pie', 'Pie', 'negro']], (p, img) => {
  const { w, d, h } = p, z = .06, H = h - z, y = 0, S = B(w - .02, .006, H - .025, 0, y - .017, z + .015);
  return { marco: [B(w, .03, H, 0, y, z, .004), B(w * .5, .03, H * .5, 0, y + .025, z + H * .12, .006)], [img ? 'imagen' : 'pantalla']: [img ? fit(S) : S],
    pie: [-1, 1].flatMap(s => [B(.03, d, .012, s * w * .34, 0, 0, .003), B(.026, .03, z + .02, s * w * .34, 0, .006, .003)]) };
}, { more: { img: true } });
D('televisorpared', 'Televisor de pared', 'Electrónica', 'pared', [1.45, .07, .83], [['marco', 'Marco', 'plastico', NEGRO], ['pantalla', 'Pantalla', 'plastico', '#0b1016']], (p, img) => {
  const { w, d, h } = p, S = B(w - .02, .006, h - .022, 0, -d / 2 + .003, .012);
  return { marco: [B(w, .028, h, 0, -d / 2 + .018, 0, .004), B(w * .4, d - .03, h * .4, 0, .015, h * .3)], [img ? 'imagen' : 'pantalla']: [img ? fit(S) : S] };
}, { more: { img: true, z: 1 } });
D('televisorantiguo', 'Televisor antiguo', 'Electrónica', 'encima', [.62, .44, .52], [['caja', 'Caja', 'nogal'], ['pantalla', 'Pantalla', 'plastico', '#3b4a48'], ['mandos', 'Mandos', 'laton']], p => {
  const { w, d, h } = p, H = h * .8, f = -d / 2 + .015;
  return { caja: [B(w, d - .02, H, 0, .01, .03, .015), ...patas4(w, d, .04, .014)], pantalla: [loft([[0, 0, 0, w * .33, H * .37, .35], [0, 0, .012, w * .32, H * .36, .38], [0, 0, .02, w * .2, H * .22, .5]], 40, [-w * .11, f + .008, .03 + H / 2], [90, 0, 0])],
    mandos: [rodY(.03, .022, w * .37, f, H * .75), rodY(.03, .022, w * .37, f, H * .55), leg([-.14, .02, h], [-.02, .02, H], .003, .003), leg([.14, .02, h], [.02, .02, H], .003, .003), lathe([[.03, H + .02], [.03, H + .035], [.01, H + .05]], 0, .02)] };
});
D('radio', 'Radio', 'Electrónica', 'encima', [.3, .11, .2], [['caja', 'Caja', 'nogal'], ['altavoz', 'Rejilla', 'lino'], ['mandos', 'Mandos', 'laton']], p => {
  const { w, d, h } = p, H = h * .82, f = -d / 2 + .012;
  return { caja: [B(w, d - .012, H, 0, .006, 0, .012)], altavoz: [B(w * .52, .01, H * .72, -w * .18, f, H * .14, .003)],
    mandos: [B(w * .28, .008, H * .22, w * .28, f, H * .62, .002), rodY(.02, .016, w * .2, f, H * .3), rodY(.02, .016, w * .36, f, H * .3), B(w * .7, .01, .012, 0, 0, h - .012, .003), ...[-1, 1].map(s => B(.01, .01, h - H + .01, s * w * .34, 0, H - .012))] };
});
D('equipomusica', 'Equipo de música', 'Electrónica', 'encima', [.75, .26, .3], [['caja', 'Caja', 'plastico', '#2a2d30'], ['conos', 'Conos', 'acero'], ['visor', 'Visor', 'plastico', ON]], p => {
  const { w, d, h } = p, a = w * .27, f = -d / 2 + .02;
  return { caja: [B(w * .4, d - .02, h * .72, 0, .01, 0, .006), ...[-1, 1].map(s => B(a, d - .02, h, s * (w - a) / 2, .01, 0, .006))],
    conos: [-1, 1].flatMap(s => [rodY(.02, Math.min(a * .36, h * .26), s * (w - a) / 2, f - .002, h * .34), rodY(.02, Math.min(a * .2, h * .14), s * (w - a) / 2, f - .002, h * .76)]).concat(rodY(.03, .02, w * .13, f, h * .22)), visor: [B(w * .24, .006, h * .16, -w * .03, f - .001, h * .44)] };
});
D('altavoz', 'Altavoz de suelo', 'Electrónica', 'suelo', [.22, .3, 1], [['caja', 'Caja', 'nogal'], ['conos', 'Conos', 'plastico', NEGRO]], p => {
  const { w, d, h } = p, f = -d / 2 + .01;
  return { caja: [B(w, d - .01, h, 0, .005, 0, .008)], conos: [.3, .55, .76].map((k, i) => rodY(.016, w * (i === 2 ? .2 : .38), 0, f, h * k)) };
});
D('barrasonido', 'Barra de sonido', 'Electrónica', 'encima', [.9, .09, .07], [['cuerpo', 'Cuerpo', 'lana', '#2c2f31']], p => ({ cuerpo: [B(p.w, p.d, p.h, 0, 0, 0, .02)] }));
D('telefono', 'Teléfono de casa', 'Electrónica', 'encima', [.2, .22, .12], [['cuerpo', 'Cuerpo', 'plastico', '#b3372b'], ['teclas', 'Teclas', 'plastico', '#efeae0']], p => {
  const { w, d, h } = p, H = h * .62, z = h - .038;
  return { cuerpo: [loft([[0, 0, 0, w * .44, d / 2, .3], [0, 0, H * .35, w * .44, d / 2, .3], [0, d * .1, H, w * .34, d * .3, .3]], 40), ...[-1, 1].map(s => B(.024, .05, h - H, s * w * .22, d * .14, H - .01, .003)), B(w * .74, .034, .026, 0, d * .14, z + .01, .008), ...[-1, 1].map(s => cyl(.03, .026, .034, s * (w / 2 - .03), d * .14, z - .008))],
    teclas: seq(12).map(i => B(.02, .018, .012, (i % 3 - 1) * .029, -d * .34 + Math.floor(i / 3) * .026, H * (.42 + Math.floor(i / 3) * .13) - .002, .002, [22, 0, 0])) };
});
D('telefonoantiguo', 'Teléfono de disco', 'Electrónica', 'encima', [.24, .22, .16], [['cuerpo', 'Cuerpo', 'plastico', NEGRO], ['disco', 'Disco', 'laton']], p => {
  const { w, d, h } = p, H = h * .66;
  return { cuerpo: [loft([[0, 0, 0, w * .42, d / 2, .35], [0, 0, H * .25, w * .42, d / 2, .35], [0, d * .1, H, w * .24, d * .22, .4]], 40), ...[-1, 1].map(s => B(.02, .06, h - H, s * w * .2, d * .1, H - .02, .004)), rodX(w * .78, .014, 0, d * .1, h - .02), ...[-1, 1].map(s => cyl(.032, .026, .045, s * (w / 2 - .034), d * .1, h - .055))],
    disco: [loft([[0, 0, 0, .05, .05, 1], [0, 0, .02, .05, .05, 1], [0, 0, .024, .018, .018, 1], [0, 0, .028, .016, .016, 1]], 32, [0, -d * .2, H * .5], [40, 0, 0])] };
});
D('inalambrico', 'Teléfono inalámbrico', 'Electrónica', 'encima', [.1, .1, .19], [['cuerpo', 'Cuerpo', 'plastico', NEGRO], ['teclas', 'Teclas', 'plastico', '#c9cdd0']], p => {
  const { w, d, h } = p;
  return { cuerpo: [loft([[0, 0, 0, w / 2, d / 2, .4], [0, 0, .03, w * .42, d * .42, .4]], 40), B(.05, .026, h - .012, 0, .01, .012, .008)], teclas: [B(.036, .004, .035, 0, -.004, h * .66), ...seq(12).map(i => B(.009, .006, .008, (i % 3 - 1) * .012, -.004, h * .28 + Math.floor(i / 3) * .014))] };
});
D('portero', 'Telefonillo / portero', 'Electrónica', 'pared', [.18, .06, .24], [['cuerpo', 'Cuerpo', 'plastico', BLANCO], ['pantalla', 'Pantalla', 'plastico', '#1b2a33']], p => {
  const { w, d, h } = p, f = -d / 2;
  return { cuerpo: [B(w, d * .5, h, 0, d * .25, 0, .008), B(w * .28, d * .45, h * .88, -w * .32, f + d * .26, h * .06, .01), ...[0, 1].map(i => rodY(.02, .01, w * .06 + i * .04, f + d * .48, h * .2))], pantalla: [B(w * .52, .008, h * .4, w * .18, f + d * .5 - .003, h * .45, .001)] };
}, { more: { z: 1.35 } });
D('ordenador', 'Ordenador', 'Electrónica', 'encima', [.62, .42, .5], [['cuerpo', 'Cuerpo', 'plastico', '#2b2e31'], ['pantalla', 'Pantalla', 'plastico', '#14304a']], (p, img) => {
  const { w, d, h } = p, y = d / 2 - .1, S = B(w - .02, .006, h * .7 - .02, 0, y - .015, h * .3 + .01);
  return { cuerpo: [B(w, .025, h * .7, 0, y, h * .3, .004), B(.05, .03, h * .4, 0, y + .02, .01, .004), B(.24, .18, .014, 0, y + .01, 0, .005), B(w * .68, .14, .018, -w * .06, -d / 2 + .08, 0, .004), loft([[w * .4, -d / 2 + .08, 0, .03, .05, .7], [w * .4, -d / 2 + .08, .018, .028, .047, .7], [w * .4, -d / 2 + .08, .03, .015, .03, .8]], 28)], [img ? 'imagen' : 'pantalla']: [img ? fit(S) : S] };
}, { more: { img: true } });
D('portatil', 'Portátil', 'Electrónica', 'encima', [.34, .3, .23], [['cuerpo', 'Cuerpo', 'acero', '#aeb3b7'], ['pantalla', 'Pantalla', 'plastico', '#1d3f5e'], ['teclado', 'Teclado', 'plastico', NEGRO]], p => {
  const { w, d, h } = p, b = d * .76, y = d / 2 - .055, L = h - .012;
  return { cuerpo: [B(w, b, .016, 0, -d / 2 + b / 2, 0, .004), B(w, .009, L, 0, y + .022, .01, .002, [-13, 0, 0])], pantalla: [B(w - .02, .004, L - .025, 0, y + .017, .022, 0, [-13, 0, 0])], teclado: [B(w * .84, b * .42, .004, 0, -d / 2 + b * .64, .014)] };
});
D('impresora', 'Impresora', 'Electrónica', 'encima', [.44, .36, .2], [['cuerpo', 'Cuerpo', 'plastico', '#e6e7e6'], ['bandeja', 'Bandeja', 'plastico', '#34383b']], p => ({ cuerpo: [B(p.w, p.d * .8, p.h - .012, 0, p.d * .1, 0, .012), B(p.w * .8, p.d * .5, .02, 0, p.d * .12, p.h - .02, .005)], bandeja: [B(p.w * .62, p.d * .4, .012, 0, -p.d * .3, p.h * .2, .003), B(p.w * .7, .02, p.h * .3, 0, -p.d * .3 + .004, p.h * .28)] }));
D('router', 'Router wifi', 'Electrónica', 'encima', [.24, .15, .18], [['cuerpo', 'Cuerpo', 'plastico', NEGRO], ['luces', 'Luces', 'plastico', '#63e07f']], p => ({ cuerpo: [B(p.w, p.d, .035, 0, 0, 0, .008), ...[-1, 0, 1].map(s => rodZ(p.h - .02, .005, s * p.w * .4, p.d * .4, p.h / 2 + .01))], luces: seq(4).map(i => B(.006, .004, .004, (i - 1.5) * .02, -p.d / 2, .016)) }));
D('consola', 'Videoconsola', 'Electrónica', 'encima', [.4, .28, .1], [['cuerpo', 'Cuerpo', 'plastico', BLANCO], ['detalle', 'Detalle', 'plastico', '#23272b']], p => {
  const { w, d, h } = p, x = w / 2 - .062, y = -d * .3;
  return { cuerpo: [B(w * .6, d, h * .4, -w * .2, 0, 0, .008), B(w * .6, d, h * .36, -w * .2, 0, h * .64, .008), ...[-1, 1].map(s => loft([[x + s * .04, y, 0, .022, .045, .8], [x + s * .04, y, .03, .02, .04, .8]], 24)), B(.08, .05, .026, x, y + .015, .004, .006)], detalle: [B(w * .57, d - .02, h * .3, -w * .2, 0, h * .37), cyl(.009, .011, .014, x - .025, y, .028, 16), cyl(.009, .011, .014, x + .025, y, .028, 16)] };
});

// ================================================================ Clima
D('aire', 'Aire acondicionado', 'Clima', 'pared', [.9, .22, .3], [['cuerpo', 'Cuerpo', 'plastico', BLANCO], ['salida', 'Salida', 'plastico', '#a7adb0']], p => {
  const { w, d, h } = p;
  return { cuerpo: [B(w, d, h * .78, 0, 0, h * .22, .03), B(w - .01, d * .8, h * .3, 0, d * .1, 0, .015), B(w * .9, .01, .02, 0, -d * .33, h * .1, .003, [-30, 0, 0])], salida: [B(w * .88, .03, h * .1, 0, -d * .3 + .004, h * .14)] };
}, { more: { z: 2.15 } });
D('aireexterior', 'Unidad exterior de aire', 'Clima', 'suelo', [.8, .32, .58], [['cuerpo', 'Cuerpo', 'plastico', '#e9e9e4'], ['rejilla', 'Rejilla', 'negro']], p => {
  const { w, d, h } = p, f = -d / 2 + .01, r = Math.min(h * .4, w * .28), x = -w * .14;
  return { cuerpo: [B(w, d - .01, h - .04, 0, .005, .04, .01), ...[-1, 1].map(s => B(.06, d * .9, .05, s * w * .35, 0, 0))], rejilla: [rodY(.012, r, x, f, h / 2 + .02), ...seq(5).map(i => B(w * .18, .012, .012, w * .37, f, h * (.25 + i * .12)))] };
});
D('aireportatil', 'Aire portátil', 'Clima', 'suelo', [.38, .36, .75], [['cuerpo', 'Cuerpo', 'plastico', BLANCO], ['rejilla', 'Rejilla', 'plastico', '#70777b']], p => ({ cuerpo: [B(p.w, p.d, p.h - .03, 0, 0, .03, .03), ...four(p.w * .36, p.d * .36).map(([x, y]) => cyl(.02, .02, .05, x, y, 0, 14))], rejilla: seq(6).map(i => B(p.w * .74, .012, .014, 0, -p.d / 2 + .001, p.h * .68 + i * .028)) }));
D('ventilador', 'Ventilador de pie', 'Clima', 'suelo', [.44, .4, 1.25], [['cuerpo', 'Cuerpo', 'plastico', '#2b2e31'], ['aspas', 'Aspas', 'plastico', '#9fc3cf']], p => {
  const { w, d, h } = p, r = w / 2, z = h - r, ring = (R, y) => seq(24).map(i => { const a = i * Math.PI / 12; return B(2 * R * Math.sin(Math.PI / 24) + .006, .008, .008, R * Math.cos(a), y, z + R * Math.sin(a) - .004, 0, [0, 90 - i * 15, 0]); });
  return { cuerpo: [lathe([[w * .46, 0], [w * .46, .018], [.05, .04], [.016, .06], [.016, z]]), rodY(.16, .045, 0, .06, z), ...ring(r - .005, -.05), ...ring(r - .005, 0), ...ring(r * .55, -.07), ...seq(12).map(i => B(.004, .004, r - .01, 0, -.06, z, 0, null)).map((o, i) => ({ ...o, at: [Math.sin(i * Math.PI / 6) * r / 2, -.06, z + Math.cos(i * Math.PI / 6) * r / 2], rot: [0, i * 30, 0] }))],
    aspas: [rodY(.05, .03, 0, -.03, z), ...seq(4).map(i => ({ ...B(r * .42, .01, r * .82, 0, 0, 0, .003), at: [Math.sin(i * Math.PI / 2 + .4) * r * .46, -.025, z + Math.cos(i * Math.PI / 2 + .4) * r * .46], rot: [0, i * 90 + 22.9, 0] }))] };
}, { size: p => [p.w, p.w * .92, p.h], more: { fix: p => { p.w = Math.min(p.w, p.h * .6); } } });
D('ventiladortecho', 'Ventilador de techo', 'Clima', 'techo', [1.2, 1.2, .38], [['motor', 'Motor', 'laton'], ['aspas', 'Aspas', 'nogal'], ['luz', '', 'luz']], p => {
  const { w, h } = p, z = h * .45;
  return { motor: [lathe([[.07, h], [.07, h - .04], [.014, h - .06], [.014, z + .06], [.1, z + .04], [.1, z - .04], [.05, z - .06]].reverse())], luz: [lathe([[.03, 0], [.09, .03], [.1, z - .07], [.06, z - .05]])],
    aspas: seq(5).map(i => { const a = i * 72 * Math.PI / 180, L = w / 2 - .07; return { ...B(L, .13, .01, 0, 0, 0, .003), at: [Math.cos(a) * (L / 2 + .065), Math.sin(a) * (L / 2 + .065), z], rot: [0, 0, i * 72] }; }) };
}, { size: p => [p.w, p.w, p.h], more: { light: p => p.h * .1 } });
D('radiador', 'Radiador', 'Clima', 'pared', [.9, .1, .6], [['cuerpo', 'Cuerpo', 'laca']], p => {
  const { w, d, h } = p, n = Math.max(3, Math.round(w / .08));
  return { cuerpo: [...seq(n).map(i => B(w / n * .8, d, h, -w / 2 + w * (i + .5) / n, 0, 0, .015)), ...[.08, .86].map(k => B(w * .96, d * .5, .035, 0, 0, h * k))] };
}, { more: { z: .12 } });
D('calefactor', 'Calefactor', 'Clima', 'suelo', [.5, .22, .42], [['cuerpo', 'Cuerpo', 'plastico', '#3a3f42'], ['resistencia', 'Resistencia', 'plastico', '#ff7a35']], p => ({ cuerpo: [B(p.w, p.d * .5, p.h - .03, 0, p.d * .08, .03, .015), ...[-1, 1].map(s => B(.04, p.d, .035, s * p.w * .36, 0, 0, .008)), ...seq(7).map(i => B(p.w * .8, .006, .006, 0, -p.d * .2, p.h * .24 + i * p.h * .09))], resistencia: [.4, .65].map(k => rodX(p.w * .78, .012, 0, -p.d * .17, p.h * k)) }));
D('termostato', 'Termostato', 'Clima', 'pared', [.12, .03, .12], [['cuerpo', 'Cuerpo', 'plastico', BLANCO], ['visor', 'Visor', 'plastico', '#263a3f']], p => ({ cuerpo: [B(p.w, p.d * .8, p.h, 0, p.d * .1, 0, .006)], visor: [rodY(p.d * .4, Math.min(p.w, p.h) * .36, 0, -p.d * .3, p.h / 2)] }), { more: { z: 1.4 } });
D('calentador', 'Calentador de agua', 'Clima', 'pared', [.44, .44, .85], [['cuerpo', 'Cuerpo', 'laca'], ['tubos', 'Tubos', 'cobre']], p => {
  const r = Math.min(p.w, p.d) / 2; return { cuerpo: [loft([[0, 0, .1, r * .8, r * .8, 1], [0, 0, .14, p.w / 2, p.d / 2, 1], [0, 0, p.h - .04, p.w / 2, p.d / 2, 1], [0, 0, p.h, r * .8, r * .8, 1]], 40)], tubos: [-1, 1].map(s => rodZ(.14, .011, s * p.w * .2, 0, .07)) };
}, { more: { z: 1.4 } });

// ================================================================ Cocina
const frente = (w, h, x, y, z) => [B(w - .006, .02, h - .006, x, y, z + .003, .002)];
D('mueblebajo', 'Mueble bajo de cocina', 'Cocina', 'suelo', [.9, .6, .9], [['cuerpo', 'Cuerpo', 'laca'], ['frentes', 'Frentes', 'lacacolor', '#5d7f78'], ['encimera', 'Encimera', 'marmol'], ['tiradores', 'Tiradores', 'laton']], p => {
  const { w, d, h, puertas: n } = p, y = -d / 2 + .03, H = h - .14, dr = p.cajon ? .16 : 0;
  return { cuerpo: [B(w, d - .045, H + .01, 0, .0225, .1), B(w - .02, d - .1, .11, 0, .04, 0)], encimera: [B(w, d, .04, 0, 0, h - .04, .004)],
    frentes: seq(n).flatMap(i => { const q = w / n, x = -w / 2 + q * (i + .5); return [...frente(q, H - dr, x, y - .015, .1), ...(dr ? frente(q, dr, x, y - .015, .1 + H - dr) : [])]; }),
    tiradores: seq(n).flatMap(i => { const q = w / n, x = -w / 2 + q * (i + .5); return [B(Math.min(.16, q * .5), .014, .012, x, y - .031, .1 + H - dr - .06, .003), ...(dr ? [B(Math.min(.16, q * .5), .014, .012, x, y - .031, .1 + H - dr / 2, .003)] : [])]; }) };
}, { hi: 3, params: [int('puertas', 'Puertas', 2, 1, 5), bool('cajon', 'Con cajones', true)], more: { top } });
D('fregadero', 'Mueble con fregadero', 'Cocina', 'suelo', [.9, .6, 1.2], [['cuerpo', 'Cuerpo', 'laca'], ['frentes', 'Frentes', 'lacacolor', '#5d7f78'], ['encimera', 'Encimera', 'marmol'], ['grifo', 'Grifo y cubeta', 'acero']], p => {
  const { w, d } = p, h = .9, y = -d / 2 + .03, bw = w * .56, bd = d * .62, z = h - .04;
  return { cuerpo: [B(w, d - .045, .61, 0, .0225, .1), B(w - .02, d - .1, .11, 0, .04, 0)], frentes: [-1, 1].flatMap(s => frente(w / 2, .75, s * w / 4, y - .015, .1)),
    encimera: [B((w - bw) / 2, d, .04, -(w + bw) / 4, 0, z), B((w - bw) / 2, d, .04, (w + bw) / 4, 0, z), B(bw + .004, (d - bd) / 2, .04, 0, -(d + bd) / 4, z), B(bw + .004, (d - bd) / 2, .04, 0, (d + bd) / 4, z), B(w, .02, .16, 0, y + .02, z - .15), B(w, .02, .16, 0, d / 2 - .012, z - .15)],
    grifo: [basin(bw + .02, bd + .02, .2, .012, .012, 0, 0, h - .198, .2, .92), rodZ(p.h - h - .01, .012, 0, d / 2 - .05, (p.h + h) / 2 - .005), rodY(.2, .011, 0, d / 2 - .14, p.h - .012), rodZ(.05, .011, 0, d / 2 - .235, p.h - .035), B(.012, .07, .01, .03, d / 2 - .06, h + .05, .003), rodX(.04, .008, .02, d / 2 - .05, h + .055)] };
}, { more: { fix: p => { p.h = Math.max(p.h, 1); } } });
D('isla', 'Isla de cocina', 'Cocina', 'suelo', [1.8, .9, .92], [['cuerpo', 'Cuerpo', 'lacacolor', '#33505a'], ['encimera', 'Encimera', 'roble']], p => {
  const { w, d, h } = p, n = Math.max(2, Math.round(w / .5)), D = d * .68;
  return { cuerpo: [B(w - .06, D, h - .13, 0, -d / 2 + .03 + D / 2, .09), B(w - .14, D - .1, .1, 0, -d / 2 + .05 + D / 2, 0), ...seq(n).map(i => B((w - .06) / n - .008, .016, h - .15, -(w - .06) / 2 + (w - .06) * (i + .5) / n, -d / 2 + .024, .1, .003))], encimera: [B(w, d, .045, 0, 0, h - .045, .006)] };
}, { more: { top } });
D('mueblealto', 'Mueble alto de cocina', 'Cocina', 'pared', [.9, .35, .7], [['cuerpo', 'Cuerpo', 'laca'], ['frentes', 'Frentes', 'lacacolor', '#5d7f78']], p => ({ cuerpo: [B(p.w, p.d - .02, p.h, 0, .01, 0)], frentes: seq(p.puertas).flatMap(i => frente(p.w / p.puertas, p.h, -p.w / 2 + p.w * (i + .5) / p.puertas, -p.d / 2 + .011, 0)) }), { hi: 3, params: [int('puertas', 'Puertas', 2, 1, 5)], more: { z: 1.45 } });
D('nevera', 'Nevera', 'Cocina', 'suelo', [.7, .68, 1.85], [['cuerpo', 'Cuerpo', 'acero'], ['tiradores', 'Tiradores', 'negro']], p => {
  const { w, d, h } = p, y = -d / 2 + .055, k = p.tipo === 'Dos puertas' ? 0 : h * .36, pu = p.tipo === 'Dos puertas' ? [[-w / 4, w / 2, .04, h - .04], [w / 4, w / 2, .04, h - .04]] : [[0, w, .04, k], [0, w, k + .04, h - .04 - k]];
  return { cuerpo: [B(w - .01, d - .08, h - .01, 0, .04, 0, .004), ...pu.map(([x, W, z, H]) => B(W - .006, .055, H - .008, x, y - .001, z, .012))],
    tiradores: k ? [B(.018, .024, k * .5, w * .4, y - .037, k * .42, .004), B(.018, .024, (h - k) * .42, w * .4, y - .037, k + .12, .004)] : [-1, 1].map(s => B(.018, .024, h * .4, s * .04, y - .037, h * .36, .004)) };
}, { params: [sel('tipo', 'Tipo', 'Congelador abajo', 'Dos puertas')], more: { top } });
D('cocina', 'Cocina con horno', 'Cocina', 'suelo', [.6, .62, .9], [['cuerpo', 'Cuerpo', 'acero'], ['negro', 'Placa y horno', 'plastico', NEGRO], ['mandos', 'Mandos', 'negro']], p => {
  const { w, d, h } = p, f = -d / 2 + .03;
  return { cuerpo: [B(w, d - .03, h - .01, 0, .015, 0, .004), rodX(w * .76, .01, 0, f - .025, h * .7), ...[-1, 1].map(s => B(.012, .03, .012, s * w * .33, f - .012, h * .7 - .006))], negro: [B(w - .02, d - .06, .015, 0, .01, h - .016, .003), B(w * .84, .012, h * .44, 0, f - .003, h * .2, .003)],
    mandos: [...seq(5).map(i => rodY(.025, .017, (i - 2) * w * .17, f - .008, h * .86)), ...four(w * .23, d * .2).map(([x, y], i) => lathe([[.085 - (i % 2) * .02, h - .004], [.085 - (i % 2) * .02, h]], x, y))] };
}, { more: { top } });
D('campana', 'Campana extractora', 'Cocina', 'pared', [.7, .48, .85], [['cuerpo', 'Cuerpo', 'acero']], p => {
  const { w, d, h } = p; return { cuerpo: [loft([[0, 0, 0, w / 2, d / 2, .08], [0, 0, .06, w / 2, d / 2, .08], [0, d * .22, h * .38, .14, d * .27, .08], [0, d * .22, h, .14, d * .27, .08]], 32)] };
}, { more: { z: 1.6 } });
D('lavavajillas', 'Lavavajillas', 'Cocina', 'suelo', [.6, .6, .85], [['cuerpo', 'Cuerpo', 'acero'], ['panel', 'Panel', 'plastico', NEGRO]], p => ({ cuerpo: [B(p.w, p.d - .025, p.h, 0, .0125, 0, .004), B(p.w - .008, .025, p.h * .76, 0, -p.d / 2 + .014, .08, .006), rodX(p.w * .6, .008, 0, -p.d / 2 + .004, p.h * .76)], panel: [B(p.w - .008, .025, p.h * .12, 0, -p.d / 2 + .014, p.h * .86, .004)] }), { more: { top } });
D('microondas', 'Microondas', 'Cocina', 'encima', [.5, .38, .29], [['cuerpo', 'Cuerpo', 'plastico', '#d9dbdc'], ['puerta', 'Puerta', 'plastico', NEGRO]], p => ({ cuerpo: [B(p.w, p.d - .02, p.h - .01, 0, .01, .01, .006), ...four(p.w * .42, p.d * .36).map(([x, y]) => cyl(.014, .014, .02, x, y, 0, 12)), rodZ(p.h * .7, .007, p.w * .22, -p.d / 2 + .004, p.h / 2)], puerta: [B(p.w * .66, .012, p.h * .8, -p.w * .14, -p.d / 2 + .016, p.h * .12, .003), B(p.w * .2, .012, p.h * .8, p.w * .37, -p.d / 2 + .016, p.h * .12, .003)] }));
D('tostadora', 'Tostadora', 'Cocina', 'encima', [.28, .18, .19], [['cuerpo', 'Cuerpo', 'lacacolor', '#c8553d'], ['metal', 'Metal', 'acero']], p => ({ cuerpo: [B(p.w - .02, p.d, p.h - .012, .01, 0, .01, .035)], metal: [...[-1, 1].map(s => B(p.w * .66, .028, .012, .01, s * p.d * .17, p.h - .012, .002)), B(.03, .04, .014, -p.w / 2 + .015, 0, p.h * .6, .003), B(p.w * .8, p.d * .7, .014, .01, 0, 0)] }));
D('cafetera', 'Cafetera', 'Cocina', 'encima', [.2, .26, .33], [['cuerpo', 'Cuerpo', 'plastico', '#2a2d30'], ['jarra', 'Jarra', 'vidrio'], ['cafe', 'Café', 'plastico', '#3b2417']], p => {
  const { w, d, h } = p, y = -d * .16, r = Math.min(w, d) * .32;
  return { cuerpo: [B(w, d, .035, 0, 0, 0, .008), B(w, d * .32, h - .02, 0, d * .34, .01, .01), B(w, d * .92, h * .3, 0, d * .04, h * .7, .015), B(.014, .05, h * .3, 0, y - r - .012, .08, .004)], jarra: [lathe([[r * .8, .036], [r, .07], [r * .95, h * .42], [r * .7, h * .58]], 0, y)], cafe: [lathe([[r * .74, .04], [r * .9, .07], [r * .88, h * .32]], 0, y)] };
});
D('hervidor', 'Hervidor', 'Cocina', 'encima', [.22, .16, .24], [['cuerpo', 'Cuerpo', 'acero'], ['asa', 'Asa y base', 'plastico', NEGRO]], p => {
  const r = p.d / 2, x = -p.w / 2 + r, h = p.h; return { cuerpo: [lathe([[r * .92, .02], [r * .95, .05], [r * .7, h - .03], [r * .6, h - .02]], x)], asa: [cyl(r, r, .024, x), lathe([[r * .6, h - .024], [r * .5, h - .012], [.012, h - .01], [.012, h]], x), B(.02, .024, h * .62, p.w / 2 - .01, 0, h * .24, .005), B(p.w - r * 1.6, .02, .02, p.w / 2 - (p.w - r * 1.6) / 2, 0, h * .82, .005), B(p.w - r * 1.8, .02, .02, p.w / 2 - (p.w - r * 1.8) / 2, 0, h * .24, .005)] };
}, { more: { fix: p => { p.w = Math.max(p.w, p.d + .05); } } });
D('batidora', 'Batidora de vaso', 'Cocina', 'encima', [.18, .18, .4], [['base', 'Base', 'lacacolor', '#c8553d'], ['vaso', 'Vaso', 'vidrio'], ['tapa', 'Tapa', 'plastico', NEGRO]], p => { const r = p.w / 2, h = p.h; return { base: [lathe([[r, 0], [r, .04], [r * .7, h * .32]])], vaso: [lathe([[r * .55, h * .31], [r * .85, h * .9]])], tapa: [lathe([[r * .88, h * .89], [r * .88, h * .94], [r * .35, h * .95], [r * .35, h]]), rodY(.02, .018, 0, -r * .87, h * .13)] }; }, { size: p => [p.w, p.w, p.h] });
D('olla', 'Olla', 'Cocina', 'encima', [.32, .24, .2], [['cuerpo', 'Cuerpo', 'lacacolor', '#b5382c'], ['asas', 'Asas', 'negro']], p => { const r = p.d / 2, h = p.h; return { cuerpo: [lathe([[r * .9, 0], [r, .02], [r, h * .68], [r * 1, h * .7], [r * .6, h * .84], [.02, h * .88]])], asas: [lathe([[.012, h * .86], [.02, h * .94], [.02, h]]), B(p.w, .07, .014, 0, 0, h * .56, .005)] }; }, { more: { fix: p => { p.w = Math.max(p.w, p.d + .06); } } });
D('frutero', 'Frutero', 'Cocina', 'encima', [.3, .3, .15], [['cuenco', 'Cuenco', 'roble'], ['naranja', 'Fruta 1', 'plastico', '#e8912d'], ['manzana', 'Fruta 2', 'plastico', '#b8302c']], p => {
  const r = p.w / 2, h = p.h, b = (x, y, z, q) => lathe([-75, -45, -15, 15, 45, 75].map(a => [q * Math.cos(a * Math.PI / 180), z + q * Math.sin(a * Math.PI / 180)]), x, y, 1, 18), q = Math.min(.04, h * .27);
  return { cuenco: [basin(p.w, p.w, h * .62, .01, .015, 0, 0, 0, 1, .4)], naranja: [b(-r * .35, r * .1, h - q * 1.4, q), b(r * .2, r * .38, h - q * 1.5, q)], manzana: [b(r * .32, -r * .2, h - q, q), b(-r * .1, -r * .42, h - q * 1.5, q)] };
}, { size: p => [p.w, p.w, p.h] });
D('vajilla', 'Vajilla', 'Cocina', 'encima', [.27, .27, .12], [['platos', 'Platos', 'ceramica', '#f2efe8'], ['taza', 'Taza', 'ceramica', '#4f7a78']], p => ({ platos: seq(4).map(i => lathe([[p.w * .3, i * .012], [p.w / 2, .016 + i * .012], [p.w / 2, .02 + i * .012], [p.w * .3, .008 + i * .012]])), taza: [lathe([[.026, .045], [.038, .07], [.04, p.h], [.036, p.h], [.03, .056]])] }), { size: p => [p.w, p.w, p.h] });
D('cubobasura', 'Cubo de basura', 'Cocina', 'suelo', [.3, .3, .62], [['cuerpo', 'Cuerpo', 'acero'], ['tapa', 'Tapa', 'plastico', NEGRO]], p => { const r = p.w / 2, h = p.h; return { cuerpo: [cyl(r * .92, r, h * .88, 0, 0, .01, 40)], tapa: [lathe([[r, h * .88], [r, h * .92], [r * .7, h * .985], [r * .2, h]]), cyl(r * .95, r * .95, .02, 0, 0, 0, 40)] }; }, { size: p => [p.w, p.w, p.h] });

// ================================================================ Baño
D('inodoro', 'Inodoro', 'Baño', 'suelo', [.38, .66, .78], [['cuerpo', 'Loza', 'ceramica', BLANCO], ['tapa', 'Tapa', 'plastico', '#ffffff']], p => {
  const { w, d, h } = p, L = d * .74, y = -d / 2 + L / 2, z = .4;
  return { cuerpo: [loft([[0, y + .06, 0, w * .3, L * .36, .6], [0, y + .05, z * .4, w * .28, L * .36, .6], [0, y, z * .85, w / 2 - .01, L / 2 - .01, .75], [0, y, z, w / 2 - .01, L / 2 - .01, .75]], 48), B(w, d * .28, h - z * .8, 0, d / 2 - d * .14, z * .8, .02)], tapa: [loft([[0, y, z, w / 2, L / 2, .75], [0, y, z + .025, w / 2, L / 2, .75], [0, y, z + .035, w * .42, L * .43, .75]], 48), lathe([[.025, h - .004], [.025, h + .006]], 0, d / 2 - d * .14)] };
});
D('bide', 'Bidé', 'Baño', 'suelo', [.37, .56, .4], [['cuerpo', 'Loza', 'ceramica', BLANCO], ['grifo', 'Grifo', 'acero']], p => ({ cuerpo: [basin(p.w, p.d, p.h - .05, .035, p.h * .55, 0, 0, 0, .7, .72)], grifo: [rodZ(.08, .012, 0, p.d * .43, p.h - .04), rodY(.09, .01, 0, p.d * .36, p.h - .012)] }));
D('lavabo', 'Lavabo con mueble', 'Baño', 'suelo', [.8, .48, 1.02], [['mueble', 'Mueble', 'roble'], ['pila', 'Pila', 'ceramica', BLANCO], ['grifo', 'Grifo', 'acero']], p => {
  const { w, d } = p, h = p.h - .17;
  return { mueble: [B(w, d - .025, h - .14, 0, .0125, .12, .003), ...[0, 1].map(i => B(w - .008, .02, (h - .14) / 2 - .008, 0, -d / 2 + .02, .124 + i * (h - .14) / 2, .003)), ...patas4(w, d, .13, .018, .06)], pila: [B(w, d, .03, 0, 0, h - .03, .006), basin(Math.min(w * .62, .5), d * .72, .1, .012, .02, 0, -d * .06, h - .004, .6, .7)], grifo: [rodZ(.17, .012, 0, d * .4, h + .08), rodY(.14, .01, 0, d * .28, p.h - .011)] };
});
D('banera', 'Bañera', 'Baño', 'suelo', [1.7, .76, .58], [['cuerpo', 'Bañera', 'ceramica', BLANCO], ['grifo', 'Grifo', 'acero']], p => ({ cuerpo: [basin(p.w, p.d, p.h - .02, .045, .12, 0, 0, 0, .5, .84)], grifo: [rodZ(.12, .013, p.w * .3, p.d / 2 - .022, p.h - .06), rodY(.12, .012, p.w * .3, p.d / 2 - .07, p.h - .012)] }));
D('ducha', 'Ducha', 'Baño', 'suelo', [.9, .9, 2.05], [['plato', 'Plato', 'ceramica', BLANCO], ['perfil', 'Grifería y perfiles', 'acero'], ['vidrio', 'Mampara', 'vidrio']], p => {
  const { w, d, h } = p, x = w / 2 - .012, y = d / 2 - .012;
  return { plato: [B(w, d, .06, 0, 0, 0, .01)], vidrio: [B(w - .03, .008, h - .09, 0, -y, .07), B(.008, d - .03, h - .09, -x, 0, .07)], perfil: [B(.022, .022, h - .05, -x, -y, .05), B(.022, .022, h - .05, x, -y, .05), B(.022, .022, h - .05, -x, y, .05), B(w - .02, .018, .02, 0, -y, h - .02), B(.018, d - .02, .02, -x, 0, h - .02), rodZ(h - 1.02, .011, .1, y - .02, 1 + (h - 1.02) / 2), rodY(d * .4, .011, .1, y - .02 - d * .2, h - .035), lathe([[.11, h - .07], [.11, h - .055], [.02, h - .03]], .1, y - .02 - d * .4), rodX(.2, .018, .1, y - .025, 1.02)] };
});
D('toallero', 'Toallero', 'Baño', 'pared', [.6, .1, .55], [['barra', 'Barra', 'acero'], ['toalla', 'Toalla', 'lino', '#d98f6a']], p => ({ barra: [rodX(p.w, .009, 0, -p.d / 2 + .03, p.h - .03), ...[-1, 1].map(s => rodY(p.d - .03, .01, s * (p.w / 2 - .02), .015, p.h - .03))], toalla: [B(p.w * .62, .012, p.h - .03, 0, -p.d / 2 + .013, 0, .004), B(p.w * .62, .012, p.h * .7, 0, -p.d / 2 + .047, p.h * .27, .004), B(p.w * .62, .046, .02, 0, -p.d / 2 + .03, p.h - .02, .005)] }), { more: { z: .9 } });
D('papel', 'Portarrollos', 'Baño', 'pared', [.15, .13, .13], [['soporte', 'Soporte', 'acero'], ['rollo', 'Rollo', 'lino', '#f6f5f1']], p => ({ soporte: [rodX(p.w, .008, 0, -p.d / 2 + p.h / 2, p.h / 2), B(.012, p.d - p.h / 2 + .012, .014, p.w / 2 - .006, p.h / 4 - .006, p.h / 2 - .007), B(.05, .008, .05, p.w / 2 - .025, p.d / 2 - .004, p.h / 2 - .025)], rollo: [rodX(p.w * .7, p.h / 2, -.01, -p.d / 2 + p.h / 2, p.h / 2)] }), { more: { fix: p => { p.d = Math.max(p.d, p.h); }, z: .65 } });
D('bascula', 'Báscula de baño', 'Baño', 'suelo', [.3, .3, .03], [['cuerpo', 'Cuerpo', 'plastico', '#e9ecec'], ['visor', 'Visor', 'plastico', '#263a3f']], p => ({ cuerpo: [B(p.w, p.d, p.h, 0, 0, 0, .008)], visor: [B(.08, .035, .004, 0, p.d * .32, p.h - .002)] }));

// ================================================================ Lavadero
const bombo = (p, tono) => { const { w, d, h } = p, f = -d / 2 + .03; return { cuerpo: [B(w, d - .03, h, 0, .015, 0, .012)], aro: [rodY(.03, w * .33, 0, f, h * .46), rodY(.02, .022, w * .34, f, h * .87)], puerta: [rodY(.012, w * .25, 0, f - .017, h * .46), B(w * .3, .008, .05, 0, f - .001, h * .84)] }; };
const bomboP = [['cuerpo', 'Cuerpo', 'laca'], ['aro', 'Aro', 'acero'], ['puerta', 'Puerta', 'plastico', '#27323a']];
D('lavadora', 'Lavadora', 'Lavadero', 'suelo', [.6, .6, .85], bomboP, bombo, { more: { top } });
D('secadora', 'Secadora', 'Lavadero', 'suelo', [.6, .62, .86], [['cuerpo', 'Cuerpo', 'acero'], bomboP[1], bomboP[2]], bombo, { more: { top } });
D('tablaplancha', 'Tabla de planchar', 'Lavadero', 'suelo', [1.25, .38, .9], [['tabla', 'Funda', 'lino', '#7fa3b0'], ['patas', 'Patas', 'acero'], ['plancha', 'Plancha', 'plastico', '#c8553d']], p => {
  const { w, d } = p, h = p.h - .12;
  return { tabla: [poly([[-w / 2, -d / 2], [w * .25, -d / 2], [w * .42, -d * .25], [w / 2, 0], [w * .42, d * .25], [w * .25, d / 2], [-w / 2, d / 2]], .03, 0)].map(o => ({ ...o, at: [0, 0, h - .03], rot: [0, 0, 0] })),
    patas: [-1, 1].flatMap(s => [leg([s * w * .28, s * .03, h - .02], [-s * w * .28, s * .03, 0], .012, .012), B(.024, d * .9, .024, s * w * .28, 0, 0, .004)]), plancha: [loft([[-w * .33, 0, h, .12, .055, .8], [-w * .33, 0, h + .04, .1, .045, .8], [-w * .35, 0, h + .06, .07, .03, .8]], 32), B(.15, .025, .024, -w * .35, 0, h + .096, .008), ...[-1, 1].map(s => B(.022, .022, .06, -w * .35 + s * .058, 0, h + .045))] };
});
D('tendedero', 'Tendedero', 'Lavadero', 'suelo', [1.6, .56, 1], [['barras', 'Barras', 'acero'], ['ropa', 'Ropa', 'lino', '#c8d6dc'], ['ropa2', 'Ropa 2', 'lino', '#d9a441']], p => {
  const { w, d, h } = p, y = i => -d / 2 + .012 + (d - .024) * i / 5;
  return { barras: [...seq(6).map(i => rodX(w, .006, 0, y(i), h - .01)), ...[-1, 1].flatMap(s => [B(.016, d, .016, s * (w / 2 - .02), 0, h - .018), leg([s * w * .4, -d * .45, h - .01], [s * w * .4, d * .42, 0], .009, .009), leg([s * w * .37, d * .45, h - .01], [s * w * .37, -d * .42, 0], .009, .009)])], ropa: [B(w * .3, .008, h * .5, -w * .2, y(1), h * .5), B(w * .2, .008, h * .4, w * .15, y(4), h * .6)], ropa2: [B(w * .24, .008, h * .45, w * .14, y(2), h * .55)] };
});
D('cestoropa', 'Cesto de ropa', 'Lavadero', 'suelo', [.42, .42, .58], [['cesto', 'Cesto', 'lino', '#c9a877'], ['ropa', 'Ropa', 'lino', '#dfe7ea']], p => ({ cesto: [basin(p.w, p.d, p.h * .92, .015, .02, 0, 0, 0, .8, .84)], ropa: [cushion(p.w * .82, p.d * .82, p.h * .24, 0, 0, p.h * .72, .15)] }));
D('aspiradora', 'Aspiradora', 'Lavadero', 'suelo', [.28, .3, 1.15], [['cuerpo', 'Cuerpo', 'plastico', '#5b6fa8'], ['tubo', 'Tubo', 'acero']], p => ({ cuerpo: [B(p.w, .12, .06, 0, -p.d / 2 + .06, 0, .015), rodZ(.32, .055, 0, p.d * .12, p.h * .74), B(.04, .12, .035, 0, p.d * .28, p.h - .035, .01), B(.04, .035, .24, 0, p.d * .44, p.h - .25, .01), B(.04, p.d * .4, .035, 0, p.d * .28, p.h - .26, .01)], tubo: [leg([0, p.d * .1, p.h * .72], [0, -p.d / 2 + .07, .04], .016, .016)] }));
D('robot', 'Robot aspirador', 'Lavadero', 'suelo', [.34, .34, .09], [['cuerpo', 'Cuerpo', 'plastico', '#2a2d30'], ['detalle', 'Detalle', 'acero']], p => ({ cuerpo: [lathe([[p.w / 2 - .01, 0], [p.w / 2, .012], [p.w / 2, p.h * .75], [p.w / 2 - .012, p.h * .86]])], detalle: [cyl(p.w * .14, p.w * .13, p.h * .2, 0, 0, p.h * .8)] }), { size: p => [p.w, p.w, p.h] });
D('escalera', 'Escalera de mano', 'Lavadero', 'suelo', [.46, .7, 1.2], [['cuerpo', 'Cuerpo', 'acero'], ['peldanos', 'Peldaños', 'plastico', NEGRO]], p => {
  const { w, d, h } = p, n = Math.max(2, Math.round(h / .27)), x = w / 2 - .02;
  return { cuerpo: [-1, 1].flatMap(s => [leg([s * x * .85, 0, h], [s * x, -d / 2 + .02, 0], .018, .018, .2), leg([s * x * .8, .03, h - .02], [s * x * .95, d / 2 - .02, 0], .014, .014, .2)]).concat(B(w * .72, .02, .03, 0, d * .28, h * .35)), peldanos: seq(n).map(i => { const k = (i + 1) / n; return B((w - .04) * (1 - .15 * k), i === n - 1 ? .2 : .08, .025, 0, (-d / 2 + .02) * (1 - k) + (i === n - 1 ? .02 : 0), h * k - .025, .004); }) };
});

// ================================================================ Iluminación
D('sobremesa', 'Lámpara de mesa', 'Iluminación', 'encima', [.3, .3, .48], [['base', 'Base', 'ceramica'], ['pantalla', '', 'luz']], p => { const r = p.w / 2, h = p.h; return { base: [lathe([[r * .45, 0], [r * .7, h * .12], [r * .62, h * .3], [r * .16, h * .46], [.01, h * .5], [.01, h * .64]])], pantalla: [lathe([[r, h * .56], [r * .68, h]])] }; }, { size: p => [p.w, p.w, p.h], more: { light: p => p.h * .75 } });
D('flexo', 'Flexo', 'Iluminación', 'encima', [.2, .42, .46], [['cuerpo', 'Cuerpo', 'lacacolor', '#d9a441'], ['bombilla', '', 'luz']], p => {
  const { w, d, h } = p, y = d / 2 - w / 2; return { cuerpo: [lathe([[w * .45, 0], [w * .45, .014], [.02, .03]], 0, y), leg([0, d / 2 - .02, h * .55], [0, y, .015], .008, .008), leg([0, -d * .22, h - .03], [0, d / 2 - .02, h * .55], .008, .008), lathe([[w / 2, h * .66], [w * .22, h * .9], [.02, h]], 0, -d / 2 + w / 2)], bombilla: [lathe([[.02, h * .64], [.034, h * .7], [.02, h * .82]], 0, -d / 2 + w / 2)] };
}, { more: { light: p => p.h * .6 } });
D('colgante', 'Lámpara colgante', 'Iluminación', 'techo', [.42, .42, .8], [['cuerpo', 'Cuerpo', 'laton'], ['bombilla', '', 'luz']], p => {
  const r = p.w / 2, h = p.h, H = Math.min(r * 1.1, h * .5); const bola = p.forma === 'Globo';
  return { cuerpo: [cyl(.05, .05, .025, 0, 0, h - .025), rodZ(h - H * .9, .004, 0, 0, (h + H * .9) / 2 - .005), ...(bola ? [cyl(.03, .02, .05, 0, 0, H * .93)] : [lathe(p.forma === 'Campana' ? [[r, 0], [r * .96, H * .3], [r * .6, H * .75], [.03, H], [.02, H + .02]] : [[r, 0], [.035, H], [.02, H + .02]])])],
    bombilla: [bola ? lathe([-80, -60, -40, -20, 0, 20, 40, 60, 80].map(a => [r * Math.cos(a * Math.PI / 180), H / 2 + H / 2 * Math.sin(a * Math.PI / 180)])) : lathe([[r * .82, -.0], [r * .82, .008]].map(([a, z]) => [a, z - .004]))] };
}, { size: p => [p.w, p.w, p.h], params: [sel('forma', 'Forma', 'Campana', 'Cónica', 'Globo')], more: { light: () => -.05 } });
D('aranalamp', 'Lámpara de araña', 'Iluminación', 'techo', [.8, .8, .85], [['cuerpo', 'Cuerpo', 'laton'], ['bombilla', '', 'luz']], p => {
  const R = p.w / 2 - .035, h = p.h, n = p.brazos, z = h * .2, pt = i => [Math.cos(i * 2 * Math.PI / n) * R, Math.sin(i * 2 * Math.PI / n) * R];
  return { cuerpo: [lathe([[.012, 0], [.05, .04], [.02, .1], [.06, z + .02], [.012, z + .1], [.008, h - .03]]), cyl(.06, .06, .03, 0, 0, h - .03), ...seq(n).flatMap(i => { const [x, y] = pt(i); return [leg([x, y, z + .02], [0, 0, z - .03], .008, .01), lathe([[.012, z], [.03, z + .02], [.012, z + .03], [.012, z + .1]], x, y, 1, 16)]; })], bombilla: seq(n).map(i => { const [x, y] = pt(i); return lathe([[.012, z + .095], [.025, z + .13], [.012, z + .17]], x, y, 1, 16); }) };
}, { size: p => [p.w, p.w, p.h], params: [int('brazos', 'Brazos', 6, 3, 10)], more: { light: p => p.h * .15 } });
D('plafon', 'Plafón', 'Iluminación', 'techo', [.4, .4, .1], [['aro', 'Aro', 'acero'], ['difusor', '', 'luz']], p => ({ aro: [cyl(p.w / 2, p.w / 2, p.h * .4, 0, 0, p.h * .6, 40)], difusor: [lathe([[p.w * .25, 0], [p.w * .42, p.h * .25], [p.w * .46, p.h * .62]])] }), { size: p => [p.w, p.w, p.h], more: { light: () => -.05 } });
D('aplique', 'Aplique de pared', 'Iluminación', 'pared', [.16, .2, .28], [['soporte', 'Soporte', 'laton'], ['pantalla', '', 'luz']], p => { const r = p.w / 2, y = -p.d / 2 + r; return { soporte: [rodY(.02, .045, 0, p.d / 2 - .01, p.h * .3), rodY(p.d - r, .009, 0, r / 2, p.h * .3), rodZ(p.h * .5, .01, 0, y, p.h * .25)], pantalla: [lathe([[r, p.h * .4], [r * .7, p.h]], 0, y)] }; }, { more: { fix: p => { p.d = Math.max(p.d, p.w + .02); }, z: 1.6, light: p => p.h * .7 } });
D('velas', 'Velas', 'Iluminación', 'encima', [.22, .14, .2], [['plato', 'Bandeja', 'laton'], ['cera', 'Cera', 'plastico', '#f3ead6'], ['llama', '', 'luz']], p => { const { w, d, h } = p, v = [[-w * .28, h * .85], [0, h * .55], [w * .28, h * .7]]; return { plato: [disc(w, d, .012, 0, .6)], cera: v.map(([x, z]) => cyl(.027, .027, z - .012, x, 0, .008)), llama: v.map(([x, z]) => lathe([[.003, z - .008], [.008, z + .01], [.002, z + h * .15]], x, 0, 1, 12)) }; });

// ================================================================ Decoración
D('cuadro', 'Cuadro', 'Decoración', 'pared', [.8, .03, .6], [['marco', 'Marco', 'roble'], ['fondo', 'Fondo', 'plastico', '#efe6d5'], ['forma1', 'Forma 1', 'plastico', '#d8553a'], ['forma2', 'Forma 2', 'plastico', '#2f5d62'], ['forma3', 'Forma 3', 'plastico', '#d9a441']], (p, img) => {
  const { w, d, h } = p, m = Math.min(.03, w * .08), f = -d / 2, W = w - 2 * m, H = h - 2 * m;
  const marco = [-1, 1].flatMap(s => [B(m, d, h, s * (w - m) / 2, 0, 0, .002), B(w - m, d, m, 0, 0, s < 0 ? 0 : h - m, .002)]), L = B(W + .004, .008, H + .004, 0, f + .014, m - .002);
  if (img) return { marco, imagen: [fit(L)] };
  const col = (k, y) => poly(seq(13).map(i => { const x = -W / 2 + W * i / 12; return [x, m + H * (k + .1 * Math.sin(i * .55 + k * 9))]; }).reverse().concat([[-W / 2, m], [W / 2, m]]), .002, y);
  return { marco, fondo: [L], forma1: [rodY(.003, Math.min(W, H) * .19, W * .16, f + .0095, m + H * .66)], forma3: [col(.42, f + .0072)], forma2: [col(.24, f + .0055)] };
}, { lo: .25, hi: 3, more: { z: 1.3, img: true, thin: 1 } });
D('portarretratos', 'Portarretratos', 'Decoración', 'encima', [.18, .1, .23], [['marco', 'Marco', 'laton'], ['foto', 'Foto', 'plastico', '#a9c3c6']], (p, img) => {
  const { w, d, h } = p, S = B(w - .03, .005, h - .036, 0, 0, .015, 0, [-10, 0, 0]), y = -d * .1; const c = .9848, zc = ((h - .006) * c + .012 * .1736) / 2; S.at = [0, y - .008, zc - .001];
  return { marco: [{ ...B(w, .012, h - .006, 0, 0, 0, .003, [-10, 0, 0]), at: [0, y, zc] }, B(.04, .008, h * .7, 0, d * .28, 0, 0, [18, 0, 0])], [img ? 'imagen' : 'foto']: [img ? fit(S) : S] };
}, { more: { img: true } });
D('espejo', 'Espejo de pared', 'Decoración', 'pared', [.7, .035, .9], [['marco', 'Marco', 'laton'], ['espejo', 'Espejo', 'espejo']], p => {
  const { w, d, h } = p, q = p.forma === 'Rectangular' ? .12 : p.forma === 'Ovalado' ? 1 : .5, R = (z, k) => [0, 0, z, w / 2 - k, h / 2 - k, q];
  return { marco: [loft([R(0, 0), R(d * .7, 0), R(d * .8, .015)], 64, [0, d / 2, h / 2], [90, 0, 0])], espejo: [loft([R(d * .7, .02), R(d, .022)], 64, [0, d / 2, h / 2], [90, 0, 0])] };
}, { params: [sel('forma', 'Forma', 'Ovalado', 'Rectangular', 'Redondeado')], more: { z: 1.1 } });
D('espejopie', 'Espejo de pie', 'Decoración', 'suelo', [.55, .42, 1.65], [['marco', 'Marco', 'roble'], ['espejo', 'Espejo', 'espejo']], p => { const { w, d, h } = p, a = -6; return { marco: [{ ...B(w, .03, h - .02, 0, 0, 0, .006, [a, 0, 0]), at: [0, -d * .2, h / 2] }, leg([0, d * .1, h * .72], [0, d / 2 - .02, 0], .014, .014)], espejo: [{ ...B(w - .08, .006, h - .1, 0, 0, 0, 0, [a, 0, 0]), at: [0, -d * .2 - .016, h / 2 - .002] }] }; });
D('cortinas', 'Cortinas', 'Decoración', 'pared', [1.9, .14, 2.3], [['tela', 'Tela', 'lino', '#e2d3bd'], ['barra', 'Barra', 'laton']], p => {
  const { w, d, h } = p, cover = (w - .08) / 2 * (1 - p.abiertas / 100 * .78), n = Math.max(3, Math.round((w / 2) / .13)), A = d * .4, y = 0;
  const onda = seq(n * 8 + 1).map(i => [-cover / 2 + cover * i / (n * 8), A * Math.sin(i * Math.PI / 4)]), tira = [...onda.map(([a, b]) => [a, b - .005]), ...onda.map(([a, b]) => [a, b + .005]).reverse()];
  return { tela: [-1, 1].map(s => prism(s < 0 ? tira : tira.map(([a, b]) => [-a, b]).reverse(), h - .05, [s * ((w - .08) / 2 - cover / 2), 0, 0])), barra: [rodX(w, .012, 0, y, h - .035), ...[-1, 1].flatMap(s => [cyl(.022, .022, .044, s * (w / 2 - .022), y, h - .057, 16), rodY(d / 2, .008, s * (w / 2 - .06), d / 4, h - .035)])] };
}, { lo: .35, hi: 2.4, params: [num('abiertas', 'Apertura', 60, 0, 100, 1, '%')], more: { z: .02, soft: true, window: true, wmax: 2.6 } });
D('persiana', 'Persiana veneciana', 'Decoración', 'pared', [1.4, .06, 1.3], [['laminas', 'Láminas', 'laca'], ['cajon', 'Cajón', 'laca']], p => { const { w, d, h } = p, H = h - .05, n = Math.round(H / .045), k = 1 - p.recogida / 100 * .8; return { laminas: [...seq(n).map(i => B(w - .02, d * .75, .004, 0, 0, h - .05 - H * k * (i + 1) / n + .02, 0, [28, 0, 0])), ...[-1, 1].map(s => B(.012, .004, H * k, s * w * .35, 0, h - .05 - H * k))], cajon: [B(w, d, .055, 0, 0, h - .055, .004)] }; }, { hi: 2.2, params: [num('recogida', 'Recogida', 0, 0, 100, 1, '%')], more: { z: .88, soft: true, window: true } });
D('reloj', 'Reloj de pared', 'Decoración', 'pared', [.34, .045, .34], [['marco', 'Marco', 'negro'], ['esfera', 'Esfera', 'plastico', BLANCO], ['agujas', 'Agujas', 'plastico', NEGRO]], p => {
  const r = p.w / 2, f = -p.d / 2, z = r, tick = (a, L, t, R, y) => ({ ...B(t, .003, L, 0, 0, 0), at: [Math.sin(a) * R, y, z + Math.cos(a) * R], rot: [0, a * 180 / Math.PI, 0] });
  return { marco: [rodY(p.d - .008, r, 0, .004, z)], esfera: [rodY(.006, r * .9, 0, f + .008, z)], agujas: [...seq(12).map(i => tick(i * Math.PI / 6, r * .12, r * .03, r * .76, f + .0045)), tick(-1.05, r * .5, r * .05, r * .2, f + .0035), tick(1.05, r * .72, r * .035, r * .3, f + .002), rodY(.006, r * .06, 0, f + .003, z)] };
}, { size: p => [p.w, p.d, p.w], more: { z: 1.75 } });
D('jarron', 'Jarrón', 'Decoración', 'encima', [.18, .18, .42], [['jarron', 'Jarrón', 'ceramica', '#4f7a78'], ['tallos', 'Tallos', 'plastico', '#5e7d4a'], ['flores', 'Flores', 'plastico', '#e08a72']], p => {
  const r = p.w / 2, H = p.flores ? p.h * .55 : p.h, fl = seq(7).map(i => { const a = i * 2.4, k = i ? r * (.35 + .5 * (i % 3) / 2) : 0; return [Math.cos(a) * k, Math.sin(a) * k, p.h * (.95 - .05 * (i % 4))]; });
  return { jarron: [lathe([[r * .5, 0], [r * .95, H * .3], [r * .8, H * .55], [r * .35, H * .85], [r * .45, H], [r * .38, H], [r * .28, H * .85]])], ...(p.flores ? { tallos: fl.map(([x, y, z]) => leg([x, y, z], [0, 0, H * .8], .003, .003)), flores: fl.map(([x, y, z]) => lathe([[.006, z - .02], [r * .25, z], [r * .18, z + p.h * .04], [.004, z + p.h * .05]], x, y, 1, 14)) } : {}) };
}, { size: p => [p.w, p.w, p.h], params: [bool('flores', 'Con flores', true)] });
D('libros', 'Pila de libros', 'Decoración', 'encima', [.26, .19, .13], [['libro1', 'Libro 1', 'plastico', '#2f5d62'], ['libro2', 'Libro 2', 'plastico', '#d8553a'], ['libro3', 'Libro 3', 'plastico', '#d9a441']], p => Object.fromEntries(seq(3).map(i => [`libro${i + 1}`, [B(p.w * (1 - i * .08), p.d * (1 - i * .1), p.h / 3 - .001, 0, 0, i * p.h / 3, .002, [0, 0, [0, 5, -7][i]])]])));
D('navidad', 'Árbol de Navidad', 'Decoración', 'suelo', [1.05, 1.05, 1.9], [['ramas', 'Ramas', 'hoja', '#2c5a3a'], ['bolas', 'Bolas', 'plastico', '#c8302c'], ['estrella', '', 'luz'], ['maceta', 'Base', 'nogal']], p => {
  const r = p.w / 2, h = p.h, n = 5, z = i => h * (.13 + i * .16), R = i => r * (1 - i * .18);
  return { maceta: [cyl(r * .3, r * .34, h * .1, 0, 0, 0), cyl(.035, .035, h * .12, 0, 0, h * .08)], ramas: seq(n).map(i => lathe([[R(i), z(i)], [R(i) * .3, z(i) + h * .2], [.015, z(i) + h * .235]], 0, 0, 1, 18)), bolas: seq(22).map(i => { const k = i % n, a = i * 2.4, q = R(k) * .93, c = .032; return lathe([-70, -25, 25, 70].map(t => [c * Math.cos(t * Math.PI / 180), z(k) + c * Math.sin(t * Math.PI / 180) - .004]), Math.cos(a) * q, Math.sin(a) * q, 1, 12); }), estrella: [lathe([[.01, h * .94], [.05, h * .965], [.005, h]], 0, 0, 1, 10)] };
}, { size: p => [p.w, p.w, p.h], more: { light: p => p.h * .97 } });
D('chimenea', 'Chimenea', 'Decoración', 'suelo', [1.3, .4, 1.1], [['marco', 'Marco', 'marmol'], ['hogar', 'Hogar', 'hormigon', '#3b3835'], ['lena', 'Leña', 'nogal'], ['fuego', '', 'luz', '#ff9440']], p => {
  const { w, d, h } = p, a = w * .18, H = h * .62;
  return { marco: [...[-1, 1].map(s => B(a, d - .06, h - .06, s * (w / 2 - .04 - a / 2), .03, 0, .006)), B(w - .08, d - .06, h - .06 - H, 0, .03, H, .006), B(w, d, .06, 0, 0, h - .06, .006)], hogar: [B(w - 2 * a - .076, .05, H + .01, 0, d / 2 - .03, 0), B(w - 2 * a - .076, d - .07, .03, 0, .02, 0)], lena: [-1, 0, 1].map(s => rodX(w * .3, .035, s * .03, s * .06, s ? .06 : .11)), fuego: [-1, 0, 1].map(s => lathe([[.01, .1], [.04, .17], [.004, s ? .3 : .4]], s * w * .08, .02, 1, 14)) };
}, { more: { top, light: () => .3 } });

// ================================================================ Salón, dormitorio y recibidor
D('muebletv', 'Mueble de TV', 'Salón', 'suelo', [1.6, .4, .48], [['cuerpo', 'Cuerpo', 'roble'], ['frentes', 'Frentes', 'laca'], ['patas', 'Patas', 'negro']], p => {
  const { w, d, h } = p, z = .13, H = h - z, t = .02, a = w * .33;
  return { cuerpo: [B(w, d, t, 0, 0, z, .002), B(w, d, t, 0, 0, h - t, .002), ...[-1, 1].flatMap(s => [B(t, d - .004, H - .01, s * (w / 2 - t / 2 - .001), 0, z + .005), B(t, d - .03, H - .01, s * (w / 2 - a), .012, z + .005)]), B(w - .01, .012, H - .01, 0, d / 2 - .009, z + .005), B(w - 2 * a, d - .04, t, 0, .01, z + H * .5)], frentes: [-1, 1].map(s => B(a - t * 1.6, .018, H - 2 * t - .006, s * (w / 2 - a / 2), -d / 2 + .014, z + t + .003, .002)), patas: patas4(w, d, z + .008, .016, .07) };
}, { more: { top } });
D('comoda', 'Cómoda', 'Dormitorio', 'suelo', [1, .46, .82], [['cuerpo', 'Cuerpo', 'nogal'], ['frentes', 'Cajones', 'nogal'], ['tiradores', 'Tiradores', 'laton'], ['patas', 'Patas', 'nogal']], p => {
  const { w, d, h, filas: n, columnas: c } = p, z = .14, H = h - z - .03, y = -d / 2 + .012;
  return { cuerpo: [B(w, d - .02, h - z, 0, .01, z, .004)], frentes: seq(n * c).map(i => B((w - .03) / c - .008, .022, H / n - .008, -(w - .03) / 2 + (w - .03) / c * (i % c + .5), y, z + .015 + H / n * Math.floor(i / c) + .004, .003)), tiradores: seq(n * c).map(i => rodY(.03, .012, -(w - .03) / 2 + (w - .03) / c * (i % c + .5), y - .008, z + .015 + H / n * (Math.floor(i / c) + .5))), patas: patas4(w, d, z + .01, .02, .06) };
}, { params: [int('filas', 'Filas de cajones', 3, 1, 6), int('columnas', 'Columnas', 2, 1, 4)], more: { top }, size: p => [p.w, p.d, p.h] });
D('puf', 'Puf', 'Salón', 'suelo', [.55, .55, .42], [['tela', 'Tela', 'lana', '#d9a441']], p => ({ tela: [p.forma === 'Redondo' ? lathe([[p.w / 2 - .03, 0], [p.w / 2, .05], [p.w / 2, p.h - .07], [p.w / 2 - .04, p.h - .015], [p.w / 4, p.h]]) : cushion(p.w, p.w, p.h, 0, 0, 0, 0)] }), { size: p => [p.w, p.w, p.h], params: [sel('forma', 'Forma', 'Redondo', 'Cuadrado')] });
D('banco', 'Banco', 'Comedor', 'suelo', [1.2, .36, .46], [['asiento', 'Asiento', 'roble'], ['patas', 'Patas', 'negro']], p => ({ asiento: [B(p.w, p.d, .04, 0, 0, p.h - .04, .008)], patas: [-1, 1].flatMap(s => [...[-1, 1].map(q => B(.03, .03, p.h - .035, s * (p.w / 2 - .1), q * (p.d / 2 - .04), 0, .003)), B(.03, p.d - .06, .03, s * (p.w / 2 - .1), 0, .0, .003)]) }));
D('taburete', 'Taburete alto', 'Comedor', 'suelo', [.4, .4, .75], [['asiento', 'Asiento', 'cuero'], ['patas', 'Patas', 'negro']], p => { const r = p.w / 2, h = p.h; return { asiento: [lathe([[r * .8, h - .06], [r * .9, h - .045], [r * .9, h - .015], [r * .75, h]])], patas: [...four(1, 1).map(([x, y]) => leg([x * r * .45, y * r * .45, h - .05], [x * r * .9, y * r * .9, 0], .013, .011)), ...[-1, 1].flatMap(s => [rodX(r * 1.42, .008, 0, s * r * .71, h * .38), rodY(r * 1.42, .008, s * r * .71, 0, h * .38)])] }; }, { size: p => [p.w * .93, p.w * .93, p.h] });
D('litera', 'Litera', 'Dormitorio', 'suelo', [1, 2.08, 1.7], [['estructura', 'Estructura', 'pino'], ['colchon', 'Colchón', 'lino', '#f3f0ea'], ['colcha', 'Colcha', 'lino', '#5b8ea6']], p => {
  const { w, d, h } = p, t = .06, lv = [.3, h * .68];
  return { estructura: [...four(w / 2 - t / 2, d / 2 - t / 2).map(([x, y]) => B(t, t, h, x, y, 0, .006)), ...lv.flatMap(z => [...[-1, 1].flatMap(s => [B(.03, d - .08, .12, s * (w / 2 - .03), 0, z, .004), B(w - .08, .03, .12, 0, s * (d / 2 - .03), z, .004)]), B(w - .06, d - .06, .02, 0, 0, z + .03)]), ...[-1, 1].map(s => B(.03, d - .08, .06, s * (w / 2 - .03), 0, h - .1, .004)), ...[-1, 1].map(s => B(w - .08, .03, .06, 0, s * (d / 2 - .03), h - .1, .004)), ...seq(4).map(i => rodX(w * .4, .014, w * .2, -d / 2 + .03, .52 + i * (h * .68 - .5) / 4)), B(.035, .035, h * .68, 0, -d / 2 + .03, 0)], colchon: lv.flatMap(z => [cushion(w - .1, d - .12, .13, 0, 0, z + .05, .02), cushion(w * .6, .3, .09, 0, d / 2 - .28, z + .175, .25)]), colcha: lv.map(z => cushion(w - .085, d * .62, .1, 0, -d * .16, z + .11, .06)) };
}, { lo: .75, hi: 1.3 });
D('cuna', 'Cuna', 'Dormitorio', 'suelo', [1.25, .68, .92], [['estructura', 'Estructura', 'laca'], ['colchon', 'Colchón', 'lino', '#dfe9e6']], p => {
  const { w, d, h } = p, n = Math.round(w / .085), m = Math.round(d / .085), z = .2, H = h - z - .02;
  return { estructura: [...four(w / 2 - .02, d / 2 - .02).map(([x, y]) => B(.04, .04, h, x, y, 0, .005)), ...[z, h - .045].flatMap(k => [-1, 1].flatMap(s => [B(w - .05, .025, .04, 0, s * (d / 2 - .02), k, .004), B(.025, d - .05, .04, s * (w / 2 - .02), 0, k, .004)])), ...[-1, 1].flatMap(s => [...seq(n - 1).map(i => rodZ(H, .008, -w / 2 + w * (i + 1) / n, s * (d / 2 - .02), z + H / 2 + .01)), ...seq(m - 1).map(i => rodZ(H, .008, s * (w / 2 - .02), -d / 2 + d * (i + 1) / m, z + H / 2 + .01))]), B(w - .05, d - .05, .02, 0, 0, z + .01)], colchon: [cushion(w - .08, d - .08, .11, 0, 0, z + .025, .05)] };
});
D('perchero', 'Perchero', 'Recibidor', 'suelo', [.5, .5, 1.75], [['cuerpo', 'Cuerpo', 'nogal'], ['abrigo', 'Abrigo', 'lana', '#a8452f']], p => { const r = p.w / 2, h = p.h; return { cuerpo: [cyl(.02, .017, h - .02, 0, 0, .02), cyl(.028, .01, .04, 0, 0, h - .04), ...seq(4).flatMap(i => { const a = i * Math.PI / 2 + .78, c = Math.cos(a), s = Math.sin(a); return [leg([0, 0, .16], [c * r * .95, s * r * .95, 0], .014, .013), leg([c * r * .5, s * r * .5, h - .08], [0, 0, h - .24], .01, .012)]; })], abrigo: [loft([[r * .36, r * .36, h * .42, .13, .1, .7], [r * .36, r * .36, h * .7, .1, .08, .7], [r * .34, r * .34, h - .14, .035, .03, .8]], 28)] }; }, { size: p => [p.w, p.w, p.h], lo: .7 });
D('zapatero', 'Zapatero', 'Recibidor', 'suelo', [.75, .2, 1.05], [['cuerpo', 'Cuerpo', 'laca'], ['tiradores', 'Tiradores', 'laton']], p => { const n = 3, H = (p.h - .05) / n; return { cuerpo: [B(p.w, p.d - .02, p.h, 0, .01, 0, .003), ...seq(n).map(i => B(p.w - .02, .02, H - .01, 0, -p.d / 2 + .013, .03 + H * i, .004))], tiradores: seq(n).map(i => B(.1, .014, .012, 0, -p.d / 2 - .002, .03 + H * i + H * .82, .003)) }; }, { more: { top } });
D('paraguero', 'Paragüero', 'Recibidor', 'suelo', [.24, .24, .85], [['cuerpo', 'Cuerpo', 'negro'], ['paraguas', 'Paraguas', 'lana', '#2f5d62'], ['mango', 'Mangos', 'nogal']], p => { const r = p.w / 2, h = p.h; return { cuerpo: [basin(p.w, p.w, h * .6, .008, .02, 0, 0, 0, 1, .86)], paraguas: [-1, 1].map(s => leg([s * r * .5, 0, h * .84], [s * r * .15, s * .02, .03], .03, .012)), mango: [-1, 1].map(s => leg([s * r * .62, 0, h], [s * r * .48, 0, h * .82], .01, .01)) }; }, { size: p => [p.w, p.w, p.h] });
D('buzon', 'Buzón', 'Recibidor', 'pared', [.28, .1, .36], [['cuerpo', 'Cuerpo', 'lacacolor', '#b5382c'], ['ranura', 'Ranura', 'plastico', NEGRO]], p => ({ cuerpo: [B(p.w, p.d - .01, p.h - .02, 0, .005, 0, .006), B(p.w, p.d, .05, 0, 0, p.h - .05, .006)], ranura: [B(p.w * .7, .006, .014, 0, -p.d / 2 + .009, p.h * .74), rodY(.008, .01, 0, -p.d / 2 + .01, p.h * .4)] }), { more: { z: 1.2 } });
D('interruptor', 'Interruptor', 'Recibidor', 'pared', [.085, .02, .085], [['placa', 'Placa', 'plastico', BLANCO], ['tecla', 'Tecla', 'plastico', '#dcdeda']], p => ({ placa: [B(p.w, p.d * .5, p.h, 0, p.d * .25, 0, .002)], tecla: [B(p.w * .55, p.d * .7, p.h * .6, 0, -p.d * .14, p.h * .2, .002)] }), { more: { z: 1.1 } });
D('enchufe', 'Enchufe', 'Recibidor', 'pared', [.085, .02, .085], [['placa', 'Placa', 'plastico', BLANCO], ['toma', 'Toma', 'plastico', '#c9ccc8']], p => ({ placa: [B(p.w, p.d * .7, p.h, 0, p.d * .15, 0, .002)], toma: [rodY(p.d * .5, p.w * .3, 0, -p.d * .25, p.h / 2)] }), { more: { z: .3 } });
D('extintor', 'Extintor', 'Recibidor', 'suelo', [.16, .2, .52], [['cuerpo', 'Cuerpo', 'lacacolor', '#c3271f'], ['negro', 'Válvula', 'plastico', NEGRO]], p => { const r = p.w / 2, h = p.h, y = p.d / 2 - r; return { cuerpo: [lathe([[r * .95, 0], [r, .02], [r, h * .7], [r * .45, h * .83], [.018, h * .86]], 0, y)], negro: [cyl(.02, .02, h * .1, 0, y, h * .84), B(.02, .13, .016, 0, y - .03, h * .95, .004), B(.02, .11, .012, 0, y - .025, h - .012, .004), leg([0, -p.d / 2 + .012, h * .82], [0, -p.d / 2 + .012, h * .3], .009, .012), rodY(p.d - r, .009, 0, -p.d / 2 + (p.d - r) / 2 + .004, h * .82)] }; }, { more: { fix: p => { p.d = Math.max(p.d, p.w + .04); } } });
D('detector', 'Detector de humo', 'Recibidor', 'techo', [.12, .12, .045], [['cuerpo', 'Cuerpo', 'plastico', BLANCO], ['luz1', 'Piloto', 'plastico', '#e0412f']], p => ({ cuerpo: [lathe([[p.w * .32, 0], [p.w * .42, p.h * .35], [p.w / 2, p.h * .5], [p.w / 2, p.h]])], luz1: [cyl(.004, .004, .008, p.w * .15, 0, -.002, 10)] }), { size: p => [p.w, p.w, p.h] });

// ================================================================ Trabajo
D('escritorio', 'Escritorio', 'Trabajo', 'suelo', [1.4, .7, .75], [['tablero', 'Tablero', 'roble'], ['patas', 'Patas', 'negro'], ['cajonera', 'Cajonera', 'laca']], p => {
  const { w, d, h } = p; return { tablero: [B(w, d, .03, 0, 0, h - .03, .005)], patas: four(w / 2 - .04, d / 2 - .04).map(([x, y]) => B(.04, .04, h - .026, x, y, 0, .003)).concat(B(w - .1, .02, .06, 0, d / 2 - .04, h - .088)), cajonera: p.cajonera ? [B(.4, d - .1, h * .72, w / 2 - .27, 0, h * .28 - .032, .003), ...seq(3).map(i => B(.39, .018, h * .24 - .008, w / 2 - .27, -d / 2 + .045, h * .28 - .03 + h * .24 * i + .004, .003))] : [] };
}, { params: [bool('cajonera', 'Con cajonera', true)], more: { top } });
D('sillaoficina', 'Silla de oficina', 'Trabajo', 'suelo', [.64, .64, 1.08], [['tapizado', 'Tapizado', 'lana', '#2f3a40'], ['base', 'Base', 'acero'], ['ruedas', 'Ruedas', 'plastico', NEGRO]], p => {
  const { w, d, h } = p, r = w / 2 - .03, z = .46;
  return { tapizado: [cushion(w * .78, d * .74, .08, 0, -.02, z - .04, .1), cushion(w * .7, h - z - .12, .07, 0, d * .34, (h + z) / 2 + .025, .1, [84, 0, 0]), ...[-1, 1].map(s => B(.05, .26, .025, s * w * .42, 0, z + .2, .008))], base: [rodZ(z - .1, .025, 0, 0, z / 2 + .04), cyl(.05, .04, .06, 0, 0, .07), ...seq(5).map(i => { const a = i * 1.2566 + .314; return leg([0, 0, .12], [Math.cos(a) * r, Math.sin(a) * r, .055], .02, .014); }), B(.05, .03, .34, 0, d * .4, z - .05, .005), B(.05, d * .4, .025, 0, d * .22, z - .06, .004), ...[-1, 1].flatMap(s => [B(.03, .04, .24, s * w * .42, 0, z - .03, .004), B(w * .1, .04, .02, s * w * .38, 0, z - .03)])], ruedas: seq(5).map(i => { const a = i * 1.2566 + .314; return rodX(.045, .03, Math.cos(a) * r, Math.sin(a) * r, .03); }) };
}, { lo: .85, hi: 1.25, more: { fix: p => { p.d = Math.max(p.d, p.w * .92); } } });
D('archivador', 'Archivador', 'Trabajo', 'suelo', [.45, .55, 1.05], [['cuerpo', 'Cuerpo', 'negro', '#5e6b70'], ['tiradores', 'Tiradores', 'acero']], p => { const n = 3, H = (p.h - .04) / n; return { cuerpo: [B(p.w, p.d - .02, p.h, 0, .01, 0, .003), ...seq(n).map(i => B(p.w - .02, .02, H - .012, 0, -p.d / 2 + .013, .02 + H * i, .003))], tiradores: seq(n).map(i => B(.12, .016, .014, 0, -p.d / 2 - .003, .02 + H * i + H * .7, .003)) }; }, { more: { top } });
D('pizarra', 'Pizarra', 'Trabajo', 'pared', [1.2, .06, .8], [['marco', 'Marco', 'acero'], ['superficie', 'Superficie', 'laca', '#fbfbf9']], p => ({ marco: [-1, 1].flatMap(s => [B(.022, .022, p.h, s * (p.w / 2 - .011), p.d / 2 - .011, 0, .003), B(p.w - .02, .022, .022, 0, p.d / 2 - .011, s < 0 ? 0 : p.h - .022, .003)]).concat(B(p.w * .5, p.d, .01, 0, 0, .004, .002)), superficie: [B(p.w - .03, .01, p.h - .03, 0, p.d / 2 - .01, .015)] }), { more: { z: 1 } });
D('papelera', 'Papelera', 'Trabajo', 'suelo', [.28, .28, .32], [['cuerpo', 'Cuerpo', 'negro']], p => ({ cuerpo: [basin(p.w, p.w, p.h, .008, .01, 0, 0, 0, 1, .8)] }), { size: p => [p.w, p.w, p.h] });

// ================================================================ Ocio
D('piano', 'Piano', 'Ocio', 'suelo', [1.48, .6, 1.2], [['cuerpo', 'Cuerpo', 'lacacolor', '#17181a'], ['blancas', 'Teclas blancas', 'plastico', '#f7f5ee'], ['negras', 'Teclas negras', 'plastico', NEGRO]], p => {
  const { w, d, h } = p, z = h * .56, n = 28, q = (w - .14) / n, f = -d / 2;
  return { cuerpo: [B(w, d * .5, h - .03, 0, d * .25, 0, .006), B(w + .0, d * .55, .03, 0, d * .225, h - .03, .006), B(w, d * .56, .06, 0, f + d * .28, z - .06, .006), ...[-1, 1].flatMap(s => [B(.07, d * .56, .1, s * (w / 2 - .035), f + d * .28, z - .02, .006), B(.06, .06, z - .05, s * (w / 2 - .035), f + .05, 0, .006)])], blancas: seq(n).map(i => B(q - .0015, .15, .02, -(w - .14) / 2 + q * (i + .5), f + .1, z - .002, .001)), negras: seq(n).filter(i => ![2, 6].includes(i % 7)).map(i => B(q * .5, .09, .03, -(w - .14) / 2 + q * (i + 1), f + .13, z + .002, .001)) };
}, { lo: .8, hi: 1.3, more: { top } });
D('guitarra', 'Guitarra', 'Ocio', 'suelo', [.4, .34, 1.05], [['caja', 'Caja', 'pino', '#d39a55'], ['mastil', 'Mástil', 'nogal'], ['soporte', 'Soporte', 'negro']], p => {
  const { w, d, h } = p, H = h * .47, z = .1, out = seq(40).map(i => { const a = i / 40 * 2 * Math.PI, s = Math.sin(a), k = s > 0 ? .78 : 1; return [Math.cos(a) * w / 2 * k * (1 - .28 * Math.exp(-((s - .12) ** 2) / .05)), z + H / 2 + H / 2 * s]; }), y = -.05;
  return { caja: [poly(out, .1, y)], mastil: [B(.05, .025, h - z - H * .75, 0, y - .008, z + H * .75, .004), rodY(.004, w * .13, 0, y - .001, z + H * .6), B(.12, .012, .02, 0, y - .004, z + H * .24, .002), B(.075, .02, .14, 0, y - .004, h - .15, .005)], soporte: [...[-1, 1].map(s => leg([s * .04, .07, h * .5], [s * w * .42, -d * .42, 0], .009, .009)), leg([0, .07, h * .5], [0, d * .46, 0], .009, .009), B(w * .6, .15, .014, 0, -.01, z - .02, .003), B(.1, .025, .02, 0, .07, h * .48), B(.016, .016, h * .42, 0, .07, .08)] };
}, { lo: .8, hi: 1.2 });
D('cinta', 'Cinta de correr', 'Ocio', 'suelo', [.8, 1.6, 1.3], [['cuerpo', 'Cuerpo', 'plastico', '#33383c'], ['banda', 'Banda', 'plastico', '#111315'], ['visor', 'Visor', 'plastico', ON]], p => { const { w, d, h } = p; return { cuerpo: [...[-1, 1].flatMap(s => [B(.1, d, .1, s * (w / 2 - .05), 0, .04, .01), leg([s * (w / 2 - .05), d * .32, h - .1], [s * (w / 2 - .05), d * .42, .1], .025, .03, .3), B(.045, d * .3, .045, s * (w / 2 - .05), d * .2, h - .22, .01), B(.1, .1, .05, s * (w / 2 - .05), -d * .4, 0), B(.1, .1, .05, s * (w / 2 - .05), d * .4, 0)]), B(w - .02, .07, .22, 0, d * .32, h - .22, .015), B(w - .08, d * .2, .12, 0, d * .39, .05, .02)], banda: [B(w - .18, d * .84, .06, 0, -d * .06, .065, .01)], visor: [B(w * .4, .008, .1, 0, d * .32 - .037, h - .16)] }; }, { lo: .8, hi: 1.2 });
D('bicicleta', 'Bicicleta estática', 'Ocio', 'suelo', [.5, 1.05, 1.2], [['cuerpo', 'Cuerpo', 'negro'], ['volante', 'Volante', 'acero'], ['sillin', 'Sillín', 'cuero', '#2a2422']], p => {
  const { w, d, h } = p, r = d * .2, y = -d * .24, z = r + .1;
  return { cuerpo: [...[-1, 1].map(s => B(w, .06, .05, 0, s * (d / 2 - .03), 0, .01)), B(.05, d - .06, .05, 0, 0, .03, .01), leg([0, d * .24, h * .72], [0, d * .12, .06], .026, .03), leg([0, -d * .36, h * .88], [0, -d * .27, .06], .024, .028), leg([0, y, z], [0, d * .14, z * .6], .02, .02), rodX(w * .9, .014, 0, -d * .36, h * .88), ...[-1, 1].map(s => leg([s * w * .43, -d * .42, h - .01], [s * w * .43, -d * .36, h * .88 - .01], .014, .014)), rodX(.36, .012, 0, d * .02, z * .9), B(.09, .06, .02, .16, d * .02, z * .9 - .01, .004), B(.09, .06, .02, -.16, d * .02, z * .9 - .01, .004)], volante: [rodX(.05, r, 0, y, z)], sillin: [loft([[0, d * .24, h * .71, .05, .08, .8], [0, d * .24, h * .74, .12, .13, .8], [0, d * .24, h * .77, .1, .12, .8]], 32)] };
}, { lo: .85, hi: 1.2 });
D('camamascota', 'Cama de mascota', 'Ocio', 'suelo', [.7, .55, .18], [['borde', 'Borde', 'lana', '#8a7a68'], ['cojin', 'Cojín', 'lino']], p => ({ borde: [basin(p.w, p.d, p.h, p.w * .13, .03, 0, 0, 0, .7, .94)], cojin: [loft([[0, 0, .02, p.w * .3, p.d * .28, .7], [0, 0, p.h * .55, p.w * .35, p.d * .33, .7], [0, 0, p.h * .7, p.w * .26, p.d * .24, .7]], 40)] }));
D('maleta', 'Maleta', 'Ocio', 'suelo', [.45, .27, .7], [['cuerpo', 'Cuerpo', 'plastico', '#d9a441'], ['detalle', 'Ruedas y asa', 'plastico', NEGRO]], p => { const { w, d, h } = p; return { cuerpo: [B(w, d - .01, h * .82, 0, 0, .05, .03), ...seq(5).map(i => B(.02, d, h * .72, (i - 2) * w * .18, 0, .05 + h * .05, .004))], detalle: [...four(w * .38, d * .34).map(([x, y]) => rodX(.03, .028, x, y, .028)), ...[-1, 1].map(s => B(.014, .014, h * .16, s * w * .18, d * .32, h * .84)), B(w * .42, .022, .022, 0, d * .32, h - .022, .005)] }; });
D('baul', 'Baúl de juguetes', 'Ocio', 'suelo', [.8, .42, .46], [['cuerpo', 'Cuerpo', 'pino'], ['tapa', 'Tapa', 'lacacolor', '#5b8ea6']], p => ({ cuerpo: [B(p.w - .02, p.d - .02, p.h - .035, 0, 0, 0, .004), B(.14, .02, .02, 0, -p.d / 2 + .008, p.h * .6, .004)], tapa: [B(p.w, p.d - .004, .04, 0, 0, p.h - .04, .008)] }), { more: { top } });
D('barbacoa', 'Barbacoa', 'Ocio', 'suelo', [.95, .58, 1.08], [['cuerpo', 'Cuerpo', 'negro'], ['metal', 'Metal', 'acero']], p => { const { w, d, h } = p, W = w * .6; return { cuerpo: [B(W, d - .06, h * .55, 0, .02, .08, .008), loft([[0, .02, h * .62, W / 2, d / 2 - .03, .2], [0, .02, h * .8, W / 2, d / 2 - .04, .2], [0, .04, h * .93, W / 2 - .02, d * .3, .3], [0, .05, h, W / 2 - .06, d * .12, .4]], 40), ...four(W * .42, d * .36).map(([x, y]) => rodX(.03, .045, x, y, .045))], metal: [...[-1, 1].map(s => B(w * .2 + .01, d * .8, .025, s * (w / 2 - w * .1), 0, h * .6, .004)), rodX(W * .7, .012, 0, -d / 2 + .012, h * .78), ...[-1, 1].map(s => rodY(.05, .008, s * W * .3, -d / 2 + .035, h * .78)), ...seq(3).map(i => rodY(.03, .02, (i - 1) * W * .25, -d / 2 + .045, h * .54))] }; });

// ================================================================ Desde una imagen
D('recorte', 'Silueta 3D de una imagen', 'Imagen', 'encima', [.6, .05, .6], [['canto', 'Canto', 'laca', '#e9e4d8']], (p, img) => {
  const o = img?.outline || seq(24).map(i => [Math.cos(i * Math.PI / 12) * .5, .5 + Math.sin(i * Math.PI / 12) * .5]), pts = o.map(([x, y]) => [x * p.w, y * p.h]), y = -p.d / 2;
  return img ? { canto: [poly(pts, p.d - .004, y + .002)], imagen: [y, -y - .0025].map(q => ({ ...poly(pts, .0025, q), fit: [0, 1] })) } : { canto: [poly(pts, p.d, y)] };
}, { lo: .08, hi: 4, more: { img: true, hidden: true, aspect: true } });
D('torneado', 'Objeto torneado de una imagen', 'Imagen', 'encima', [.3, .3, .4], [['cuerpo', 'Cuerpo', 'ceramica']], (p, img) => {
  const q = img?.profile || [.3, .5, .4, .2, .3], L = loft(q.map((r, i) => [0, 0, p.h * i / (q.length - 1), Math.max(.002, r * p.w), Math.max(.002, r * p.w), 1]), 40);
  return img ? { imagen: [{ ...L, fit: [0, 2] }] } : { cuerpo: [L] };
}, { size: p => [p.w, p.w, p.h], lo: .1, hi: 5, more: { img: true, hidden: true, aspect: true } });
D('cartel', 'Póster', 'Decoración', 'pared', [.6, .008, .85], [['papel', 'Papel', 'plastico', '#e8b93c'], ['tinta', 'Tinta', 'plastico', '#123c44']], (p, img) => {
  const { w, d, h } = p, S = B(w, d, h); return img ? { imagen: [fit(S)] } : { papel: [B(w, d - .002, h, 0, .001, 0)], tinta: [rodY(.003, Math.min(w * .3, h * .3), 0, -d / 2 + .0015, h * .62), B(w * .7, .003, h * .05, 0, -d / 2 + .0015, h * .2), B(w * .45, .003, h * .03, 0, -d / 2 + .0015, h * .12)] };
}, { lo: .25, hi: 4, more: { img: true, z: 1.1, thin: 1 } });

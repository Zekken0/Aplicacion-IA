const v = (wall, pos, w) => ({ wall, kind: 'ventana', pos, w });
const door = (wall, pos) => ({ wall, kind: 'puerta', pos, w: .85 });
const c = (id, color) => ({ id, color });

export const PRESETS = {
  Dormitorio: {
    name: 'Dormitorio', room: { w: 4.6, d: 4, h: 2.6, wall: '#c9d6d2', floor: 'roble', openings: [v('o', .3, 1.5), door('e', -1.2)] },
    items: [
      { type: 'alfombra', x: 0, y: .15, p: { w: 2.8, d: 1.9 } },
      { type: 'cama', x: 0, y: 2, p: {} },
      { type: 'mesilla', x: -1.2, y: 2 },
      { type: 'mesilla', x: 1.2, y: 2 }, { type: 'telefono', x: 1.2, y: 1.8 }, { type: 'sobremesa', x: -1.2, y: 1.8, p: { w: .26, h: .42 } },
      { type: 'armario', x: 2.3, y: .75, rot: 270, p: { w: 1.6, puertas: 4, puerta: 'Acanalada' }, m: { cuerpo: c('roble'), frentes: c('roble'), tiradores: c('negro') } },
      { type: 'silla', x: -1.75, y: -1.1, rot: 125, p: { w: .7, d: .72, h: .8, asiento: .4, respaldo: 'Tapizado', brazos: true }, m: { estructura: c('nogal'), asiento: c('terciopelo', '#c0563b') } },
      { type: 'cuadro', x: 0, y: 2, z: 1.4, p: { w: 1.1, h: .7 } }, { type: 'cortinas', x: -2.3, y: .3, rot: 90, p: { w: 2, h: 2.35 } }, { type: 'aire', x: 1.55, y: 2, z: 2.2, p: { w: .8 } },
      { type: 'planta', x: 1.9, y: -1.6, p: { h: 1.2, d: .65 } },
    ],
  },
  Comedor: {
    name: 'Comedor', room: { w: 5, d: 4.2, h: 2.7, wall: '#e4d3c0', floor: 'nogal', openings: [v('n', 0, 2.2), door('o', -1.2)] },
    items: [
      { type: 'alfombra', x: 0, y: 0, p: { w: 3, d: 2.4 }, m: { textil: c('lana', '#2f5d62'), centro: c('lino', '#dfd8c8') } },
      { type: 'mesa', x: 0, y: 0, p: { w: 1.9, d: .95, forma: 'Ovalada', patas: 'Pedestal' }, m: { tablero: c('marmol'), patas: c('negro') } },
      ...[-.45, .45].flatMap(x => [{ type: 'silla', x, y: -.85, rot: 180, p: {}, m: { estructura: c('nogal'), asiento: c('lino') } }, { type: 'silla', x, y: .85, rot: 0, p: {}, m: { estructura: c('nogal'), asiento: c('lino') } }]),
      { type: 'armario', x: 2.5, y: .3, rot: 270, p: { w: 1.8, d: .42, h: .9, puertas: 4, cajones: 0, puerta: 'Enmarcada', tirador: 'Pomo' }, m: { cuerpo: c('nogal'), frentes: c('lacacolor', '#39605f'), tiradores: c('laton') } },
      { type: 'planta', x: -2, y: 1.6, p: { h: 1.5, d: .8 } }, { type: 'frutero', x: 0, y: 0 }, { type: 'colgante', x: 0, y: 0, p: { w: .5, h: 1 } },
      { type: 'radio', x: 2.25, y: .7, rot: 270 }, { type: 'jarron', x: 2.25, y: -.2 }, { type: 'cortinas', x: 0, y: 2.1, p: { w: 2.6, h: 2.4 } }, { type: 'espejo', x: 2.5, y: .3, rot: 270, z: 1.2 },
    ],
  },
  Salón: {
    name: 'Salón', room: { w: 5.4, d: 4.4, h: 2.7, wall: '#eae6dd', floor: 'roble', openings: [v('o', .2, 2), door('e', -1.5)] },
    items: [
      { type: 'alfombra', x: 0, y: -.1, p: { w: 3, d: 2.1 }, m: { textil: c('lana', '#d9a441'), centro: c('lino', '#efe6d5') } },
      { type: 'sofa', x: 0, y: 2.2, p: { w: 2.3 } },
      { type: 'mesa', x: 0, y: .25, p: { w: 1.05, d: .6, h: .36, forma: 'Ovalada', patas: 'Cónicas' }, m: { tablero: c('nogal'), patas: c('nogal') } },
      { type: 'butaca', x: 1.6, y: -.35, rot: 235, m: { estructura: c('nogal'), asiento: c('cuero') } }, { type: 'cuadro', x: 0, y: 2.2, z: 1.35, p: { w: 1.2, h: .75 } }, { type: 'libros', x: .2, y: .25 },
      { type: 'estanteria', x: 2.7, y: 1, rot: 270, p: { w: 1.6, columnas: 3 } },
      { type: 'lampara', x: -1.75, y: 1.8, p: { h: 1.6, d: .45 } }, { type: 'cortinas', x: -2.7, y: .2, rot: 90, p: { w: 2.5, h: 2.4 } },
      { type: 'muebletv', x: -.1, y: -2, rot: 180, p: { w: 1.9 } }, { type: 'televisor', x: -.1, y: -2, rot: 180, p: { w: 1.4, h: .84 } }, { type: 'aire', x: -1.6, y: 2.2, z: 2.3 },
      { type: 'planta', x: -2.2, y: -1.6, p: { h: 1.4, d: .8 } },
    ],
  },
  Cocina: {
    name: 'Cocina', room: { w: 4.2, d: 3.6, h: 2.6, wall: '#efe9dc', floor: 'baldosa', openings: [v('o', .1, 1.3), door('e', -1.1)] },
    items: [
      { type: 'nevera', x: -1.72, y: 1.6 }, { type: 'mueblebajo', x: -.88, y: 1.6 }, { type: 'cocina', x: -.12, y: 1.6 }, { type: 'fregadero', x: .64, y: 1.6 }, { type: 'lavavajillas', x: 1.4, y: 1.6, p: { h: .9 } },
      { type: 'mueblealto', x: -.88, y: 1.7, z: 1.5 }, { type: 'campana', x: -.12, y: 1.6, z: 1.6, p: { w: .58 } }, { type: 'mueblealto', x: 1.1, y: 1.7, z: 1.5, p: { w: 1.6, puertas: 3 } },
      { type: 'isla', x: 0, y: -.25, p: { w: 1.7 } }, { type: 'taburete', x: -.5, y: -1.05 }, { type: 'taburete', x: .1, y: -1.05 }, { type: 'taburete', x: .7, y: -1.05 },
      { type: 'colgante', x: -.45, y: -.25, p: { w: .3 } }, { type: 'colgante', x: .45, y: -.25, p: { w: .3 } }, { type: 'tostadora', x: -1.1, y: 1.6 }, { type: 'cafetera', x: -.7, y: 1.6 }, { type: 'frutero', x: .35, y: -.25 },
      { type: 'telefonoantiguo', x: 1.4, y: 1.6 }, { type: 'reloj', x: 2.1, y: .4, rot: 270 }, { type: 'cubobasura', x: 1.85, y: .7 },
    ],
  },
  Baño: {
    name: 'Baño', room: { w: 3, d: 2.6, h: 2.5, wall: '#bcd3d6', floor: 'baldosa', openings: [door('e', -.7)] },
    items: [
      { type: 'banera', x: -1.1, y: -.1, rot: 90 }, { type: 'lavabo', x: .15, y: 1.2 }, { type: 'espejo', x: .15, y: 1.3, z: 1.15, p: { w: .6, h: .8 } }, { type: 'aplique', x: -.4, y: 1.3, z: 1.6 }, { type: 'aplique', x: .7, y: 1.3, z: 1.6 },
      { type: 'inodoro', x: 1.15, y: 1 }, { type: 'toallero', x: 1.5, y: .15, rot: 270, z: 1 }, { type: 'alfombra', x: .2, y: .2, p: { w: .9, d: .6, forma: 'Redonda' } }, { type: 'cestoropa', x: .2, y: -.95 },
    ],
  },
  Vacía: { name: 'Mi habitación', room: { w: 4.5, d: 4, h: 2.6, openings: [v('n', 0, 1.6)] }, items: [] },
};

// ------------------------------------------------------------ casas de ejemplo
const win = (wall, pos, w, style = 'Normal', extra = {}) => ({ wall, kind: 'ventana', pos, w, style, ...extra }), dr = (wall, pos, style = 'Interior', w = .85, color) => ({ wall, kind: 'puerta', pos, w, style, color });
/** Habitación de una casa a partir de una de ejemplo, con otras medidas y huecos. */
const from = (k, name, level, [x0, y0, x1, y1], openings, more = {}) => ({ name, level, x: (x0 + x1) / 2, y: (y0 + y1) / 2, room: { ...PRESETS[k].room, h: 2.6, ...more.room, w: x1 - x0, d: y1 - y0, openings }, items: more.items || PRESETS[k].items.filter(i => !(more.sin || ['cortinas']).includes(i.type)) });
const garden = [{ type: 'camino', x: -.4, y: -6.9, p: { w: 1.3, d: 3.7 } }, { type: 'escalones', x: -.4, y: -4.66, p: { w: 1.6, d: .7 } }, { type: 'arbol', x: -8, y: -5.6 }, { type: 'arbol', x: 7.8, y: 6.4, p: { w: 3.6, h: 5.2 } }, { type: 'pinoarbol', x: -8, y: 6.4 }, { type: 'arbusto', x: 3.2, y: -4.9 }, { type: 'arbusto', x: 4.3, y: -4.9 }, { type: 'flores', x: -3.4, y: -4.8, p: { w: 2.4 } }, { type: 'farola', x: .9, y: -8 }, { type: 'buzonpie', x: 1, y: -8.6 }];
const A = [-4.92, -.36, .48, 4.04], B = [.6, -.36, 4.8, 4.04], C = [.6, -4.08, 4.8, -.48], E = [-4.92, -4.08, .48, -.48];
export const CASAS = {
  'Casa de una planta': {
    name: 'Casa de una planta', active: 1, house: { roof: { tipo: 'Dos aguas', pitch: 28 }, fence: { tipo: 'Estacas', h: 1, gates: [{ side: 's', pos: -.4, tipo: 'Puerta' }] }, plot: { w: 20, d: 18 }, m: { fachada: { id: 'estuco', color: '#efe3cc' }, tejado: { id: 'teja' }, valla: { id: 'laca', color: '#f4f3ef' }, postes: { id: 'laca', color: '#f4f3ef' } } },
    rooms: [
      from('Salón', 'Salón', 0, A, [win('n', 0, 2), win('o', .3, 1.6), dr('s', .6, 'Hueco sin puerta', 1.6)]),
      from('Dormitorio', 'Dormitorio', 0, B, [win('n', 0, 1.5), win('e', -.6, 1.2)], { sin: ['cortinas', 'silla'] }),
      from('Cocina', 'Cocina', 0, E, [dr('s', 1.8, 'Principal', 1), win('s', -1, 1.8), win('o', 0, 1.2)], { sin: ['reloj'] }),
      from('Baño', 'Baño', 0, C, [win('e', 0, .9, 'Alta'), dr('o', 1.2), dr('n', -1.4)]),
    ],
    yard: [...garden, { type: 'chimeneatejado', x: -2.6, y: 1.4 }, { type: 'mesapicnic', x: 7.4, y: 1 }, { type: 'barbacoa', x: 7.6, y: 3.4 }],
  },
  'Casa de dos plantas': {
    name: 'Casa de dos plantas', active: 1, house: { roof: { tipo: 'Cuatro aguas', pitch: 32 }, fence: { tipo: 'Muro', h: 1, gates: [{ side: 's', pos: -.4, tipo: 'Puerta' }, { side: 's', pos: 7, tipo: 'Portón' }] }, plot: { w: 24, d: 20 }, m: { fachada: { id: 'ladrillo' }, tejado: { id: 'pizarra' }, valla: { id: 'estuco' }, postes: { id: 'hormigon' } } },
    rooms: [
      from('Salón', 'Salón', 0, A, [dr('n', 0, 'Cristalera', 2.6), win('o', .3, 1.6), dr('s', 1.6, 'Hueco sin puerta', 1.4)], { sin: ['cortinas', 'cuadro'] }),
      from('Comedor', 'Comedor', 0, B, [win('n', 0, 1.8), dr('o', -1.2, 'Hueco sin puerta', 1.4)]),
      from('Cocina', 'Cocina', 0, C, [win('s', 0, 1.6), win('e', 0, 1.2), dr('n', 1.4)], { sin: ['reloj', 'telefonoantiguo', 'cubobasura'] }),
      { name: 'Recibidor', level: 0, x: -2.22, y: -2.28, room: { w: 5.4, d: 3.6, h: 2.6, wall: '#e9e2d6', floor: 'roble', openings: [dr('s', 1.82, 'Principal', 1.1), win('s', -1.4, 1.4), dr('e', 1.1)] }, items: [{ type: 'escaleracasa', x: -1, y: 1.2, rot: 90, p: { w: .95, d: 3.3 } }, { type: 'perchero', x: 2.4, y: -.6 }, { type: 'zapatero', x: 0, y: -1.8, rot: 180 }] },
      from('Dormitorio', 'Dormitorio principal', 1, A, [win('n', 1.6, 1.2), win('o', 0, 1.5), dr('s', 1.8)], { sin: ['cortinas'] }),
      from('Dormitorio', 'Dormitorio 2', 1, B, [win('n', 0, 1.5), win('e', 0, 1.2)], { sin: ['cortinas', 'silla'], room: { wall: '#ecd9c4' } }),
      from('Baño', 'Baño', 1, C, [win('e', 0, .9, 'Alta'), win('s', 0, 1, 'Alta'), dr('o', 1), dr('n', 1.6)]),
      { name: 'Distribuidor', level: 1, x: -2.22, y: -2.28, room: { w: 5.4, d: 3.6, h: 2.6, wall: '#e9e2d6', floor: 'roble', openings: [win('s', -1.4, 1.4), win('s', 1.6, 1.2)] }, items: [{ type: 'planta', x: -2, y: -1.2, p: { h: 1.2, d: .6 } }, { type: 'escritorio', x: 0, y: -1.8, rot: 180 }] },
    ],
    yard: [...garden.map(i => ({ ...i, x: i.x * (Math.abs(i.x) > 6 ? 1.2 : 1) })), { type: 'chimeneatejado', x: 2.4, y: 2.6, p: { h: 1.9 } }, { type: 'coche', x: 7.4, y: -4 }, { type: 'piscina', x: 1.5, y: 7.4, p: { w: 6, d: 3 } }, { type: 'tumbona', x: 6, y: 7.4 }, { type: 'tumbona', x: 7, y: 7.4 }, { type: 'sombrilla', x: 6.5, y: 8.4 }],
  },
  Cabaña: {
    name: 'Cabaña', active: 1, house: { roof: { tipo: 'Dos aguas', pitch: 45, alero: .6 }, fence: { tipo: 'Troncos', h: 1, gates: [{ side: 's', pos: 0, tipo: 'Puerta', w: 1.4 }] }, plot: { w: 16, d: 14 }, m: { fachada: { id: 'tablilla', color: '#a5744a' }, tejado: { id: 'pizarra' }, valla: { id: 'pino', color: '#a87d50' }, postes: { id: 'pino', color: '#a87d50' } } },
    rooms: [
      from('Salón', 'Estancia', 0, [-3, -1.9, 2.4, 2.5], [dr('s', 0, 'Principal', 1), win('s', -1.8, 1, 'Cuarterones', { postigos: true, color: '#5b7a5a' }), win('s', 1.8, 1, 'Cuarterones', { postigos: true, color: '#5b7a5a' }), win('o', 0, 1.6, 'Cuarterones')], { room: { wall: '#d8b98f' } }),
      from('Baño', 'Baño', 0, [2.52, -.1, 5.4, 2.5], [win('e', 0, .8, 'Alta'), dr('o', -.9)]),
    ],
    yard: [{ type: 'porche', x: -.3, y: -2.95, p: { w: 4.6, d: 1.7, h: 2.7 }, m: { columnas: c('nogal'), cubierta: c('pizarra'), suelo: c('nogal') } }, { type: 'camino', x: -.3, y: -5.3, p: { w: 1.2, d: 2.8 } }, { type: 'chimeneatejado', x: -2, y: 1.2, p: { h: 2.4 }, m: { cuerpo: c('piedra') } }, { type: 'pinoarbol', x: -6, y: 4.6 }, { type: 'pinoarbol', x: 6.2, y: 5, p: { w: 2.6, h: 6.2 } }, { type: 'pinoarbol', x: -6.2, y: -3.6, p: { w: 1.8, h: 3.9 } }, { type: 'rocas', x: 5, y: -3 }, { type: 'bancojardin', x: 4.2, y: -1.4 }],
  },
};
/** Habitaciones que se pueden añadir a una casa. */
const plain = (name, w, d, extra = {}, items = []) => ({ name, room: { w, d, h: 2.6, wall: '#e9e2d6', floor: 'roble', openings: [win('s', 0, 1.2)], ...extra }, items });
export const ROOMS = {
  'Vacía': plain('Habitación', 3.6, 3.4), Salón: PRESETS.Salón, Comedor: PRESETS.Comedor, Cocina: PRESETS.Cocina, Dormitorio: PRESETS.Dormitorio, Baño: PRESETS.Baño,
  Recibidor: plain('Recibidor', 2.8, 2.4, { openings: [dr('s', 0, 'Principal', 1)] }, [{ type: 'perchero', x: 1.1, y: .8 }, { type: 'zapatero', x: -1.2, y: 0, rot: 90 }]), Pasillo: plain('Pasillo', 3.6, 1.3, { openings: [] }),
  Despacho: plain('Despacho', 3.2, 3, {}, [{ type: 'escritorio', x: 0, y: 1.2 }, { type: 'sillaoficina', x: 0, y: .5, rot: 180 }, { type: 'estanteria', x: 1.4, y: 0, rot: 270 }]),
  Lavadero: plain('Lavadero', 2.4, 2, { floor: 'baldosa' }, [{ type: 'lavadora', x: -.7, y: .7 }, { type: 'secadora', x: 0, y: .7 }]), Garaje: plain('Garaje', 3.6, 5.8, { floor: 'hormigon', openings: [dr('s', 0, 'Garaje', 2.8)] }, [{ type: 'coche', x: 0, y: 0 }]),
};

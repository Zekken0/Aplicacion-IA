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

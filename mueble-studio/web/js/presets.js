const v = (wall, pos, w) => ({ wall, kind: 'ventana', pos, w });
const door = (wall, pos) => ({ wall, kind: 'puerta', pos, w: .85 });
const c = (id, color) => ({ id, color });

export const PRESETS = {
  Dormitorio: {
    name: 'Dormitorio', room: { w: 4.6, d: 4, h: 2.6, wall: '#c9d6d2', floor: 'roble', openings: [v('o', .3, 1.5), door('e', -1.2)] },
    items: [
      { type: 'alfombra', x: 0, y: .15, p: { w: 2.8, d: 1.9 } },
      { type: 'cama', x: 0, y: 2, p: {} },
      { type: 'mesa', x: -1.2, y: 2, p: { w: .45, d: .4, h: .48, grosor: .025, patas: 'Rectas' }, m: { tablero: c('nogal'), patas: c('nogal') } },
      { type: 'mesa', x: 1.2, y: 2, p: { w: .45, d: .4, h: .48, grosor: .025, patas: 'Rectas' }, m: { tablero: c('nogal'), patas: c('nogal') } },
      { type: 'armario', x: 2.3, y: .75, rot: 270, p: { w: 1.6, puertas: 4, puerta: 'Acanalada' }, m: { cuerpo: c('roble'), frentes: c('roble'), tiradores: c('negro') } },
      { type: 'silla', x: -1.75, y: -1.1, rot: 125, p: { w: .7, d: .72, h: .8, asiento: .4, respaldo: 'Tapizado', brazos: true }, m: { estructura: c('nogal'), asiento: c('terciopelo', '#c0563b') } },
      { type: 'lampara', x: -2, y: 1.75, p: { h: 1.6, d: .4 } },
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
      { type: 'planta', x: -2, y: 1.6, p: { h: 1.5, d: .8 } },
      { type: 'lampara', x: 2.1, y: 1.75, p: { h: 1.7, d: .4, pie: 'Base', forma: 'Globo' }, m: { estructura: c('laton') } },
    ],
  },
  Salón: {
    name: 'Salón', room: { w: 5.4, d: 4.4, h: 2.7, wall: '#eae6dd', floor: 'roble', openings: [v('o', .2, 2), door('e', -1.5)] },
    items: [
      { type: 'alfombra', x: 0, y: -.1, p: { w: 3, d: 2.1 }, m: { textil: c('lana', '#d9a441'), centro: c('lino', '#efe6d5') } },
      { type: 'sofa', x: 0, y: 2.2, p: { w: 2.3 } },
      { type: 'mesa', x: 0, y: .25, p: { w: 1.05, d: .6, h: .36, forma: 'Ovalada', patas: 'Cónicas' }, m: { tablero: c('nogal'), patas: c('nogal') } },
      { type: 'silla', x: 1.55, y: -.5, rot: 215, p: { w: .72, d: .74, h: .8, asiento: .38, respaldo: 'Tapizado', brazos: true }, m: { asiento: c('cuero') } },
      { type: 'estanteria', x: 2.7, y: 1, rot: 270, p: { w: 1.6, columnas: 3 } },
      { type: 'lampara', x: -1.75, y: 1.8, p: { h: 1.6, d: .45 } },
      { type: 'planta', x: -2.2, y: -1.6, p: { h: 1.4, d: .8 } },
    ],
  },
  Vacía: { name: 'Mi habitación', room: { w: 4.5, d: 4, h: 2.6, openings: [v('n', 0, 1.6)] }, items: [] },
};

// Catálogo de materiales. `bob` es el acabado que usa el motor de render; el resto, la vista 3D.
const m = (id, name, group, color, rough, metal, tex, bob, extra = {}) =>
  ({ id, name, group, color, rough, metal, tex, bob, ...extra });

export const MATERIALS = [
  m('roble', 'Roble', 'Madera', '#c9a06c', .55, 0, 'wood', '"wood", scale=4, roughness=0.45, clearcoat=0.15'),
  m('nogal', 'Nogal', 'Madera', '#7a5236', .5, 0, 'wood', '"walnut", scale=4, roughness=0.4, clearcoat=0.2'),
  m('pino', 'Pino', 'Madera', '#e0bd88', .6, 0, 'wood', '"wood", scale=3, roughness=0.55'),
  m('fresno', 'Fresno negro', 'Madera', '#3a3532', .5, 0, 'wood', '"wood", scale=4, roughness=0.45'),
  m('laca', 'Laca blanca', 'Laca', '#f1f0ec', .35, 0, null, '"lacado", roughness=0.35, clearcoat=0.3'),
  m('lacacolor', 'Laca de color', 'Laca', '#4f7a78', .35, 0, null, '"lacado", roughness=0.35, clearcoat=0.3'),
  m('acero', 'Acero', 'Metal', '#c4c8cb', .3, 1, null, '"steel", roughness=0.28'),
  m('negro', 'Metal negro', 'Metal', '#26282a', .45, .7, null, '"pintura", metallic=0.6, roughness=0.45'),
  m('laton', 'Latón', 'Metal', '#c99f4e', .27, 1, null, '"brass", roughness=0.25'),
  m('cobre', 'Cobre', 'Metal', '#c47a55', .27, 1, null, '"copper", roughness=0.25'),
  m('lino', 'Lino', 'Tela', '#d9d0c0', .95, 0, 'fabric', '"fabric", roughness=0.95'),
  m('lana', 'Lana', 'Tela', '#7d8587', .95, 0, 'fabric', '"fabric", roughness=0.95'),
  m('terciopelo', 'Terciopelo', 'Tela', '#1f5c5a', .7, 0, 'fabric', '"fabric", roughness=0.7, sheen=1'),
  m('cuero', 'Cuero', 'Tela', '#8d5433', .5, 0, 'leather', '"cuero", roughness=0.5, clearcoat=0.1'),
  m('marmol', 'Mármol', 'Piedra', '#efedea', .2, 0, 'marble', '"marble", roughness=0.15'),
  m('hormigon', 'Hormigón', 'Piedra', '#a9a8a4', .85, 0, 'stone', '"concrete", roughness=0.85'),
  m('ceramica', 'Cerámica', 'Piedra', '#d98f6a', .4, 0, null, '"ceramic", roughness=0.4'),
  m('vidrio', 'Vidrio', 'Otros', '#d8ebe8', .05, 0, null, '"glass", roughness=0.02', { glass: true }),
  m('espejo', 'Espejo', 'Otros', '#e6ecee', .03, 1, null, '"chrome", roughness=0.02'),
  m('plastico', 'Plástico', 'Otros', '#e8b93c', .45, 0, null, '"plastic", roughness=0.4'),
  m('ladrillo', 'Ladrillo', 'Exterior', '#b5674a', .9, 0, 'brick', '"ladrillo", shader="brick", color2="#d8cfc4", scale=4, roughness=0.9'),
  m('piedra', 'Piedra', 'Exterior', '#a39c90', .95, 0, 'rubble', '"concrete", roughness=0.95'),
  m('estuco', 'Estuco', 'Exterior', '#f0e8d8', .95, 0, null, '"yeso", roughness=0.95'),
  m('tablilla', 'Tablilla de madera', 'Exterior', '#dfe5e4', .7, 0, 'siding', '"lacado", roughness=0.7'),
  m('teja', 'Teja', 'Exterior', '#b4553a', .85, 0, 'rooftile', '"teja", roughness=0.85'),
  m('pizarra', 'Pizarra', 'Exterior', '#4c565c', .7, 0, 'slate', '"pizarra", roughness=0.7'),
  m('follaje', 'Follaje', 'Exterior', '#4f8048', .9, 0, 'leaves', '"hoja", roughness=0.9'),
  m('cesped', 'Césped', 'Exterior', '#7fa552', 1, 0, 'leaves', '"cesped", roughness=1'),
  m('agua', 'Agua', 'Exterior', '#3f9fb5', .06, 0, null, '"agua", roughness=0.03, clearcoat=1'),
  m('paja', 'Paja', 'Exterior', '#c2a25c', 1, 0, 'thatch', '"paja", roughness=1'),
  m('panel', 'Panel técnico', 'Exterior', '#e6ebee', .4, .15, 'panel', '"lacado", roughness=0.35, clearcoat=0.3'),
  m('neon', 'Neón', 'Otros', '#35e0ff', .5, 0, null, '"pantalla", roughness=0.9, emission=3', { glow: true }),
  // Internos: no se ofrecen en el selector.
  m('hoja', 'Hoja', '', '#4b7d4a', .7, 0, null, '"hoja", roughness=0.65'),
  m('luz', 'Pantalla', '', '#fff1d6', .9, 0, null, '"pantalla", roughness=0.9, emission=3', { glow: true }),
];
export const MATERIAL = Object.fromEntries(MATERIALS.map(x => [x.id, x]));

export const FLOORS = [
  { id: 'roble', name: 'Tarima de roble', color: '#c8a274', tex: 'planks', rough: .5, bob: '"wood", scale=2.5, plank=0.16, roughness=0.4, clearcoat=0.2' },
  { id: 'nogal', name: 'Tarima oscura', color: '#7d5a40', tex: 'planks', rough: .5, bob: '"wood", scale=2.5, plank=0.16, roughness=0.4, clearcoat=0.2' },
  { id: 'baldosa', name: 'Baldosa clara', color: '#dedbd4', tex: 'tiles', rough: .35, bob: '"baldosa", roughness=0.3' },
  { id: 'hormigon', name: 'Microcemento', color: '#b1afa9', tex: 'stone', rough: .7, bob: '"concrete", roughness=0.7' },
  { id: 'moqueta', name: 'Moqueta', color: '#a7a49c', tex: 'fabric', rough: 1, bob: '"fabric", roughness=1' },
];
export const FLOOR = Object.fromEntries(FLOORS.map(x => [x.id, x]));

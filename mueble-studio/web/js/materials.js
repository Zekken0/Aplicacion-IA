// Catálogo de materiales. `bob` es el acabado que usa el motor de render; el resto, la vista 3D.
const m = (id, name, group, color, rough, metal, tex, bob, extra = {}) =>
  ({ id, name, group, color, rough, metal, tex, bob, ...extra });

const foto = (id, name, archivo, size, medio, rough, hiladas = false) => m(id, name, 'Realista', '#ffffff', rough, 0, null, '"concrete"', { foto: { archivo, size, medio, hiladas } });
const azulejo = (id, name, archivo, size, color, rough) => m(id, name, 'Azulejos', color, rough, 0, null, '"ceramic", roughness=0.3', { foto: { archivo: `azulejos/${archivo}`, size, medio: '#d9d9d9', hiladas: true } });
const tela = (id, name, archivo, size, color, rough) => m(id, name, 'Telas reales', color, rough, 0, null, '"fabric", roughness=0.9', { foto: { archivo: `telas/${archivo}`, size, medio: '#d9d9d9' } });

import { aspecto, variante, vestir, tono, plano } from './aspecto.js';
export const MATERIALS = [
  m('roble', 'Roble', 'Madera', '#c9a06c', .55, 0, 'wood', '"wood", scale=4, roughness=0.45, clearcoat=0.15'),
  m('nogal', 'Nogal', 'Madera', '#7a5236', .5, 0, 'wood', '"walnut", scale=4, roughness=0.4, clearcoat=0.2'),
  m('pino', 'Pino', 'Madera', '#e0bd88', .6, 0, 'wood', '"wood", scale=3, roughness=0.55'),
  m('fresno', 'Fresno negro', 'Madera', '#3a3532', .5, 0, 'wood', '"wood", scale=4, roughness=0.45'),
  m('laca', 'Laca blanca', 'Laca', '#f1f0ec', .35, 0, null, '"lacado", roughness=0.35, clearcoat=0.3', { worn: 'paint' }),
  m('lacacolor', 'Laca de color', 'Laca', '#4f7a78', .35, 0, null, '"lacado", roughness=0.35, clearcoat=0.3', { worn: 'paint' }),
  m('acero', 'Acero', 'Metal', '#c4c8cb', .3, 1, null, '"steel", roughness=0.28', { worn: 'metal' }),
  m('negro', 'Metal negro', 'Metal', '#26282a', .45, .7, null, '"pintura", metallic=0.6, roughness=0.45', { worn: 'metal' }),
  m('laton', 'Latón', 'Metal', '#c99f4e', .27, 1, null, '"brass", roughness=0.25', { worn: 'metal', cu: 'cobre' }),
  m('cobre', 'Cobre', 'Metal', '#c47a55', .27, 1, null, '"copper", roughness=0.25', { worn: 'metal', cu: 'cobre' }),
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
  m('sillar', 'Sillería', 'Exterior', '#b9ac96', .95, 0, 'ashlar', '"concrete", roughness=0.95'),
  m('estuco', 'Estuco', 'Exterior', '#f0e8d8', .95, 0, 'plaster', '"yeso", roughness=0.95'),
  m('tablilla', 'Tablilla de madera', 'Exterior', '#dfe5e4', .7, 0, 'siding', '"lacado", roughness=0.7'),
  m('teja', 'Teja', 'Exterior', '#b4553a', .85, 0, 'rooftile', '"teja", roughness=0.85'),
  m('tablavertical', 'Tablas verticales', 'Exterior', '#eef0ee', .7, 0, 'batten', '"lacado", roughness=0.7'),
  m('chapa', 'Chapa ondulada', 'Exterior', '#8f979a', .45, .35, 'corr', '"lacado", roughness=0.45'),
  m('pizarra', 'Pizarra', 'Exterior', '#4c565c', .7, 0, 'slate', '"pizarra", roughness=0.7'),
  m('follaje', 'Follaje', 'Exterior', '#4f8048', .9, 0, 'leaves', '"hoja", roughness=0.9'),
  m('cesped', 'Césped', 'Exterior', '#7fa552', 1, 0, 'grass', '"cesped", roughness=1'),
  m('agua', 'Agua', 'Exterior', '#3f9fb5', .06, 0, null, '"agua", roughness=0.03, clearcoat=1'),
  m('paja', 'Paja', 'Exterior', '#c2a25c', 1, 0, 'thatch', '"paja", roughness=1'),
  m('panel', 'Panel técnico', 'Exterior', '#e6ebee', .4, .15, 'panel', '"lacado", roughness=0.35, clearcoat=0.3'),
  m('neon', 'Neón', 'Otros', '#35e0ff', .5, 0, null, '"pantalla", roughness=0.9, emission=3', { glow: true }),
  // Fotos de Poly Haven (CC0) en img/realista; en img/castillo, paños de varios metros hechos con ellas sin que se repitan. El color las tiñe: en blanco quedan como son. `hiladas`: siempre horizontales.
  foto('r_sillar', 'Sillar viejo', 'castillo/medieval_blocks_03', 6, '#8f816e', .9, true),
  foto('r_caliza', 'Caliza tosca', 'castillo/medieval_blocks_05', 6, '#ab9782', .9, true),
  foto('r_lajas', 'Lajas de piedra', 'castillo/castle_wall_slates', 6, '#a09480', .9, true),
  foto('r_mamposteria', 'Mampostería vieja', 'castillo/old_stone_wall', 6, '#9c8b76', .92, true),
  foto('r_musgo', 'Piedra con musgo', 'castillo/mossy_stone_wall', 6, '#716759', .95, true),
  foto('r_ladrillo', 'Ladrillo antiguo', 'castillo/castle_brick_07', 6, '#87664f', .9, true),
  foto('r_teja', 'Teja de barro', 'castillo/clay_roof_tiles_03', 5.2, '#90604a', .85, true),
  foto('r_tejavieja', 'Teja con musgo', 'castillo/roof_07', 5, '#766b5c', .9, true),
  foto('r_pizarra', 'Pizarra real', 'castillo/grey_roof_tiles_02', 4.5, '#777977', .7, true),
  foto('r_pizarrafina', 'Pizarra menuda', 'realista/grey_roof_01', 8, '#4c4b48', .75, true),
  foto('r_roca', 'Roca', 'castillo/rock_face_03', 8.1, '#897869', .95),
  foto('r_losas', 'Losas de piedra', 'realista/monastery_stone_floor', 1.8, '#897667', .85),
  foto('r_adoquin', 'Adoquín', 'realista/cobblestone_floor_08', 2, '#928b80', .85),
  foto('r_tablones', 'Tablones viejos', 'realista/weathered_planks', 2, '#50433b', .8),
  // Telas de Poly Haven (CC0) en img/telas, aclaradas para que las tiña cualquier color; mimbre y rejilla son dibujos propios.
  tela('t_borrego', 'Borreguito', 'curly_teddy_natural', 0.5, '#efe4d2', 0.95),
  tela('t_pana', 'Pana', 'ribbed_corduroy', 0.42, '#9a8a6c', 0.95),
  tela('t_terciopelo', 'Terciopelo', 'velour_velvet', 0.6, '#2f5d56', 0.75),
  tela('t_lino', 'Lino grueso', 'rough_linen', 0.42, '#e2d9c8', 0.95),
  tela('t_arpillera', 'Arpillera', 'hessian_230', 0.4, '#c9ad7c', 0.95),
  tela('t_espiga', 'Lana de espiga', 'poly_wool_herringbone', 0.42, '#8d8a84', 0.95),
  tela('t_brocado', 'Brocado', 'floral_jacquard', 0.6, '#7c2f2a', 0.95),
  tela('t_vaquero', 'Vaquera', 'denim_fabric_04', 0.42, '#5b7796', 0.95),
  tela('t_piel', 'Piel', 'brown_leather', 0.6, '#8d5433', 0.5),
  tela('t_cuadros', 'Lana de cuadros', 'wool_boucle', 0.5, '#ffffff', 0.95),
  tela('t_vichy', 'Cuadros vichy', 'gingham_check', 0.5, '#ffffff', 0.95),
  tela('t_mimbre', 'Mimbre', 'mimbre', 0.3, '#d8b27a', 0.7),
  tela('t_rejilla', 'Rejilla', 'rejilla', .2, '#e2c48d', 0.65),
  // Azulejos en img/azulejos: barro, gres, mosaico, gresite y alargado son fotos de Poly Haven (CC0); los demás, dibujos propios. También valen de suelo.
  azulejo('a_metro', 'Azulejo metro', 'metro', 0.9, '#f4f2ec', 0.18),
  azulejo('a_zellige', 'Azulejo artesano', 'zellige', 0.8, '#e9e4d8', 0.15),
  azulejo('a_dedo', 'Azulejo alargado', 'long_white_tiles', 1.1, '#e6e4da', 0.3),
  azulejo('a_hexagono', 'Hexágonos', 'hexagono', 0.9, '#eef0ee', 0.25),
  azulejo('a_gresite', 'Gresite', 'rounded_square_tiled_wall', 1, '#9fc0bd', 0.25),
  azulejo('a_hidraulico', 'Hidráulico azul', 'hidraulico', 0.8, '#ffffff', 0.45),
  azulejo('a_estrella', 'Hidráulico estrella', 'estrella', 0.8, '#ffffff', 0.45),
  azulejo('a_damero', 'Damero', 'damero', 1.2, '#ffffff', 0.3),
  azulejo('a_barro', 'Baldosa de barro', 'terracotta_floor_tiles', 2, '#ffffff', 0.7),
  azulejo('a_gres', 'Gres rústico', 'floor_tiles_08', 1.5, '#ffffff', 0.6),
  azulejo('a_mosaico', 'Mosaico de mármol', 'marble_mosaic_tiles', 1.4, '#ffffff', 0.4),
  // Internos: no se ofrecen en el selector.
  m('hoja', 'Hoja', '', '#4b7d4a', .7, 0, null, '"hoja", roughness=0.65'),
  m('hojareal', 'Hoja natural', '', '#ffffff', .55, 0, null, '"hoja", roughness=0.55', { atlas: true }), // la foto de img/hojas.jpg; el color la tiñe
  m('arte', 'Obra', '', '#ffffff', .62, 0, null, '"hoja", roughness=0.6', { atlas: true, lamina: 'arte' }), // las obras de img/arte.jpg
  m('propio', 'Original', '', '#ffffff', .6, 0, null, '"yeso", roughness=0.6', { propio: true }), // las texturas del propio objeto; el color las tiñe
  m('luz', 'Pantalla', '', '#fff1d6', .9, 0, null, '"pantalla", roughness=0.9, emission=3', { glow: true }),
];
export const MATERIAL = Object.fromEntries(MATERIALS.map(x => [x.id, x]));

export const FLOORS = [
  { id: 'roble', name: 'Tarima de roble', color: '#c8a274', tex: 'planks', rough: .5, bob: '"wood", scale=2.5, plank=0.16, roughness=0.4, clearcoat=0.2' },
  { id: 'nogal', name: 'Tarima oscura', color: '#7d5a40', tex: 'planks', rough: .5, bob: '"wood", scale=2.5, plank=0.16, roughness=0.4, clearcoat=0.2' },
  { id: 'baldosa', name: 'Baldosa clara', color: '#dedbd4', tex: 'tiles', rough: .35, bob: '"baldosa", roughness=0.3' },
  { id: 'hormigon', name: 'Microcemento', color: '#b1afa9', tex: 'stone', rough: .7, bob: '"concrete", roughness=0.7' },
  { id: 'moqueta', name: 'Moqueta', color: '#a7a49c', tex: 'fabric', rough: 1, bob: '"fabric", roughness=1' },
  ...MATERIALS.filter(x => x.group === 'Azulejos'),
];
export const FLOOR = Object.fromEntries(FLOORS.map(x => [x.id, x]));

/** Superficie de un material { id, color, t, w: { e, m } }; null si es liso o lleva una textura importada. */
export function surfaceOf({ id, color, t, w }) {
  const mate = plano();
  const d = MATERIAL[id], kind = !t && (d.tex || (w && d.worn)); return kind ? { kind: variante(kind), color, e: w?.e || 0, m: w?.m || 0, rough: mate ? 1 : d.rough, metal: mate ? 0 : d.metal, cu: d.cu, name: d.name } : null;
}
/** Dibujo que lleva una parte, para calcular sus coordenadas: superficie calculada, foto o nada. */
export const vestido = sel => vestir(sel, MATERIAL[sel.id].foto?.medio);
export const dibujo = raw => { const sel = vestido(raw); return surfaceOf(sel)?.kind || (!sel.t && MATERIAL[sel.id].foto ? 'foto:' + sel.id : null); };
export const floorSurface = (r, w) => r.floorT || FLOOR[r.floor].foto ? null : { kind: variante(FLOOR[r.floor].tex), color: tono(r.floorColor), e: w?.e || 0, m: w?.m || 0, rough: FLOOR[r.floor].rough, metal: 0, name: FLOOR[r.floor].name };
/** Las paredes de dentro van lisas en Realista: el estuco de la foto es de fachada. */
export const paredKind = () => ['Realista', 'Estilizado'].includes(aspecto()) ? 'paint' : 'plaster';
export const wallSurface = (r, w) => r.wallT ? null : { kind: variante(paredKind()), color: tono(r.wall), e: w?.e || 0, m: w?.m || 0, rough: .95, metal: 0, name: 'Pared' };

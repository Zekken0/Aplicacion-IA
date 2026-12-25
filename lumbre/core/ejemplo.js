import { objetoNuevo, elementoNuevo, modeloNuevo } from './schema.js';

export function proyectoVacio(nombre = 'Proyecto sin título') {
  return { version: 1, nombre, objetos: [], pantallas: [] };
}

export function proyectoEjemplo() {
  const p = proyectoVacio('Reino de Brasas');
  const obj = (cambios) => p.objetos.push(objetoNuevo(new Set(p.objetos.map((o) => o.id)), cambios));
  obj({ nombre: 'Espada del Alba', descripcion: 'Forjada con la primera luz del día.', rareza: 'legendario', icono: 'broadsword', nivel: 20, precio: 4500, peso: 3.2,
    atributos: [{ clave: 'ataque', valor: 86 }, { clave: 'fuego', valor: 24 }],
    modelo: { ...modeloNuevo('espada'), largo: 1.2, colorPrincipal: '#f2d9a0', colorDetalle: '#f0a030', brillo: 0.25 } });
  obj({ nombre: 'Hacha de Guerra', rareza: 'raro', ranura: 'dos_manos', icono: 'battle-axe', nivel: 12, precio: 900, peso: 7, atributos: [{ clave: 'ataque', valor: 64 }], modelo: modeloNuevo('hacha') });
  obj({ nombre: 'Bastón Arcano', rareza: 'epico', ranura: 'dos_manos', icono: 'wizard-staff', nivel: 15, precio: 2100, peso: 2, atributos: [{ clave: 'magia', valor: 72 }],
    modelo: { ...modeloNuevo('baston'), colorDetalle: '#9a5be0', brillo: 1.2 } });
  obj({ nombre: 'Escudo de Roble', tipo: 'armadura', ranura: 'mano_izquierda', rareza: 'poco_comun', icono: 'round-shield', nivel: 5, precio: 180, peso: 5, atributos: [{ clave: 'defensa', valor: 22 }],
    modelo: { ...modeloNuevo('escudo'), colorPrincipal: '#7d5534' } });
  obj({ nombre: 'Yelmo de Vigía', tipo: 'armadura', ranura: 'cabeza', rareza: 'raro', icono: 'visored-helm', nivel: 10, precio: 420, peso: 2.5, atributos: [{ clave: 'defensa', valor: 18 }], modelo: modeloNuevo('yelmo') });
  obj({ nombre: 'Coraza de Placas', tipo: 'armadura', ranura: 'torso', rareza: 'epico', icono: 'breastplate', nivel: 18, precio: 1900, peso: 12, atributos: [{ clave: 'defensa', valor: 55 }], modelo: modeloNuevo('coraza') });
  obj({ nombre: 'Poción de Vida', tipo: 'consumible', ranura: 'ninguna', icono: 'health-potion', precio: 25, peso: 0.3, pila: 20, atributos: [{ clave: 'cura', valor: 50 }],
    modelo: { ...modeloNuevo('pocion'), colorPrincipal: '#d23b45', metal: 0, rugosidad: 0.15 } });
  obj({ nombre: 'Lingote de Hierro', tipo: 'material', ranura: 'ninguna', icono: 'metal-bar', precio: 8, peso: 1, pila: 99, atributos: [], modelo: modeloNuevo('lingote') });

  const pantalla = (id, nombre) => {
    const s = { id, nombre, ancho: 1920, alto: 1080, elementos: [] };
    p.pantallas.push(s);
    return (tipo, idEl, cambios) => s.elementos.push(elementoNuevo(tipo, new Set(s.elementos.map((e) => e.id)), { id: idEl, ...cambios }));
  };
  const hud = pantalla('hud_principal', 'HUD principal');
  hud('panel', 'marco_jugador', { x: 40, y: 36, ancho: 540, alto: 150, radio: 14 });
  hud('icono', 'retrato', { x: 62, y: 58, ancho: 104, alto: 104, icono: 'visored-helm', color: '#e8c98a' });
  hud('texto', 'nombre_jugador', { x: 184, y: 48, ancho: 280, alto: 40, texto: 'Aldara', dato: 'jugador.nombre' });
  hud('texto', 'nivel', { x: 484, y: 48, ancho: 80, alto: 40, texto: '20', dato: 'jugador.nivel', fuente: 'Rajdhani', tamano: 34, color: '#f0a030' });
  hud('barra', 'vida', { x: 184, y: 96, ancho: 376, alto: 30, dato: 'jugador.vida', valor: 0.82 });
  hud('barra', 'mana', { x: 184, y: 136, ancho: 376, alto: 22, dato: 'jugador.mana', color: '#3f7fd6', valor: 0.6 });
  hud('ranuras', 'barra_accion', { x: 604, y: 962, ancho: 712, alto: 82, ancla: 'abajo', columnas: 8, filas: 1 });
  hud('barra', 'experiencia', { x: 604, y: 1052, ancho: 712, alto: 10, ancla: 'abajo', dato: 'jugador.experiencia', color: '#f0a030', valor: 0.35, grosorBorde: 0, radio: 5 });
  hud('icono', 'icono_oro', { x: 1688, y: 44, ancho: 44, alto: 44, ancla: 'arriba_derecha', icono: 'coins', color: '#f0c14b' });
  hud('texto', 'oro', { x: 1744, y: 40, ancho: 140, alto: 52, ancla: 'arriba_derecha', texto: '12 480', dato: 'jugador.oro', fuente: 'Rajdhani', tamano: 40 });

  const inv = pantalla('inventario', 'Inventario');
  inv('panel', 'fondo', { x: 460, y: 140, ancho: 1000, alto: 800, ancla: 'centro', radio: 16 });
  inv('texto', 'titulo', { x: 510, y: 166, ancho: 600, alto: 64, ancla: 'centro', texto: 'Inventario', tamano: 44, color: '#e8c98a' });
  inv('ranuras', 'equipo', { x: 510, y: 260, ancho: 212, alto: 540, ancla: 'centro', columnas: 2, filas: 5, separacion: 12 });
  inv('ranuras', 'mochila', { x: 770, y: 260, ancho: 640, alto: 540, ancla: 'centro', columnas: 6, filas: 5, separacion: 10 });
  inv('texto', 'peso', { x: 510, y: 846, ancho: 420, alto: 52, ancla: 'centro', texto: 'Peso 33 / 80', dato: 'inventario.peso', fuente: 'Rajdhani', tamano: 32 });
  inv('boton', 'cerrar', { x: 1210, y: 842, ancho: 200, alto: 60, ancla: 'centro', texto: 'Cerrar' });
  return p;
}

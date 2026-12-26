// Separa en el modelo lo que se abre: un nudo por hoja, cajón o tapa, con el origen en su bisagra.
import * as THREE from 'three';
import { grupoMv } from './meshes.js';
import { asa } from './asas.js';

/** Habitación a la que pertenece una malla, si se sabe. */
const salaDe = o => { for (; o; o = o.parent) if (o.userData.sala !== undefined) return o.userData.sala; return 0; };
const r = v => Math.round(v * 1e4) / 1e4 || 0, V = v => v ? v.toArray().map(r) : null;
/** Reparte las piezas móviles en nudos con el origen en su bisagra. Los nombres valen para todos los niveles. */
export class Hojas {
  constructor() { this.n = new Map(); this.grupos = new Map(); this.lista = []; this.vistas = new Map(); }
  /** Apunta la forma de una pieza para saber luego por dónde se agarra. */
  mira(o, g) { const L = o.userData.mv && this.vistas.get(this.lista.find(q => q.nombre === g.name)); if (L) L.push({ n: o.name, P: o.geometry.attributes.position.array }); }
  /** Con todas las piezas vistas, pone a cada una su agarre. */
  cierra() { for (const [q, L] of this.vistas) if (L.length) q.asa = asa(L, { e: q.eje, d: q.salto, paso: q.puerta }).map(p => p.map(r)); this.vistas.clear(); return this.lista; }
  /** Nudo de una malla móvil, o null si no se mueve. */
  nudo(o, L, lod) {
    const mv = o.userData.mv, lz = o.userData.lz; if (!mv && !lz) return null; const k = o.matrixWorld.elements.map(v => v.toFixed(3)).join() + (lz ? 'luz' : mv.k); if (L.has(k)) return L.get(k);
    let i = this.n.get(k); if (i === undefined && lz) {
      i = this.n.size; this.n.set(k, i); const c = o.getWorldPosition(new THREE.Vector3()); this.grupos.set(k, this.grupos.size);
      this.lista.push({ nombre: `Luz_${String(this.lista.filter(q => q.luz).length + 1).padStart(3, '0')}`, luz: lz.t, color: lz.c, fuerza: lz.f, alcance: lz.a, eje: [0, 1, 0], grados: 0, salto: null, centro: V(c), grupo: this.grupos.get(k), puerta: false, abierta: !!lz.on, sonido: lz.t === 'fuego' ? 'fuego' : 'luz', sala: salaDe(o), ...(lz.tv && { tv: lz.tv }) });
    }
    if (i === undefined) {
      i = this.n.size; this.n.set(k, i); const c = mv.c && mv.c.clone().applyMatrix4(o.parent.matrixWorld), g = c ? V(c).join() : k; if (!this.grupos.has(g)) this.grupos.set(g, this.grupos.size);
      this.lista.push({ nombre: `Abre_${String(this.lista.filter(q => !q.luz).length + 1).padStart(3, '0')}`, eje: V(mv.e), grados: mv.a, salto: V(mv.d), centro: c && V(c), grupo: this.grupos.get(g), puerta: mv.paso, abierta: mv.ab, sonido: mv.s, ...(mv.manda && { manda: true, sala: salaDe(o) }) });
    }
    const g = new THREE.Group(), q = this.lista[i]; if (!lod && !q.luz) this.vistas.set(q, []); g.name = q.nombre + (lod ? `_L${lod}` : ''); o.matrixWorld.decompose(g.position, g.quaternion, g.scale); g.userData = { ...q }; L.set(k, g); return g;
  }
}
/** Una animación por hueco, para los motores que leen las de glTF. */
export function animaciones(root, lista) {
  const by = new Map(); for (const q of lista) { if (q.luz) continue; const g = root.getObjectByName(q.nombre); if (!g) continue; by.has(q.grupo) || by.set(q.grupo, []); by.get(q.grupo).push([g, q]); }
  return [...by.values()].map(L => new THREE.AnimationClip(`Abrir_${L[0][1].nombre.slice(5)}`, .8, L.map(([g, q]) => {
    const T = [0, .2, .4, .6, .8], u = T.map(t => { const k = t / .8; return k * k * (3 - 2 * k); });
    if (q.eje) return new THREE.QuaternionKeyframeTrack(`${g.uuid}.quaternion`, T, u.flatMap(k => g.quaternion.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(...q.eje), q.grados * k * Math.PI / 180)).toArray()));
    const d = new THREE.Vector3(...q.salto).applyQuaternion(g.quaternion); return new THREE.VectorKeyframeTrack(`${g.uuid}.position`, T, u.flatMap(k => g.position.clone().addScaledVector(d, k).toArray()));
  })));
}

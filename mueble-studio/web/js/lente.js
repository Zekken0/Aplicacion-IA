// Sombreado y acabado de imagen de cada aspecto: escalones de luz, contorno, sombras de contacto y cielo real.
import * as THREE from 'three';
import { aspecto, plano, VARIACION } from './aspecto.js';

const C = THREE.ShaderChunk, LUZ = C.lights_physical_pars_fragment, MAPA = C.map_fragment, RUGOSO = C.roughnessmap_fragment, SOMBRA = C.shadowmap_pars_fragment, MAPA_PARS = C.map_pars_fragment;
// Sin repeticiones a la vista: un ruido suave en coordenadas del mundo aclara y oscurece zonas de medio metro a tres.
// Va en el color y en el brillo, como en una pared de verdad: ninguna zona refleja igual que la de al lado.
const RUIDO = `
#if defined( STANDARD )
float variacion() { vec3 pm = ( vec4( - vViewPosition, 0.0 ) * viewMatrix ).xyz + cameraPosition; float q = 0.0, a = 0.6; vec3 p = pm * 0.55;
  for ( int i = 0; i < 3; i ++ ) { vec3 c = floor( p ), f = p - c; f = f * f * ( 3.0 - 2.0 * f ); float r = 0.0; for ( int k = 0; k < 8; k ++ ) { vec3 e = vec3( k & 1, ( k >> 1 ) & 1, k >> 2 ), g = fract( ( c + e ) * vec3( .1031, .1030, .0973 ) ); g += dot( g, g.yzx + 33.33 ); vec3 w = mix( 1.0 - f, f, e ); r += fract( ( g.x + g.y ) * g.z ) * w.x * w.y * w.z; } q += a * r; a *= 0.5; p = p * 2.7 + 7.0; }
  return q; }
#endif
`;
const VARIA = k => `
#if defined( STANDARD ) && defined( USE_MAP )
diffuseColor.rgb *= ${(1 - k / 2).toFixed(3)} + ${k.toFixed(3)} * variacion();
#endif`, BRILLO = k => `
#if defined( STANDARD ) && defined( USE_MAP )
roughnessFactor = clamp( roughnessFactor + ${k.toFixed(3)} * ( variacion() - 0.5 ), 0.04, 1.0 );
#endif`;
// Sombra del sol con penumbra: nítida donde el objeto toca el suelo y cada vez más difusa cuanto más lejos cae.
const PENUMBRA = `#elif defined( SHADOWMAP_TYPE_PCF_SOFT )
  { vec2 uv = shadowCoord.xy, tx = 1.0 / shadowMapSize; vec3 gx = dFdx( shadowCoord.xyz ), gy = dFdy( shadowCoord.xyz ); float det = gx.x * gy.y - gx.y * gy.x; vec2 pl = abs( det ) > 1e-12 ? vec2( gy.y * gx.z - gx.y * gy.z, gx.x * gy.z - gy.x * gx.z ) / det : vec2( 0.0 ); pl = clamp( pl, vec2( - 3.0 ), vec2( 3.0 ) );
    float giro = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ) * 6.2832, busca = clamp( shadowRadius * 0.22, tx.x * 2.0, 0.03 ), suma = 0.0, n = 0.0;
    for ( int i = 0; i < 12; i ++ ) { float a = giro + float( i ) * 2.39996; vec2 o = vec2( cos( a ), sin( a ) ) * sqrt( ( float( i ) + 0.5 ) / 12.0 ) * busca; float z = unpackRGBAToDepth( texture2D( shadowMap, uv + o ) ), lim = shadowCoord.z + dot( o, pl ) - 0.0004; if ( z < lim ) { suma += z; n += 1.0; } }
    if ( n > 0.5 ) { float ancho = clamp( ( shadowCoord.z - suma / n ) * shadowRadius, tx.x * 1.2, busca ), luz = 0.0; for ( int i = 0; i < 20; i ++ ) { float a = giro + float( i ) * 2.39996; vec2 o = vec2( cos( a ), sin( a ) ) * sqrt( ( float( i ) + 0.5 ) / 20.0 ) * ancho; luz += step( shadowCoord.z + dot( o, pl ) - 0.0004, unpackRGBAToDepth( texture2D( shadowMap, uv + o ) ) ); } shadow = luz / 20.0; } }
  `;
const SUAVE = (() => { const i = SOMBRA.indexOf('#elif defined( SHADOWMAP_TYPE_PCF_SOFT )', SOMBRA.indexOf('float getShadow(')), j = SOMBRA.indexOf('#elif defined( SHADOWMAP_TYPE_VSM )', i); return i > 0 && j > 0 ? SOMBRA.slice(0, i) + PENUMBRA + SOMBRA.slice(j) : null; })();
/** ¿El sol hace sombras con penumbra? */
export const penumbra = () => !plano() && !!SUAVE;
const clave = () => plano() ? 'plano' : aspecto();
const antes = THREE.Material.prototype.customProgramCacheKey; THREE.Material.prototype.customProgramCacheKey = function () { return antes.call(this) + clave(); };
/** Prepara el sombreado del aspecto actual; después hay que renovar los materiales. */
export function sombreado() {
  C.lights_physical_pars_fragment = plano() ? LUZ.replaceAll('vec3 irradiance = dotNL * directLight.color;', 'dotNL = 0.62 * smoothstep( 0.03, 0.07, dotNL ) + 0.3 * smoothstep( 0.42, 0.46, dotNL );\n\tvec3 irradiance = dotNL * directLight.color;') : LUZ;
  const [k, b] = VARIACION[aspecto()] || [0, 0]; C.map_fragment = k ? MAPA + VARIA(k) : MAPA; C.roughnessmap_fragment = b ? RUGOSO + BRILLO(b) : RUGOSO; C.map_pars_fragment = MAPA_PARS + (k ? RUIDO : ''); C.shadowmap_pars_fragment = penumbra() ? SUAVE : SOMBRA;
}

const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }';
const BASE = 'varying vec2 vUv; uniform sampler2D prof; uniform vec2 paso, cerca, tam; float inv( vec2 u ) { return 1.0 / cerca.x - texture2D( prof, u ).r * ( 1.0 / cerca.x - 1.0 / cerca.y ); }\n';
const AO = BASE + `uniform float radio;
vec3 punto( vec2 u ) { return vec3( ( u * 2.0 - 1.0 ) * tam, - 1.0 ) / inv( u ); }
void main() {
  float d = texture2D( prof, vUv ).r; if ( d >= 1.0 ) { gl_FragColor = vec4( 1.0 ); return; }
  vec3 p = punto( vUv ), dx1 = punto( vUv + vec2( paso.x, 0.0 ) ) - p, dx2 = p - punto( vUv - vec2( paso.x, 0.0 ) ), dy1 = punto( vUv + vec2( 0.0, paso.y ) ) - p, dy2 = p - punto( vUv - vec2( 0.0, paso.y ) );
  vec3 n = normalize( cross( abs( dx1.z ) < abs( dx2.z ) ? dx1 : dx2, abs( dy1.z ) < abs( dy2.z ) ? dy1 : dy2 ) );
  float t = 0.0, g = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ) * 6.2832; vec2 r = min( vec2( radio ) / ( - p.z * tam * 2.0 ), vec2( 0.16 ) );
  for ( int i = 0; i < 14; i ++ ) { float f = ( float( i ) + 0.5 ) / 14.0, a = g + float( i ) * 2.39996; vec3 v = punto( vUv + vec2( cos( a ), sin( a ) ) * r * sqrt( f ) ) - p; float l = dot( v, v ), k = max( 0.0, dot( n, v ) / sqrt( l + 1e-6 ) - 0.06 ); t += k * max( 0.0, 1.0 - l / ( radio * radio * 1.6 ) ); }
  gl_FragColor = vec4( vec3( clamp( 1.0 - t / 14.0 * 2.6, 0.0, 1.0 ) ), 1.0 );
}`;
const LINEA = BASE + `uniform float grueso;
float borde( float k ) { vec2 e = paso * k; float c = inv( vUv ), x1 = inv( vUv + vec2( e.x, 0.0 ) ), x2 = inv( vUv - vec2( e.x, 0.0 ) ), y1 = inv( vUv + vec2( 0.0, e.y ) ), y2 = inv( vUv - vec2( 0.0, e.y ) ), a = abs( x1 + x2 - 2.0 * c ), b = abs( y1 + y2 - 2.0 * c ), h = c * e.y * tam.y * 2.0, g = min( abs( x1 - c ), abs( x2 - c ) ) + min( abs( y1 - c ), abs( y2 - c ) ); return max( a, b ) / ( h + 1.2 * g ) * smoothstep( 0.008, 0.03, c ); }
// El trazo grueso va por dentro de la figura, y no en piezas tan finas que quedarían todas negras.
float silueta( float k ) { vec2 e = paso * k; float c = inv( vUv ); vec4 t = max( vec4( 0.0 ), c - vec4( inv( vUv + vec2( e.x, 0.0 ) ), inv( vUv - vec2( e.x, 0.0 ) ), inv( vUv + vec2( 0.0, e.y ) ), inv( vUv - vec2( 0.0, e.y ) ) ) ); return max( abs( t.x - t.y ), abs( t.z - t.w ) ) / ( c * e.y * tam.y * 2.0 ); }
float delgado( float k ) { vec2 e = paso * k; float c = inv( vUv ), a = min( c - inv( vUv + vec2( e.x, 0.0 ) ), c - inv( vUv - vec2( e.x, 0.0 ) ) ), b = min( c - inv( vUv + vec2( 0.0, e.y ) ), c - inv( vUv - vec2( 0.0, e.y ) ) ); return max( 0.0, max( a, b ) ) / c; }
void main() { float c = inv( vUv ), px = 2.0 * tam.y * paso.y / max( c, 1e-4 ), l = smoothstep( 0.55, 1.7, borde( 1.0 ) ), fino = 1.0 - 0.8 * smoothstep( 0.002, 0.006, delgado( 2.0 ) + delgado( 4.0 ) ), k = clamp( 0.034 / px, 1.0, grueso ); if ( k > 1.05 ) l = max( l, smoothstep( 2.5, 5.0, min( silueta( k ), borde( k ) * 3.0 ) ) ); l *= fino; gl_FragColor = vec4( vec3( l * mix( 1.0, 0.72, smoothstep( 0.012, 0.05, px ) ) ), 1.0 ); }`;
const FIN = BASE + `uniform sampler2D foto, sombra; uniform float ao, linea, viveza, calor; uniform vec3 tinta;
void main() {
  vec4 q = texture2D( foto, vUv );
  if ( ao > 0.0 ) { float c = inv( vUv ), s = 0.0, w = 0.0; for ( int i = - 2; i < 2; i ++ ) for ( int j = - 2; j < 2; j ++ ) { vec2 u = vUv + ( vec2( i, j ) + 0.5 ) * paso * 2.0; float k = abs( inv( u ) / c - 1.0 ) < 0.03 ? 1.0 : 0.02; s += k * texture2D( sombra, u ).r; w += k; } s /= w; q.rgb *= mix( vec3( 1.0 ), mix( vec3( 0.1, 0.09, 0.1 ), vec3( 1.0 ), s ), ao ); }
  if ( linea > 0.0 ) { float l = 0.0; for ( int i = - 1; i < 2; i ++ ) for ( int j = - 1; j < 2; j ++ ) l += texture2D( sombra, vUv + vec2( i, j ) * paso * 0.8 ).r * ( i == 0 ? 2.0 : 1.0 ) * ( j == 0 ? 2.0 : 1.0 ); l = min( 1.0, l / 16.0 * 1.35 ) * linea; q.rgb = mix( q.rgb, tinta, l ); q.a = max( q.a, l ); }
  float g = dot( q.rgb, vec3( 0.2126, 0.7152, 0.0722 ) ); q.rgb = max( vec3( 0.0 ), mix( vec3( g ), q.rgb, viveza ) ) * vec3( 1.0 + calor, 1.0, 1.0 - calor );
  gl_FragColor = q;
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const RECETA = { Realista: { ao: .85, radio: .9, viveza: 1.04, calor: .02 }, Estilizado: { ao: .5, radio: 1.3, viveza: 1.12, calor: .03 }, Toon: { linea: .85, grueso: 1, viveza: 1.05 }, Cartoon: { linea: 1, grueso: 2, viveza: 1.04 } };

export class Lente {
  constructor(renderer) {
    this.r = renderer; const mat = (f, u, more) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: f, depthTest: false, depthWrite: false, uniforms: Object.fromEntries(['prof', 'paso', 'cerca', 'tam', ...u].map(k => [k, { value: ['paso', 'cerca', 'tam'].includes(k) ? new THREE.Vector2() : k === 'tinta' ? new THREE.Color('#17120f') : 0 }])), ...more });
    this.ao = mat(AO, ['radio'], { toneMapped: false }); this.trazo = mat(LINEA, ['grueso'], { toneMapped: false }); this.fin = mat(FIN, ['foto', 'sombra', 'ao', 'linea', 'viveza', 'calor', 'tinta'], { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.ZeroFactor });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.fin); this.quad.frustumCulled = false; this.escena = new THREE.Scene(); this.escena.add(this.quad); this.ojo = new THREE.Camera(); this.cielos = {};
  }
  suelta() { this.rt?.depthTexture.dispose(); this.rt?.dispose(); this.media?.dispose(); this.rt = this.media = null; }
  /** Dibuja la escena con el acabado del aspecto actual, en el lienzo. */
  render(scene, camera) {
    const r = this.r, q = RECETA[aspecto()]; if (!q) { if (this.rt) this.suelta(); return r.render(scene, camera); }
    const s = r.getDrawingBufferSize(new THREE.Vector2()); const mitad = q.linea ? 1 : 2; if (!this.rt || this.rt.width !== s.x || this.rt.height !== s.y || this.mitad !== mitad) {
      this.mitad = mitad;
      this.suelta(); this.rt = new THREE.WebGLRenderTarget(s.x, s.y, { type: THREE.HalfFloatType, samples: 4 }); this.rt.depthTexture = new THREE.DepthTexture(s.x, s.y, THREE.FloatType); this.media = new THREE.WebGLRenderTarget(Math.ceil(s.x / mitad), Math.ceil(s.y / mitad), { depthBuffer: false });
    }
    const t = Math.tan(camera.fov * Math.PI / 360); for (const m of [this.ao, this.trazo, this.fin]) { const u = m.uniforms; u.prof.value = this.rt.depthTexture; u.paso.value.set(1 / s.x, 1 / s.y); u.cerca.value.set(camera.near, camera.far); u.tam.value.set(t * camera.aspect, t); }
    const u = this.fin.uniforms; for (const k of ['ao', 'linea', 'viveza', 'calor']) u[k].value = q[k] ?? 0; this.trazo.uniforms.grueso.value = (q.grueso || 1) * Math.max(1, s.y / 900); u.foto.value = this.rt.texture; u.sombra.value = this.media.texture; this.ao.uniforms.radio.value = q.radio || 0;
    r.setRenderTarget(this.rt); r.clear(); r.render(scene, camera); if (q.ao || q.linea) { this.quad.material = q.ao ? this.ao : this.trazo; r.setRenderTarget(this.media); r.render(this.escena, this.ojo); }
    r.setRenderTarget(null); this.quad.material = this.fin; r.render(this.escena, this.ojo);
  }
  /** Cielo con nubes para el aspecto realista: { fondo, luz }, o null mientras se carga. */
  cielo(cual, listo) {
    const c = this.cielos[cual]; if (c) return c.fondo ? c : null; const q = this.cielos[cual] = {};
    new THREE.TextureLoader().load(new URL(`../img/foto/cielo_${cual}.webp`, import.meta.url).href, t => { t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace; const pm = new THREE.PMREMGenerator(this.r); q.luz = pm.fromEquirectangular(t).texture; pm.dispose(); q.fondo = t; listo(); });
    return null;
  }
}

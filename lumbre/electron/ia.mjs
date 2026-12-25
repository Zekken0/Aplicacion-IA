import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { z } from 'zod';
import { forjar, guiaBob, leeArchivos } from './bob.mjs';
import { ANCLAS, BASES, FUENTES, RANURAS, RAREZAS, TIPOS, TIPOS_IMAGEN } from '../core/schema.js';

const claves = (o) => z.enum(Array.isArray(o) ? o : Object.keys(o));
const PantallaIA = z.object({
  nombre: z.string(),
  elementos: z.array(z.object({
    nombre: z.string(), tipo: claves(TIPOS_IMAGEN), ancla: claves(ANCLAS),
    x: z.number(), y: z.number(), ancho: z.number(), alto: z.number(),
    texto: z.string(), icono: z.string(), dato: z.string(), fuente: claves(FUENTES), tamano: z.number(),
    color: z.string(), fondo: z.string(), borde: z.string(), grosorBorde: z.number(), radio: z.number(), valor: z.number(),
    columnas: z.number(), filas: z.number(), separacion: z.number(),
  })),
});
const ObjetoIA = z.object({
  nombre: z.string(), descripcion: z.string(), tipo: claves(TIPOS), ranura: claves(RANURAS), rareza: claves(RAREZAS), icono: z.string(),
  nivel: z.number(), precio: z.number(), peso: z.number(), pila: z.number(),
  atributos: z.array(z.object({ clave: z.string(), valor: z.number() })),
  modelo: z.object({
    base: claves(BASES), largo: z.number(), ancho: z.number(), grosor: z.number(),
    colorPrincipal: z.string(), colorSecundario: z.string(), colorDetalle: z.string(), metal: z.number(), rugosidad: z.number(), brillo: z.number(),
  }),
});

const SISTEMA_PANTALLA = `Conviertes imágenes de referencia de interfaces de videojuegos en elementos editables. Reconstruye solo la interfaz e ignora la escena del juego que se vea detrás.

- Coordenadas y tamaños en píxeles absolutos de la imagen, con origen arriba a la izquierda. La posición es la esquina superior izquierda del elemento.
- Ordena los elementos de atrás hacia delante: primero los fondos, después lo que va encima.
- tipo: panel (marco o fondo), barra (vida, maná, experiencia; "color" es el relleno y "valor" va de 0 a 1), texto, boton, icono, ranuras (rejilla de casillas de inventario o de habilidades). Una rejilla entera es un solo elemento "ranuras" con sus columnas, filas y separación, no un elemento por casilla.
- ancla: el borde o esquina de la pantalla al que debe quedar pegado el elemento si cambia la resolución.
- Colores en #RRGGBB, o #RRGGBBAA si hay transparencia. Usa #00000000 para lo que no tenga fondo o borde.
- icono: dos o tres palabras en inglés que describan el dibujo ("health potion", "crossed swords"); vacío si no es un icono.
- fuente: la más parecida de la lista. tamano: altura de la letra en píxeles.
- dato: qué variable del juego muestra, por ejemplo "jugador.vida"; vacío si es decorativo.
- Rellena los campos que no apliquen con cadena vacía, 0 o 1.`;
const SISTEMA_OBJETO = `Diseñas objetos para videojuegos a partir de una descripción, de una imagen de referencia o de ambas. Escribe el nombre y la descripción en el idioma de la petición.

- modelo.base: el modelo 3D base que mejor encaje; "ninguno" si no encaja ninguno. largo, ancho y grosor son multiplicadores de 0.3 a 3 (1 es lo normal).
- En las armas, colorPrincipal es la hoja o cabeza, colorSecundario el mango y colorDetalle los adornos. Si hay imagen, toma de ella los colores y las proporciones.
- metal y rugosidad van de 0 a 1; brillo es la luz que emiten los adornos, de 0 a 3.
- Colores en #RRGGBB. icono: dos o tres palabras en inglés que describan el dibujo.
- atributos: claves cortas en minúsculas, como "ataque" o "defensa".`;

const cliente = (clave) => new Anthropic({ apiKey: clave });

function explicar(error) {
  if (error instanceof Anthropic.AuthenticationError) return 'La clave de API no es válida. Revísala en Ajustes.';
  if (error instanceof Anthropic.PermissionDeniedError) return 'Tu clave no tiene permiso para usar este modelo.';
  if (error instanceof Anthropic.RateLimitError) return 'Has llegado al límite de uso. Espera un momento y prueba otra vez.';
  if (error instanceof Anthropic.APIConnectionError) return 'No hay conexión con el servicio de IA.';
  if (error instanceof Anthropic.APIError) return `El servicio de IA devolvió un error: ${error.message}`;
  return `La IA no devolvió un resultado utilizable. Prueba otra vez. (${error.message})`;
}

function revisarFinal(r) {
  if (r.stop_reason === 'refusal') throw new Error('La IA no quiso procesar esta petición. Prueba con otra imagen o descripción.');
  if (r.stop_reason === 'max_tokens') throw new Error('La respuesta es demasiado larga. Pide algo más simple o recorta la imagen por zonas.');
  if (r.stop_reason !== 'end_turn') throw new Error('La IA no devolvió un resultado utilizable. Prueba otra vez.');
}

async function pedir({ clave, modelo, sistema, formato, texto, imagen }) {
  const content = [];
  if (imagen) content.push({ type: 'image', source: { type: 'base64', media_type: 'image/png', data: imagen.datos } });
  content.push({ type: 'text', text: texto });
  let r;
  try {
    r = await cliente(clave).messages.stream({
      model: modelo, max_tokens: 64000, system: sistema,
      messages: [{ role: 'user', content }],
      output_config: { format: zodOutputFormat(formato) },
    }).finalMessage();
  } catch (error) { throw new Error(explicar(error)); }
  revisarFinal(r);
  if (!r.parsed_output) throw new Error('La IA no devolvió un resultado utilizable. Prueba otra vez.');
  return r.parsed_output;
}

export const imagenAPantalla = ({ clave, modelo, imagen, notas }) => pedir({
  clave, modelo, imagen, sistema: SISTEMA_PANTALLA, formato: PantallaIA,
  texto: `La imagen mide ${imagen.ancho}x${imagen.alto} píxeles. Reconstruye su interfaz.${notas ? `\n\nIndicaciones: ${notas}` : ''}`,
});
export const crearObjeto = ({ clave, modelo, imagen, notas }) => pedir({
  clave, modelo, imagen, sistema: SISTEMA_OBJETO, formato: ObjetoIA, texto: notas || 'Crea el objeto que se ve en la imagen.',
});

/** Modelos de la cuenta que admiten imágenes, del más nuevo al más antiguo. */
export async function listarModelos(clave) {
  try {
    const lista = [];
    for await (const m of cliente(clave).models.list()) {
      if (m.capabilities?.image_input?.supported && m.capabilities?.structured_outputs?.supported) lista.push({ id: m.id, nombre: m.display_name });
    }
    return lista;
  } catch (error) { throw new Error(explicar(error)); }
}

const SISTEMA_FORJA = `Modelas objetos 3D detallados para videojuegos escribiendo guiones para el programa Bob. Responde con el guion completo en un único bloque de código y nada más.

- Construye el objeto con piezas con nombre, cada una con su mat(...). Los nombres van en minúsculas y sin acentos; las piezas auxiliares empiezan por "_".
- Busca una silueta reconocible y detalle real: biseles, curvas, molduras, remaches, grabados, gemas, correas. Usa perfiles, sweep, loft o revolve cuando una caja o un cilindro se quedarían cortos.
- Las piezas deben tocarse o solaparse un poco; nada flotando.
- Medidas en metros y a tamaño real. El frente mira hacia -Y y el eje Z va hacia arriba. Un arma va vertical, con la punta hacia +Z y el origen en la empuñadura.
- Es para un juego: no pases de unas 30000 caras en total. En piezas pequeñas usa pocos segmentos.
- Al juego solo llegan color, metallic, roughness, alpha y emissive. No dependas de texturas ni de shaders, y no cargues archivos externos.
- No añadas ground, camera, light, world ni render: la vista previa se encuadra sola.`;

export function sacarGuion(contenido) {
  const texto = contenido.filter((b) => b.type === 'text').map((b) => b.text).join('');
  return (/```[^\n]*\n([\s\S]*?)```/.exec(texto)?.[1] ?? texto).trim();
}

/** Escribe un guion, lo ejecuta y deja que la IA corrija los fallos. Con `revisar`, mira el resultado y lo mejora una vez. */
export async function forjarConIA({ clave, modelo, programa, notas, imagen, guion, revisar }) {
  const c = cliente(clave);
  const system = [{ type: 'text', text: `${SISTEMA_FORJA}\n\n<guia_de_bob>\n${await guiaBob(programa)}\n</guia_de_bob>`, cache_control: { type: 'ephemeral' } }];
  const png = (datos) => ({ type: 'image', source: { type: 'base64', media_type: 'image/png', data: datos } });
  const messages = [{
    role: 'user', content: [
      ...(imagen ? [png(imagen.datos)] : []),
      { type: 'text', text: guion ? `Guion actual:\n\`\`\`\n${guion}\n\`\`\`\n\nCambios que quiero: ${notas || 'acércalo a la imagen.'}` : `Modela este objeto${imagen ? ', tomando la imagen como referencia' : ''}: ${notas || 'el de la imagen'}` },
    ],
  }];
  let mejor = null, ultimoError = '', porRevisar = revisar;
  for (let intento = 0; intento < 5; intento++) {
    let r;
    try { r = await c.messages.stream({ model: modelo, max_tokens: 64000, system, messages }).finalMessage(); revisarFinal(r); }
    catch (error) {
      if (mejor) return mejor; // La pieza ya existe: un fallo al pulirla no debe perderla.
      throw error instanceof Anthropic.APIError ? new Error(explicar(error)) : error;
    }
    messages.push({ role: 'assistant', content: r.content });
    const nuevo = sacarGuion(r.content);
    const pieza = nuevo.length > 60000 ? { error: 'el guion es demasiado largo' }
      : leeArchivos(nuevo) ? { error: 'el guion no puede cargar archivos ni texturas externas' } : await forjar(programa, nuevo);
    if (pieza.error) {
      ultimoError = pieza.error;
      messages.push({ role: 'user', content: `Bob no pudo ejecutar el guion:\n${pieza.error}\n\nCorrígelo y devuelve el guion completo.` });
      continue;
    }
    mejor = { guion: nuevo, ...pieza };
    if (!porRevisar) return mejor;
    porRevisar = false;
    messages.push({ role: 'user', content: [png(pieza.imagen.toString('base64')), { type: 'text', text: `Así ha quedado.${pieza.avisos.length ? ` Avisos de Bob: ${pieza.avisos.join('; ')}.` : ''} Compáralo con lo pedido, corrige proporciones, huecos y piezas mal colocadas, y añade el detalle que falte. Devuelve el guion completo.` }] });
  }
  if (mejor) return mejor;
  throw new Error(`La IA no consiguió un modelo válido tras varios intentos. Último error de Bob: ${ultimoError}`);
}

"""Textos de aprendizaje (HTML para QTextBrowser)."""
from html import escape

from .properties import BY_GROUP, COSTS, GROUPS

GUIDE = """
<h2>De principiante a profesional</h2>
<p>Un efecto profesional no es una partícula con muchos ajustes: son <b>varias capas sencillas</b> que cumplen papeles distintos.
Abre cualquier prefab, pulsa <b>Solo</b> en cada capa y mira qué aporta por separado.</p>

<h3>1. Las cinco capas de casi todo efecto</h3>
<table cellpadding="5">
<tr><td><b>Destello</b></td><td>Un instante muy brillante. Atrae la mirada. Dura 0.1–0.25 s.</td></tr>
<tr><td><b>Cuerpo</b></td><td>La masa principal: fuego, agua, energía. Da la silueta y el color.</td></tr>
<tr><td><b>Onda o anillo</b></td><td>Explica el alcance. Crece rápido y frena.</td></tr>
<tr><td><b>Detalle</b></td><td>Chispas, escombros y motas. Pequeñas, dispersas y con variación.</td></tr>
<tr><td><b>Residuo</b></td><td>Humo, grietas o brasas que quedan cuando todo termina.</td></tr>
</table>

<h3>2. El tiempo lo es todo</h3>
<p>Piensa en tres momentos: <b>anticipación</b> (la energía se junta), <b>impacto</b> (todo ocurre en 1–3 fotogramas) y
<b>disipación</b> (se deshace despacio). La anticipación avisa al jugador, el impacto da la fuerza y la disipación da la calidad.
En la línea de tiempo, cada barra es una capa: si todas empiezan y acaban igual, el efecto se verá plano.</p>

<h3>3. Contraste</h3>
<ul>
<li><b>De tamaño:</b> una capa enorme y suave, una mediana con forma y una diminuta.</li>
<li><b>De brillo:</b> solo una o dos capas muy brillantes. Si todo brilla, nada destaca.</li>
<li><b>De velocidad:</b> sale muy rápido y frena de golpe (velocidad alta + resistencia alta).</li>
<li><b>De bordes:</b> mezcla formas nítidas con otras difusas.</li>
</ul>

<h3>4. Color</h3>
<p>Elige un color principal y muévelo hacia un tono vecino al envejecer: amarillo → naranja → rojo, o blanco azulado → celeste → azul.
Evita el blanco puro como color inicial; el brillo ya lo aclara. Prueba el efecto sobre fondo claro: si desaparece, añade debajo una capa Alfa oscura.</p>

<h3>5. Cómo crear tu primer efecto</h3>
<ol>
<li>Pulsa <b>Nuevo</b> y elige un material en la pestaña <b>Materiales</b>.</li>
<li>Decide primero <b>duración</b>, <b>velocidad</b> y <b>tamaño</b>. Todavía no toques lo demás.</li>
<li>Añade una segunda capa que contraste con la primera y desplázala un poco en el tiempo.</li>
<li>Ajusta el color y, al final, la cantidad.</li>
<li>Reduce la velocidad de la vista a 0.25× y busca saltos o cortes bruscos.</li>
<li>Mira el medidor de rendimiento y quita todo lo que no se eche de menos.</li>
</ol>

<h3>6. Cómo mejorar un prefab</h3>
<ol>
<li>Lee «Cómo se hace» para entender el papel de cada capa.</li>
<li>Usa <b>Herramientas → Cambiar tono</b> para crear variantes de otro elemento en segundos.</li>
<li>Cambia <b>una sola cosa cada vez</b> y compara con Ctrl+Z y Ctrl+Y.</li>
<li>Guarda el resultado con <b>★ A mi biblioteca</b>.</li>
</ol>

<h3>7. Errores comunes</h3>
<ul>
<li>Todas las partículas nacen y mueren a la vez: sube «Variación de duración».</li>
<li>Se nota la textura repetida: sube «Ángulo aleatorio» y «Variación de tamaño».</li>
<li>Las partículas desaparecen de golpe: usa «Desaparición gradual» o «Escala al morir» en 0.</li>
<li>El efecto parece flotar: añade una luz o una marca en el suelo.</li>
<li>Todo se ve blanco: baja «Intensidad de brillo» o la cantidad en capas aditivas.</li>
</ul>

<h3>8. Combos que se sienten bien</h3>
<p>Un combo no es una lista de efectos: es <b>ritmo</b>. En la pestaña <b>Combo</b> cada golpe tiene su momento, su sacudida y su pausa.</p>
<table cellpadding="5">
<tr><td><b>Tipo de golpe</b></td><td><b>Pausa de impacto</b></td><td><b>Sacudida</b></td></tr>
<tr><td>Ligero</td><td>0.03–0.06 s (2–4 fotogramas)</td><td>0.05–0.15</td></tr>
<tr><td>Medio</td><td>0.08–0.13 s (5–8 fotogramas)</td><td>0.2–0.4</td></tr>
<tr><td>Pesado</td><td>0.13–0.2 s (8–12 fotogramas)</td><td>0.5–0.7</td></tr>
<tr><td>Remate o jefe</td><td>0.2–0.33 s (12–20 fotogramas)</td><td>0.8–1</td></tr>
</table>
<p>Son puntos de partida: cada juego usa los suyos. Por encima de 0.33 s la pausa se confunde con un fallo.</p>
<ul>
<li><b>Varía la trayectoria:</b> cambia el ladeo en cada golpe. Dos cortes iguales seguidos parecen un error.</li>
<li><b>Acelera y calla:</b> junta los golpes del centro y deja 0.2–0.3 s de silencio antes del remate.</li>
<li><b>Escala:</b> cada golpe un poco mayor que el anterior; el remate, con diferencia.</li>
<li><b>El contacto no es el inicio:</b> la hoja aparece antes. Las chispas y la pausa van cuando cruza al enemigo.</li>
<li><b>Un color para el combo y otro para el remate.</b> El arma se reconoce por su tono.</li>
<li><b>Muchos golpes, poco detalle:</b> con 16 cortes, cada uno debe ser fino y breve.</li>
</ul>

<h3>9. Romper el terreno</h3>
<ol>
<li><b>Terreno:</b> malla que hunde el centro y levanta el borde. Usa aceleración de escala 8–10 para que ocurra de golpe.</li>
<li><b>Bloques grandes</b> alrededor, con resistencia muy alta: brotan y se quedan clavados. Tapan la unión con el suelo.</li>
<li><b>Escombros</b> con gravedad 13–16 y «Rebota».</li>
<li><b>Polvo</b> en el mismo instante: esconde el cambio.</li>
<li><b>Fisuras</b> brillantes que se enfrían y permanecen: el escenario recuerda el golpe.</li>
</ol>
<p>Para que una grieta avance, repite el mismo tramo más lejos y un poco más tarde (0.08–0.12 s). Nada viaja de verdad: lo hace el retraso.</p>

<h3>10. Leer el estilo de tus juegos favoritos</h3>
<p>Copiar un efecto enseña poco; entender por qué funciona enseña mucho. Las categorías <b>Estilo anime</b>, <b>Estilo soulslike</b> y
<b>Acción y leyendas</b> recrean esos lenguajes con diseños propios. No contienen archivos de los juegos.</p>
<table cellpadding="5">
<tr><td><b>Anime</b></td><td>Bandas de color planas, siluetas claras y nubes que se encogen en vez de desvanecerse. Usa «Estilo anime» y «Degradado por calor».</td></tr>
<tr><td><b>Soulslike</b></td><td>Casi todo es oscuro y sobrio; un solo color intenso avisa del peligro. Anticipación larga y consecuencias en el suelo.</td></tr>
<tr><td><b>Acción rápida</b></td><td>Efectos de menos de medio segundo, muy contrastados. Refracción y fotograma de impacto solo en los remates.</td></tr>
<tr><td><b>Tinta y grabado</b></td><td>Dos o tres colores, formas de pincel y mucho espacio vacío.</td></tr>
</table>
<ul>
<li><b>Prepara, golpea, relaja:</b> preparación larga, golpe de un instante y relajación larga. Es el ritmo de la animación japonesa.</li>
<li><b>Primario y secundario:</b> lo que indica el peligro va nítido y contrastado; el adorno, borroso y tenue.</li>
<li><b>Fotograma de impacto:</b> una imagen en alto contraste durante unas centésimas. Uno por combo basta.</li>
<li><b>Refracción:</b> dobla el aire sin añadir brillo. Resulta ideal cuando la pantalla ya está llena de luz.</li>
</ul>
<p>Para aprender más: <a href='https://nexus.leagueoflegends.com/en-us/2017/10/dev-leagues-vfx-style-guide/'>guía de VFX de League of Legends</a>,
<a href='https://80.lv/articles/creating-stylized-combat-vfx-in-the-zelda-style/'>VFX al estilo Zelda</a>,
<a href='https://blog.playstation.com/2021/01/12/how-stunning-visual-effects-bring-ghost-of-tsushima-to-life/'>el viento de Ghost of Tsushima</a> y
<a href='https://jbsiraudin.github.io/blog/demon-slayer-visual-grammar'>la gramática visual de Demon Slayer</a>.</p>

<h3>11. Sonido</h3>
<p>El sonido es la mitad del impacto. Va en archivos aparte: el efecto solo guarda <b>qué</b> suena, <b>cuándo</b> y <b>cómo</b>. Todo está en la pestaña <b>Sonido</b>.</p>
<table cellpadding="5">
<tr><td><b>Ataque</b></td><td>El chasquido inicial. Dice «ha golpeado».</td></tr>
<tr><td><b>Cuerpo</b></td><td>Lo que identifica el golpe: metal, fuego, hielo, roca.</td></tr>
<tr><td><b>Peso</b></td><td>Graves. Solo en golpes fuertes: si todo retumba, nada pesa.</td></tr>
<tr><td><b>Cola</b></td><td>Lo que queda: escombros, eco, cristales.</td></tr>
</table>
<ul>
<li><b>Alinea por el pico.</b> Muchos sonidos tardan en llegar a su punto fuerte; «Alineación: Pico» lo hace coincidir con el contacto.</li>
<li><b>El silbido va antes.</b> Coloca el aire de la hoja 0.04–0.08 s antes del golpe.</li>
<li><b>Usa variantes.</b> Con 3 o más y un poco de variación de tono, el combo deja de sonar a metralleta.</li>
<li><b>Un protagonista por golpe.</b> Los demás, entre 6 y 14 dB por debajo.</li>
<li><b>Aprovecha el silencio.</b> Una carga que sube y un instante de vacío hacen que el remate suene el doble de fuerte.</li>
<li><b>Escucha con altavoces pequeños.</b> Los graves profundos no se oyen en un móvil: el golpe debe entenderse sin ellos.</li>
</ul>
<p>Para empezar rápido, pulsa <b>Sonido automático</b> o elige una <b>Combinación</b>, y luego cambia lo que no te guste.</p>

<h3>12. Rendimiento</h3>
<p>Lo que más cuesta no es el número de partículas, sino <b>cuántos píxeles pintan unas encima de otras</b>.
Diez nubes de humo que llenan la pantalla pesan más que mil chispas. Por orden, prueba a: reducir tamaño, reducir cantidad, acortar duración y unir capas parecidas.</p>

<h3>13. Accesibilidad</h3>
<p>Evita más de tres destellos por segundo a pantalla completa, ya que pueden afectar a personas fotosensibles.
Ofrece en tu juego opciones para quitar la sacudida, la pausa y el fotograma de impacto. No uses solo el color para comunicar peligro: acompáñalo de forma y movimiento.</p>

<h3>14. Portales y combinaciones</h3>
<p>Un portal tiene tres partes: <b>silueta</b> (textura «forma_…»), <b>mundo interior</b> (lo que se ve al otro lado) y <b>borde</b> (energía que separa los dos lugares).
Cambia «Mundo interior» para llevarlo a otro sitio y «Giro del mundo» para encuadrarlo. En una capa «Esfera» crea una bola de cristal; en una «Suelo» sin inclinar, un agujero hacia otro cielo.</p>
<p>Con <b>Herramientas → Combinar con otro efecto…</b> puedes mezclar cualquier prefab con el actual: un dragón que sale de un portal, un combo dentro de un aura o dos definitivas seguidas.
Elige cuándo empieza, dónde, a qué tamaño y con qué tono. Regla práctica: que solo uno sea protagonista; baja la opacidad o la escala del otro.</p>
<h3>15. Combos largos sin aburrir</h3>
<p>Agrupa los golpes en oleadas, deja una pausa corta entre ellas y aumenta el tamaño poco a poco. Haz que los golpes dibujen una figura, cambia de eje antes del remate y guarda el silencio más largo para el final.
Estudia «Eclipse de veintisiete golpes», «Danza del estoque» y «Último asalto».</p>

<h3>16. Dragones, cintas y cadenas</h3>
<p>Tres geometrías se mueven por un <b>recorrido</b> (sección «Trayectoria»): <b>Cinta</b>, <b>Dragón</b> y <b>Cubo</b>.</p>
<ul><li><b>Cinta:</b> usa la textura «hilos» y sube la ondulación. El brillo aparece solo, donde los hilos se juntan. Superpón dos o tres con distinto ángulo.</li>
<li><b>Dragón:</b> sus tres colores son una paleta: cuerpo, melena y cuernos. «Longitud ocupada» controla cuánto mide respecto a la curva. Con recorridos abiertos emerge desde el punto inicial.</li>
<li><b>Cubo:</b> colores para aristas, cara iluminada y cara en sombra. Con un recorrido forma una cadena; sin él, son partículas sólidas.</li></ul>
<p><b>Dispersión de color</b> tiñe de arcoíris el borde de una capa, y <b>Prisma en pantalla</b> (en «Combo») lo hace con toda la imagen durante un golpe. Úsalos poco: son la guinda.</p>
<p>Receta de una definitiva: escenario (cielo, nubes) → criatura que entra → pausa → rayo e impacto → consecuencias lentas. Estúdiala en «Dragón de jade».</p>

<h3>17. Escenas de cine</h3>
<p><b>Cámara cinematográfica:</b> coloca la línea de tiempo en un instante, encuadra con el ratón y pulsa <b>Herramientas → Guardar toma de cámara aquí</b>. Repite en otro momento: la cámara viajará de una toma a otra.
Si la mueves durante la reproducción, tomas el control hasta volver al inicio. En Godot, activa <i>cinematic_camera</i>.</p>
<p><b>Telón:</b> una esfera de 50 m con «Mundo interior» cambia el escenario entero durante unos segundos. Quita esa capa si solo quieres el efecto.</p>
<p><b>Degradado «Forma»:</b> reparte los tres colores por la figura. <b>Máscara:</b> encierra una textura en una silueta.</p>
<p><b>Aprender de un vídeo:</b> anota en qué segundo cambia algo, qué forma domina y qué queda en silencio. «Rayo solar orbital» se construyó así: impacto a los 3.0 s, cambios de color a los 4.9 y 7.0, vacío a los 9.2 y nova a los 9.4.</p>

<h3>18. Crear familias de efectos</h3>
<p>Los 10 láseres comparten receta: halo, cuerpo, dibujo, núcleo blanco, origen e impacto. Lo que cambia son <b>tres colores, un dibujo y una partícula</b>. Haz lo mismo con los tuyos: duplica uno y cambia solo eso.</p>
<ul><li><b>Tornado:</b> sube «Ondulación» para marcar escalones y «Curva del embudo» para que se abra arriba. Superpón un tubo estrecho y un embudo muy abierto.</li>
<li><b>Hélice:</b> en «Tornado», una textura de línea recta («haz») con «Torsión» 2 se convierte en espiral.</li>
<li><b>Campo:</b> neón fino, disco casi transparente, emblema en el centro y un muro bajo con dibujos.</li>
<li><b>Explosión:</b> cúpula blanca de 0.1 s, manto que se abre, esfera y restos del elemento.</li></ul>

<h3>19. Tajos de tinta: brillar con negro</h3>
<p>Un corte oscuro impresiona más que uno luminoso porque deja ver el destello. Abre <b>Tajo de tinta</b> y mira sus capas:</p>
<ol><li><b>Cuerpo:</b> mezcla «Alfa», casi negro, con «Erosión» alta para que se deshaga.</li>
<li><b>Venas:</b> mezcla «Aditiva»; duran la mitad que la tinta.</li>
<li><b>Filo:</b> blanco, «Barrido» alto y muy breve. Es la hoja que pasa.</li>
<li><b>Estela:</b> color apagado que asoma al final.</li></ol>
<p>Prueba siempre con <b>fondo gris o claro</b>: el negro no se ve sobre negro. Para una ráfaga, lanza un corte cada 0.1 s y deja que la tinta se acumule.</p>

<h3>20. Animación de escala: pulso y compresión</h3>
<p>En <b>Aspecto y tamaño</b>, la gráfica muestra a qué ritmo cambia el tamaño de una partícula durante su vida.
Con el punto intermedio al 0 % funciona como antes. Colócalo en 35 % para crear un pico temprano, y ajusta
<b>Escala intermedia</b> por encima o por debajo del inicio y del final. Puedes expandir y contraer la misma capa o comprimirla antes de expandir.</p>
<ol><li>Abre <b>Herramientas → Aprender: pulso de resonancia</b>.</li>
<li>Aísla el núcleo y observa la gráfica. Cambia el momento intermedio; verás cuándo alcanza el tamaño máximo.</li>
<li>En cualquier capa pulsa <b>Probar pulso de escala</b> para aplicar un ejemplo editable; usa Deshacer para comparar.</li>
<li>Refuerza el contraste con la onda y las chispas. El tamaño en el pico aumenta el coste visual, no es gratis.</li></ol>
"""

SHORTCUTS = """
<h2>Atajos</h2><table cellpadding="4">
<tr><td><b>F1</b></td><td>Ayuda del parámetro seleccionado</td></tr>
<tr><td><b>Espacio</b></td><td>Reproducir o pausar (con el foco en la vista)</td></tr>
<tr><td><b>Ctrl+Z / Ctrl+Y</b></td><td>Deshacer / rehacer</td></tr>
<tr><td><b>Ctrl+N / Ctrl+O / Ctrl+S</b></td><td>Nuevo / abrir / guardar</td></tr>
<tr><td><b>Arrastrar una barra ♪</b></td><td>Mover ese sonido en la línea de tiempo</td></tr>
<tr><td><b>Ctrl+D</b></td><td>Duplicar la capa seleccionada</td></tr>
<tr><td><b>Arrastrar / rueda</b></td><td>Girar la cámara / acercar</td></tr>
<tr><td><b>Botón derecho</b></td><td>Subir o bajar la cámara</td></tr>
<tr><td><b>Doble clic en la vista</b></td><td>Restablecer la cámara</td></tr>
<tr><td><b>Flechas, + y −</b></td><td>Cámara con el teclado (con el foco en la vista)</td></tr></table>
"""


CREDITS = """
<h2>Créditos</h2>
<p>Además de las texturas propias, la aplicación incluye recursos en dominio público
(<a href='https://creativecommons.org/publicdomain/zero/1.0/deed.es'>CC0</a>). Puedes usarlos en juegos comerciales sin pedir permiso;
citar a sus autores es opcional, pero se agradece.</p>
<ul>
<li><b>Unity Labs París:</b> <a href='https://unity.com/blog/engine-platform/free-vfx-image-sequences-flipbooks'>simulaciones de fuego, humo y explosiones</a></li>
<li><b>Kenney:</b> <a href='https://kenney.nl/assets/particle-pack'>Particle Pack</a></li>
<li><b>lukerustltd:</b> <a href='https://opengameart.org/content/4-summoning-circles'>4 Summoning Circles</a></li>
<li><b>wreaderror:</b> <a href='https://opengameart.org/content/lightning'>Lightning</a></li>
<li><b>metashinryu:</b> <a href='https://opengameart.org/content/slash-effect-collection'>Slash Effect Collection</a></li>
<li><b>ambientCG:</b> <a href='https://ambientcg.com'>superficies de roca, tierra, lava, hielo y nieve, y hojas</a></li>
<li><b>Poly Haven:</b> <a href='https://polyhaven.com/hdris'>paisajes de 360° que se ven dentro de los portales</a></li>
<li><b>Sonidos:</b> rubberduck, untamedpixels, StarNinjas, artisticdude, Kenney, qubodup y más autores de OpenGameArt. La lista completa está en CREDITOS.</li>
</ul>
"""


def help_html(p, heading=True):
    h = p.help
    head = f"<h2 style='margin-bottom:0'>{p.en}</h2><p style='color:#9fb4cc;margin-top:2px'>{p.es}</p>" if heading else ""
    up, down = ("Si aumentas su valor", "Si lo disminuyes") if p.kind in ("int", "float") else ("Opción o tono intenso", "Opción o tono suave")
    if p.kind == "enum":
        up, down = "Hacia más energía", "Hacia más calma"
    return (f"{head}"
            f"<h4>¿Qué hace esta propiedad?</h4><p>{h.what}</p>"
            f"<h4>¿Cómo modifica el efecto?</h4><p>{h.how}</p>"
            f"<h4>¿Cuándo conviene utilizarla?</h4><p>{h.when}</p>"
            f"<h4>¿Qué sucede si aumentas o disminuyes su valor?</h4><ul><li><b>{up}:</b> {h.up}</li><li><b>{down}:</b> {h.down}</li></ul>"
            f"<h4>¿Cómo afecta al rendimiento? · {COSTS[h.cost]}</h4><p>{h.perf}</p>"
            f"<p style='color:#ffd98a'><b>Consejo:</b> {h.tip}</p>")


def glossary(term=""):
    term = term.strip().casefold()
    out = []
    for g in GROUPS:
        props = [p for p in BY_GROUP[g] if not term or term in f"{p.es} {p.en} {p.help.what} {p.help.when}".casefold()]
        if props:
            out.append(f"<h2 style='color:#8fc7ff'>{g}</h2>" + "<hr>".join(help_html(p) for p in props))
    return "".join(out) or "<p>No hay propiedades que coincidan con la búsqueda.</p>"


def recipe(effect):
    """Pestaña «Cómo se hace»: pasos, capas y variaciones del efecto actual."""
    e = escape
    out = [f"<h2>{e(effect['name'])}</h2><p>{e(effect['description'])}</p>"]
    if effect["steps"]:
        out.append("<h3>Cómo se construye</h3><ol>" + "".join(f"<li>{e(s)}</li>" for s in effect["steps"]) + "</ol>")
    out.append("<h3>Capas y golpes</h3><p style='color:#9fb4cc'>Pulsa «ver sola» para aislar una capa y entender qué aporta.</p>")
    if effect["hits"]:
        out.append("<p><b>Ritmo del combo</b></p><table cellpadding='4'>")
        last = None
        for h in effect["hits"]:
            gap = "" if last is None else f"{h['time'] - last:.2f} s después"
            last = h["time"]
            out.append(f"<tr><td>{h['time']:.2f} s</td><td><b>{e(h['name'])}</b></td><td>{gap}</td><td>pausa {h['stop']:.2f} s</td><td>sacudida {h['shake']:.2f}</td><td>{'fotograma de impacto' if h['flash'] else ''}</td>"
                       f"<td><a href='hit:{h['id']}'>ver solo</a></td></tr>")
        out.append("</table>")
    seen = set()
    for i, l in enumerate(effect["layers"]):
        key = (l["name"], l["note"])
        if l["hit"] and key in seen:        # los golpes repiten sus capas: basta explicarlas una vez
            continue
        seen.add(key)
        when = f"empieza a los {l['delay']:.2f} s · " if l["delay"] else ""
        mat = f" · material {e(l['material'])}" if l["material"] else ""
        out.append(f"<p><b>{i + 1}. {e(l['name'])}</b> &nbsp; <a href='solo:{i}'>ver sola</a> · <a href='layer:{i}'>editar</a><br>"
                   f"{e(l['note']) or 'Sin descripción.'}<br><span style='color:#9fb4cc'>{l['render']}{mat} · {l['amount']} "
                   f"{'partícula' if l['amount'] == 1 else 'partículas'} · {when}dura {l['lifetime']:.2f} s</span></p>")
    if effect["sounds"]:
        out.append("<h3>Cómo suena</h3><p>" + "; ".join(f"{s['time']:.2f} s, {e(s['name'].lower())}" for s in sorted(effect["sounds"], key=lambda s: s["time"])[:14])
                   + ("…" if len(effect["sounds"]) > 14 else "") + ". Ajústalo en la pestaña «Sonido».</p>")
    if effect["tips"]:
        out.append("<h3>Variaciones para practicar</h3><ul>" + "".join(f"<li>{e(t)}</li>" for t in effect["tips"]) + "</ul>")
    return "".join(out)

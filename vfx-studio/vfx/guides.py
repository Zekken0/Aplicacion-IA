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
<li>Guarda el resultado con <b>Guardar en mi biblioteca</b>.</li>
</ol>

<h3>7. Errores comunes</h3>
<ul>
<li>Todas las partículas nacen y mueren a la vez: sube «Variación de duración».</li>
<li>Se nota la textura repetida: sube «Ángulo aleatorio» y «Variación de tamaño».</li>
<li>Las partículas desaparecen de golpe: usa «Desaparición gradual» o «Escala al morir» en 0.</li>
<li>El efecto parece flotar: añade una luz o una marca en el suelo.</li>
<li>Todo se ve blanco: baja «Intensidad de brillo» o la cantidad en capas aditivas.</li>
</ul>

<h3>8. Rendimiento</h3>
<p>Lo que más cuesta no es el número de partículas, sino <b>cuántos píxeles pintan unas encima de otras</b>.
Diez nubes de humo que llenan la pantalla pesan más que mil chispas. Por orden, prueba a: reducir tamaño, reducir cantidad, acortar duración y unir capas parecidas.</p>

<h3>9. Accesibilidad</h3>
<p>Evita más de tres destellos por segundo a pantalla completa, ya que pueden afectar a personas fotosensibles.
No uses solo el color para comunicar peligro: acompáñalo de forma y movimiento.</p>
"""

SHORTCUTS = """
<h2>Atajos</h2><table cellpadding="4">
<tr><td><b>F1</b></td><td>Ayuda del parámetro seleccionado</td></tr>
<tr><td><b>Espacio</b></td><td>Reproducir o pausar (con el foco en la vista)</td></tr>
<tr><td><b>Ctrl+Z / Ctrl+Y</b></td><td>Deshacer / rehacer</td></tr>
<tr><td><b>Ctrl+N / Ctrl+O / Ctrl+S</b></td><td>Nuevo / abrir / guardar</td></tr>
<tr><td><b>Ctrl+D</b></td><td>Duplicar la capa seleccionada</td></tr>
<tr><td><b>Arrastrar / rueda</b></td><td>Girar la cámara / acercar</td></tr>
<tr><td><b>Botón derecho</b></td><td>Subir o bajar la cámara</td></tr>
<tr><td><b>Doble clic en la vista</b></td><td>Restablecer la cámara</td></tr>
<tr><td><b>Flechas, + y −</b></td><td>Cámara con el teclado (con el foco en la vista)</td></tr></table>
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
    out.append("<h3>Capas, una por una</h3><p style='color:#9fb4cc'>Pulsa «ver sola» para aislar una capa y entender qué aporta.</p>")
    for i, l in enumerate(effect["layers"]):
        when = f"empieza a los {l['delay']:.2f} s · " if l["delay"] else ""
        mat = f" · material {e(l['material'])}" if l["material"] else ""
        out.append(f"<p><b>{i + 1}. {e(l['name'])}</b> &nbsp; <a href='solo:{i}'>ver sola</a> · <a href='layer:{i}'>editar</a><br>"
                   f"{e(l['note']) or 'Sin descripción.'}<br><span style='color:#9fb4cc'>{l['render']}{mat} · {l['amount']} "
                   f"{'partícula' if l['amount'] == 1 else 'partículas'} · {when}dura {l['lifetime']:.2f} s</span></p>")
    if effect["tips"]:
        out.append("<h3>Variaciones para practicar</h3><ul>" + "".join(f"<li>{e(t)}</li>" for t in effect["tips"]) + "</ul>")
    return "".join(out)

"""Piezas de interfaz: fila de propiedad, ayuda emergente, línea de tiempo e iconos."""
from PySide6.QtCore import QLocale, QPoint, QPointF, QRect, QSize, Qt, Signal
from PySide6.QtGui import QColor, QIcon, QImage, QPainter, QPainterPath, QPen, QPixmap
from PySide6.QtWidgets import (QApplication, QColorDialog, QComboBox, QDialog, QDialogButtonBox, QDoubleSpinBox, QFrame, QGridLayout, QHBoxLayout, QLabel,
                               QLineEdit, QListWidget, QListWidgetItem, QPushButton, QScrollArea, QSizePolicy, QSlider, QSpinBox, QTextBrowser, QToolButton, QVBoxLayout, QWidget)

from .guides import help_html
from .model import size_curve_at
from .properties import FLIPBOOKS, HIT_PROPS, PROPS, VARIANTS

STEPS = 1000
PALETTE = ["#5aa9ff", "#ff9d5a", "#7be08a", "#d08cff", "#ffd45a", "#5ae0d8", "#ff7a9a", "#a8b4c8"]


def _no_wheel(widget):
    """La rueda desplaza el panel en vez de cambiar valores sin querer."""
    widget.setFocusPolicy(Qt.FocusPolicy.StrongFocus)
    widget.wheelEvent = lambda e, w=widget: type(w).wheelEvent(w, e) if w.hasFocus() else e.ignore()
    return widget


def fmt(prop, value):
    if prop.kind == "int":
        return str(int(value))
    if prop.kind == "float":
        return f"{value:.{prop.decimals}f}" + (f" {prop.unit}" if prop.unit else "")
    return str(value)


class DecimalBox(QDoubleSpinBox):
    """Acepta coma o punto: «1,5» y «1.5» son lo mismo en cualquier idioma del sistema."""

    def validate(self, text, pos):
        return super().validate(text.replace(",", "."), pos)

    def valueFromText(self, text):
        return super().valueFromText(text.replace(",", "."))


class HelpPopup(QFrame):
    """Ayuda de una propiedad, con botones para probar valores en vivo."""

    def __init__(self, prop, value, on_value, parent=None):
        super().__init__(parent, Qt.WindowType.Popup)
        self.setAttribute(Qt.WidgetAttribute.WA_DeleteOnClose)
        self.setObjectName("help")
        self.setAccessibleName(f"Ayuda de {prop.es}")
        self.setFixedWidth(460)
        lay = QVBoxLayout(self)
        self.text = QTextBrowser()
        self.text.setHtml(help_html(prop))
        self.text.setMinimumHeight(430)
        lay.addWidget(self.text)
        low, high = prop.samples
        numeric = prop.kind in ("int", "float")
        title = QLabel("Pruébalo ahora en tu efecto:")
        title.setObjectName("muted")
        lay.addWidget(title)
        row = QHBoxLayout()
        for label, v in ((f"{'Bajo' if numeric else 'Ver'}: {fmt(prop, low)}", low), (f"{'Alto' if numeric else 'Ver'}: {fmt(prop, high)}", high),
                         ("Volver a mi valor", value)):
            b = QPushButton(label)
            b.clicked.connect(lambda _=False, x=v: on_value(x))
            row.addWidget(b)
        lay.addLayout(row)

    def show_near(self, widget):
        self.adjustSize()
        area = (widget.screen() or QApplication.primaryScreen()).availableGeometry()
        # A la izquierda del inspector para no tapar la vista ni salirse de la pantalla.
        p = widget.mapToGlobal(QPoint(-self.width() - 8, -80))
        x = max(area.left() + 4, min(p.x(), area.right() - self.width() - 4))
        y = max(area.top() + 4, min(p.y(), area.bottom() - self.height() - 4))
        self.move(x, y)
        self.show()
        self.text.setFocus()


class PropRow(QWidget):
    """Etiqueta + botón de ayuda + control adecuado al tipo de propiedad."""
    changed = Signal(str, object)

    def __init__(self, prop, icons=None, parent=None):
        super().__init__(parent)
        self.prop, self._quiet = prop, False
        g = QGridLayout(self)
        g.setContentsMargins(0, 2, 0, 4)
        g.setHorizontalSpacing(6)
        g.setVerticalSpacing(2)
        self.label = QLabel(prop.es)
        self.label.setToolTip(f"{prop.en}\n{prop.help.what}")
        self.help_button = QToolButton()
        self.help_button.setText("?")
        self.help_button.setObjectName("q")
        self.help_button.setFixedSize(22, 22)
        self.help_button.setToolTip(f"¿Qué es {prop.es}?")
        self.help_button.setAccessibleName(f"Ayuda sobre {prop.es}")
        self.help_button.clicked.connect(self.show_help)
        g.addWidget(self.label, 0, 0)
        g.addWidget(self.help_button, 0, 1, Qt.AlignmentFlag.AlignRight)
        g.setColumnStretch(0, 1)
        self.editor = QWidget()
        h = QHBoxLayout(self.editor)
        h.setContentsMargins(0, 0, 0, 0)
        g.addWidget(self.editor, 1, 0, 1, 2)
        self.slider = self.input = None
        if prop.kind in ("int", "float"):
            self.slider = _no_wheel(QSlider(Qt.Orientation.Horizontal))
            self.slider.setRange(0, STEPS)
            self.slider.setAccessibleName(f"{prop.es}, deslizador")
            self.slider.valueChanged.connect(self._from_slider)
            self.input = _no_wheel(QSpinBox() if prop.kind == "int" else DecimalBox())
            self.input.setRange(prop.lo, prop.hi)
            if prop.kind == "float":
                self.input.setDecimals(prop.decimals)
                self.input.setSingleStep(.05 if prop.hi <= 1 else 1 if prop.decimals == 0 else .1)
            if prop.unit:
                self.input.setSuffix(f" {prop.unit}")
            self.input.setLocale(QLocale.c())
            self.input.setGroupSeparatorShown(False)
            self.input.setButtonSymbols(QSpinBox.ButtonSymbols.NoButtons)   # ya está el deslizador
            self.input.setFixedWidth(92)
            self.input.setKeyboardTracking(False)
            self.input.valueChanged.connect(self._from_input)
            h.addWidget(self.slider, 1)
            h.addWidget(self.input)
        elif prop.kind == "enum":
            self.input = _no_wheel(QComboBox())
            for o in prop.options:
                self.input.addItem(icons(o) if icons else QIcon(), o.replace("_", " ") if prop.key == "texture" else o, o)
            if icons:
                self.input.setIconSize(QSize(28, 28))
            self.input.currentIndexChanged.connect(lambda _: self._emit(self.input.currentData()))
            h.addWidget(self.input, 1)
        else:
            self.swatch = QPushButton()
            self.swatch.setAccessibleName(f"{prop.es}, abrir selector")
            self.swatch.clicked.connect(self._pick)
            self.input = QLineEdit()
            self.input.setFixedWidth(104)
            self.input.setMaxLength(7)
            self.input.editingFinished.connect(self._from_hex)
            h.addWidget(self.swatch, 1)
            h.addWidget(self.input)
        self.input.setAccessibleName(prop.es)
        self.input.setAccessibleDescription(prop.help.what)
        self.value = prop.default
        self.set_value(prop.default)

    # deslizador con curva: más precisión en los valores pequeños
    def _to_pos(self, v):
        p = self.prop
        if p.lo < 0:
            return round((v - p.lo) / (p.hi - p.lo) * STEPS)
        return round(((v - p.lo) / (p.hi - p.lo)) ** (1 / p.curve) * STEPS)

    def _to_value(self, pos):
        p = self.prop
        t = pos / STEPS
        v = p.lo + (p.hi - p.lo) * (t if p.lo < 0 else t ** p.curve)
        return int(round(v)) if p.kind == "int" else round(v, p.decimals)

    def set_value(self, v):
        self._quiet = True
        self.value = v
        if self.slider:
            self.slider.setValue(self._to_pos(v))
            self.input.setValue(v)
        elif self.prop.kind == "enum":
            self.input.setCurrentIndex(self.prop.options.index(v))
        else:
            self.input.setText(v)
            self.swatch.setStyleSheet(f"background:{v};border:1px solid #60748f;min-height:16px")
        self._quiet = False

    def _emit(self, v):
        if not self._quiet and v != self.value:
            self.value = v
            self.changed.emit(self.prop.key, v)

    def _from_slider(self, pos):
        if self._quiet:
            return
        v = self._to_value(pos)
        self._quiet = True
        self.input.setValue(v)
        self._quiet = False
        self._emit(v)

    def _from_input(self, v):
        if self._quiet:
            return
        self._quiet = True
        self.slider.setValue(self._to_pos(v))
        self._quiet = False
        self._emit(v)

    def _from_hex(self):
        text = self.input.text().strip()
        c = QColor(text if text.startswith("#") else "#" + text)
        v = c.name() if c.isValid() else self.value
        old = self.value
        self.set_value(v)
        self.value = old
        self._emit(v)

    def _pick(self):
        c = QColorDialog.getColor(QColor(self.value), self, self.prop.es)
        if c.isValid():
            self.try_value(c.name())

    def try_value(self, v):
        old = self.value
        self.set_value(v)
        self.value = old
        self._emit(v)

    def show_help(self):
        self.popup = HelpPopup(self.prop, self.value, self.try_value, self.window())
        self.popup.show_near(self)


class Section(QWidget):
    """Grupo plegable de propiedades."""

    def __init__(self, title, parent=None):
        super().__init__(parent)
        v = QVBoxLayout(self)
        v.setContentsMargins(0, 0, 0, 6)
        v.setSpacing(2)
        self.header = QToolButton()
        self.header.setObjectName("section")
        self.header.setText(title)
        self.header.setCheckable(True)
        self.header.setChecked(True)
        self.header.setToolButtonStyle(Qt.ToolButtonStyle.ToolButtonTextBesideIcon)
        self.header.setSizePolicy(QSizePolicy.Policy.Expanding, QSizePolicy.Policy.Fixed)
        self.body = QWidget()
        self.lay = QVBoxLayout(self.body)
        self.lay.setContentsMargins(4, 4, 4, 0)
        self.lay.setSpacing(0)
        self.header.toggled.connect(self._toggle)
        v.addWidget(self.header)
        v.addWidget(self.body)
        self._toggle(True)

    def _toggle(self, on):
        self.header.setArrowType(Qt.ArrowType.DownArrow if on else Qt.ArrowType.RightArrow)
        self.body.setVisible(on)


class ScaleCurve(QWidget):
    """Gráfica de la escala real a lo largo de la vida de la partícula."""
    def __init__(self):
        super().__init__()
        self.layer = None
        self.setMinimumHeight(132)
        self.setAccessibleName("Curva de animación de escala")
        self.setToolTip("Horizontal: vida de la partícula. Vertical: multiplicador de tamaño. El punto intermedio se activa con un porcentaje mayor que 0.")

    def set_layer(self, layer):
        self.layer = {k: layer[k] for k in ("size_start", "size_end", "size_ease", "size_mid", "size_mid_at")}
        self.update()

    def paintEvent(self, _):
        p = QPainter(self)
        p.setRenderHint(QPainter.RenderHint.Antialiasing)
        p.fillRect(self.rect(), QColor("#111925"))
        p.setPen(QColor("#dbe8fa"))
        p.drawText(8, 17, "Escala durante la vida (%)")
        if not self.layer:
            return
        l = self.layer
        x0, x1, y0, y1 = 35., self.width() - 18., self.height() - 26., 29.
        if x0 >= x1:
            return
        keys = [(0., l["size_start"]), (1., l["size_end"])]
        if l["size_mid_at"]:
            keys.insert(1, (l["size_mid_at"] / 100., l["size_mid"]))
        top = max(1., max(v for _, v in keys)) * 1.12
        def point(t, value):
            return QPointF(x0 + (x1-x0)*t, y0 - (y0-y1)*value/top)
        p.setPen(QPen(QColor("#31405a"), 1))
        for frac in (0., .5, 1.):
            p.drawLine(point(frac, 0), point(frac, top))
        p.drawLine(point(0, 0), point(1, 0))
        p.drawLine(point(0, 1), point(1, 1))
        p.setPen(QColor("#a3b3c7"))
        p.drawText(4, int(point(0, 1).y()+4), "1×")
        p.drawText(int(x0)-7, self.height()-8, "0")
        p.drawText(int((x0+x1)/2)-12, self.height()-8, "50")
        p.drawText(int(x1)-15, self.height()-8, "100")
        curve = QPainterPath(point(0, size_curve_at(l, 0)))
        times = sorted({i/100 for i in range(1,101)} | {t for t, _ in keys})
        for t in times:
            curve.lineTo(point(t, size_curve_at(l,t)))
        p.setPen(QPen(QColor("#5ae0d8"), 2.5))
        p.drawPath(curve)
        p.setBrush(QColor("#ffd98a"))
        p.setPen(QPen(QColor("#171f2b"), 1))
        for t,v in keys:
            p.drawEllipse(point(t,v), 4.5, 4.5)


class Timeline(QWidget):
    """Una barra por capa. Clic o arrastre para saltar; flechas con el teclado."""
    seek = Signal(float)
    picked = Signal(int)
    sound_picked = Signal(int)
    sound_moved = Signal(int, float)
    ROW, TOP = 14, 18

    def __init__(self, parent=None):
        super().__init__(parent)
        self.effect, self.time, self.selected, self.rows = None, 0.0, 0, []
        self.sound, self._drag, self.seconds = -1, None, lambda s: .4
        self.setFocusPolicy(Qt.FocusPolicy.StrongFocus)
        self.setCursor(Qt.CursorShape.PointingHandCursor)
        self.setAccessibleName("Línea de tiempo del efecto")
        self.setToolTip("Cada barra es una capa, o un golpe del combo. La marca clara es el instante de contacto.\nHaz clic o arrastra para saltar a ese instante.\nLas barras con ♪ son sonidos: arrástralas para moverlos.")

    def set_effect(self, effect, selected):
        self.effect, self.selected = effect, selected
        # Un golpe de combo ocupa una fila aunque tenga muchas capas.
        rows = [(l["name"], [i]) for i, l in enumerate(effect["layers"]) if not l["hit"]]
        self.rows = rows + [(h["name"], [i for i, l in enumerate(effect["layers"]) if l["hit"] == h["id"]]) for h in effect["hits"]]
        self.sound_top = self.TOP + self.ROW * len(self.rows) + 4
        self.setFixedHeight(self.sound_top + self.ROW * len(effect["sounds"]) + 6)
        self.update()

    def set_time(self, t):
        self.time = t
        self.update()

    def _x(self, t):
        return 118 + (self.width() - 126) * t / self.effect["duration"]

    def paintEvent(self, _):
        if not self.effect:
            return
        q = QPainter(self)
        q.setRenderHint(QPainter.RenderHint.Antialiasing)
        q.fillRect(self.rect(), QColor("#0e1520"))
        font = q.font()
        font.setPointSizeF(7.5)
        q.setFont(font)
        d = self.effect["duration"]
        step = next((s for s in (.1, .25, .5, 1, 2, 5, 10, 20) if d / s <= 10), 20)
        k = 0
        while k * step <= d + 1e-6:
            x = self._x(k * step)
            q.setPen(QColor("#24324a"))
            q.drawLine(int(x), self.TOP - 4, int(x), self.height())
            q.setPen(QColor("#8fa2bb"))
            q.drawText(QRect(int(x) - 20, 0, 40, 14), Qt.AlignmentFlag.AlignCenter, f"{k * step:g}")
            k += 1
        for r, (name, own) in enumerate(self.rows):
            y, layers = self.TOP + r * self.ROW, [self.effect["layers"][i] for i in own]
            if self.selected in own:
                q.fillRect(0, y, self.width(), self.ROW, QColor("#1d2c42"))
            on = any(l["visible"] for l in layers)
            q.setPen(QColor("#e7edf6" if on else "#66758a"))
            q.drawText(QRect(6, y, 106, self.ROW), Qt.AlignmentFlag.AlignVCenter, q.fontMetrics().elidedText(name, Qt.TextElideMode.ElideRight, 104))
            q.setPen(Qt.PenStyle.NoPen)
            for l in layers:
                a = min(l["delay"], d)
                b = d if l["emission"] == "Continuo" else min(d, l["delay"] + l["lifetime"] * (2 - l["explosiveness"]))
                c = QColor(PALETTE[r % len(PALETTE)])
                c.setAlpha((210 if len(layers) == 1 else 90) if l["visible"] else 40)
                q.setBrush(c)
                q.drawRoundedRect(int(self._x(a)), y + 3, max(3, int(self._x(b) - self._x(a))), self.ROW - 6, 3, 3)
        for h in self.effect["hits"]:       # instante de contacto
            x = int(self._x(min(h["time"], d)))
            y = self.TOP + self.ROW * next(r for r, (_, own) in enumerate(self.rows) if any(self.effect["layers"][i]["hit"] == h["id"] for i in own) or _ == h["name"])
            q.setPen(QPen(QColor("#fff2b0"), 2))
            q.drawLine(x, y + 1, x, y + self.ROW - 1)
        for i, s in enumerate(self.effect["sounds"]):
            y = self.sound_top + i * self.ROW
            if i == self.sound:
                q.fillRect(0, y, self.width(), self.ROW, QColor("#1c3a3c"))
            q.setPen(QColor("#9fe8dc" if not s["muted"] else "#5c7a7a"))
            q.drawText(QRect(6, y, 106, self.ROW), Qt.AlignmentFlag.AlignVCenter, "♪ " + q.fontMetrics().elidedText(s["name"], Qt.TextElideMode.ElideRight, 90))
            lead, length = self.seconds(s)
            a, b = max(0.0, s["time"] - lead), min(d, d if length is None else s["time"] - lead + length)
            q.setPen(Qt.PenStyle.NoPen)
            q.setBrush(QColor(60, 200, 180, 60 if s["muted"] else 170))
            q.drawRoundedRect(int(self._x(a)), y + 4, max(4, int(self._x(b) - self._x(a))), self.ROW - 8, 3, 3)
            q.setPen(QPen(QColor("#eafffa"), 2))
            q.drawLine(int(self._x(min(s["time"], d))), y + 2, int(self._x(min(s["time"], d))), y + self.ROW - 2)
        x = int(self._x(self.time % d))
        q.setPen(QPen(QColor("#ffffff"), 1.5))
        q.drawLine(x, self.TOP - 6, x, self.height())

    def _to(self, x):
        d = self.effect["duration"]
        self.seek.emit(max(0.0, min(d * .9999, (x - 118) / max(1, self.width() - 126) * d)))

    def mousePressEvent(self, e):
        p = e.position()
        self._drag = None
        n = int((p.y() - self.sound_top) // self.ROW)
        if 0 <= n < len(self.effect["sounds"]) and p.y() >= self.sound_top:
            self.sound_picked.emit(n)
            if p.x() >= 114:
                self._drag = (n, p.x(), self.effect["sounds"][n]["time"])
            return
        row = int((p.y() - self.TOP) // self.ROW)
        if p.y() >= self.TOP and 0 <= row < len(self.rows) and self.rows[row][1]:
            self.picked.emit(self.rows[row][1][0])
        if p.x() >= 114:
            self._to(p.x())

    def mouseMoveEvent(self, e):
        if self._drag:
            n, x0, t0 = self._drag
            d = self.effect["duration"]
            if n < len(self.effect["sounds"]) and abs(e.position().x() - x0) > 2:
                self.sound_moved.emit(n, round(max(0.0, min(d, t0 + (e.position().x() - x0) / max(1, self.width() - 126) * d)), 2))
        elif e.buttons() & Qt.MouseButton.LeftButton and e.position().x() >= 100:
            self._to(e.position().x())

    def keyPressEvent(self, e):
        step = {Qt.Key.Key_Left: -.05, Qt.Key.Key_Right: .05}.get(e.key())
        if step is None:
            return super().keyPressEvent(e)
        d = self.effect["duration"]
        self.seek.emit(max(0.0, min(d * .9999, self.time % d + step)))


def texture_icon(folder, name, colors=("#ffffff", "#ffffff"), size=96):
    """Miniatura de una textura o material sobre fondo oscuro."""
    img = QImage(str(folder / f"{name}.png")).convertToFormat(QImage.Format.Format_ARGB32_Premultiplied)
    if name in FLIPBOOKS:
        cx, cy = FLIPBOOKS[name]
        w, h = img.width() // cx, img.height() // cy
        n = 0 if name in VARIANTS else cx * cy // 3
        img = img.copy(n % cx * w, n // cx * h, w, h)
    img = img.scaled(size, size, Qt.AspectRatioMode.IgnoreAspectRatio, Qt.TransformationMode.SmoothTransformation)
    q = QPainter(img)
    q.setCompositionMode(QPainter.CompositionMode.CompositionMode_SourceAtop)
    q.setOpacity(.78)
    q.fillRect(img.rect(), QColor(colors[1]))
    q.end()
    out = QPixmap(size, size)
    out.fill(QColor("#18222f"))
    q = QPainter(out)
    q.drawImage(0, 0, img)
    q.end()
    return QIcon(out)


class HitDialog(QDialog):
    """Elegir un prefab y colocarlo como golpe del combo."""
    PLACE = ("pos_x", "height", "pos_z", "yaw", "roll")

    def __init__(self, effects, icon, time, parent=None, title="Añadir golpe al combo"):
        super().__init__(parent)
        self.setWindowTitle(title)
        self.resize(820, 620)
        lay = QHBoxLayout(self)
        left = QVBoxLayout()
        self.search = QLineEdit()
        self.search.setPlaceholderText("Buscar efecto…")
        self.search.setAccessibleName("Buscar golpe")
        self.search.textChanged.connect(self._filter)
        self.list = QListWidget()
        self.list.setAccessibleName("Prefabs que pueden ser un golpe")
        self.list.setIconSize(QSize(64, 64))
        for e in effects:
            it = QListWidgetItem(icon(e["name"]), f"{e['name']}\n{e['category']}")
            it.setToolTip(e["description"])
            it.setData(Qt.ItemDataRole.UserRole, e)
            self.list.addItem(it)
        self.list.setCurrentRow(0)
        self.list.currentItemChanged.connect(self._picked)
        left.addWidget(self.search)
        left.addWidget(self.list, 1)
        lay.addLayout(left, 1)
        right = QVBoxLayout()
        area = QScrollArea()
        area.setWidgetResizable(True)
        inner = QWidget()
        v = QVBoxLayout(inner)
        self.rows = {}
        for k in ("time", "shake", "stop", "chroma", "flash", "flash_time", "scale", "hue"):
            self.rows[k] = PropRow(HIT_PROPS[k])
        for k in self.PLACE:
            self.rows[k] = PropRow(PROPS[k])
        self.rows["time"].set_value(time)
        for r in self.rows.values():
            v.addWidget(r)
        v.addStretch()
        area.setWidget(inner)
        self.info = QLabel()
        self.info.setObjectName("muted")
        self.info.setWordWrap(True)
        right.addWidget(area, 1)
        right.addWidget(self.info)
        B = QDialogButtonBox.StandardButton
        box = QDialogButtonBox(B.Ok | B.Cancel)
        self.ok = box.button(B.Ok)
        self.ok.setText("Añadir golpe")
        box.button(B.Cancel).setText("Cancelar")
        box.accepted.connect(self.accept)
        box.rejected.connect(self.reject)
        right.addWidget(box)
        lay.addLayout(right, 1)
        self._picked()

    def _filter(self, text):
        for i in range(self.list.count()):
            it = self.list.item(i)
            it.setHidden(text.strip().casefold() not in it.text().casefold())

    def _picked(self, *_):
        e = self.effect()
        self.ok.setEnabled(e is not None)
        n = len(e["hits"]) if e else 0
        # Un combo dentro de otro conserva sus propias sacudidas y pausas.
        for k in ("shake", "stop", "chroma", "flash", "flash_time"):
            self.rows[k].setEnabled(n == 0)
        self.info.setText(f"Este prefab ya trae {n} golpe{'s' if n > 1 else ''} con su propia sacudida y pausa." if n else "El golpe se coloca respecto al enemigo, que está en el centro.")

    def effect(self):
        it = self.list.currentItem()
        return it.data(Qt.ItemDataRole.UserRole) if it else None

    def values(self):
        v = {k: r.value for k, r in self.rows.items()}
        return dict(time=v["time"], shake=v["shake"], stop=v["stop"], flash=v["flash"], chroma=v["chroma"], flash_time=v["flash_time"], scale_by=v["scale"], hue=v["hue"], x=v["pos_x"], y=v["height"], z=v["pos_z"], yaw=v["yaw"], roll=v["roll"])

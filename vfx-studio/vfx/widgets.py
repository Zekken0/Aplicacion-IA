"""Piezas de interfaz: fila de propiedad, ayuda emergente, línea de tiempo e iconos."""
from PySide6.QtCore import QLocale, QPoint, QRect, QSize, Qt, Signal
from PySide6.QtGui import QColor, QIcon, QImage, QPainter, QPen, QPixmap
from PySide6.QtWidgets import (QApplication, QColorDialog, QComboBox, QDoubleSpinBox, QFrame, QGridLayout, QHBoxLayout, QLabel,
                               QLineEdit, QPushButton, QSizePolicy, QSlider, QSpinBox, QTextBrowser, QToolButton, QVBoxLayout, QWidget)

from .guides import help_html
from .properties import FLIPBOOKS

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


class Timeline(QWidget):
    """Una barra por capa. Clic o arrastre para saltar; flechas con el teclado."""
    seek = Signal(float)
    picked = Signal(int)
    ROW, TOP = 14, 18

    def __init__(self, parent=None):
        super().__init__(parent)
        self.effect, self.time, self.selected = None, 0.0, 0
        self.setFocusPolicy(Qt.FocusPolicy.StrongFocus)
        self.setCursor(Qt.CursorShape.PointingHandCursor)
        self.setAccessibleName("Línea de tiempo del efecto")
        self.setToolTip("Cada barra es una capa: muestra cuándo empieza y cuánto dura.\nHaz clic o arrastra para saltar a ese instante.")

    def set_effect(self, effect, selected):
        self.effect, self.selected = effect, selected
        self.setFixedHeight(self.TOP + self.ROW * len(effect["layers"]) + 6)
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
        for i, l in enumerate(self.effect["layers"]):
            y = self.TOP + i * self.ROW
            if i == self.selected:
                q.fillRect(0, y, self.width(), self.ROW, QColor("#1d2c42"))
            q.setPen(QColor("#e7edf6" if l["visible"] else "#66758a"))
            q.drawText(QRect(6, y, 106, self.ROW), Qt.AlignmentFlag.AlignVCenter,
                       q.fontMetrics().elidedText(l["name"], Qt.TextElideMode.ElideRight, 104))
            a = min(l["delay"], d)
            b = d if l["emission"] == "Continuo" else min(d, l["delay"] + l["lifetime"] * (2 - l["explosiveness"]))
            c = QColor(PALETTE[i % len(PALETTE)])
            c.setAlpha(210 if l["visible"] else 60)
            q.setPen(Qt.PenStyle.NoPen)
            q.setBrush(c)
            q.drawRoundedRect(int(self._x(a)), y + 3, max(3, int(self._x(b) - self._x(a))), self.ROW - 6, 3, 3)
        x = int(self._x(self.time % d))
        q.setPen(QPen(QColor("#ffffff"), 1.5))
        q.drawLine(x, self.TOP - 6, x, self.height())

    def _to(self, x):
        d = self.effect["duration"]
        self.seek.emit(max(0.0, min(d * .9999, (x - 118) / max(1, self.width() - 126) * d)))

    def mousePressEvent(self, e):
        p = e.position()
        row = int((p.y() - self.TOP) // self.ROW)
        if p.y() >= self.TOP and 0 <= row < len(self.effect["layers"]):
            self.picked.emit(row)
        if p.x() >= 114:
            self._to(p.x())

    def mouseMoveEvent(self, e):
        if e.buttons() & Qt.MouseButton.LeftButton and e.position().x() >= 100:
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
        w = img.width() // 4
        n = 5 if name in ("fuego", "explosion", "humo") else 0
        img = img.copy(n % 4 * w, n // 4 * w, w, w)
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

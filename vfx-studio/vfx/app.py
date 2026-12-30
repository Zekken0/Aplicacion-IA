"""Ventana principal de VFX Studio."""
import copy
import json
import sys
import time
from pathlib import Path

from PySide6.QtCore import QSize, Qt, QTimer
from PySide6.QtGui import QAction, QIcon, QKeySequence, QShortcut, QSurfaceFormat, QVector3D
from PySide6.QtWidgets import (QApplication, QCheckBox, QComboBox, QFileDialog, QFrame, QHBoxLayout, QInputDialog, QLabel, QLineEdit,
                               QListWidget, QListWidgetItem, QMainWindow, QMenu, QMessageBox, QPushButton, QScrollArea, QSlider, QSplitter,
                               QTabWidget, QTextBrowser, QToolButton, QVBoxLayout, QWidget)

from . import VERSION, godot_export, guides, materials, model, prefabs, sound
from .properties import BACKDROPS, BY_GROUP, DURATION, FLIPBOOKS, GROUPS, HIT_PROPS, PROPS
from .renderer import Preview, surface_format
from .sound_panel import SoundPanel
from .widgets import HitDialog, PropRow, ScaleCurve, Section, Timeline, texture_icon

ROOT = Path(getattr(sys, "_MEIPASS", Path(__file__).resolve().parent.parent))
TEXTURES, THUMBS = ROOT / "data" / "textures", ROOT / "data" / "thumbs"
FILTER = "VFX Studio (*.vfx.json)"
BACKGROUNDS = {k: v for k, v in BACKDROPS.items() if v}
LEVELS = [("Ligero", "#7be08a"), ("Moderado", "#ffd45a"), ("Pesado", "#ff9d5a"), ("Muy pesado", "#ff6a6a")]

STYLE = """
QMainWindow,QWidget{background:#171f2b;color:#e7edf6;font-family:'Segoe UI','DejaVu Sans';font-size:10pt}
QFrame#panel{background:#1c2636;border:1px solid #31405a;border-radius:9px}
QFrame#panel QLabel,QFrame#panel QCheckBox{background:transparent}
QLabel#muted{color:#a3b3c7} QLabel#title{font-weight:bold;color:#8fc7ff}
QPushButton,QToolButton{background:#2f4058;border:1px solid #465b76;border-radius:6px;padding:6px 9px}
QPushButton:hover,QToolButton:hover{background:#3b506e} QPushButton:pressed{background:#263449}
QPushButton:checked,QToolButton:checked{background:#3976bd}
QPushButton:disabled,QToolButton:disabled{color:#6d7d92;background:#222d3d}
QPushButton#primary{background:#2f6fb8;font-weight:bold} QPushButton#primary:hover{background:#3d82d0}
QToolButton#q{padding:0;border-radius:11px;font-weight:bold;color:#8fc7ff;background:#24344b}
QToolButton#q:hover{background:#3976bd;color:white}
QToolButton#section{text-align:left;font-weight:bold;background:#26344a;border:none;padding:6px}
QWidget:focus{outline:none} QPushButton:focus,QToolButton:focus,QLineEdit:focus,QSpinBox:focus,QDoubleSpinBox:focus,QComboBox:focus,QListWidget:focus{border:1px solid #8fc7ff}
QListWidget,QTreeWidget,QTextBrowser{background:#111925;border:1px solid #31405a;border-radius:7px;padding:4px}
QListWidget::item{border-radius:6px;padding:4px} QListWidget::item:selected{background:#315b85;color:white} QListWidget::item:hover{background:#22334b}
QLineEdit,QSpinBox,QDoubleSpinBox,QComboBox{background:#111925;border:1px solid #40516a;border-radius:5px;padding:4px 6px}
QComboBox QAbstractItemView{background:#111925;selection-background-color:#315b85}
QTabWidget::pane{border:none} QTabBar::tab{background:#202b3a;padding:7px 12px;margin-right:2px;border-top-left-radius:6px;border-top-right-radius:6px}
QTabBar::tab:selected{background:#315b85}
QCheckBox::indicator,QListWidget::indicator{width:14px;height:14px;border:1px solid #7f95b2;border-radius:3px;background:#111925}
QCheckBox::indicator:checked,QListWidget::indicator:checked{background:#5aa9ff;border-color:#cfe2ff}
QScrollArea{border:none} QSplitter::handle{background:#171f2b}
QSlider::groove:horizontal{height:4px;background:#34465e;border-radius:2px} QSlider::sub-page:horizontal{background:#4a8bd6;border-radius:2px}
QSlider::handle:horizontal{width:14px;margin:-6px 0;border-radius:7px;background:#cfe2ff} QSlider::handle:horizontal:focus{background:#ffd98a}
QSlider::handle:horizontal:disabled{background:#4a5a70} QSlider::sub-page:horizontal:disabled{background:#34465e}
QScrollBar:vertical{background:#141c28;width:11px} QScrollBar::handle:vertical{background:#3b4d68;border-radius:5px;min-height:30px}
QScrollBar:horizontal{background:#141c28;height:11px} QScrollBar::handle:horizontal{background:#3b4d68;border-radius:5px;min-width:30px}
QScrollBar::add-line,QScrollBar::sub-line{height:0;width:0}
QFrame#help{border:1px solid #5a86bd;background:#1c2636} QToolTip{background:#0e1520;color:#e7edf6;border:1px solid #5a86bd;padding:4px}
QMenu{background:#1c2636;border:1px solid #465b76} QMenu::item{padding:6px 22px} QMenu::item:selected{background:#315b85} QMenu::indicator{width:13px;height:13px;margin-left:6px;border:1px solid #7f95b2;border-radius:3px} QMenu::indicator:checked{background:#5aa9ff}
"""

PATH_RENDERS = ("Cubo", "Cinta", "Modelo 3D")
# Propiedades que solo cuentan con ciertos valores: el resto se atenúa.
RELEVANT = {
    "radius": lambda l: l["shape"] != "Punto",
    "shape_height": lambda l: l["shape"] in ("Caja", "Anillo", "Disco"),
    "turbulence_scale": lambda l: l["turbulence"] > 0,
    "model": lambda l: l["render"] == "Modelo 3D",
    "mask": lambda l: l["render"] in ("Cartel", "Suelo", "Estirada"),
    "gradient": lambda l: l["render"] not in ("Terreno", "Bloque", "Cubo", "Modelo 3D"),
    "taper": lambda l: l["render"] in ("Cilindro", "Tornado"),
    "flare": lambda l: l["render"] == "Tornado",
    "stretch": lambda l: l["render"] in ("Estirada", "Estela"),
    "aspect": lambda l: l["render"] not in ("Estela", "Arco", "Terreno", "Cinta", "Modelo 3D"),
    "angle": lambda l: l["render"] not in ("Estirada", "Estela"),
    "angle_random": lambda l: l["render"] not in ("Estirada", "Estela"),
    "spin": lambda l: l["render"] not in ("Estirada", "Estela"),
    **{k: (lambda l: l["render"] in PATH_RENDERS) for k in ("path", "path_radius", "path_length", "path_random", "path_speed", "path_twist", "wave", "wave_freq", "wave_speed")},
    **{k: (lambda l: l["render"] in PATH_RENDERS + ("Tornado",)) for k in ("path_twist", "wave", "wave_freq", "wave_speed")},
    "dispersion": lambda l: l["render"] not in ("Terreno", "Bloque", "Cubo", "Modelo 3D"),
    "arc": lambda l: l["render"] == "Arco",
    "thickness": lambda l: l["render"] == "Arco",
    "sweep": lambda l: l["render"] == "Arco",
    "terrain_depth": lambda l: l["render"] == "Terreno",
    "terrain_rim": lambda l: l["render"] == "Terreno",
    "terrain_rough": lambda l: l["render"] == "Terreno",
    "world": lambda l: l["render"] not in ("Terreno", "Bloque", "Cubo", "Modelo 3D"),
    "world_yaw": lambda l: l["world"] != "Ninguno",
    "surface": lambda l: l["render"] in ("Terreno", "Bloque"),
    "collision": lambda l: l["render"] not in ("Estela", "Terreno", "Suelo", "Arco", "Esfera", "Cilindro", "Cinta", "Modelo 3D", "Tornado"),
    "fresnel": lambda l: l["render"] in ("Esfera", "Cilindro", "Tornado"),
    "soft_ends": lambda l: l["render"] in ("Esfera", "Cilindro", "Tornado"),
    "erosion_soft": lambda l: l["erosion"] > 0,
    "flipbook": lambda l: l["texture"] in FLIPBOOKS,
}


def button(text, slot, tip="", **kw):
    b = QPushButton(text)
    b.clicked.connect(lambda _=False: slot())
    if tip:
        b.setToolTip(tip)
        b.setAccessibleDescription(tip)
    if kw.get("primary"):
        b.setObjectName("primary")
    return b


def icon_list(size):
    w = QListWidget()
    w.setViewMode(QListWidget.ViewMode.IconMode)
    w.setResizeMode(QListWidget.ResizeMode.Adjust)
    w.setMovement(QListWidget.Movement.Static)
    w.setIconSize(QSize(size, size))
    w.setGridSize(QSize(size + 22, size + 46))
    w.setWordWrap(True)
    w.setTextElideMode(Qt.TextElideMode.ElideNone)
    w.setUniformItemSizes(True)
    return w


class Main(QMainWindow):
    def __init__(self):
        super().__init__()
        self.effect = copy.deepcopy(prefabs.ALL[0])
        self.player = sound.Player(sound.shared())
        self.layer, self.path = 0, None
        self.history, self.future = [], []
        self._merge, self._saved, self._loading = ("", 0.0), copy.deepcopy(self.effect), False
        self.resize(1500, 920)
        self.setMinimumSize(1260, 660)
        self.setStyleSheet(STYLE)
        self._build()
        self.fill_library()
        self.fill_materials()
        self.load(self.effect, self.effect["name"])
        self.preview.play(True)
        QTimer.singleShot(1000, self._check_gl)

    # ========================================================== construcción
    def _build(self):
        root = QWidget()
        self.setCentralWidget(root)
        v = QVBoxLayout(root)
        v.setContentsMargins(10, 8, 10, 6)
        v.setSpacing(6)
        bar = QHBoxLayout()
        logo = QLabel("✦ VFX STUDIO")
        logo.setStyleSheet("font-size:14pt;font-weight:bold;color:#8fc7ff")
        bar.addWidget(logo)
        bar.addSpacing(12)
        for text, slot, tip in (("Nuevo", self.new, "Empezar un efecto desde cero (Ctrl+N)"), ("Abrir", self.open, "Abrir un proyecto .vfx.json (Ctrl+O)"),
                                ("Guardar", self.save, "Guardar el proyecto (Ctrl+S)"), ("Guardar como…", self.save_as, "Guardar una copia con otro nombre")):
            bar.addWidget(button(text, slot, tip))
        bar.addSpacing(8)
        self.undo_b = button("↶ Deshacer", self.undo, "Deshacer (Ctrl+Z)")
        self.redo_b = button("↷ Rehacer", self.redo, "Rehacer (Ctrl+Y)")
        bar.addWidget(self.undo_b)
        bar.addWidget(self.redo_b)
        tools = QPushButton("Herramientas")
        menu = QMenu(tools)
        for text, slot in (("Combinar con otro efecto…", self.tool_combine), ("Cambiar tono de todo el efecto…", self.tool_hue), ("Cambiar escala de todo el efecto…", self.tool_scale), ("Ajustar presupuesto de partículas…", self.tool_budget), ("Aprender: pulso de resonancia", self.open_pulse_example), ("Guardar toma de cámara aquí", self.add_shot), ("Quitar tomas de cámara", self.clear_shots), ("Exportar solo el sonido (WAV)…", self.export_wav)):
            a = QAction(text, menu)
            a.triggered.connect(lambda _=False, s=slot: s())
            menu.addAction(a)
        tools.setMenu(menu)
        bar.addWidget(tools)
        bar.addStretch()
        bar.addWidget(button("★ A mi biblioteca", self.save_library, "Añade este efecto a la categoría «Mis efectos»"))
        bar.addWidget(button("Exportar a Godot", self.export, "Crea una escena .tscn y sus texturas para Godot 4.3 o superior", primary=True))
        v.addLayout(bar)
        split = QSplitter()
        split.setChildrenCollapsible(False)
        v.addWidget(split, 1)
        split.addWidget(self._build_library())
        split.addWidget(self._build_center())
        split.addWidget(self._build_inspector())
        split.setSizes([330, 780, 390])
        split.setStretchFactor(1, 1)
        self.status = QLabel("Listo")
        self.status.setObjectName("muted")
        v.addWidget(self.status)
        K = QKeySequence.StandardKey
        for key, slot in ((K.Undo, self.undo), (K.Redo, self.redo), (QKeySequence("Ctrl+Y"), self.redo), (K.New, self.new), (K.Open, self.open),
                          (K.Save, self.save), (QKeySequence("Ctrl+D"), self.duplicate_layer), (QKeySequence("F1"), self.context_help)):
            s = QShortcut(key, self)
            s.activated.connect(slot)
            # Ctrl+Y coincide con «Rehacer» en Windows: al ser ambiguo no debe perderse.
            s.activatedAmbiguously.connect(slot)

    def _build_library(self):
        tabs = QTabWidget()
        tabs.setMinimumWidth(270)
        # prefabs
        w = QWidget()
        v = QVBoxLayout(w)
        v.setContentsMargins(0, 6, 0, 0)
        self.search = QLineEdit()
        self.search.setPlaceholderText("Buscar prefab…")
        self.search.setAccessibleName("Buscar prefab")
        self.search.setClearButtonEnabled(True)
        self.search.textChanged.connect(self.fill_library)
        self.category = QComboBox()
        self.category.setAccessibleName("Categoría de prefabs")
        self.category.addItems(["Todas las categorías", *model.CATEGORIES, model.USER_CATEGORY])
        self.category.currentTextChanged.connect(self.fill_library)
        self.library = icon_list(118)
        self.library.setAccessibleName("Biblioteca de prefabs")
        self.library.itemClicked.connect(self.choose)
        self.library.itemActivated.connect(self.choose)
        self.library.setContextMenuPolicy(Qt.ContextMenuPolicy.CustomContextMenu)
        self.library.customContextMenuRequested.connect(self._library_menu)
        for x in (self.search, self.category):
            v.addWidget(x)
        v.addWidget(self.library, 1)
        tabs.addTab(w, "Prefabs")
        # materiales
        w = QWidget()
        v = QVBoxLayout(w)
        v.setContentsMargins(0, 6, 0, 0)
        self.mat_search = QLineEdit()
        self.mat_search.setPlaceholderText("Buscar material…")
        self.mat_search.setAccessibleName("Buscar material")
        self.mat_search.setClearButtonEnabled(True)
        self.mat_search.textChanged.connect(self.fill_materials)
        self.mat_group = QComboBox()
        self.mat_group.setAccessibleName("Tipo de material")
        self.mat_group.addItems(["Todos los materiales", *materials.GROUPS, "Mis materiales"])
        self.mat_group.currentTextChanged.connect(self.fill_materials)
        self.mats = icon_list(80)
        self.mats.setAccessibleName("Biblioteca de materiales")
        self.mats.currentItemChanged.connect(self._material_info)
        self.mats.itemActivated.connect(lambda _: self.apply_material())
        self.mat_info = QLabel("Elige un material para ver cuándo usarlo.")
        self.mat_info.setWordWrap(True)
        self.mat_info.setMinimumHeight(74)
        self.mat_info.setAlignment(Qt.AlignmentFlag.AlignTop)
        for x in (self.mat_search, self.mat_group):
            v.addWidget(x)
        v.addWidget(self.mats, 1)
        v.addWidget(self.mat_info)
        self.mat_apply = button("Aplicar a la capa", self.apply_material, "También puedes hacer doble clic en el material", primary=True)
        v.addWidget(self.mat_apply)
        tabs.addTab(w, "Materiales")
        self._icons = {}
        return tabs

    def _build_center(self):
        split = QSplitter(Qt.Orientation.Vertical)
        split.setChildrenCollapsible(False)
        split.setMinimumWidth(620)
        top = QWidget()
        v = QVBoxLayout(top)
        v.setContentsMargins(0, 0, 0, 0)
        v.setSpacing(4)
        self.preview = Preview(TEXTURES)
        self.preview.failed.connect(self._no_gl)
        self.preview.time_changed.connect(self._on_time)
        self.preview.crossed.connect(self._sound_step)
        self.preview.jumped.connect(lambda: self.player.silence())
        QShortcut(QKeySequence("Space"), self.preview, context=Qt.ShortcutContext.WidgetShortcut, activated=lambda: self.play_b.toggle())
        v.addWidget(self.preview, 1)
        row = QHBoxLayout()
        self.play_b = QPushButton("Ⅱ Pausar")
        self.play_b.setCheckable(True)
        self.play_b.setToolTip("Pausar o reproducir (Espacio)")
        self.play_b.toggled.connect(self._toggle_play)
        row.addWidget(self.play_b)
        row.addWidget(button("↺ Inicio", self.preview.restart, "Volver al principio"))
        self.speed = QComboBox()
        self.speed.setAccessibleName("Velocidad de reproducción")
        self.speed.setToolTip("La cámara lenta ayuda a detectar saltos y cortes")
        for t, x in (("0.1×", .1), ("0.25×", .25), ("0.5×", .5), ("1×", 1.0), ("2×", 2.0)):
            self.speed.addItem(t, x)
        self.speed.setCurrentIndex(3)
        self.speed.currentIndexChanged.connect(lambda _: setattr(self.preview, "speed", self.speed.currentData()))
        row.addWidget(self.speed)
        self.time_label = QLabel("0.00 s")
        self.time_label.setMinimumWidth(54)
        row.addWidget(self.time_label)
        row.addStretch()
        self.mute_b = QPushButton("🔊")
        self.mute_b.setCheckable(True)
        self.mute_b.setAccessibleName("Silenciar")
        self.mute_b.setToolTip("Silenciar o activar el sonido")
        self.mute_b.toggled.connect(self._mute)
        row.addWidget(self.mute_b)
        self.master = QSlider(Qt.Orientation.Horizontal)
        self.master.setRange(0, 100)
        self.master.setValue(80)
        self.master.setFixedWidth(80)
        self.master.setAccessibleName("Volumen general de la vista previa")
        self.master.setToolTip("Volumen de la vista previa. No cambia el efecto.")
        self.master.valueChanged.connect(lambda v: setattr(self.player, "volume", v / 100))
        row.addWidget(self.master)
        view = QPushButton("Ver")
        view.setToolTip("Qué se muestra en la vista previa")
        menu = QMenu(view)
        menu.setToolTipsVisible(True)
        for text, attr, on, tip in (("Resplandor (bloom)", "bloom", True, "Simula el efecto bloom de los juegos"), ("Rejilla de 1 metro", "show_grid", True, "Cada cuadro mide 1 metro"),
                                    ("Sacudida, pausa y fotograma de impacto", "impact", True, "Desactívalo si el movimiento o los destellos te molestan"),
                                    ("Maniquí de 1.8 m", "show_dummy", False, "Figura para comparar la escala; en los combos hace de enemigo")):
            c = QAction(text, menu)
            c.setCheckable(True)
            c.setChecked(on)
            c.setToolTip(tip)
            c.toggled.connect(lambda s, a=attr: (setattr(self.preview, a, (.8 if s else 0.0) if a == "bloom" else s), self.preview.update()))
            menu.addAction(c)
        c = QAction("Cámara cinematográfica", menu)
        c.setCheckable(True)
        c.setChecked(True)
        c.setToolTip("Sigue las tomas guardadas en el efecto. Si mueves la cámara, tomas el control hasta que vuelvas al inicio")
        c.toggled.connect(lambda on: (setattr(self.preview, "cinematic", on), self.preview.restart()))
        menu.addAction(c)
        view.setMenu(menu)
        row.addWidget(view)
        bg = QComboBox()
        bg.setAccessibleName("Fondo de la vista previa")
        bg.setToolTip("Comprueba que el efecto se lee sobre fondos distintos")
        bg.addItems(list(BACKGROUNDS))
        bg.currentTextChanged.connect(lambda t: (setattr(self.preview, "background", BACKGROUNDS[t]), self.preview.update()))
        row.addWidget(bg)
        self.bg = bg
        v.addLayout(row)
        self.timeline = Timeline()
        self.timeline.seek.connect(self._seek)
        self.timeline.picked.connect(lambda i: self.layers.setCurrentRow(i))
        self.timeline.seconds = self._sound_span
        self.timeline.sound_picked.connect(self._pick_sound)
        self.timeline.sound_moved.connect(self._drag_sound)
        self.time_area = QScrollArea()
        self.time_area.setWidgetResizable(True)
        self.time_area.setHorizontalScrollBarPolicy(Qt.ScrollBarPolicy.ScrollBarAlwaysOff)
        self.time_area.setWidget(self.timeline)
        v.addWidget(self.time_area)
        self.perf = QLabel()
        self.perf.setWordWrap(True)
        v.addWidget(self.perf)
        split.addWidget(top)
        tabs = QTabWidget()
        self.recipe = QTextBrowser()
        self.recipe.setOpenLinks(False)
        self.recipe.anchorClicked.connect(self._recipe_link)
        tabs.addTab(self.recipe, "Cómo se hace")
        tabs.addTab(self._build_combo(), "Combo")
        self.sounds = SoundPanel(self.player, lambda: self.effect, lambda: self.preview.elapsed % self.effect["duration"])
        self.sounds.edit.connect(self._sound_edit)
        self.sounds.say.connect(self.say)
        self.sounds.selected.connect(self._sound_selected)
        self.sounds.setMinimumWidth(700)
        area = QScrollArea()                # en ventanas estrechas se desplaza en lugar de apretarse
        area.setWidgetResizable(True)
        area.setWidget(self.sounds)
        tabs.addTab(area, "Sonido")
        self.info_tabs, self.sound_tab = tabs, area
        guide = QTextBrowser()
        guide.setHtml(guides.GUIDE + guides.SHORTCUTS + guides.CREDITS)
        guide.setOpenExternalLinks(True)
        tabs.addTab(guide, "Guía de VFX")
        w = QWidget()
        g = QVBoxLayout(w)
        g.setContentsMargins(0, 4, 0, 0)
        find = QLineEdit()
        find.setPlaceholderText("Buscar propiedad: humo, borde, lifetime…")
        find.setAccessibleName("Buscar en las propiedades")
        find.setClearButtonEnabled(True)
        glossary = QTextBrowser()
        glossary.setHtml(guides.glossary())
        find.textChanged.connect(lambda t: glossary.setHtml(guides.glossary(t)))
        g.addWidget(find)
        g.addWidget(glossary)
        tabs.addTab(w, "Todas las propiedades")
        split.addWidget(tabs)
        split.setSizes([570, 290])
        split.setStretchFactor(0, 1)
        return split

    def _build_combo(self):
        w = QWidget()
        h = QHBoxLayout(w)
        h.setContentsMargins(0, 4, 0, 0)
        left = QVBoxLayout()
        self.hits = QListWidget()
        self.hits.setAccessibleName("Golpes del combo")
        self.hits.setMinimumHeight(70)
        self.hits.currentRowChanged.connect(self._hit_selected)
        left.addWidget(self.hits, 1)
        row = QHBoxLayout()
        row.addWidget(button("+ Añadir golpe…", self.add_hit, "Inserta otro prefab como golpe de este efecto", primary=True))
        self.hit_buttons = [button("Repetir", self.repeat_hit, "Copia el golpe seleccionado un poco después"),
                            button("Ver solo", self.solo_hit, "Aísla el golpe seleccionado"), button("Quitar", self.delete_hit, "Quita el golpe y todas sus capas")]
        for b in self.hit_buttons:
            row.addWidget(b)
        left.addLayout(row)
        h.addLayout(left, 1)
        area = QScrollArea()
        area.setWidgetResizable(True)
        inner = QWidget()
        v = QVBoxLayout(inner)
        self.hit_name = QLineEdit()
        self.hit_name.setAccessibleName("Nombre del golpe")
        self.hit_name.textEdited.connect(self._hit_rename)
        v.addWidget(self.hit_name)
        self.hit_rows = {}
        for k in ("time", "shake", "stop", "chroma", "flash", "flash_time"):
            r = PropRow(HIT_PROPS[k])
            r.changed.connect(self._hit_changed)
            self.hit_rows[k] = r
            v.addWidget(r)
        v.addStretch()
        area.setWidget(inner)
        self.hit_panel = area
        h.addWidget(area, 1)
        return w

    # =============================================================== sonido
    def _sound_step(self, old, new):
        allowed = None
        if self.preview.solo:            # al aislar un golpe solo se oye ese golpe
            allowed = {self.effect["layers"][i]["hit"] for i in self.preview.solo if i < len(self.effect["layers"])}
        self.player.advance(self.effect, old, new, old == 0, allowed, self.preview.speed)

    def _sound_span(self, s):
        """(adelanto, duración) para dibujar la barra; duración None = bucle sin fin."""
        clips = [self.player.library.clips[c] for c in s["clips"] if c in self.player.library.clips]
        if not clips:
            return 0.0, .1
        lead = clips[0]["peak"] / s["pitch"] if s["anchor"] == "Pico" and s["mode"] == "Una vez" else 0.0
        if s["mode"] == "Bucle":
            return 0.0, s["length"] or None
        full = clips[0]["seconds"] / s["pitch"]
        return lead, min(full, s["length"]) if s["length"] else full

    def _sound_edit(self, key, change):
        self.edit(key, change)
        self.player.refresh(self.effect)
        self.sounds.update_row()

    def _sound_selected(self, i):
        self.timeline.sound = i
        self.timeline.update()

    def _pick_sound(self, i):
        self.info_tabs.setCurrentWidget(self.sound_tab)
        self.sounds.list.setCurrentRow(i)

    def _drag_sound(self, i, t):
        s = self.effect["sounds"][i]
        if s["time"] != t:
            self._sound_edit(f"sound{i}:time", lambda: s.update(time=t))

    def _mute(self, on):
        self.player.muted = on
        self.mute_b.setText("🔇" if on else "🔊")

    def export_wav(self):
        if not self.effect["sounds"]:
            return self.say("Este efecto no tiene sonidos.")
        p, _ = QFileDialog.getSaveFileName(self, "Exportar sonido", f"{model.slug(self.effect['name'])}.wav", "Audio WAV (*.wav)")
        if not p:
            return
        try:
            sound.write_wav(p if p.lower().endswith(".wav") else p + ".wav", sound.mixdown(self.effect, self.player.library))
        except (OSError, ValueError) as e:
            return QMessageBox.critical(self, "No se pudo exportar", str(e))
        self.say(f"Sonido exportado: {Path(p).name}")

    # ================================================================ combo
    def _hit(self):
        i = self.hits.currentRow()
        return self.effect["hits"][i] if 0 <= i < len(self.effect["hits"]) else None

    def _fill_hits(self, keep=None):
        loading, self._loading = self._loading, True
        row = max(0, self.hits.currentRow())
        self.hits.clear()
        for h in self.effect["hits"]:
            n = sum(l["hit"] == h["id"] for l in self.effect["layers"])
            self.hits.addItem(f"{h['time']:.2f} s   {h['name']}   ({n} capas)")
        ids = [h["id"] for h in self.effect["hits"]]
        if ids:
            self.hits.setCurrentRow(ids.index(keep) if keep in ids else min(row, len(ids) - 1))
        self._loading = loading
        self._hit_selected()

    def _hit_selected(self, *_):
        h = self._hit()
        self.hit_panel.setEnabled(bool(h))
        for b in self.hit_buttons:
            b.setEnabled(bool(h))
        if h:
            for k, r in self.hit_rows.items():
                r.set_value(h[k])
            if self.hit_name.text() != h["name"]:
                self.hit_name.setText(h["name"])

    def _hit_changed(self, key, value):
        h = self._hit()
        if not h or self._loading:
            return
        self._push(f"hit{h['id']}:{key}")
        if key == "time":
            model.move_hit(self.effect, h["id"], value)
        else:
            h[key] = value
        self.duration.set_value(self.effect["duration"])
        self._show_layer()
        self._fill_hits(h["id"])
        self.sounds.refresh()
        self._after()

    def _hit_rename(self, text):
        h = self._hit()
        if h:
            self.edit(f"hit{h['id']}:name", lambda: h.update(name=text))
            self._fill_hits(h["id"])

    def add_hit(self):
        options = [e for e in prefabs.ALL + [x for _, x in model.user_effects()] if model.can_be_hit(e)]
        last = max((h["time"] for h in self.effect["hits"]), default=None)
        d = HitDialog(options, self._thumb, 0.0 if last is None else round(min(60, last + .3), 2), self)
        if d.exec() == HitDialog.DialogCode.Accepted and d.effect():
            self.insert(d.effect(), **d.values())

    def add_shot(self):
        """Guarda la vista actual como toma en el instante que marca la línea de tiempo."""
        p = self.preview
        t = round(p.elapsed % max(.1, self.effect["duration"]), 2)
        shot = [t, round(p.distance, 2), round(p.target.y(), 2), round(p.pitch, 1), round(p.yaw, 1)]
        self.edit("", lambda: self.effect.update(camera=sorted([c for c in self.effect["camera"] if abs(c[0] - t) > .02] + [shot])))
        n = len(self.effect["camera"])
        self.say(f"Toma guardada en {t:.2f} s ({n} en total). Mueve la cámara, elige otro momento y guarda la siguiente.")

    def clear_shots(self):
        self.edit("", lambda: self.effect.update(camera=[]))
        self.say("Cámara libre: el efecto ya no tiene tomas.")

    def tool_combine(self):
        """Mezcla cualquier efecto con el actual: un portal con un combo, un aura con un golpe…"""
        options = prefabs.ALL + [x for _, x in model.user_effects()]
        d = HitDialog(options, self._thumb, 0.0, self, "Combinar con otro efecto")
        if d.exec() == HitDialog.DialogCode.Accepted and d.effect():
            self.insert(d.effect(), strict=False, **d.values())

    def insert(self, prefab, **values):
        before = copy.deepcopy(self.effect)
        try:
            ids = model.insert_hit(self.effect, prefab, **values)
        except ValueError as e:
            return QMessageBox.warning(self, "No se pudo añadir", str(e))
        after, self.effect = self.effect, before
        self._push("")
        self.effect = after
        self.refresh()
        if ids:
            self._fill_hits(ids[0])
        self.say(f"«{prefab['name']}» añadido en {values['time']:.2f} s.")

    def repeat_hit(self):
        h = self._hit()
        own = [copy.deepcopy(l) for l in self.effect["layers"] if h and l["hit"] == h["id"]]
        if not own:
            return
        start = min([l["delay"] for l in own] + [h["time"]])
        for l in own:
            l["delay"] -= start
        heard = [dict(s, clips=list(s["clips"]), time=max(0.0, s["time"] - start)) for s in self.effect["sounds"] if s["hit"] == h["id"]]
        single = model.new_effect(h["name"], layers=own, duration=.1, hits=[dict(h, time=h["time"] - start)], sounds=heard)
        self.insert(single, time=min(60.0, start + .25))

    def delete_hit(self):
        h = self._hit()
        if not h:
            return
        if all(l["hit"] == h["id"] for l in self.effect["layers"]):
            return self.say("Es el único golpe: el efecto necesita al menos una capa.")
        self._push("")
        model.remove_hit(self.effect, h["id"])
        self.solo_b.setChecked(False)
        self.refresh()
        self.say(f"Golpe «{h['name']}» quitado. Ctrl+Z lo recupera.")

    def solo_hit(self, ident=None):
        h = next((x for x in self.effect["hits"] if x["id"] == ident), None) if ident else self._hit()
        own = frozenset(i for i, l in enumerate(self.effect["layers"]) if h and l["hit"] == h["id"])
        if not own:
            return
        again = self.preview.solo == own
        self.solo_b.setChecked(False)
        self.preview.solo = frozenset() if again else own
        self.preview.update()
        self.say("Se muestran todas las capas." if again else f"Solo se muestra «{h['name']}». Pulsa otra vez para ver todo.")

    def _build_inspector(self):
        panel = QFrame()
        panel.setObjectName("panel")
        panel.setMinimumWidth(336)
        v = QVBoxLayout(panel)
        v.setSpacing(5)
        self.name = QLineEdit()
        self.name.setAccessibleName("Nombre del efecto")
        self.name.setPlaceholderText("Nombre del efecto")
        self.name.setStyleSheet("font-size:12pt;font-weight:bold")
        self.name.textEdited.connect(lambda t: self.edit("name", lambda: self.effect.update(name=t)))
        v.addWidget(self.name)
        self.duration = PropRow(DURATION)
        self.duration.changed.connect(lambda _, x: self.edit("duration", lambda: self.effect.update(duration=float(x))))
        v.addWidget(self.duration)
        t = QLabel("CAPAS")
        t.setObjectName("title")
        v.addWidget(t)
        self.layers = QListWidget()
        self.layers.setAccessibleName("Capas del efecto")
        self.layers.setToolTip("Marca o desmarca la casilla para mostrar u ocultar una capa")
        self.layers.setMinimumHeight(96)
        self.layers.setMaximumHeight(170)
        self.layers.currentRowChanged.connect(self.select_layer)
        self.layers.itemChanged.connect(self._layer_checked)
        v.addWidget(self.layers)
        row = QHBoxLayout()
        row.setSpacing(4)
        for text, slot, tip in (("+ Capa", self.add_layer, "Añadir una capa nueva"), ("Duplicar", self.duplicate_layer, "Duplicar la capa (Ctrl+D)"),
                                ("Borrar", self.delete_layer, "Borrar la capa seleccionada"), ("↑", lambda: self.move_layer(-1), "Mover hacia atrás: se dibuja antes"),
                                ("↓", lambda: self.move_layer(1), "Mover hacia delante: se dibuja encima")):
            b = button(text, slot, tip)
            b.setAccessibleName(tip)
            row.addWidget(b)
        self.solo_b = QPushButton("Solo")
        self.solo_b.setCheckable(True)
        self.solo_b.setToolTip("Ver únicamente esta capa")
        self.solo_b.toggled.connect(self._solo)
        row.addWidget(self.solo_b)
        v.addLayout(row)
        self.layer_name = QLineEdit()
        self.layer_name.setAccessibleName("Nombre de la capa")
        self.layer_name.textEdited.connect(self._rename_layer)
        v.addWidget(self.layer_name)
        self.note = QLabel()
        self.note.setObjectName("muted")
        self.note.setWordWrap(True)
        v.addWidget(self.note)
        row = QHBoxLayout()
        self.mode = QComboBox()
        self.mode.setAccessibleName("Nivel del inspector")
        self.mode.addItems(["Principiante", "Avanzado"])
        self.mode.setToolTip("Principiante muestra lo esencial. Avanzado muestra todas las propiedades.")
        self.mode.currentIndexChanged.connect(self._mode)
        row.addWidget(self.mode, 1)
        row.addWidget(button("Guardar material", self.save_material, "Guarda el aspecto de esta capa en «Mis materiales»"))
        v.addLayout(row)
        area = QScrollArea()
        area.setWidgetResizable(True)
        area.setHorizontalScrollBarPolicy(Qt.ScrollBarPolicy.ScrollBarAlwaysOff)
        inner = QWidget()
        iv = QVBoxLayout(inner)
        iv.setContentsMargins(0, 0, 6, 0)
        self.rows, self.sections = {}, []
        for g in GROUPS:
            s = Section(g)
            if g in ("Colocación", "Arco de espada", "Trayectoria", "Terreno"):
                s.header.setChecked(False)
            if g == "Aspecto y tamaño":
                self.size_graph = ScaleCurve()
                s.lay.addWidget(self.size_graph)
                self.pulse_b = button("Probar pulso de escala", self.tool_pulse, "Aplica una curva de tres puntos a esta capa. Puedes deshacer con Ctrl+Z.")
                s.lay.addWidget(self.pulse_b)
            for p in BY_GROUP[g]:
                r = PropRow(p, (lambda n: texture_icon(TEXTURES, n, size=40)) if p.key == "texture" else None)
                r.changed.connect(self.set_prop)
                self.rows[p.key] = r
                s.lay.addWidget(r)
            self.sections.append((g, s))
            iv.addWidget(s)
        iv.addStretch()
        area.setWidget(inner)
        v.addWidget(area, 1)
        self._mode()
        return panel

    # ============================================================ biblioteca
    def _thumb(self, name):
        p = THUMBS / f"{model.slug(name)}.png"
        return QIcon(str(p)) if p.exists() else texture_icon(TEXTURES, "estrella", ("#fff", "#8fc7ff"), 118)

    def fill_library(self, *_):
        term, cat = self.search.text().strip().casefold(), self.category.currentText()
        self.library.clear()
        items = [(None, e) for e in prefabs.ALL] + model.user_effects()
        for path, e in items:
            if self.category.currentIndex() and e["category"] != cat:
                continue
            if term and term not in f"{e['name']} {e['description']} {e['category']}".casefold():
                continue
            it = QListWidgetItem(self._thumb(e["name"]) if path is None else
                                 texture_icon(TEXTURES, e["layers"][0]["texture"], ("#fff", e["layers"][0]["color_mid"]), 118), e["name"])
            it.setTextAlignment(Qt.AlignmentFlag.AlignHCenter | Qt.AlignmentFlag.AlignTop)
            it.setSizeHint(QSize(140, 164))
            it.setToolTip(f"{e['description']}\n{e['category']} · {len(e['layers'])} capas")
            it.setData(Qt.ItemDataRole.UserRole, e)
            it.setData(Qt.ItemDataRole.UserRole + 1, str(path) if path else "")
            self.library.addItem(it)
        if not self.library.count():
            it = QListWidgetItem("Aún no hay efectos aquí" if not term else "Sin resultados")
            it.setFlags(Qt.ItemFlag.NoItemFlags)
            self.library.addItem(it)

    def _library_menu(self, pos):
        it = self.library.itemAt(pos)
        path = it.data(Qt.ItemDataRole.UserRole + 1) if it else ""
        if not path:
            return
        menu = QMenu(self)
        a = menu.addAction("Eliminar de mi biblioteca")
        if menu.exec(self.library.mapToGlobal(pos)) == a and QMessageBox.question(
                self, "Eliminar efecto", f"¿Eliminar «{it.text()}» de tu biblioteca? No se puede deshacer.") == QMessageBox.StandardButton.Yes:
            try:
                Path(path).unlink()
            except OSError as e:
                QMessageBox.critical(self, "No se pudo eliminar", str(e))
            self.fill_library()

    def choose(self, item):
        e = item.data(Qt.ItemDataRole.UserRole)
        if e:
            self._push("")
            self.path = None              # guardar no debe pisar el proyecto anterior
            clean = self._clean()
            self.load(copy.deepcopy(e), e["name"])
            if clean:
                self._saved = copy.deepcopy(self.effect)
            self.say(f"«{e['name']}» cargado. Mira «Cómo se hace» para aprender a construirlo.")

    def _all_materials(self):
        return materials.ALL + model.user_materials()

    def fill_materials(self, *_):
        term, group = self.mat_search.text().strip().casefold(), self.mat_group.currentText()
        self.mats.clear()
        for m in self._all_materials():
            if self.mat_group.currentIndex() and m.get("group") != group:
                continue
            if term and term not in f"{m['name']} {m.get('use', '')} {m.get('description', '')}".casefold():
                continue
            vals = {**materials.BASE, **m["values"]}
            key = (vals["texture"], vals["color_mid"])
            if key not in self._icons:
                self._icons[key] = texture_icon(TEXTURES, key[0], ("#fff", key[1]), 80)
            it = QListWidgetItem(self._icons[key], m["name"])
            it.setTextAlignment(Qt.AlignmentFlag.AlignHCenter | Qt.AlignmentFlag.AlignTop)
            it.setSizeHint(QSize(102, 126))
            it.setToolTip(m.get("use", ""))
            it.setData(Qt.ItemDataRole.UserRole, m)
            self.mats.addItem(it)

    def _material_info(self, item, _=None):
        if not item:
            return
        m = item.data(Qt.ItemDataRole.UserRole)
        v = {**materials.BASE, **m["values"]}
        self.mat_info.setText(f"<b>{m['name']}</b><br>{m.get('description', '')} {m.get('use', '')}<br>"
                              f"<span style='color:#a3b3c7'>Mezcla {v['blend']} · brillo {v['emission_power']:g} · {v['texture'].replace('_', ' ')}</span>")

    def apply_material(self):
        item = self.mats.currentItem()
        if not item:
            return self.say("Primero elige un material de la lista.")
        m = item.data(Qt.ItemDataRole.UserRole)
        self.edit("", lambda: materials.apply(self.current(), m))
        self.refresh()
        self.say(f"Material «{m['name']}» aplicado a «{self.current()['name']}».")

    def save_material(self):
        name, ok = QInputDialog.getText(self, "Guardar material", "Nombre del material:", text=f"{self.current()['name']} propio")
        name = name.strip()
        if not ok or not name:
            return
        if name in materials.BY_NAME:
            return QMessageBox.warning(self, "Nombre en uso", "Ya existe un material incluido con ese nombre. Elige otro.")
        try:
            model.save_user_material(materials.capture(self.current(), name))
        except OSError as e:
            return QMessageBox.critical(self, "No se pudo guardar", str(e))
        self.fill_materials()
        self.say(f"Material «{name}» guardado en «Mis materiales».")

    # ======================================================= edición y estado
    def say(self, text):
        self.status.setText(text)

    def current(self):
        return self.effect["layers"][self.layer]

    def _push(self, key):
        """Guarda el estado previo; une los cambios seguidos de un mismo control."""
        now = time.monotonic()
        if not (key and key == self._merge[0] and now - self._merge[1] < .8 and self.history):
            self.history.append((copy.deepcopy(self.effect), self.layer))
            del self.history[:-150]
        self._merge = (key, now)
        self.future.clear()

    def edit(self, key, change):
        if self._loading:
            return
        self._push(key)
        change()
        self._after()

    def _clean(self):
        return self.effect == self._saved

    def _after(self):
        self.undo_b.setEnabled(bool(self.history))
        self.redo_b.setEnabled(bool(self.future))
        self.preview.set_effect(self.effect)
        self.timeline.set_effect(self.effect, self.layer)
        self.time_area.setFixedHeight(min(150, self.timeline.height()))
        l = self.current()
        self.size_graph.set_layer(l)
        for k, test in RELEVANT.items():
            ok = test(l)
            self.rows[k].editor.setEnabled(ok)
            self.rows[k].label.setStyleSheet("" if ok else "color:#6d7d92")
        level, count, n, tips = model.performance(self.effect)
        name, color = LEVELS[level]
        self.perf.setText(f"Rendimiento: <b style='color:{color}'>{name}</b> · {count} partículas · {n} capas"
                          + (f" · <span style='color:#a3b3c7'>{tips[0]}</span>" if tips else ""))
        mark = "" if self._clean() else " •"
        self.setWindowTitle(f"{self.effect['name']}{mark} — VFX Studio {VERSION}")

    def set_prop(self, key, value):
        def change():
            l = self.current()
            l[key] = value
            if key in materials.KEYS:
                l["material"] = ""
        self.edit(f"{self.layer}:{key}", change)

    def load(self, effect, view=None):
        self.effect, self.layer = effect, 0
        self.solo_b.setChecked(False)
        self.preview.solo = frozenset()
        self.preview.reset_camera()
        if view in prefabs.VIEWS:
            _, d, h, pitch, yaw = prefabs.VIEWS[view]
            p = self.preview
            p.distance, p.target, p.pitch, p.yaw = float(d), QVector3D(0, h, 0), float(pitch), float(yaw)
        self.preview.effect = effect
        self.bg.setCurrentText(effect.get("backdrop") or "Fondo oscuro")     # la tinta negra no se vería sobre negro
        self.preview.restart()
        self.refresh()

    def refresh(self):
        """Vuelca el modelo en todos los controles."""
        self._loading = True
        self.layer = max(0, min(self.layer, len(self.effect["layers"]) - 1))
        if self.name.text() != self.effect["name"]:
            self.name.setText(self.effect["name"])
        self.duration.set_value(self.effect["duration"])
        self.layers.clear()
        for l in self.effect["layers"]:
            it = QListWidgetItem(l["name"])
            it.setFlags(it.flags() | Qt.ItemFlag.ItemIsUserCheckable)
            it.setCheckState(Qt.CheckState.Checked if l["visible"] else Qt.CheckState.Unchecked)
            self.layers.addItem(it)
        self.layers.setCurrentRow(self.layer)
        self._loading = False
        self._show_layer()
        self._fill_hits()
        self.sounds.refresh()
        self.recipe.setHtml(guides.recipe(self.effect))
        self._after()

    def _show_layer(self):
        l = self.current()
        self._loading = True
        for k, r in self.rows.items():
            r.set_value(l[k])
        if self.layer_name.text() != l["name"]:
            self.layer_name.setText(l["name"])
        self.note.setText(l["note"])
        self.note.setVisible(bool(l["note"]))
        self.mat_apply.setText(f"Aplicar a «{l['name']}»")
        for g, sec in self.sections:
            if g == "Trayectoria":
                sec.header.setChecked(l["render"] in ("Cinta", "Modelo 3D", "Tornado") or l["path"] != "Ninguna")
            elif g in ("Arco de espada", "Terreno"):
                sec.header.setChecked(l["render"] == {"Arco de espada": "Arco"}.get(g, "Terreno"))
        if self.solo_b.isChecked():
            self.preview.solo = frozenset({self.layer})
        self._loading = False

    def select_layer(self, row):
        if self._loading or row < 0:
            return
        self.layer = row
        self._show_layer()
        self._after()

    def _layer_checked(self, item):
        if self._loading:
            return
        l = self.effect["layers"][self.layers.row(item)]
        on = item.checkState() == Qt.CheckState.Checked
        if on != l["visible"]:
            self.edit("", lambda: l.update(visible=on))

    def _rename_layer(self, text):
        self.edit(f"{self.layer}:name", lambda: self.current().update(name=text))
        self._loading = True
        self.layers.item(self.layer).setText(text)
        self._loading = False

    def _insert(self, layer):
        if len(self.effect["layers"]) >= model.MAX_LAYERS:
            return self.say(f"Un efecto admite como máximo {model.MAX_LAYERS} capas.")

        def change():
            self.effect["layers"].insert(self.layer + 1, layer)
            self.layer += 1
        self._push("")
        change()
        self.refresh()

    def add_layer(self):
        self._insert(model.new_layer(f"Capa {len(self.effect['layers']) + 1}"))
        self.say("Capa añadida. Elige un material en la pestaña «Materiales» para darle forma.")

    def duplicate_layer(self):
        l = copy.deepcopy(self.current())
        l["name"] += " (copia)"
        self._insert(l)

    def delete_layer(self):
        if len(self.effect["layers"]) == 1:
            return self.say("El efecto necesita al menos una capa.")
        self._push("")
        name = self.effect["layers"].pop(self.layer)["name"]
        self.layer = max(0, self.layer - 1)
        self.solo_b.setChecked(False)
        self.refresh()
        self.say(f"Capa «{name}» borrada. Ctrl+Z la recupera.")

    def move_layer(self, d):
        j = self.layer + d
        if 0 <= j < len(self.effect["layers"]):
            self._push("")
            ls = self.effect["layers"]
            ls[self.layer], ls[j] = ls[j], ls[self.layer]
            self.layer = j
            self.refresh()

    def _restore(self, source, target, text):
        if not source:
            return
        target.append((copy.deepcopy(self.effect), self.layer))
        self.effect, self.layer = source.pop()
        self._merge = ("", 0.0)
        self.refresh()
        self.say(text)

    def undo(self):
        self._restore(self.history, self.future, "Cambio deshecho.")

    def redo(self):
        self._restore(self.future, self.history, "Cambio rehecho.")

    def _solo(self, on):
        self.preview.solo = frozenset({self.layer}) if on else frozenset()
        self.preview.update()

    def _mode(self, *_):
        adv = self.mode.currentIndex() == 1
        for g, s in self.sections:
            for p in BY_GROUP[g]:
                self.rows[p.key].setVisible(adv or p.basic)
            s.setVisible(adv or any(p.basic for p in BY_GROUP[g]))

    def tool_hue(self):
        v, ok = QInputDialog.getInt(self, "Cambiar tono", "Grados de giro del tono (-180 a 180).\nEjemplo: 180 convierte el naranja en azul.", 120, -180, 180)
        if ok:
            self.edit("", lambda: model.shift_hue(self.effect, v))
            self.refresh()
            self.say("Tono cambiado en todas las capas.")

    def tool_scale(self):
        v, ok = QInputDialog.getDouble(self, "Cambiar escala", "Multiplicar el tamaño por:", 1.5, .05, 20, 2)
        if ok:
            self.edit("", lambda: model.scale(self.effect, v))
            self.refresh()
            self.say("Escala cambiada en todas las capas.")

    def tool_pulse(self):
        self.edit("", lambda: self.current().update(size_start=.15, size_mid_at=35, size_mid=1.8, size_end=.1, size_ease=1.4))
        self.refresh()
        self.say("Pulso: la capa crece al 35 % de su vida y se contrae. Cambia la clave y observa la gráfica.")

    def open_pulse_example(self):
        if self._discard_ok():
            self._reset_project(model.pulse_example(), None)
            self.info_tabs.setCurrentIndex(0)
            self.say("Practica con las cuatro capas del pulso. El tutorial está en «Cómo se hace».")

    def tool_budget(self):
        count = sum(l["amount"] for l in self.effect["layers"])
        minimum = len(self.effect["layers"])
        if count == minimum:
            self.say("Todas las capas ya tienen una sola partícula; no hay densidad que reducir.")
            return
        budget, ok = QInputDialog.getInt(
            self, "Presupuesto de partículas",
            f"Partículas configuradas: {count:,}.\n"
            "Elige un máximo para la variante (por ejemplo, para móviles).\n"
            "Se conserva al menos una partícula por capa, incluso si está oculta.",
            max(minimum, count // 2), minimum, count)
        if not ok or budget == count:
            return
        variant = model.particle_budget(self.effect, budget)
        changed = sum(a["amount"] != b["amount"] for a, b in zip(self.effect["layers"], variant["layers"]))
        before, after = model.performance(self.effect)[0], model.performance(variant)[0]
        answer = QMessageBox.question(
            self, "Revisar variante",
            f"Partículas configuradas: {count:,} → {budget:,} ({100 * (count-budget)/count:.0f}% menos).\n"
            f"Capas con menor densidad: {changed} de {minimum}.\n"
            f"Coste visual estimado: {LEVELS[before][0]} → {LEVELS[after][0]}.\n\n"
            "No se cambian materiales, tiempos, sonidos ni el número de capas. "
            "La apariencia puede variar; compruébala en la vista 3D. "
            "No es una garantía de FPS. Puedes deshacer o guardar como un proyecto distinto.\n\n"
            "¿Aplicar la variante?",
            QMessageBox.StandardButton.Yes | QMessageBox.StandardButton.No, QMessageBox.StandardButton.No)
        if answer == QMessageBox.StandardButton.Yes:
            def change():
                self.effect = variant
            self.edit("", change)
            self.refresh()
            self.say(f"Presupuesto aplicado: {count:,} → {budget:,} partículas. Guarda como… para conservar ambas versiones.")

    # ======================================================== reproducción
    def _toggle_play(self, paused):
        self.play_b.setText("▶ Reproducir" if paused else "Ⅱ Pausar")
        self.preview.play(not paused)
        if paused:
            self.player.silence()

    def _on_time(self, t):
        self.timeline.set_time(t)
        self.time_label.setText(f"{t % self.effect['duration']:.2f} s")

    def _seek(self, t):
        d = self.effect["duration"]
        self.preview.seek(self.preview.elapsed // d * d + t)

    def _recipe_link(self, url):
        kind, _, i = url.toString().partition(":")
        i = int(i)
        if kind == "hit":
            return self.solo_hit(i)
        same = self.solo_b.isChecked() and self.layer == i
        self.layers.setCurrentRow(i)
        if kind == "solo":
            self.solo_b.setChecked(not same)

    def context_help(self):
        w = QApplication.focusWidget()
        while w and not isinstance(w, PropRow):
            w = w.parentWidget()
        if w:
            w.show_help()
        else:
            self.say("Selecciona un parámetro y pulsa F1, o usa el botón «?» que tiene al lado.")

    def _check_gl(self):
        # Sin controlador adecuado, Qt puede no llegar a crear el contexto ni avisar.
        if self.preview.isVisible() and not self.preview.isValid():
            self._no_gl("No se pudo crear un contexto OpenGL 3.3.")

    def _no_gl(self, message):
        QMessageBox.warning(self, "Vista previa no disponible",
                            "La vista previa necesita OpenGL 3.3. Actualiza el controlador de tu tarjeta gráfica.\n"
                            "Puedes seguir editando, guardando y exportando.\n\nDetalle: " + message[:600])

    # ============================================================= archivos
    def _discard_ok(self):
        if self._clean():
            return True
        B = QMessageBox.StandardButton
        r = QMessageBox.question(self, "Cambios sin guardar", f"«{self.effect['name']}» tiene cambios sin guardar. ¿Quieres guardarlos?",
                                 B.Save | B.Discard | B.Cancel, B.Save)
        return self.save() if r == B.Save else r == B.Discard

    def _reset_project(self, effect, path):
        self.history.clear()
        self.future.clear()
        self.path = path
        self._saved = copy.deepcopy(effect)
        self.load(effect)

    def new(self):
        if self._discard_ok():
            e = model.new_effect("Mi efecto", description="Efecto creado desde cero.",
                                 layers=[model.new_layer("Partículas", "Primera capa. Prueba a aplicarle un material.", texture="punto", speed=1.5, size=.2)])
            self._reset_project(e, None)
            self.say("Efecto nuevo. Sigue los pasos de la «Guía de VFX», apartado 5. ¿Quieres un combo? Añade golpes en la pestaña «Combo».")

    def open(self):
        if not self._discard_ok():
            return
        p, _ = QFileDialog.getOpenFileName(self, "Abrir proyecto", "", FILTER + ";;JSON (*.json)")
        if p:
            self.open_path(p)

    def open_path(self, p):
        try:
            e = model.load_file(p)
        except json.JSONDecodeError:
            return QMessageBox.critical(self, "Proyecto no válido", "El archivo está dañado o no es un proyecto de VFX Studio.")
        except (OSError, ValueError) as ex:
            return QMessageBox.critical(self, "Proyecto no válido", str(ex))
        self._reset_project(e, Path(p))
        self.say(f"Proyecto abierto: {Path(p).name}")

    def save(self):
        return self._write(self.path) if self.path else self.save_as()

    def save_as(self):
        p, _ = QFileDialog.getSaveFileName(self, "Guardar proyecto", f"{model.slug(self.effect['name'])}.vfx.json", FILTER)
        if not p:
            return False
        if not p.lower().endswith(".json"):
            p += ".vfx.json"
        return self._write(Path(p))

    def _write(self, path):
        try:
            model.write_atomic(path, model.dumps(self.effect))
        except OSError as e:
            QMessageBox.critical(self, "No se pudo guardar", str(e))
            return False
        self.path, self._saved = Path(path), copy.deepcopy(self.effect)
        self._after()
        self.say(f"Proyecto guardado: {self.path.name}")
        return True

    def save_library(self):
        target = model.user_dir() / "efectos" / f"{model.slug(self.effect['name'])}.vfx.json"
        if target.exists() and QMessageBox.question(self, "Reemplazar efecto", f"Ya tienes un efecto llamado «{self.effect['name']}» en tu biblioteca. "
                                                    "¿Quieres reemplazarlo?") != QMessageBox.StandardButton.Yes:
            return
        try:
            model.save_user_effect(self.effect)
        except OSError as e:
            return QMessageBox.critical(self, "No se pudo guardar", str(e))
        self.fill_library()
        self.say(f"«{self.effect['name']}» guardado en «{model.USER_CATEGORY}».")

    def export(self):
        p, _ = QFileDialog.getSaveFileName(self, "Exportar escena de Godot", f"{model.slug(self.effect['name'])}.tscn", "Escena de Godot (*.tscn)")
        if not p:
            return
        try:
            path, folder = godot_export.export(self.effect, p, TEXTURES, self.player.library)
        except (OSError, ValueError) as e:
            return QMessageBox.critical(self, "No se pudo exportar", str(e))
        self.say(f"Exportado: {path.name} y la carpeta {folder.name}. Copia todo junto en tu proyecto de Godot.")

    def closeEvent(self, e):
        if self._discard_ok():
            self.preview.play(False)
            self.player.close()
            e.accept()
        else:
            e.ignore()


def main(argv=None):
    argv = list(sys.argv if argv is None else argv)
    QSurfaceFormat.setDefaultFormat(surface_format())
    app = QApplication(argv[:1])
    app.setApplicationName("VFX Studio")
    app.setStyle("Fusion")
    smoke = "--smoke" in argv
    if smoke:       # comprobación automática del ejecutable
        Main._no_gl = lambda self, m: setattr(self, "gl_error", m)
    w = Main()
    w.show()
    if smoke:
        out = argv[argv.index("--smoke") + 1]

        def finish():
            error = getattr(w, "gl_error", "")
            w.grab().save(out + ".png")
            Path(out + ".txt").write_text(f"version={VERSION}\nprefabs={len(prefabs.ALL)}\nmateriales={len(materials.ALL)}\nsonidos={len(w.player.library.clips)}\naudio={'ok' if w.player.device else w.player.error}\nnivel={w.player.peak:.3f}\ngl={error or 'ok'}\n", encoding="utf-8")
            w.preview.play(False)
            if not error and w.preview._ok:
                # Capturas verificables del ejercicio en el ejecutable real.
                w.load(model.pulse_example())
                w.preview.play(False)
                w.preview.show_grid = False
                w.preview.solo = frozenset({0})
                first = None
                for name, instant in (("anticipacion", .12), ("pico", .42), ("disipacion", .96)):
                    w.preview.seek(instant)
                    frame = w.preview.grabFramebuffer()
                    if frame.isNull() or not frame.save(out + "-pulso-" + name + ".png"):
                        raise RuntimeError("No se pudo capturar el ejemplo de curva.")
                    if first is not None and frame == first:
                        raise RuntimeError("La curva de escala no modificó el fotograma.")
                    first = frame
                w.preview.solo = frozenset()
                w.preview.seek(.5)
                full = w.preview.grabFramebuffer()
                if full.isNull() or not full.save(out + "-pulso-completo.png"):
                    raise RuntimeError("No se pudo capturar el efecto completo.")
                if not w.size_graph.grab().save(out + "-pulso-curva.png"):
                    raise RuntimeError("No se pudo capturar la gráfica.")
            app.exit(0)
        QTimer.singleShot(2500, finish)
    else:
        files = [a for a in argv[1:] if a.lower().endswith(".json")]
        if files:
            w.open_path(files[0])
    code = app.exec()
    # El hilo de audio debe parar antes de que Python termine: después se bloquearían mutuamente.
    w.preview.play(False)
    w.player.close()
    return code

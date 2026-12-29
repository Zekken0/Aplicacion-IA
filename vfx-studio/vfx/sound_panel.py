"""Pestaña «Sonido»: qué suena en el efecto, cómo suena y de dónde se elige."""
from PySide6.QtCore import Qt, Signal
from PySide6.QtWidgets import (QComboBox, QFileDialog, QHBoxLayout, QLabel, QLineEdit, QListWidget, QListWidgetItem, QMenu, QMessageBox, QPushButton,
                               QScrollArea, QSplitter, QTreeWidget, QTreeWidgetItem, QVBoxLayout, QWidget)

from . import model, sound, soundtrack
from .properties import SOUND_PROPS
from .widgets import PropRow, _no_wheel

ID = Qt.ItemDataRole.UserRole


def _button(text, slot, tip, primary=False):
    b = QPushButton(text)
    b.clicked.connect(lambda _=False: slot())
    b.setToolTip(tip)
    b.setAccessibleDescription(tip)
    if primary:
        b.setObjectName("primary")
    return b


class SoundPanel(QWidget):
    """No guarda estado propio: lee el efecto y pide los cambios a la ventana."""
    edit = Signal(str, object)          # (clave para agrupar deshacer, función que cambia el efecto)
    say = Signal(str)
    selected = Signal(int)

    def __init__(self, player, effect, playhead, parent=None):
        super().__init__(parent)
        self.player, self.library, self.effect, self.playhead = player, player.library, effect, playhead
        self._loading = False
        lay = QHBoxLayout(self)
        lay.setContentsMargins(0, 4, 0, 0)
        split = QSplitter()
        split.setChildrenCollapsible(False)
        lay.addWidget(split)
        split.addWidget(self._build_list())
        split.addWidget(self._build_settings())
        split.addWidget(self._build_library())
        split.setSizes([215, 270, 280])
        self.fill_library()
        self.refresh()

    # ------------------------------------------------------- construcción
    def _build_list(self):
        w = QWidget()
        v = QVBoxLayout(w)
        v.setContentsMargins(0, 0, 0, 0)
        t = QLabel("SUENA EN ESTE EFECTO")
        t.setObjectName("title")
        v.addWidget(t)
        self.list = QListWidget()
        self.list.setAccessibleName("Sonidos del efecto")
        self.list.setHorizontalScrollBarPolicy(Qt.ScrollBarPolicy.ScrollBarAlwaysOff)
        self.list.setToolTip("Desmarca la casilla para silenciar un sonido.\nDoble clic para escucharlo solo.")
        self.list.currentRowChanged.connect(self._row)
        self.list.itemChanged.connect(self._checked)
        self.list.itemDoubleClicked.connect(lambda _: self.audition())
        v.addWidget(self.list, 1)
        row = QHBoxLayout()
        row.setSpacing(4)
        self.need = [_button("▶", self.audition, "Escuchar el sonido seleccionado"), _button("Duplicar", self.duplicate, "Copiar el sonido"), _button("Quitar", self.remove, "Quitar el sonido del efecto")]
        self.need[0].setAccessibleName("Escuchar el sonido seleccionado")
        for b in self.need:
            row.addWidget(b)
        v.addLayout(row)
        v.addWidget(_button("Sonido automático", self.automatic, "Propone todos los sonidos según las capas y los golpes. Reemplaza los actuales."))
        return w

    def _build_settings(self):
        area = QScrollArea()
        area.setWidgetResizable(True)
        area.setHorizontalScrollBarPolicy(Qt.ScrollBarPolicy.ScrollBarAlwaysOff)
        w = QWidget()
        v = QVBoxLayout(w)
        v.setContentsMargins(6, 0, 6, 0)
        self.name = QLineEdit()
        self.name.setMinimumWidth(60)
        self.name.setAccessibleName("Nombre del sonido")
        self.name.textEdited.connect(lambda t: self._change("name", lambda s: s.update(name=t)))
        v.addWidget(self.name)
        v.addWidget(QLabel("Variantes al azar"))
        self.variants = QListWidget()
        self.variants.setAccessibleName("Variantes del sonido")
        self.variants.setToolTip("Cada vez suena una distinta. Clic para escucharla.")
        self.variants.setMinimumHeight(62)
        self.variants.setMaximumHeight(96)
        self.variants.itemClicked.connect(lambda it: self.player.audition(it.data(ID)))
        v.addWidget(self.variants)
        v.addWidget(_button("Quitar variante", self.remove_variant, "Quita la variante seleccionada"))
        v.addWidget(QLabel("Sigue al golpe"))
        self.hit = _no_wheel(QComboBox())
        self.hit.setSizeAdjustPolicy(QComboBox.SizeAdjustPolicy.AdjustToMinimumContentsLengthWithIcon)
        self.hit.setMinimumContentsLength(8)
        self.hit.setAccessibleName("Golpe al que sigue el sonido")
        self.hit.setToolTip("Si eliges un golpe del combo, el sonido se moverá con él")
        self.hit.currentIndexChanged.connect(self._follow)
        v.addWidget(self.hit)
        self.rows = {}
        for k, p in SOUND_PROPS.items():
            r = PropRow(p)
            r.changed.connect(lambda key, value: self._change(key, lambda s: s.update({key: value})))
            self.rows[k] = r
            v.addWidget(r)
        v.addStretch()
        area.setWidget(w)
        area.setMinimumWidth(262)
        self.settings = area
        return area

    def _build_library(self):
        w = QWidget()
        v = QVBoxLayout(w)
        v.setContentsMargins(0, 0, 0, 0)
        row = QHBoxLayout()
        self.search = QLineEdit()
        self.search.setPlaceholderText("Buscar: espada, trueno, hielo…")
        self.search.setAccessibleName("Buscar en la biblioteca de sonidos")
        self.search.setClearButtonEnabled(True)
        self.search.textChanged.connect(self.fill_library)
        self.category = QComboBox()
        self.category.setAccessibleName("Categoría de sonidos")
        self.category.addItems(["Todos los sonidos", *self.library.categories, sound.OWN])
        self.category.currentIndexChanged.connect(self.fill_library)
        row.addWidget(self.search, 1)
        row.addWidget(self.category)
        v.addLayout(row)
        self.tree = QTreeWidget()
        self.tree.setHeaderHidden(True)
        self.tree.setAccessibleName("Biblioteca de sonidos")
        self.tree.setToolTip("Clic para escuchar. Doble clic para añadir al efecto.")
        self.tree.itemClicked.connect(self._listen)
        self.tree.itemDoubleClicked.connect(lambda *_: self.add())
        v.addWidget(self.tree, 1)
        row = QHBoxLayout()
        row.setSpacing(4)
        row.addWidget(_button("+ Añadir", self.add, "Añade el sonido elegido en el instante actual de la línea de tiempo", True))
        row.addWidget(_button("+ Variante", self.add_variant, "Suma el sonido elegido como variante del sonido seleccionado"))
        v.addLayout(row)
        row = QHBoxLayout()
        row.setSpacing(4)
        combo = QPushButton("Combinación…")
        combo.setToolTip("Varios sonidos ya mezclados para un golpe, una explosión, una carga…")
        menu = QMenu(combo)
        menu.setToolTipsVisible(True)
        for name, r in sound.RECIPES.items():
            a = menu.addAction(name)
            a.setToolTip(r["description"])
            a.triggered.connect(lambda _=False, n=name: self.add_recipe(n))
        combo.setMenu(menu)
        row.addWidget(combo)
        row.addWidget(_button("Importar audio…", self.import_audio, "Añade tus archivos WAV, OGG, MP3 o FLAC"))
        v.addLayout(row)
        return w

    # --------------------------------------------------------- biblioteca
    def fill_library(self, *_):
        term, cat = self.search.text().strip().casefold(), self.category.currentText()
        everything = self.category.currentIndex() == 0
        self.tree.clear()
        for f in self.library.families:
            if (everything or f["category"] == cat) and term in f"{f['name']} {f['category']} {f['description']}".casefold():
                top = QTreeWidgetItem([f"{f['name']}{'  ∞' if f['loop'] else ''}   ({len(f['clips'])})"])
                top.setData(0, ID, ("family", f["id"]))
                top.setToolTip(0, f"{f['description']}\n{f['category']}")
                for c in f["clips"]:
                    kid = QTreeWidgetItem([f"{self.library.label(c['id'])}   {c['seconds']:.1f} s"])
                    kid.setData(0, ID, ("clip", c["id"]))
                    top.addChild(kid)
                self.tree.addTopLevelItem(top)
        if everything or cat == sound.OWN:
            for c in self.library.own:
                if term in c["label"].casefold():
                    it = QTreeWidgetItem([f"★ {c['label']}   {c['seconds']:.1f} s"])
                    it.setData(0, ID, ("clip", c["id"]))
                    self.tree.addTopLevelItem(it)

    def _choice(self):
        """(nombre, identificadores) de lo elegido en la biblioteca."""
        it = self.tree.currentItem()
        if not it:
            self.say.emit("Primero elige un sonido de la biblioteca.")
            return None
        kind, ident = it.data(0, ID)
        if kind == "family":
            return self.library.by_id[ident]["name"], self.library.family_clips(ident)
        return self.library.label(ident), [ident]

    def _listen(self, item, _=0):
        kind, ident = item.data(0, ID)
        if kind == "family":
            clips = self.library.family_clips(ident)
            self._turn = (getattr(self, "_turn", -1) + 1) % len(clips)     # cada clic, una variante
            ident = clips[self._turn]
        self.play(ident)

    def play(self, clip, volume=0.0, pitch=1.0):
        try:
            self.player.audition(clip, volume, pitch)
        except (OSError, ValueError) as e:
            self.say.emit(f"No se pudo reproducir: {e}")
        if self.player.error:
            self.say.emit("No se encontró una salida de audio en este equipo. Puedes editar y exportar igualmente.")

    def import_audio(self):
        files, _ = QFileDialog.getOpenFileNames(self, "Importar audio", "", "Audio (*.wav *.ogg *.mp3 *.flac)")
        self.import_files(files)

    def import_files(self, files):
        done, errors = [], []
        for f in files:
            try:
                done.append(self.library.import_file(f))
            except (OSError, ValueError) as e:
                errors.append(f"{f}: {e}")
        if done:
            self.search.clear()
            self.category.setCurrentText(sound.OWN)
            self.fill_library()
            self.say.emit(f"{len(done)} audio(s) importado(s) en «{sound.OWN}». Comprueba que su licencia te permite usarlos en tu juego.")
        if errors:
            QMessageBox.warning(self, "No se pudo importar", "\n".join(errors[:6]))
        return done

    # ------------------------------------------------------ edición
    def current(self):
        i, sounds = self.list.currentRow(), self.effect()["sounds"]
        return sounds[i] if 0 <= i < len(sounds) else None

    def _change(self, key, change):
        s = self.current()
        if s and not self._loading:
            self.edit.emit(f"sound{self.list.currentRow()}:{key}", lambda: change(s))

    def _new(self, sounds, text):
        first = len(self.effect()["sounds"])
        self.edit.emit("", lambda: self.effect()["sounds"].extend(sounds))
        self.refresh(first)
        self.say.emit(text)

    def _near_hit(self, t):
        """Golpe más cercano, para que el sonido nuevo lo siga."""
        h = min(self.effect()["hits"], key=lambda h: abs(h["time"] - t), default=None)
        return h if h and abs(h["time"] - t) <= .08 else None

    def add(self):
        c = self._choice()
        if not c:
            return
        name, clips = c
        t = round(self.playhead(), 2)
        loops = all(self.library.clips[k]["loop"] for k in clips)
        near = None if loops else self._near_hit(t)
        s = model.new_sound(clips, name, time=0.0 if loops else near["time"] if near else t, **(dict(mode="Bucle", anchor="Inicio", pitch_random=0, volume_random=0, fade_in=.4, fade_out=.5) if loops else {}))
        s["hit"] = near["id"] if near else 0
        self._new([s], f"«{name}» añadido en {s['time']:.2f} s." + (f" Seguirá al golpe «{near['name']}»." if near else ""))

    def add_recipe(self, name):
        t = round(self.playhead(), 2)
        near = self._near_hit(t)
        self._new(sound.build(self.library, name, near["time"] if near else t, near["id"] if near else 0), f"Combinación «{name}» añadida.")

    def add_variant(self):
        c, s = self._choice(), self.current()
        if not c:
            return
        if not s:
            return self.say.emit("Selecciona antes un sonido del efecto.")
        fresh = [k for k in c[1] if k not in s["clips"]]
        if not fresh:
            return self.say.emit("Ese sonido ya es una variante.")
        self.edit.emit("", lambda: s["clips"].extend(fresh))
        self.refresh(self.list.currentRow())
        self.say.emit(f"{len(fresh)} variante(s) añadida(s) a «{s['name']}».")

    def remove_variant(self):
        s, i = self.current(), self.variants.currentRow()
        if not s or i < 0:
            return self.say.emit("Elige la variante que quieres quitar.")
        if len(s["clips"]) == 1:
            return self.say.emit("Es la única variante. Si no la quieres, quita el sonido.")
        self.edit.emit("", lambda: s["clips"].pop(i))
        self.refresh(self.list.currentRow())

    def duplicate(self):
        s = self.current()
        if s:
            self._new([dict(s, clips=list(s["clips"]), name=s["name"] + " (copia)")], "Sonido duplicado.")

    def remove(self):
        i, s = self.list.currentRow(), self.current()
        if s:
            self.edit.emit("", lambda: self.effect()["sounds"].pop(i))
            self.refresh(min(i, len(self.effect()["sounds"]) - 1))
            self.say.emit(f"«{s['name']}» quitado. Ctrl+Z lo recupera.")

    def automatic(self):
        new = soundtrack.auto(self.effect(), self.library)
        self.edit.emit("", lambda: self.effect().update(sounds=new))
        self.refresh(0)
        self.say.emit(f"{len(new)} sonidos propuestos. Ajusta lo que quieras; Ctrl+Z recupera los anteriores.")

    def audition(self):
        s = self.current()
        if not s:
            return
        self._take = getattr(self, "_take", 0) + 1
        c = sound.choose(s, self.list.currentRow(), self._take, self.library)
        if c:
            self.play(c[0], s["volume"], c[1])
        else:
            self.say.emit("No se encuentran los archivos de este sonido.")

    # -------------------------------------------------------- refresco
    def refresh(self, row=None):
        """Vuelca los sonidos del efecto en la lista."""
        self._loading = True
        keep = self.list.currentRow() if row is None else row
        self.list.clear()
        names = {h["id"]: h["name"] for h in self.effect()["hits"]}
        for s in self.effect()["sounds"]:
            missing = not any(c in self.library.clips for c in s["clips"])
            it = QListWidgetItem(f"{s['time']:.2f} s  {'⚠ ' if missing else ''}{s['name']}{'  ∞' if s['mode'] == 'Bucle' else ''}")
            it.setFlags(it.flags() | Qt.ItemFlag.ItemIsUserCheckable)
            it.setCheckState(Qt.CheckState.Unchecked if s["muted"] else Qt.CheckState.Checked)
            it.setToolTip("No se encuentran sus archivos en este equipo." if missing else f"{len(s['clips'])} variante(s)" + (f" · sigue a «{names[s['hit']]}»" if s["hit"] in names else ""))
            self.list.addItem(it)
        self.hit.clear()
        self.hit.addItem("Ninguno", 0)
        for h in self.effect()["hits"]:
            self.hit.addItem(f"{h['name']} ({h['time']:.2f} s)", h["id"])
        self._loading = False
        if self.list.count():
            self.list.setCurrentRow(max(0, min(keep, self.list.count() - 1)))
        self._show()

    def _row(self, i):
        if not self._loading:
            self._show()
            self.selected.emit(i)

    def _show(self):
        s = self.current()
        self.settings.setEnabled(bool(s))
        for b in self.need:
            b.setEnabled(bool(s))
        self._loading = True
        self.variants.clear()
        if s:
            if self.name.text() != s["name"]:
                self.name.setText(s["name"])
            for k, r in self.rows.items():
                r.set_value(s[k])
            for c in s["clips"]:
                it = QListWidgetItem(self.library.label(c))
                it.setData(ID, c)
                self.variants.addItem(it)
            self.hit.setCurrentIndex(max(0, self.hit.findData(s["hit"])))
        self._loading = False

    def update_row(self):
        """Tras un cambio de valores: actualiza el texto sin perder el foco."""
        i, s = self.list.currentRow(), self.current()
        if s:
            self._loading = True
            self.list.item(i).setText(f"{s['time']:.2f} s  {s['name']}{'  ∞' if s['mode'] == 'Bucle' else ''}")
            self.rows["time"].set_value(s["time"])
            self._loading = False

    def _checked(self, item):
        if self._loading:
            return
        s = self.effect()["sounds"][self.list.row(item)]
        off = item.checkState() != Qt.CheckState.Checked
        if off != s["muted"]:
            self.edit.emit("", lambda: s.update(muted=off))

    def _follow(self, _):
        ident = self.hit.currentData()
        s = self.current()
        if s and not self._loading and ident is not None and ident != s["hit"]:
            self._change("hit", lambda x: x.update(hit=ident))

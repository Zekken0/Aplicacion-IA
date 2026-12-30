"""Vista previa 3D: dibuja un efecto en cualquier instante de tiempo."""
import math
from pathlib import Path

import numpy as np
import OpenGL

# Consultar glGetError tras cada llamada frena mucho la vista previa. Los fallos
# que importan (versión, sombreadores) se comprueban de forma explícita.
OpenGL.ERROR_CHECKING = False
from OpenGL import GL as gl  # noqa: E402
from PySide6.QtCore import QElapsedTimer, QPoint, Qt, QTimer, Signal
from PySide6.QtGui import QColor, QImage, QMatrix4x4, QSurfaceFormat, QVector3D
from PySide6.QtOpenGLWidgets import QOpenGLWidget

from . import paths, shaders as S
from .properties import COLLISIONS, DIRECTIONS, FLIPBOOKS, GLOWING, RENDERS, SHAPES, SURFACES, TEXTURES, VARIANTS, MODELS, GRADIENTS, MASKS, WORLDS

GRID = {"Esfera": (32, 16), "Cilindro": (64, 8), "Estela": (1, 20), "Arco": (48, 4), "Terreno": (64, 24), "Bloque": (6, 4), "Cubo": (3, 2), "Cinta": (160, 10), "Tornado": (48, 34)}
SOLID = {"Terreno", "Bloque", "Cubo", "Modelo 3D"}        # escriben profundidad
# uniform -> propiedad (sin conversión)
_FLOATS = dict(uLife="lifetime", uLifeR="lifetime_random", uExpl="explosiveness", uRadius="radius", uShapeH="shape_height",
               uThick="thickness", uSweep="sweep", uDepth="terrain_depth", uRim="terrain_rim", uRough="terrain_rough", uSpeed="speed", uSpeedR="speed_random", uGravity="gravity", uDrag="drag", uOrbit="orbit",
               uTurb="turbulence", uTurbS="turbulence_scale", uSize="size", uSizeR="size_random", uS0="size_start",
               uS1="size_end", uSMid="size_mid", uSMidAt="size_mid_at", uEase="size_ease", uAspect="aspect", uTaper="taper", uFlare="flare", uStretch="stretch", uAngleR="angle_random",
               uFadeIn="fade_in", uFadeOut="fade_out", uFlicker="flicker", uFlip="flipbook", uOpacity="opacity",
               uEmit="emission_power", uCore="core", uHeat="heat", uToon="toon", uErosion="erosion", uErosionSoft="erosion_soft", uDistort="distortion",
               uFresnel="fresnel", uEnds="soft_ends", uDisp="dispersion", uPathR="path_radius", uPathL="path_length", uPathRnd="path_random", uPathV="path_speed", uTwist="path_twist", uWave="wave", uWaveF="wave_freq", uWaveV="wave_speed")
_ANGLES = dict(uSpread="spread", uAngle="angle", uSpin="spin", uArc="arc")
_ADD = {"Aditiva": 0.0, "Suave": .45, "Alfa": 1.0, "Refracción": 1.0}


def surface_format():
    f = QSurfaceFormat()
    f.setVersion(3, 3)
    f.setProfile(QSurfaceFormat.OpenGLContextProfile.CoreProfile)
    f.setSwapInterval(1)
    return f


def rotation(layer):
    """Matriz 3x3 (por filas): ladeo, después inclinación y al final orientación."""
    a, b, c = (math.radians(layer[k]) for k in ("roll", "tilt", "yaw"))
    ca, sa, cb, sb, cc, sc = math.cos(a), math.sin(a), math.cos(b), math.sin(b), math.cos(c), math.sin(c)
    return ((cc * cb, -cc * sb * ca + sc * sa, cc * sb * sa + sc * ca),
            (sb, cb * ca, -cb * sa),
            (-sc * cb, sc * sb * ca + cc * sa, -sc * sb * sa + cc * ca))


class Program:
    def __init__(self, vs, fs):
        self.id = gl.glCreateProgram()
        shaders = []
        for kind, src in ((gl.GL_VERTEX_SHADER, vs), (gl.GL_FRAGMENT_SHADER, fs)):
            s = gl.glCreateShader(kind)
            gl.glShaderSource(s, src)
            gl.glCompileShader(s)
            if not gl.glGetShaderiv(s, gl.GL_COMPILE_STATUS):
                raise RuntimeError(gl.glGetShaderInfoLog(s).decode(errors="replace"))
            gl.glAttachShader(self.id, s)
            shaders.append(s)
        gl.glLinkProgram(self.id)
        if not gl.glGetProgramiv(self.id, gl.GL_LINK_STATUS):
            raise RuntimeError(gl.glGetProgramInfoLog(self.id).decode(errors="replace"))
        for s in shaders:
            gl.glDeleteShader(s)
        self._loc = {}

    def __getitem__(self, name):
        if name not in self._loc:
            self._loc[name] = gl.glGetUniformLocation(self.id, name)
        return self._loc[name]

    def use(self):
        gl.glUseProgram(self.id)


def _rgb(hex_color):
    c = QColor(hex_color)
    return c.redF(), c.greenF(), c.blueF()


class Preview(QOpenGLWidget):
    time_changed = Signal(float)
    failed = Signal(str)
    crossed = Signal(float, float)      # tramo recorrido al reproducir
    jumped = Signal()                   # salto o reinicio

    def __init__(self, texture_dir, parent=None):
        super().__init__(parent)
        self.setFormat(surface_format())
        self.setMinimumSize(320, 260)
        self.setFocusPolicy(Qt.FocusPolicy.StrongFocus)
        self.setAccessibleName("Vista previa 3D del efecto")
        self.texture_dir = Path(texture_dir)
        self.effect, self.elapsed, self.speed = None, 0.0, 1.0
        self.solo = frozenset()        # capas aisladas; vacío = todas
        self.impact = True             # sacudida y pausa de los golpes
        self._freeze, self._shake, self._shake_age, self._flash, self._chroma, self._lasts = 0.0, 0.0, 9.0, 0.0, 0.0, .07
        self.background = "#0b1018"
        self.bloom, self.show_grid, self.show_dummy = .8, True, False
        self.cinematic, self._free = True, False   # las tomas mandan hasta que la persona mueve la cámara
        self.reset_camera()
        self._drag = QPoint()
        self._ok, self._fbo, self._size = False, None, None
        self.clock = QElapsedTimer()
        self.timer = QTimer(self)
        self.timer.setTimerType(Qt.TimerType.PreciseTimer)
        self.timer.setInterval(16)
        self.timer.timeout.connect(self._tick)

    # ------------------------------------------------------------ control
    def reset_camera(self):
        self.yaw, self.pitch, self.distance, self.target = 35.0, 16.0, 6.0, QVector3D(0, 1.0, 0)
        self.update()

    def set_effect(self, effect, restart=False):
        self.effect = effect
        if restart:
            self.restart()
        self.update()

    def playing(self):
        return self.timer.isActive()

    def play(self, on):
        if on:
            self.clock.restart()
            self.timer.start()
        else:
            self.timer.stop()

    def restart(self):
        self._free = False
        self.seek(0)

    def follow_camera(self):
        """Coloca la cámara según las tomas del efecto, si las tiene."""
        shots = self.effect.get("camera") if self.effect else None
        if shots and self.cinematic and not self._free:
            from .model import camera_at
            self.distance, h, self.pitch, self.yaw = camera_at(shots, self.elapsed % max(.1, self.effect["duration"]))
            self.target = QVector3D(0, h, 0)

    def seek(self, seconds):
        self.elapsed = max(0.0, float(seconds))
        self._freeze, self._shake_age = 0.0, 9.0
        self.follow_camera()
        self.time_changed.emit(self.elapsed)
        self.jumped.emit()
        self.update()

    def _tick(self):
        # Limita el salto para que una pausa del sistema no adelante el efecto.
        self.advance(min(self.clock.restart() / 1000, .1) * self.speed)
        self.time_changed.emit(self.elapsed)
        self.update()

    def advance(self, dt):
        """Avanza el efecto. Al cruzar un golpe se detiene en él y sacude la cámara."""
        self._shake_age += dt
        if self._freeze > 0:
            self._freeze -= dt
            if self._freeze > 0:
                return
            dt, self._freeze = -self._freeze, 0.0
        old, new = self.elapsed, self.elapsed + dt
        if self.impact and self.effect:
            d = max(.1, self.effect["duration"])
            base = self.elapsed // d * d
            marks = sorted((base + k * d + max(h["time"], .001), h["stop"], h["shake"], h["flash"], h["chroma"], h["flash_time"]) for h in self.effect["hits"] for k in (0, 1))
            for t, stop, shake, flash, chroma, lasts in marks:
                if self.elapsed < t <= new and (stop > 0 or shake > 0 or flash > 0 or chroma > 0):
                    new, self._freeze = t, stop
                    self._shake, self._shake_age, self._flash, self._chroma, self._lasts = shake, 0.0, flash, chroma, lasts
                    break
        self.elapsed = new
        self.follow_camera()
        self.crossed.emit(old, new)

    # ------------------------------------------------------------- OpenGL
    def initializeGL(self):
        try:
            v = self.context().format().version()
            if tuple(v) < (3, 3):
                raise RuntimeError(f"El sistema solo ofrece OpenGL {v[0]}.{v[1]}.")
            self.p = Program(S.PARTICLE_VS, S.PARTICLE_FS)
            self.p_down = Program(S.SCREEN_VS, S.DOWN_FS)
            self.p_up = Program(S.SCREEN_VS, S.UP_FS)
            self.p_final = Program(S.SCREEN_VS, S.FINAL_FS)
            self.p_ground = Program(S.GROUND_VS, S.GROUND_FS)
            self.p_dummy = Program(S.DUMMY_VS, S.DUMMY_FS)
            self.vao = gl.glGenVertexArrays(1)
            self.tex = {n: self._texture(n) for n in (*TEXTURES, *filter(None, SURFACES.values()))}
            self.models = {}
            self.worlds = {}                   # se cargan al usarse: son grandes
            self._fbo = self._size = None
            self._ok = True
        except Exception as e:  # controladores sin OpenGL 3.3: la app sigue sin vista previa
            self._ok = False
            # Fuera de initializeGL: un diálogo aquí bloquearía el contexto.
            QTimer.singleShot(0, lambda m=str(e): self.failed.emit(m))

    def _model(self, name):
        """El modelo viaja en una textura de números: el sombreador lee cada vértice por su índice."""
        if name not in self.models:
            a = np.load(self.texture_dir.parent / "models" / f"{name}.npy").astype(np.float32)
            w, texels = 1536, a.reshape(-1, 4)
            h = -(-len(texels) // w)
            full = np.zeros((h * w, 4), np.float32)
            full[:len(texels)] = texels
            t = gl.glGenTextures(1)
            gl.glBindTexture(gl.GL_TEXTURE_2D, t)
            gl.glTexImage2D(gl.GL_TEXTURE_2D, 0, gl.GL_RGBA32F, w, h, 0, gl.GL_RGBA, gl.GL_FLOAT, full.tobytes())
            for k in (gl.GL_TEXTURE_MIN_FILTER, gl.GL_TEXTURE_MAG_FILTER):
                gl.glTexParameteri(gl.GL_TEXTURE_2D, k, gl.GL_NEAREST)
            self.models[name] = t, len(a)
        return self.models[name]

    def _world(self, name):
        if name not in self.worlds:
            self.worlds[name] = self._texture(name, self.texture_dir.parent / "worlds" / f"{name}.jpg")
        return self.worlds[name]

    def _texture(self, name, path=None):
        img = QImage(str(path or self.texture_dir / f"{name}.png"))
        if img.isNull():
            raise RuntimeError(f"No se encontró la textura {name}.png")
        img = img.convertToFormat(QImage.Format.Format_RGBA8888).flipped(Qt.Orientation.Vertical)
        t = gl.glGenTextures(1)
        gl.glBindTexture(gl.GL_TEXTURE_2D, t)
        gl.glPixelStorei(gl.GL_UNPACK_ALIGNMENT, 4)
        gl.glTexImage2D(gl.GL_TEXTURE_2D, 0, gl.GL_RGBA8, img.width(), img.height(), 0, gl.GL_RGBA, gl.GL_UNSIGNED_BYTE,
                        bytes(img.constBits()))
        gl.glGenerateMipmap(gl.GL_TEXTURE_2D)
        gl.glTexParameteri(gl.GL_TEXTURE_2D, gl.GL_TEXTURE_MIN_FILTER, gl.GL_LINEAR_MIPMAP_LINEAR)
        gl.glTexParameteri(gl.GL_TEXTURE_2D, gl.GL_TEXTURE_MAG_FILTER, gl.GL_LINEAR)
        gl.glTexParameteri(gl.GL_TEXTURE_2D, gl.GL_TEXTURE_WRAP_S, gl.GL_REPEAT)
        gl.glTexParameteri(gl.GL_TEXTURE_2D, gl.GL_TEXTURE_WRAP_T, gl.GL_REPEAT)
        return t

    def _target(self, w, h, depth=False):
        t = gl.glGenTextures(1)
        gl.glBindTexture(gl.GL_TEXTURE_2D, t)
        gl.glTexImage2D(gl.GL_TEXTURE_2D, 0, gl.GL_RGBA16F, w, h, 0, gl.GL_RGBA, gl.GL_FLOAT, None)
        for k, v in ((gl.GL_TEXTURE_MIN_FILTER, gl.GL_LINEAR), (gl.GL_TEXTURE_MAG_FILTER, gl.GL_LINEAR),
                     (gl.GL_TEXTURE_WRAP_S, gl.GL_CLAMP_TO_EDGE), (gl.GL_TEXTURE_WRAP_T, gl.GL_CLAMP_TO_EDGE)):
            gl.glTexParameteri(gl.GL_TEXTURE_2D, k, v)
        f = gl.glGenFramebuffers(1)
        gl.glBindFramebuffer(gl.GL_FRAMEBUFFER, f)
        gl.glFramebufferTexture2D(gl.GL_FRAMEBUFFER, gl.GL_COLOR_ATTACHMENT0, gl.GL_TEXTURE_2D, t, 0)
        rb = None
        if depth:
            rb = gl.glGenRenderbuffers(1)
            gl.glBindRenderbuffer(gl.GL_RENDERBUFFER, rb)
            gl.glRenderbufferStorage(gl.GL_RENDERBUFFER, gl.GL_DEPTH_COMPONENT24, w, h)
            gl.glFramebufferRenderbuffer(gl.GL_FRAMEBUFFER, gl.GL_DEPTH_ATTACHMENT, gl.GL_RENDERBUFFER, rb)
        return f, t, w, h, rb

    def _ensure_targets(self, w, h):
        if self._size == (w, h):
            return
        for f, t, _, _, rb in self._fbo or []:
            gl.glDeleteFramebuffers(1, [f])
            gl.glDeleteTextures(1, [t])
            if rb is not None:
                gl.glDeleteRenderbuffers(1, [rb])
        chain = [self._target(w, h, True)]
        for i in range(1, 7):
            chain.append(self._target(max(1, w >> i), max(1, h >> i)))
        chain.append(self._target(w, h))       # copia de la escena para la refracción
        self._fbo, self._size = chain, (w, h)

    def _camera(self, w, h):
        y, p = math.radians(self.yaw), math.radians(self.pitch)
        eye = self.target + QVector3D(math.sin(y) * math.cos(p), math.sin(p), math.cos(y) * math.cos(p)) * self.distance
        view, proj = QMatrix4x4(), QMatrix4x4()
        target = self.target
        amp = self._shake * math.exp(-self._shake_age * 7) * .16 if self.impact else 0
        if amp > .0005:
            t = self._shake_age
            side = QVector3D(math.cos(y), 0, -math.sin(y))
            move = (side * math.sin(t * 71) + QVector3D(0, 1, 0) * math.sin(t * 89 + 1.3)) * amp * self.distance / 6
            eye, target = eye + move, target + move * .6
        view.lookAt(eye, target, QVector3D(0, 1, 0))
        proj.perspective(42, w / max(h, 1), .05, 200)
        return proj * view, view, eye

    def paintGL(self):
        if not self._ok:        # aquí no es seguro llamar a OpenGL
            return
        try:
            self._paint()
        except Exception as e:  # sin esto, un fallo del controlador se repetiría en cada cuadro
            self._ok = False
            QTimer.singleShot(0, lambda m=str(e): self.failed.emit(m))

    def _paint(self):
        r = self.devicePixelRatioF()
        w, h = max(1, round(self.width() * r)), max(1, round(self.height() * r))
        gl.glBindVertexArray(self.vao)
        self._ensure_targets(w, h)
        vp, view, eye = self._camera(w, h)
        bg = _rgb(self.background)
        gl.glBindFramebuffer(gl.GL_FRAMEBUFFER, self._fbo[0][0])
        gl.glViewport(0, 0, w, h)
        gl.glDisable(gl.GL_SCISSOR_TEST)
        gl.glDisable(gl.GL_CULL_FACE)
        gl.glDisable(gl.GL_BLEND)
        gl.glDisable(gl.GL_DEPTH_TEST)
        gl.glDepthMask(gl.GL_TRUE)
        gl.glClearColor(*bg, 1)
        gl.glClear(gl.GL_COLOR_BUFFER_BIT | gl.GL_DEPTH_BUFFER_BIT)
        m = vp.data()
        self.p_ground.use()
        gl.glUniformMatrix4fv(self.p_ground["uVP"], 1, False, m)
        gl.glUniform3f(self.p_ground["uBg"], *bg)
        gl.glUniform1f(self.p_ground["uGridOn"], float(self.show_grid))
        gl.glDrawArrays(gl.GL_TRIANGLE_STRIP, 0, 4)
        gl.glEnable(gl.GL_DEPTH_TEST)
        if self.show_dummy:
            self.p_dummy.use()
            gl.glUniformMatrix4fv(self.p_dummy["uVP"], 1, False, m)
            gl.glUniform3f(self.p_dummy["uCam"], eye.x(), eye.y(), eye.z())
            gl.glDrawArrays(gl.GL_TRIANGLES, 0, 24 * 12 * 6)
        if self.effect:
            self._particles(m, view, eye)
        self._post(w, h)

    def _particles(self, m, view, eye):
        p = self.p
        p.use()
        gl.glDepthMask(gl.GL_FALSE)
        gl.glEnable(gl.GL_BLEND)
        gl.glBlendFunc(gl.GL_ONE, gl.GL_ONE_MINUS_SRC_ALPHA)
        gl.glUniformMatrix4fv(p["uVP"], 1, False, m)
        gl.glUniform3f(p["uCam"], eye.x(), eye.y(), eye.z())
        right, up = view.row(0), view.row(1)
        gl.glUniform3f(p["uRight"], right.x(), right.y(), right.z())
        gl.glUniform3f(p["uUp"], up.x(), up.y(), up.z())
        gl.glUniform1i(p["uTex"], 0)
        gl.glUniform1i(p["uNoise"], 1)
        gl.glUniform1i(p["uSurf"], 2)
        gl.glUniform1i(p["uScene"], 3)
        gl.glUniform1i(p["uPano"], 4)
        gl.glUniform1i(p["uModel"], 5)
        gl.glUniform1i(p["uMask"], 6)
        gl.glActiveTexture(gl.GL_TEXTURE1)
        gl.glBindTexture(gl.GL_TEXTURE_2D, self.tex["ruido"])
        gl.glActiveTexture(gl.GL_TEXTURE0)
        duration = max(.1, self.effect["duration"])
        for i, l in enumerate(self.effect["layers"]):
            if self.solo:
                if i not in self.solo:
                    continue
            elif not l["visible"]:
                continue
            burst = l["emission"] == "Ráfaga"
            t = (self.elapsed % duration if burst else self.elapsed) - l["delay"]
            if t < 0:
                continue
            for u, k in _FLOATS.items():
                gl.glUniform1f(p[u], l[k])
            for u, k in _ANGLES.items():
                gl.glUniform1f(p[u], math.radians(l[k]))
            rot = rotation(l)
            gl.glUniformMatrix3fv(p["uRot"], 1, False, [rot[r][c] for c in range(3) for r in range(3)])
            gl.glUniform3f(p["uPos"], l["pos_x"], l["height"], l["pos_z"])
            gl.glUniform1i(p["uCollide"], COLLISIONS.index(l["collision"]))
            gl.glDepthMask(gl.GL_TRUE if l["render"] in SOLID else gl.GL_FALSE)
            gl.glUniform1f(p["uT"], t)
            gl.glUniform1f(p["uClock"], self.elapsed)
            gl.glUniform1i(p["uCycle"], int(self.elapsed // duration))
            gl.glUniform1i(p["uBurst"], int(burst))
            gl.glUniform1i(p["uSeed"], i + 1)
            gl.glUniform1i(p["uAmount"], l["amount"])
            gl.glUniform1i(p["uShape"], SHAPES.index(l["shape"]))
            gl.glUniform1i(p["uDir"], DIRECTIONS.index(l["direction"]))
            gl.glUniform1i(p["uRender"], RENDERS.index(l["render"]))
            gx, gy = GRID.get(l["render"], (1, 1))
            verts = gx * gy * 6
            kind = paths.kind_of(l)
            gl.glUniform1i(p["uPath"], paths.PATHS.index(kind))
            gl.glUniform1f(p["uPathK"], paths.length(kind) * l["path_radius"] * l["path_length"])
            if l["render"] == "Modelo 3D":
                file, sort = MODELS[l["model"]]
                gl.glUniform1i(p["uSort"], sort)
                gl.glActiveTexture(gl.GL_TEXTURE5)
                tex, verts = self._model(file)
                gl.glBindTexture(gl.GL_TEXTURE_2D, tex)
                gl.glActiveTexture(gl.GL_TEXTURE0)
            gl.glUniform2i(p["uGrid"], gx, gy)
            for u, k in (("uC0", "color"), ("uC1", "color_mid"), ("uC2", "color_end")):
                gl.glUniform3f(p[u], *_rgb(l[k]))
            mask = MASKS[l["mask"]] if l["render"] in ("Cartel", "Suelo", "Estirada") else None
            gl.glUniform1i(p["uMasked"], int(mask is not None))
            if mask:
                gl.glActiveTexture(gl.GL_TEXTURE6)
                gl.glBindTexture(gl.GL_TEXTURE_2D, self.tex[mask])
                gl.glActiveTexture(gl.GL_TEXTURE0)
            gl.glUniform1i(p["uGrad"], GRADIENTS.index(l["gradient"]))
            gl.glUniform1f(p["uAdd"], _ADD[l["blend"]])
            gl.glUniform2f(p["uScroll"], l["scroll_x"], l["scroll_y"])
            gl.glUniform2f(p["uTile"], l["tile_x"], l["tile_y"])
            cx, cy = FLIPBOOKS.get(l["texture"], (1, 1))
            gl.glUniform2f(p["uCells"], cx, cy)
            gl.glUniform1i(p["uFrames"], cx * cy)
            surf = SURFACES[l["surface"]] if l["render"] in ("Terreno", "Bloque") else None
            gl.glUniform1i(p["uSurface"], 0 if surf is None else 2 if l["surface"] in GLOWING else 1)
            if surf:
                gl.glActiveTexture(gl.GL_TEXTURE2)
                gl.glBindTexture(gl.GL_TEXTURE_2D, self.tex[surf])
                gl.glActiveTexture(gl.GL_TEXTURE0)
            gl.glUniform1i(p["uFlipbook"], int(l["texture"] in FLIPBOOKS))
            gl.glUniform1f(p["uFlipMix"], 0.0 if l["texture"] in VARIANTS or l["flipbook"] <= 0 else 1.0)
            pano = WORLDS[l["world"]] if l["render"] not in SOLID else None
            gl.glUniform1i(p["uWorld"], int(pano is not None))
            if pano:
                gl.glActiveTexture(gl.GL_TEXTURE4)
                gl.glBindTexture(gl.GL_TEXTURE_2D, self._world(pano))
                gl.glActiveTexture(gl.GL_TEXTURE0)
                gl.glUniform1f(p["uWorldYaw"], l["world_yaw"] / 360)
            refract = l["blend"] == "Refracción" and l["render"] not in SOLID
            gl.glUniform1i(p["uRefract"], int(refract))
            if refract:
                f, scene, w, h, _ = self._fbo[-1]
                gl.glBindFramebuffer(gl.GL_DRAW_FRAMEBUFFER, f)
                gl.glBlitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.GL_COLOR_BUFFER_BIT, gl.GL_NEAREST)
                gl.glBindFramebuffer(gl.GL_FRAMEBUFFER, self._fbo[0][0])
                gl.glActiveTexture(gl.GL_TEXTURE3)
                gl.glBindTexture(gl.GL_TEXTURE_2D, scene)
                gl.glActiveTexture(gl.GL_TEXTURE0)
            gl.glBindTexture(gl.GL_TEXTURE_2D, self.tex[l["texture"]])
            gl.glDrawArraysInstanced(gl.GL_TRIANGLES, 0, verts, l["amount"])
        gl.glDepthMask(gl.GL_TRUE)

    def _post(self, w, h):
        gl.glDisable(gl.GL_DEPTH_TEST)
        gl.glDisable(gl.GL_BLEND)
        gl.glActiveTexture(gl.GL_TEXTURE0)
        if self.bloom > 0:
            self.p_down.use()
            gl.glUniform1i(self.p_down["uSrc"], 0)
            for i in range(1, len(self._fbo) - 1):
                _, t, sw, sh, _ = self._fbo[i - 1]
                f, _, dw, dh, _ = self._fbo[i]
                gl.glBindFramebuffer(gl.GL_FRAMEBUFFER, f)
                gl.glViewport(0, 0, dw, dh)
                gl.glBindTexture(gl.GL_TEXTURE_2D, t)
                gl.glUniform2f(self.p_down["uPx"], 1 / sw, 1 / sh)
                gl.glUniform1i(self.p_down["uFirst"], int(i == 1))
                gl.glDrawArrays(gl.GL_TRIANGLES, 0, 3)
            self.p_up.use()
            gl.glUniform1i(self.p_up["uSrc"], 0)
            gl.glEnable(gl.GL_BLEND)
            gl.glBlendFunc(gl.GL_ONE, gl.GL_ONE)
            for i in range(len(self._fbo) - 2, 1, -1):
                _, t, sw, sh, _ = self._fbo[i]
                f, _, dw, dh, _ = self._fbo[i - 1]
                gl.glBindFramebuffer(gl.GL_FRAMEBUFFER, f)
                gl.glViewport(0, 0, dw, dh)
                gl.glBindTexture(gl.GL_TEXTURE_2D, t)
                gl.glUniform2f(self.p_up["uPx"], 1 / sw, 1 / sh)
                gl.glDrawArrays(gl.GL_TRIANGLES, 0, 3)
            gl.glDisable(gl.GL_BLEND)
        gl.glBindFramebuffer(gl.GL_FRAMEBUFFER, self.defaultFramebufferObject())
        gl.glViewport(0, 0, w, h)
        self.p_final.use()
        gl.glUniform1i(self.p_final["uSrc"], 0)
        gl.glUniform1i(self.p_final["uBloom"], 1)
        flash = self._flash if self.impact and self._shake_age < self._lasts else 0.0
        gl.glUniform1f(self.p_final["uFlash"], flash)
        gl.glUniform1f(self.p_final["uChroma"], self._chroma * math.exp(-self._shake_age * 8) if self.impact else 0.0)
        gl.glUniform1f(self.p_final["uAmt"], self.bloom * .28)
        gl.glActiveTexture(gl.GL_TEXTURE1)
        gl.glBindTexture(gl.GL_TEXTURE_2D, self._fbo[1][1])
        gl.glActiveTexture(gl.GL_TEXTURE0)
        gl.glBindTexture(gl.GL_TEXTURE_2D, self._fbo[0][1])
        gl.glDrawArrays(gl.GL_TRIANGLES, 0, 3)

    # ------------------------------------------------------------- cámara
    def mousePressEvent(self, e):
        self._drag = e.position().toPoint()
        self.setCursor(Qt.CursorShape.ClosedHandCursor)

    def mouseMoveEvent(self, e):
        d = e.position().toPoint() - self._drag
        self._drag = e.position().toPoint()
        if e.buttons() & (Qt.MouseButton.RightButton | Qt.MouseButton.MiddleButton):
            self._free = True
            self.target.setY(max(-5, min(20, self.target.y() + d.y() * self.distance * .0015)))
        elif e.buttons() & Qt.MouseButton.LeftButton:
            self._orbit(-d.x() * .4, d.y() * .35)
        self.update()

    def mouseReleaseEvent(self, _):
        self.unsetCursor()

    def mouseDoubleClickEvent(self, _):
        self.reset_camera()

    def wheelEvent(self, e):
        self._zoom(.9 ** (e.angleDelta().y() / 120))
        e.accept()

    def keyPressEvent(self, e):
        k = Qt.Key
        step = {k.Key_Left: (-6, 0), k.Key_Right: (6, 0), k.Key_Up: (0, 5), k.Key_Down: (0, -5)}.get(e.key())
        if step:
            self._orbit(*step)
        elif e.key() in (k.Key_Plus, k.Key_Equal):
            self._zoom(.9)
        elif e.key() == k.Key_Minus:
            self._zoom(1 / .9)
        else:
            super().keyPressEvent(e)

    def _orbit(self, yaw, pitch):
        self._free = True
        self.yaw += yaw
        self.pitch = max(-5, min(88, self.pitch + pitch))
        self.update()

    def _zoom(self, f):
        self._free = True
        self.distance = max(.8, min(45, self.distance * f))
        self.update()

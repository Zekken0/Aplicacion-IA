# Uso: python3 tools/pintar_iconos.py assets/ui/items   (requiere Pillow)
# Iconos de objetos de Valdeniebla, pintados por código.
# Estilo: tinta oscura, sombreado por planos, brillo especular; efectos según rareza.
import math, random, sys
from PIL import Image, ImageDraw, ImageFilter, ImageChops

S = 512           # lienzo de trabajo (se reduce a OUT al final)
OUT = 256
INK = (22, 16, 12, 255)

RARITY = {
    0: (168, 163, 153),   # común
    1: (92, 199, 82),     # poco común
    2: (77, 140, 242),    # raro
    3: (173, 97, 235),    # épica
    4: (242, 184, 56),    # ultra rara
}
CRIMSON = (200, 31, 31)

# ---------------------------------------------------------------------------
# Utilidades
# ---------------------------------------------------------------------------

def lerp(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(len(a)))


def xf(pts, cx, cy, sc, rot):
    c, s = math.cos(rot), math.sin(rot)
    return [(cx + (x * c - y * s) * sc, cy + (x * s + y * c) * sc) for x, y in pts]


def mask_poly(pts):
    m = Image.new("L", (S, S), 0)
    ImageDraw.Draw(m).polygon(pts, fill=255)
    return m


def gradient(c1, c2, angle_deg):
    """Degradado lineal en todo el lienzo (de c1 a c2 a lo largo del ángulo)."""
    a = math.radians(angle_deg)
    dx, dy = math.cos(a), math.sin(a)
    g = Image.new("L", (S, S))
    px = g.load()
    for y in range(0, S, 2):
        for x in range(0, S, 2):
            t = ((x - S / 2) * dx + (y - S / 2) * dy) / (S * 0.6) + 0.5
            v = max(0, min(255, int(t * 255)))
            px[x, y] = v
            if x + 1 < S: px[x + 1, y] = v
            if y + 1 < S:
                px[x, y + 1] = v
                if x + 1 < S: px[x + 1, y + 1] = v
    a_img = Image.new("RGBA", (S, S), c1 + (255,))
    b_img = Image.new("RGBA", (S, S), c2 + (255,))
    return Image.composite(b_img, a_img, g)


_grad_cache = {}
def grad_cached(c1, c2, ang):
    k = (c1, c2, ang)
    if k not in _grad_cache:
        _grad_cache[k] = gradient(c1, c2, ang)
    return _grad_cache[k]


class Icon:
    def __init__(self, rarity):
        self.r = rarity
        self.img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
        self.silhouette = Image.new("L", (S, S), 0)   # forma total (para sombra/aura)

    def fill(self, pts, c1, c2=None, ang=-45, outline=True, width=7, mask=None):
        m = mask if mask is not None else mask_poly(pts)
        tex = grad_cached(c1, c2 or c1, ang)
        self.img = Image.composite(tex, self.img, m)
        self.silhouette = ImageChops.lighter(self.silhouette, m)
        if outline and pts:
            d = ImageDraw.Draw(self.img)
            d.line(pts + [pts[0]], fill=INK, width=width, joint="curve")

    def ellipse(self, box, c1, c2=None, ang=-45, outline=True, width=7):
        m = Image.new("L", (S, S), 0)
        ImageDraw.Draw(m).ellipse(box, fill=255)
        tex = grad_cached(c1, c2 or c1, ang)
        self.img = Image.composite(tex, self.img, m)
        self.silhouette = ImageChops.lighter(self.silhouette, m)
        if outline:
            ImageDraw.Draw(self.img).ellipse(box, outline=INK, width=width)

    def line(self, pts, color, width):
        ImageDraw.Draw(self.img).line(pts, fill=color, width=width, joint="curve")

    def gem(self, cx, cy, r, color):
        hi = lerp(color, (255, 255, 255), 0.6)
        dk = lerp(color, (0, 0, 0), 0.55)
        pts = [(cx, cy - r), (cx + r, cy), (cx, cy + r), (cx - r, cy)]
        self.fill(pts, hi, dk, -60, width=5)
        self.line([(cx - r * 0.35, cy - r * 0.25), (cx - r * 0.05, cy - r * 0.55)], (255, 255, 255, 230), max(2, int(r * 0.22)))
        glow = Image.new("RGBA", (S, S), (0, 0, 0, 0))
        ImageDraw.Draw(glow).ellipse([cx - r * 2.2, cy - r * 2.2, cx + r * 2.2, cy + r * 2.2], fill=color + (120,))
        glow = glow.filter(ImageFilter.GaussianBlur(r * 0.9))
        self.img = Image.alpha_composite(glow, self.img)

    def grime(self, amount=0.35, seed=1):
        """Desgaste: manchas oscuras y arañazos sobre la forma (objetos comunes)."""
        rnd = random.Random(seed)
        g = Image.new("RGBA", (S, S), (0, 0, 0, 0))
        d = ImageDraw.Draw(g)
        for _ in range(int(260 * amount)):
            x, y = rnd.uniform(0, S), rnd.uniform(0, S)
            rr = rnd.uniform(3, 14)
            d.ellipse([x - rr, y - rr, x + rr, y + rr], fill=(40, 28, 18, rnd.randint(25, 70)))
        for _ in range(int(60 * amount)):
            x, y = rnd.uniform(0, S), rnd.uniform(0, S)
            a = rnd.uniform(0, math.pi)
            l = rnd.uniform(8, 26)
            d.line([(x, y), (x + math.cos(a) * l, y + math.sin(a) * l)], fill=(230, 225, 210, 60), width=2)
        g = g.filter(ImageFilter.GaussianBlur(1.2))
        alpha = self.img.split()[3]
        g.putalpha(ImageChops.multiply(g.split()[3], alpha))
        self.img = Image.alpha_composite(self.img, g)

    # --- efectos de rareza --------------------------------------------------
    def finish(self, seed=7):
        r = self.r
        rnd = random.Random(seed)
        sil = self.silhouette
        base = Image.new("RGBA", (S, S), (0, 0, 0, 0))

        # Sombra de contacto (todas).
        sh = Image.new("RGBA", (S, S), (0, 0, 0, 0))
        sh.putalpha(sil.filter(ImageFilter.GaussianBlur(10)).point(lambda v: v * 0.55))
        base.alpha_composite(sh, (8, 12))

        if r >= 3:
            col = RARITY[r]
            # Aura amplia detrás del objeto.
            aura = Image.new("RGBA", (S, S), col + (0,))
            aura.putalpha(sil.filter(ImageFilter.MaxFilter(21)).filter(ImageFilter.GaussianBlur(26)).point(lambda v: min(255, v * 1.1)))
            base = Image.alpha_composite(base, aura)
            if r == 4:
                aura2 = Image.new("RGBA", (S, S), CRIMSON + (0,))
                aura2.putalpha(sil.filter(ImageFilter.MaxFilter(41)).filter(ImageFilter.GaussianBlur(40)).point(lambda v: v * 0.75))
                base = Image.alpha_composite(aura2, base)
                # Rayos de luz detrás.
                rays = Image.new("RGBA", (S, S), (0, 0, 0, 0))
                d = ImageDraw.Draw(rays)
                for i in range(14):
                    a = i * math.tau / 14 + 0.12
                    w = 0.07
                    d.polygon([(S / 2, S / 2),
                               (S / 2 + math.cos(a - w) * S * 0.62, S / 2 + math.sin(a - w) * S * 0.62),
                               (S / 2 + math.cos(a + w) * S * 0.62, S / 2 + math.sin(a + w) * S * 0.62)],
                              fill=RARITY[4] + (26,))
                rays = rays.filter(ImageFilter.GaussianBlur(6))
                base = Image.alpha_composite(rays, base)

        out = Image.alpha_composite(base, self.img)

        # Contorno de luz del color de la rareza (raro en adelante).
        if r >= 2:
            col = RARITY[r]
            edge = sil.filter(ImageFilter.MaxFilter(5))
            edge = ImageChops.subtract(edge, sil)
            rim = Image.new("RGBA", (S, S), lerp(col, (255, 255, 255), 0.35) + (0,))
            rim.putalpha(edge.filter(ImageFilter.GaussianBlur(1.5)).point(lambda v: v * (0.55 if r == 2 else 0.9)))
            out = Image.alpha_composite(out, rim)

        # Destellos / brasas.
        if r >= 2:
            fx = Image.new("RGBA", (S, S), (0, 0, 0, 0))
            d = ImageDraw.Draw(fx)
            n = {2: 2, 3: 4, 4: 5}[r]
            for _ in range(n):
                a_ = rnd.uniform(0, math.tau); d_ = rnd.uniform(S * 0.3, S * 0.42)
                x, y = S / 2 + math.cos(a_) * d_, S / 2 + math.sin(a_) * d_
                size = rnd.uniform(10, 22) * (1.3 if r == 4 else 1.0)
                c = lerp(RARITY[r], (255, 255, 255), 0.7) + (235,)
                d.polygon([(x, y - size), (x + size * 0.18, y - size * 0.18), (x + size, y), (x + size * 0.18, y + size * 0.18),
                           (x, y + size), (x - size * 0.18, y + size * 0.18), (x - size, y), (x - size * 0.18, y - size * 0.18)], fill=c)
            if r == 4:
                for _ in range(26):
                    x, y = rnd.uniform(S * 0.1, S * 0.9), rnd.uniform(S * 0.1, S * 0.9)
                    rr = rnd.uniform(2, 5)
                    d.ellipse([x - rr, y - rr, x + rr, y + rr], fill=lerp(CRIMSON, RARITY[4], rnd.random()) + (220,))
            glow = fx.filter(ImageFilter.GaussianBlur(3))
            out = Image.alpha_composite(out, glow)
            out = Image.alpha_composite(out, fx)

        return out.resize((OUT, OUT), Image.LANCZOS)


# ---------------------------------------------------------------------------
# Materiales
# ---------------------------------------------------------------------------
IRON_DULL = ((150, 148, 140), (62, 60, 58))
STEEL = ((222, 226, 230), (96, 104, 116))
DARK_STEEL = ((120, 122, 132), (34, 34, 42))
GOLD = ((250, 214, 120), (140, 86, 26))
BRONZE = ((214, 160, 96), (98, 60, 28))
LEATHER = ((126, 84, 52), (52, 32, 20))
LEATHER_DARK = ((88, 58, 40), (34, 22, 16))
WOOD = ((160, 112, 66), (76, 48, 26))
BONE = ((232, 222, 196), (134, 120, 96))
OBSIDIAN = ((70, 54, 62), (14, 10, 14))


# ---------------------------------------------------------------------------
# Espadas (se dibujan en vertical y se giran 45°)
# ---------------------------------------------------------------------------

def sword(icon, blade, guard, grip, pommel, blade_mat, guard_mat, grip_mat, pommel_mat,
          shape="straight", rot=math.radians(45), sc=235, extra=None):
    sc *= 1.0
    blade = dict(blade); blade["w"] *= 1.3
    cx, cy = S / 2, S / 2
    T = lambda pts: xf(pts, cx, cy, sc, rot)
    tip, gy, bw = blade["tip"], blade["guard_y"], blade["w"]

    # Hoja: dos mitades (bisel) con sombreado distinto.
    left, right = [], []
    steps = 24
    for i in range(steps + 1):
        t = i / steps
        y = tip + (gy - tip) * t
        if shape == "straight":
            w = bw * min(1.0, t * 5.0) if blade.get("pointy", True) else bw
            if blade.get("taper"):
                w *= 1.0 - 0.35 * (1 - t)
        elif shape == "wavy":
            w = bw * min(1.0, t * 4) * (1 + 0.28 * math.sin(t * math.pi * 7))
        elif shape == "jagged":
            w = bw * min(1.0, t * 3.5) * (1.0 + (0.32 if i % 3 == 1 else -0.05))
        elif shape == "flat":
            w = bw * (0.92 + 0.08 * t)
        left.append((-w, y))
        right.append((w * (0.86 if shape == "jagged" and i % 4 == 2 else 1.0), y))
    if shape == "flat":
        # Punta roma y redondeada del mandoble del verdugo.
        arc = [(math.cos(a) * bw * 0.92, tip + bw * 0.4 - math.sin(a) * bw * 0.5) for a in [i * math.pi / 10 for i in range(11)]]
        outline = left + list(reversed(right))
        outline = [(x, y) for x, y in outline if y > tip + bw * 0.4] + arc
        mid = [(0, tip + bw * 0.4)]
    blade_l = [(0, tip)] + left[1:] + [(0, gy)]
    blade_r = [(0, tip)] + right[1:] + [(0, gy)]
    if shape == "flat":
        blade_l = [(x, y) for x, y in left if y >= tip + bw * 0.4] + [(0, gy), (0, tip - bw * 0.1)]
        blade_l = [(-bw * 0.92, tip + bw * 0.4)] + blade_l
        full = mask_poly(T(arc + right[::-1] + left))
        icon.fill(T(arc + list(reversed([p for p in right if p[1] > tip + bw * 0.4])) + [p for p in left if p[1] > tip + bw * 0.4]), blade_mat[0], blade_mat[1], -30)
        icon.fill(T([(0, tip - bw * 0.1)] + [p for p in right if p[1] > tip + bw * 0.4] + [(0, gy)]), lerp(blade_mat[0], blade_mat[1], 0.45), blade_mat[1], 10, outline=False)
    else:
        icon.fill(T(blade_l), blade_mat[0], lerp(blade_mat[0], blade_mat[1], 0.5), -60, width=6)
        icon.fill(T(blade_r), lerp(blade_mat[0], blade_mat[1], 0.45), blade_mat[1], 20, width=6)
    # Contorno completo de la hoja y vaceo central.
    if shape != "flat":
        icon.line(T([(0, tip)] + left[1:] + [(0, gy)] + list(reversed(right[1:])) + [(0, tip)]), INK, 7)
    icon.line(T([(0, tip + (gy - tip) * 0.12), (0, gy - 0.02)]), lerp(blade_mat[1], (0, 0, 0), 0.3) + (200,), 4)
    # Brillo especular.
    icon.line(T([(-bw * 0.45, tip + (gy - tip) * 0.25), (-bw * 0.45, gy - (gy - tip) * 0.12)]), (255, 255, 255, 150), 5)
    if extra:
        extra(icon, T)

    # Empuñadura.
    gl, gr = grip["y0"], grip["y1"]
    gw = grip["w"]
    icon.fill(T([(-gw, gl), (gw, gl), (gw, gr), (-gw, gr)]), grip_mat[0], grip_mat[1], -20, width=6)
    n = grip.get("wraps", 5)
    for i in range(1, n):
        y = gl + (gr - gl) * i / n
        icon.line(T([(-gw, y - 0.02), (gw, y + 0.02)]), INK, 4)

    # Guarda.
    gwid, gth = guard["w"], guard["h"]
    if guard.get("style") == "swept":
        # Taza y arco de nudillos del estoque.
        cup = [(math.cos(a) * gwid * 0.55, gy + 0.02 + math.sin(a) * gwid * 0.32) for a in [math.pi + i * math.pi / 12 for i in range(13)]]
        icon.fill(T(cup), guard_mat[0], guard_mat[1], -40)
        icon.line(T([(gwid * 0.5, gy), (gwid * 0.62, (gl + gr) / 2 + 0.1), (gw * 1.2, gr + 0.02)]), INK, 13)
        icon.line(T([(gwid * 0.5, gy), (gwid * 0.62, (gl + gr) / 2 + 0.1), (gw * 1.2, gr + 0.02)]), guard_mat[0] + (255,), 6)
        icon.line(T([(-gwid, gy + 0.03), (gwid, gy + 0.03)]), INK, 14)
        icon.line(T([(-gwid, gy + 0.03), (gwid, gy + 0.03)]), guard_mat[0] + (255,), 7)
    elif guard.get("style") == "horns":
        pts = [(-gwid, gy - 0.16), (-gwid * 0.55, gy - 0.02), (-gw * 1.6, gy - 0.03), (gw * 1.6, gy - 0.03),
               (gwid * 0.55, gy - 0.02), (gwid, gy - 0.16), (gwid * 0.7, gy + gth), (-gwid * 0.7, gy + gth)]
        icon.fill(T(pts), guard_mat[0], guard_mat[1], -45)
    else:
        bend = guard.get("bend", 0.0)
        pts = [(-gwid, gy - gth * 0.5 - bend), (gwid, gy - gth * 0.5 - bend), (gwid * 0.9, gy + gth * 0.5),
               (-gwid * 0.9, gy + gth * 0.5)]
        icon.fill(T(pts), guard_mat[0], guard_mat[1], -45)

    # Pomo.
    py, pr = pommel["y"], pommel["r"]
    c = T([(0, py)])[0]
    if pommel.get("style") == "diamond":
        icon.fill(T([(0, py - pr), (pr, py), (0, py + pr), (-pr, py)]), pommel_mat[0], pommel_mat[1], -45)
    else:
        icon.ellipse([c[0] - pr * sc, c[1] - pr * sc, c[0] + pr * sc, c[1] + pr * sc], pommel_mat[0], pommel_mat[1], -45)
    return T


def make_swords():
    out = {}

    # Espada del Viajero — larga, común, hierro mellado.
    ic = Icon(0)
    sword(ic, dict(tip=-1.05, guard_y=0.52, w=0.085), dict(w=0.30, h=0.07), dict(y0=0.56, y1=0.86, w=0.042),
          dict(y=0.93, r=0.065), IRON_DULL, ((110, 104, 96), (48, 44, 40)), LEATHER, ((110, 104, 96), (48, 44, 40)))
    # mellas
    ic.grime(0.6, 3)
    out["espada_viajero"] = ic.finish(11)

    # Hoja Corta del Bandido — corta, poco común.
    ic = Icon(1)
    sword(ic, dict(tip=-0.62, guard_y=0.35, w=0.10, taper=True), dict(w=0.2, h=0.06, bend=0.05),
          dict(y0=0.39, y1=0.66, w=0.045, wraps=4), dict(y=0.73, r=0.06), STEEL, BRONZE, LEATHER_DARK, BRONZE, sc=265)
    ic.gem(*xf([(0, 0.73)], S / 2, S / 2, 265, math.radians(45))[0], 9, RARITY[1])
    ic.grime(0.15, 4)
    out["hoja_bandido"] = ic.finish(12)

    # Espada de la Guardia Gris — larga, rara, acero oscuro con oro y gema azul.
    ic = Icon(2)
    def runes_gris(ic, T):
        for i in range(4):
            y = -0.55 + i * 0.22
            ic.line(T([(-0.025, y), (0.025, y + 0.06)]), (150, 190, 255, 200), 4)
    sword(ic, dict(tip=-1.05, guard_y=0.5, w=0.09), dict(w=0.34, h=0.08, bend=0.06),
          dict(y0=0.54, y1=0.86, w=0.042, wraps=6), dict(y=0.93, r=0.07, style="diamond"),
          ((205, 212, 224), (70, 78, 96)), GOLD, ((70, 74, 96), (26, 26, 40)), GOLD, extra=runes_gris)
    ic.gem(*xf([(0, 0.5)], S / 2, S / 2, 235, math.radians(45))[0], 13, RARITY[2])
    out["espada_guardia_gris"] = ic.finish(13)

    # Estoque de la Duelista Ciega — estoque, raro, hoja fina y guarda de lazo.
    ic = Icon(2)
    sword(ic, dict(tip=-1.12, guard_y=0.46, w=0.035), dict(w=0.26, h=0.05, style="swept"),
          dict(y0=0.5, y1=0.8, w=0.036, wraps=7), dict(y=0.87, r=0.06), ((236, 238, 244), (120, 126, 140)),
          ((235, 236, 240), (110, 114, 130)), ((40, 50, 90), (14, 16, 30)), ((235, 236, 240), (110, 114, 130)))
    ic.gem(*xf([(0, 0.87)], S / 2, S / 2, 235, math.radians(45))[0], 10, RARITY[2])
    out["estoque_duelista"] = ic.finish(14)

    # Mandoble del Verdugo — épico, ancho, punta roma con agujero, sangre seca.
    ic = Icon(3)
    def verdugo(ic, T):
        c = T([(0, -0.78)])[0]
        ic.ellipse([c[0] - 13, c[1] - 13, c[0] + 13, c[1] + 13], (20, 14, 16), (10, 8, 8), outline=True, width=5)
        for i, y in enumerate([-0.35, -0.1, 0.15]):
            ic.line(T([(0.05, y), (0.13, y + 0.1), (0.1, y + 0.18)]), (110, 20, 24, 210), 7)
        # Runas púrpura brillantes.
        for i in range(5):
            y = -0.55 + i * 0.2
            ic.line(T([(-0.06, y), (-0.03, y + 0.07), (-0.08, y + 0.11)]), (215, 160, 255, 255), 5)
    sword(ic, dict(tip=-1.0, guard_y=0.36, w=0.16), dict(w=0.38, h=0.09), dict(y0=0.41, y1=0.95, w=0.05, wraps=8),
          dict(y=1.02, r=0.075), ((170, 168, 176), (44, 40, 52)), DARK_STEEL, ((60, 20, 24), (24, 8, 10)), DARK_STEEL,
          shape="flat", sc=215, extra=verdugo)
    ic.gem(*xf([(0, 0.36)], S / 2, S / 2, 215, math.radians(45))[0], 14, RARITY[3])
    out["mandoble_verdugo"] = ic.finish(15)

    # Hoja de los Susurros — maldita, épica, hoja ondulada con ojos.
    ic = Icon(3)
    def susurros(ic, T):
        for y in [-0.55, -0.1, 0.25]:
            c = T([(0, y)])[0]
            ic.ellipse([c[0] - 14, c[1] - 7, c[0] + 14, c[1] + 7], (240, 220, 255), (150, 90, 210), outline=True, width=4)
            ic.ellipse([c[0] - 4, c[1] - 5, c[0] + 4, c[1] + 5], (30, 0, 40), outline=False)
    sword(ic, dict(tip=-1.05, guard_y=0.48, w=0.09), dict(w=0.28, h=0.07, style="horns"),
          dict(y0=0.53, y1=0.84, w=0.04, wraps=5), dict(y=0.92, r=0.07, style="diamond"),
          ((150, 120, 180), (36, 22, 52)), ((90, 70, 100), (26, 18, 30)), ((40, 30, 44), (12, 8, 14)), BONE,
          shape="wavy", extra=susurros)
    out["hoja_susurros"] = ic.finish(16)

    # Ceniza del Devorador — maldita, ultra rara: obsidiana dentada, venas carmesí y oro.
    ic = Icon(4)
    def ceniza(ic, T):
        rnd = random.Random(5)
        pts = [(0, -0.9)]
        y = -0.9
        while y < 0.45:
            y += 0.12
            pts.append((rnd.uniform(-0.06, 0.06), y))
        veins = Image.new("RGBA", (S, S), (0, 0, 0, 0))
        d = ImageDraw.Draw(veins)
        d.line(T(pts), fill=(255, 80, 40, 255), width=7, joint="curve")
        for i in range(1, len(pts) - 1, 2):
            x, yy = pts[i]
            d.line(T([(x, yy), (x + rnd.choice([-1, 1]) * 0.09, yy + 0.06)]), fill=(255, 120, 50, 255), width=4)
        glow = veins.filter(ImageFilter.GaussianBlur(7))
        ic.img = Image.alpha_composite(ic.img, glow)
        ic.img = Image.alpha_composite(ic.img, glow)
        ic.img = Image.alpha_composite(ic.img, veins)
        ic.line(T(pts), (255, 230, 170, 255), 2)
    sword(ic, dict(tip=-1.1, guard_y=0.48, w=0.12), dict(w=0.36, h=0.09, style="horns"),
          dict(y0=0.53, y1=0.88, w=0.045, wraps=6), dict(y=0.97, r=0.085),
          OBSIDIAN, GOLD, ((110, 16, 20), (40, 4, 8)), GOLD, shape="jagged", extra=ceniza)
    ic.gem(*xf([(0, 0.48)], S / 2, S / 2, 235, math.radians(45))[0], 16, CRIMSON)
    ic.gem(*xf([(0, 0.97)], S / 2, S / 2, 235, math.radians(45))[0], 10, CRIMSON)
    out["ceniza_devorador"] = ic.finish(17)
    return out


# ---------------------------------------------------------------------------
# Armaduras
# ---------------------------------------------------------------------------

def P(pts, sc=1.0, ox=0, oy=0):
    """Coordenadas normalizadas (-1..1) a píxeles del lienzo."""
    return [(S / 2 + (x * sc + ox) * S * 0.42, S / 2 + (y * sc + oy) * S * 0.42) for x, y in pts]


def arc_pts(cx, cy, rx, ry, a0, a1, n=20):
    return [(cx + math.cos(a0 + (a1 - a0) * i / n) * rx, cy + math.sin(a0 + (a1 - a0) * i / n) * ry) for i in range(n + 1)]


def make_helmets():
    out = {}
    # Yelmo del Cuervo — poco común: cúpula y visera en pico.
    ic = Icon(1)
    dome = arc_pts(0, 0.05, 0.62, 0.78, math.pi, 2 * math.pi) + [(0.62, 0.55), (0.35, 0.72), (-0.35, 0.72), (-0.62, 0.55)]
    ic.fill(P(dome), (200, 204, 210), (60, 64, 72), -50)
    beak = [(-0.36, -0.05), (0.36, -0.05), (0.22, 0.3), (0.0, 0.92), (-0.22, 0.3)]
    ic.fill(P(beak), (150, 154, 162), (40, 42, 50), -30)
    ic.line(P([(-0.3, 0.07), (-0.07, 0.1)]), INK, 9)
    ic.line(P([(0.07, 0.1), (0.3, 0.07)]), INK, 9)
    ic.line(P([(0, -0.72), (0, -0.07)]), (240, 240, 245, 170), 5)
    for x in (-0.48, 0.48):
        c = P([(x, 0.3)])[0]
        ic.ellipse([c[0] - 7, c[1] - 7, c[0] + 7, c[1] + 7], (190, 150, 90), (90, 60, 30), width=3)
    ic.gem(*P([(0, -0.5)])[0], 9, RARITY[1])
    ic.grime(0.12, 21)
    out["yelmo_cuervo"] = ic.finish(21)

    # Yelmo del Vigía — raro: yelmo cerrado, cresta, ribete dorado y cuervo grabado.
    ic = Icon(2)
    crest = [(-0.08, -0.98), (0.08, -0.98), (0.1, -0.55), (-0.1, -0.55)]
    body = [(-0.58, -0.45), (-0.38, -0.78), (0.38, -0.78), (0.58, -0.45), (0.62, 0.62), (0.3, 0.86), (-0.3, 0.86), (-0.62, 0.62)]
    ic.fill(P(body), (215, 220, 230), (66, 72, 90), -50)
    ic.fill(P(crest), (90, 110, 170), (30, 36, 70), -50, width=6)
    ic.line(P([(-0.6, -0.38), (0.6, -0.38)]), INK, 12)
    ic.line(P([(-0.6, -0.38), (0.6, -0.38)]), GOLD[0] + (255,), 5)
    ic.fill(P([(-0.5, -0.08), (0.5, -0.08), (0.48, 0.0), (-0.48, 0.0)]), (16, 14, 18), (8, 6, 10), 0, width=5)
    ic.line(P([(0, 0.0), (0, 0.8)]), INK, 10)
    ic.line(P([(0, 0.0), (0, 0.8)]), GOLD[0] + (255,), 4)
    for i in range(5):
        y = 0.18 + i * 0.12
        for x in (-0.22, 0.22):
            c = P([(x, y)])[0]
            ic.ellipse([c[0] - 4, c[1] - 4, c[0] + 4, c[1] + 4], (20, 18, 24), outline=False)
    # cuervo grabado
    ic.line(P([(-0.2, -0.6), (0, -0.48), (0.2, -0.6)]), (40, 44, 60, 255), 7)
    ic.gem(*P([(0, -0.62)])[0], 11, RARITY[2])
    ic.line(P([(-0.45, -0.3), (-0.5, 0.5)]), (255, 255, 255, 140), 5)
    out["yelmo_vigia"] = ic.finish(22)
    return out


def torso(scale=1.0):
    return [(-0.35, -0.85), (-0.12, -0.72), (0.12, -0.72), (0.35, -0.85), (0.82, -0.62), (0.88, -0.1), (0.6, -0.05),
            (0.55, 0.62), (0.42, 0.9), (-0.42, 0.9), (-0.55, 0.62), (-0.6, -0.05), (-0.88, -0.1), (-0.82, -0.62)]


def make_chest():
    out = {}
    # Cota de Malla Ennegrecida — común.
    ic = Icon(0)
    pts = P(torso())
    ic.fill(pts, (110, 108, 104), (36, 34, 32), -45)
    # anillas
    m = mask_poly(pts)
    rings = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(rings)
    for y in range(0, S, 14):
        for x in range(0, S, 14):
            ox = 7 if (y // 14) % 2 else 0
            d.arc([x + ox - 6, y - 6, x + ox + 6, y + 6], 200, 340, fill=(20, 18, 16, 200), width=2)
            d.arc([x + ox - 6, y - 6, x + ox + 6, y + 6], 20, 140, fill=(170, 168, 160, 110), width=2)
    rings.putalpha(ImageChops.multiply(rings.split()[3], m))
    ic.img = Image.alpha_composite(ic.img, rings)
    ic.line(pts + [pts[0]], INK, 8)
    ic.fill(P([(-0.12, -0.72), (0.12, -0.72), (0.0, -0.5)]), LEATHER[0], LEATHER[1], -30, width=5)
    ic.fill(P([(-0.56, 0.42), (0.56, 0.42), (0.55, 0.52), (-0.55, 0.52)]), LEATHER[0], LEATHER[1], 0, width=5)
    ic.grime(0.7, 31)
    out["cota_ennegrecida"] = ic.finish(31)

    # Coraza del Vigía — rara: placas, ribete dorado y cuervo de ojos cerrados.
    ic = Icon(2)
    pts = P(torso())
    ic.fill(pts, (220, 224, 234), (64, 70, 88), -45)
    ic.fill(P([(-0.82, -0.62), (-0.35, -0.85), (-0.25, -0.62), (-0.6, -0.05), (-0.88, -0.1)]), (200, 205, 215), (56, 60, 76), -60, width=6)
    ic.fill(P([(0.82, -0.62), (0.35, -0.85), (0.25, -0.62), (0.6, -0.05), (0.88, -0.1)]), (170, 176, 190), (46, 50, 66), -20, width=6)
    for y in (0.35, 0.55, 0.75):
        ic.line(P([(-0.52, y), (0.0, y + 0.06), (0.52, y)]), INK, 7)
        ic.line(P([(-0.5, y - 0.02), (0.0, y + 0.04), (0.5, y - 0.02)]), GOLD[0] + (220,), 3)
    ic.line(P([(0, -0.7), (0, 0.28)]), (255, 255, 255, 110), 5)
    # cuervo
    raven = [(0, -0.4), (0.38, -0.2), (0.12, -0.12), (0.08, 0.16), (0, 0.1), (-0.08, 0.16), (-0.12, -0.12), (-0.38, -0.2)]
    ic.fill(P(raven), (40, 44, 60), (16, 16, 26), -45, width=4)
    ic.line(P([(-0.06, -0.27), (-0.01, -0.25)]), GOLD[0] + (255,), 3)
    ic.line(P([(0.01, -0.25), (0.06, -0.27)]), GOLD[0] + (255,), 3)
    ic.line(pts + [pts[0]], GOLD[0] + (255,), 3)
    ic.gem(*P([(0, -0.6)])[0], 10, RARITY[2])
    out["coraza_vigia"] = ic.finish(32)
    return out


def make_gloves():
    ic = Icon(1)
    cuff = [(-0.55, 0.35), (0.45, 0.35), (0.55, 0.95), (-0.6, 0.95)]
    ic.fill(P(cuff), LEATHER[0], LEATHER[1], -40)
    palm = [(-0.5, -0.2), (0.4, -0.2), (0.45, 0.4), (-0.5, 0.4)]
    ic.fill(P(palm), (190, 186, 180), (66, 62, 58), -45)
    for i, (x, top) in enumerate([(-0.4, -0.85), (-0.15, -0.98), (0.1, -0.92), (0.33, -0.7)]):
        seg = [(x - 0.1, -0.2), (x + 0.1, -0.2), (x + 0.09, top + 0.08), (x, top), (x - 0.09, top + 0.08)]
        ic.fill(P(seg), (205, 200, 194), (70, 66, 60), -45, width=6)
        for k in range(1, 3):
            yy = -0.2 + (top + 0.08 + 0.2) * k / 3
            ic.line(P([(x - 0.1, yy), (x + 0.1, yy)]), INK, 4)
    thumb = [(-0.5, 0.25), (-0.5, -0.12), (-0.66, -0.38), (-0.8, -0.42), (-0.86, -0.3), (-0.74, -0.05), (-0.7, 0.25)]
    ic.fill(P(thumb), (200, 196, 190), (66, 62, 58), -30, width=6)
    for x in (-0.3, 0.0, 0.28):
        c = P([(x, 0.1)])[0]
        ic.ellipse([c[0] - 7, c[1] - 7, c[0] + 7, c[1] + 7], BRONZE[0], BRONZE[1], width=3)
    ic.line(P([(-0.55, 0.55), (0.48, 0.55)]), BRONZE[0] + (255,), 6)
    ic.line(P([(-0.4, -0.1), (-0.4, 0.3)]), (255, 255, 255, 130), 5)
    ic.grime(0.2, 41)
    return {"guanteletes_herrero": ic.finish(41)}


def make_boots():
    ic = Icon(0)
    boot = [(-0.35, -0.9), (0.25, -0.9), (0.22, 0.25), (0.75, 0.45), (0.85, 0.75), (0.8, 0.88), (-0.4, 0.88), (-0.42, 0.3)]
    ic.fill(P(boot), (140, 98, 62), (52, 34, 22), -40)
    ic.fill(P([(-0.4, 0.78), (0.82, 0.78), (0.8, 0.9), (-0.42, 0.9)]), (50, 36, 28), (20, 14, 10), 0, width=6)
    ic.fill(P([(-0.38, -0.9), (0.27, -0.9), (0.3, -0.68), (-0.4, -0.68)]), (120, 84, 54), (46, 30, 20), -40, width=6)
    for y in (-0.45, -0.2, 0.05):
        ic.line(P([(-0.36, y), (0.22, y)]), (40, 26, 16, 255), 5)
        c = P([(0.12, y)])[0]
        ic.ellipse([c[0] - 6, c[1] - 6, c[0] + 6, c[1] + 6], (130, 120, 104), (60, 54, 46), width=3)
    ic.line(P([(-0.25, -0.6), (-0.27, 0.6)]), (220, 190, 150, 100), 5)
    ic.grime(0.35, 51)
    return {"botas_peregrino": ic.finish(51)}


def heater(w=0.72, top=-0.85, bottom=0.95):
    pts = [(-w, top), (w, top)]
    pts += [(w * math.cos(a), top + 0.35 + (bottom - top - 0.35) * math.sin(a)) for a in [i * math.pi / 2 / 16 for i in range(17)]][1:]
    pts += [(-w * math.cos(a), top + 0.35 + (bottom - top - 0.35) * math.sin(a)) for a in [math.pi / 2 - i * math.pi / 2 / 16 for i in range(17)]][:-1]
    return pts


def make_shields():
    out = {}
    # Escudo de Roble — común.
    ic = Icon(0)
    pts = P(heater())
    ic.fill(pts, WOOD[0], WOOD[1], -45, width=14)
    for x in (-0.36, 0.0, 0.36):
        ic.line(P([(x, -0.85), (x, 0.9)]), (60, 38, 20, 255), 5)
    rim_in = P(heater(0.62, -0.75, 0.82))
    ic.line(pts + [pts[0]], (120, 118, 112, 255), 9)
    ic.line(rim_in + [rim_in[0]], INK, 3)
    for y in (-0.55, 0.25):
        ic.fill(P([(-0.7, y - 0.07), (0.7, y - 0.07), (0.7, y + 0.07), (-0.7, y + 0.07)]), (120, 118, 112), (54, 52, 50), -10, width=5)
        for x in (-0.5, 0.0, 0.5):
            c = P([(x, y)])[0]
            ic.ellipse([c[0] - 6, c[1] - 6, c[0] + 6, c[1] + 6], (160, 156, 148), (60, 58, 54), width=3)
    ic.grime(0.35, 61)
    out["escudo_roble"] = ic.finish(61)

    # Pavés de la Cripta — épico: losa alta, calavera y huesos, arañazos.
    ic = Icon(3)
    body = arc_pts(0, -0.55, 0.62, 0.38, math.pi, 2 * math.pi) + [(0.62, 0.92), (-0.62, 0.92)]
    ic.fill(P(body), (110, 104, 116), (30, 26, 36), -45, width=12)
    inner = arc_pts(0, -0.5, 0.5, 0.3, math.pi, 2 * math.pi) + [(0.5, 0.8), (-0.5, 0.8)]
    ic.fill(P(inner), (80, 74, 90), (22, 18, 28), -45, width=5)
    # huesos cruzados
    for a, b in (((-0.38, 0.7), (0.38, -0.05)), ((0.38, 0.7), (-0.38, -0.05))):
        ic.line(P([a, b]), INK, 22)
        ic.line(P([a, b]), BONE[0] + (255,), 12)
        for p in (a, b):
            c = P([p])[0]
            ic.ellipse([c[0] - 13, c[1] - 13, c[0] + 13, c[1] + 13], BONE[0], BONE[1], width=4)
    # calavera
    skull = arc_pts(0, -0.22, 0.27, 0.27, math.pi * 0.9, math.pi * 2.1) + [(0.16, 0.18), (-0.16, 0.18)]
    ic.fill(P(skull), BONE[0], BONE[1], -45, width=6)
    for x in (-0.11, 0.11):
        c = P([(x, -0.17)])[0]
        ic.ellipse([c[0] - 14, c[1] - 12, c[0] + 14, c[1] + 12], (24, 10, 30), outline=False)
        ic.ellipse([c[0] - 5, c[1] - 4, c[0] + 5, c[1] + 4], (210, 150, 255), outline=False)
    ic.line(P([(-0.1, 0.12), (-0.1, 0.18)]), INK, 4)
    ic.line(P([(0.0, 0.12), (0.0, 0.18)]), INK, 4)
    ic.line(P([(0.1, 0.12), (0.1, 0.18)]), INK, 4)
    # arañazos
    for x in (-0.42, -0.36, -0.3):
        ic.line(P([(x, 0.3), (x + 0.06, 0.72)]), (20, 16, 24, 255), 4)
    # runas
    for x in (-0.48, 0.48):
        for y in (-0.15, 0.2, 0.55):
            ic.line(P([(x, y), (x + 0.03, y + 0.08), (x - 0.02, y + 0.12)]), (215, 160, 255, 255), 4)
    ic.gem(*P([(0, -0.62)])[0], 12, RARITY[3])
    out["paves_cripta"] = ic.finish(62)
    return out


if __name__ == "__main__":
    dest = sys.argv[1]
    allicons = {}
    for f in (make_swords, make_helmets, make_chest, make_gloves, make_boots, make_shields):
        allicons.update(f())
    for name, im in allicons.items():
        im.save(f"{dest}/{name}.png")
        print("ok", name)

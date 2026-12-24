"""Saxophone alto paramétrique (unités : cm dans le script, x0.1 dans la scène).

blender --background --factory-startup --python blender/build_sax.py -- <dossier_projet>

Repère : axe du corps = Z. +X = pavillon (devant), -X = musicien, -Y = côté droit du musicien.
Chaque clé produit un objet T_<id> (touche) et des objets P_<id>_n (plateaux), avec en
propriétés le vecteur de déplacement (repère glTF, Y en haut) lorsque la clé est enfoncée.
"""
import bpy, math, os, sys
from mathutils import Vector as V

OUT = os.path.abspath(sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv else os.getcwd())   # Blender résout mal les chemins relatifs
S = 0.1
bpy.ops.wm.read_factory_settings(use_empty=True)
rad = math.radians


# ---------------------------------------------------------------- matériaux
def material(name, color, metal, rough, coat=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Metallic"].default_value = metal
    b.inputs["Roughness"].default_value = rough
    if coat:
        b.inputs["Coat Weight"].default_value = coat
    return m


MATS = [
    material("Laiton", (0.83, 0.50, 0.13), 1.0, 0.20),
    material("LaitonCles", (0.90, 0.62, 0.22), 1.0, 0.16),
    material("Nacre", (0.95, 0.94, 0.92), 0.0, 0.35),
    material("Ebonite", (0.012, 0.012, 0.014), 0.0, 0.22, 0.4),
    material("Liege", (0.55, 0.33, 0.16), 0.0, 0.9),
    material("Anche", (0.80, 0.62, 0.32), 0.0, 0.6),
    material("Tampon", (0.30, 0.14, 0.06), 0.0, 0.7),
    material("Acier", (0.62, 0.62, 0.64), 1.0, 0.25),
]
BRASS, KEY, PEARL, EBON, CORK, REED, PAD, STEEL = range(8)


# ---------------------------------------------------------------- géométrie
class Part:
    def __init__(self):
        self.v, self.f, self.m = [], [], []

    def rings(self, rings, mat, cap0=True, cap1=True, loop=False):
        base, n = len(self.v), len(rings[0])
        for r in rings:
            self.v += r
        cnt = len(rings)
        for i in range(cnt if loop else cnt - 1):
            a, b = base + i * n, base + ((i + 1) % cnt) * n
            for j in range(n):
                k = (j + 1) % n
                self.f.append((a + j, a + k, b + k, b + j))
                self.m.append(mat)
        if not loop:
            if cap0:
                self.f.append(tuple(base + j for j in reversed(range(n)))); self.m.append(mat)
            if cap1:
                self.f.append(tuple(base + (cnt - 1) * n + j for j in range(n))); self.m.append(mat)

    def tube(self, pts, r, mat, seg=12, cap0=True, cap1=True, loop=False, squash=None):
        pts = [V(p) for p in pts]
        n = len(pts)
        rs = r if isinstance(r, (list, tuple)) else [r] * n
        tg = []
        for i in range(n):
            a = pts[(i - 1) % n] if (loop or i > 0) else pts[i]
            b = pts[(i + 1) % n] if (loop or i < n - 1) else pts[i]
            tg.append((b - a).normalized())
        ref = V((0, 1, 0)) if abs(tg[0].y) < 0.9 else V((1, 0, 0))
        u = (ref - tg[0] * ref.dot(tg[0])).normalized()
        out = []
        for i in range(n):
            u = (u - tg[i] * u.dot(tg[i])).normalized()
            w = tg[i].cross(u)
            sx, sy = squash[i] if squash else (1, 1)
            out.append([pts[i] + u * (math.cos(2 * math.pi * j / seg) * rs[i] * sx)
                        + w * (math.sin(2 * math.pi * j / seg) * rs[i] * sy) for j in range(seg)])
        self.rings(out, mat, cap0, cap1, loop)

    def lathe(self, c, n, prof, mat, seg=32, cap0=True, cap1=True):
        """prof = [(rayon, hauteur)] autour de la normale n."""
        c, n = V(c), V(n).normalized()
        u = n.orthogonal().normalized(); w = n.cross(u)
        self.rings([[c + n * h + (u * math.cos(2 * math.pi * j / seg) + w * math.sin(2 * math.pi * j / seg)) * r
                     for j in range(seg)] for r, h in prof], mat, cap0, cap1)

    def plate(self, c, n, t, lx, ly, h, mat, seg=36, dome=0.0):
        """Touche en forme de rectangle très arrondi (superellipse), chanfreinée."""
        c, n, t = V(c), V(n).normalized(), V(t).normalized()
        t = (t - n * t.dot(n)).normalized(); b = n.cross(t)
        def ring(k, z):
            o = []
            for j in range(seg):
                a = 2 * math.pi * j / seg; ca, sa = math.cos(a), math.sin(a); e = 0.55
                x = math.copysign(abs(ca) ** e, ca) * (lx / 2 - k); y = math.copysign(abs(sa) ** e, sa) * (ly / 2 - k)
                o.append(c + t * x + b * y + n * z)
            return o
        bv = min(h * 0.4, 0.1)
        rs = [ring(bv, 0), ring(0, bv), ring(0, h - bv), ring(bv, h)]
        if dome:
            m = min(lx, ly) / 2
            rs += [ring(m * 0.45, h + dome * 0.6), ring(m * 0.8, h + dome)]
        self.rings(rs, mat)

    def ball(self, c, r, mat, seg=14):
        k = 8
        self.lathe(c, (0, 0, 1), [(max(r * math.sin(math.pi * i / k), 1e-3), -r * math.cos(math.pi * i / k)) for i in range(k + 1)], mat, seg)

    def build(self, name, origin=(0, 0, 0), props=None):
        o = V(origin)
        me = bpy.data.meshes.new(name)
        me.from_pydata([tuple((p - o) * S) for p in self.v], [], self.f)
        used = sorted(set(self.m))
        for i in used:
            me.materials.append(MATS[i])
        me.polygons.foreach_set("material_index", [used.index(i) for i in self.m])
        me.polygons.foreach_set("use_smooth", [True] * len(self.f))
        me.validate(); me.update()
        import bmesh
        bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
        me.set_sharp_from_angle(angle=rad(38))
        ob = bpy.data.objects.new(name, me)
        ob.location = o * S
        for k, val in (props or {}).items():
            ob[k] = val
        bpy.context.scene.collection.objects.link(ob)
        return ob


def lerp(a, b, t): return a + (b - a) * t
def interp(tab, x):
    if x <= tab[0][0]: return tab[0][1]
    for (x0, y0), (x1, y1) in zip(tab, tab[1:]):
        if x <= x1:
            t = (x - x0) / (x1 - x0); return lerp(y0, y1, t * t * (3 - 2 * t))
    return tab[-1][1]
def catmull(p, n=12):
    p = [V(q) for q in p]; p = [p[0] * 2 - p[1]] + p + [p[-1] * 2 - p[-2]]
    out = []
    for i in range(1, len(p) - 2):
        a, b, c, d = p[i - 1:i + 3]
        for k in range(n):
            t = k / n
            out.append(0.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return out + [p[-2]]

TOP, BOT = 52.0, 8.0
def R(z): return lerp(2.62, 1.28, (z - BOT) / (TOP - BOT))
def N(th): return V((math.cos(rad(th)), math.sin(rad(th)), 0))
def P(th, z, h=0): return N(th) * (R(z) + h) + V((0, 0, z))
def arc(a, b, k=9):
    """Courbe qui suit le corps entre (theta, z, h) et (theta, z, h)."""
    return [P(lerp(a[0], b[0], i / k), lerp(a[1], b[1], i / k), lerp(a[2], b[2], i / k)) for i in range(k + 1)]


# ---------------------------------------------------------------- corps + culasse + pavillon
axis, radii = [], []
for i in range(25):
    z = lerp(TOP, BOT, i / 24); axis.append(V((0, 0, z))); radii.append(R(z))
for i in range(1, 25):
    a = math.pi * i / 24
    axis.append(V((4.75 - 4.75 * math.cos(a), 0, BOT - 4.75 * math.sin(a)))); radii.append(lerp(2.62, 2.95, i / 24))
BELL = [(8, 2.95), (16, 3.15), (23, 3.45), (28, 3.9), (32, 4.6), (34.6, 5.4), (36.4, 6.3)]
def bell_c(z):
    t = max(0, (z - 8) / 28.4); return V((9.5 + 1.5 * t * t, 0, z))
def bell_r(z):
    for (a, ra), (b, rb) in zip(BELL, BELL[1:]):
        if z <= b: return lerp(ra, rb, (z - a) / (b - a)) 
    return BELL[-1][1]
for i in range(1, 37):
    z = lerp(8, 36.4, i / 36); axis.append(bell_c(z)); radii.append(bell_r(z))
body = Part()
body.tube(axis, radii, BRASS, 72, cap0=True, cap1=False)
end = V(axis[-1]); d = (axis[-1] - axis[-2]).normalized()
inner_z = [lerp(36.4, 9, i / 30) for i in range(31)]
body.tube([bell_c(z) for z in inner_z], [bell_r(z) - 0.12 for z in inner_z], BRASS, 72, cap0=False, cap1=True)
u, w = V((0, 1, 0)), d.cross(V((0, 1, 0)))
body.tube([end + (u * math.cos(2 * math.pi * k / 72) + w * math.sin(2 * math.pi * k / 72)) * (bell_r(36.4) - 0.02) for k in range(72)], 0.17, BRASS, 10, loop=True)
def band(c, n, r, h, mat=BRASS, t=0.14):
    body.lathe(c, n, [(r, -h / 2), (r + t, -h / 2 + 0.06), (r + t, h / 2 - 0.06), (r, h / 2)], mat, 64)
band((0, 0, 8.6), (0, 0, 1), R(8.6), 0.9); band((9.5, 0, 8.6), (0, 0, 1), 2.97, 0.9)
band((0, 0, 51.4), (0, 0, 1), 1.3, 1.3, t=0.22); band((0, 0, 50.3), (0, 0, 1), 1.34, 0.25)
body.tube([(-1.4, 0, 51.4), (-2.3, 0, 51.4)], 0.13, BRASS); body.lathe((-2.4, 0, 51.4), (-1, 0, 0), [(0.35, 0), (0.42, 0.08), (0.42, 0.3), (0.3, 0.38)], BRASS)
# entretoise corps / pavillon
body.tube([(R(21), 0, 21), (3.6, 0, 21)], 0.22, BRASS); body.tube([(5.85, 0, 21), (6.4, 0, 21)], 0.22, BRASS)
body.tube([(4.75 + 1.15 * math.cos(2 * math.pi * k / 32), 0, 21 + 1.15 * math.sin(2 * math.pi * k / 32)) for k in range(32)], 0.17, BRASS, 10, loop=True)
# anneau de cordon, supports de pouce
body.plate(P(180, 34, 0.0), N(180), (0, 0, 1), 2.2, 0.8, 0.2, BRASS)
body.tube([P(180, 34, 0.75) + V((0.6 * math.cos(2 * math.pi * k / 24), 0, 0.6 * math.sin(2 * math.pi * k / 24))) for k in range(24)], 0.13, BRASS, 10, loop=True)
body.plate(P(180, 26, 0.0), N(180), (0, 0, 1), 2.0, 1.1, 0.2, BRASS)
body.tube(catmull([P(180, 25.7, 0.1), P(180, 25.9, 1.2), P(185, 25.6, 2.2), P(205, 24.9, 2.5)], 6), [0.2] * 19, BRASS, 12, squash=[(2.0, 0.9)] * 19)
body.lathe(P(180, 43.2, 0.0), N(180), [(0.72, 0), (0.75, 0.35), (0.6, 0.55), (0.3, 0.6)], EBON)
body.build("Corps")

# ---------------------------------------------------------------- bocal, bec, anche, ligature
neck = Part()
np_ = catmull([(0, 0, 52.0), (0, 0, 54.5), (-0.7, 0, 57.8), (-3.4, 0, 60.7), (-7.4, 0, 61.9), (-11.5, 0, 61.9), (-15, 0, 61.2)], 10)
neck.tube(np_, [lerp(1.18, 0.66, i / (len(np_) - 1)) for i in range(len(np_))], BRASS, 40)
neck.lathe((0, 0, 52.1), (0, 0, 1), [(1.2, 0), (1.5, 0.05), (1.5, 0.3), (1.22, 0.4)], BRASS, 48)
dm = V((-1, 0, -0.2)).normalized(); up = V((-0.2, 0, 1)).normalized()
e = V((-15, 0, 61.2))
neck.tube([e - dm * 2.3, e + dm * 0.2], [0.86, 0.8], CORK, 32)
neck.build("Bocal")
mp = Part(); m0 = e - dm * 0.9
prof = [(0.0, 1.02), (0.15, 1.12), (0.9, 1.14), (1.1, 1.08), (3.4, 1.16), (5.2, 1.12)]
rings, sq = [], []
pts = [m0 + dm * s for s, _ in prof]; rr = [r for _, r in prof]; sq = [(1, 1)] * len(prof)
for s, r, k in [(6.4, 1.05, 0.80), (7.4, 0.98, 0.55), (8.4, 0.92, 0.30), (9.0, 0.86, 0.13)]:
    pts.append(m0 + dm * s - up * (r * (1 - k) * 0.86)); rr.append(r); sq.append((1, k))
mp.tube(pts, rr, EBON, 48, squash=sq)
mp.build("Bec")
rd = Part()
rd.rings([[m0 + dm * s - up * (1.0 + z) + V((0, y, 0)) for y, z in ((-0.62, 0), (0.62, 0), (0.62, t * .7), (0.4, t), (-0.4, t), (-0.62, t * .7))]
          for s, t in ((2.2, 0.28), (5.9, 0.28), (7.4, 0.14), (8.95, 0.03))], REED)
rd.build("Anche_piece")
lg = Part()
for s in (3.1, 3.5, 3.9, 4.3, 4.7):
    c = m0 + dm * s - up * 0.06
    lg.tube([c + V((0, 1, 0)) * (1.24 * math.cos(2 * math.pi * k / 48)) + up * (1.27 * math.sin(2 * math.pi * k / 48)) for k in range(48)], 0.15, KEY, 8, loop=True)
for s in (3.3, 4.5):
    lg.tube([m0 + dm * s - up * 1.45 + V((0, -0.9, 0)), m0 + dm * s - up * 1.45 + V((0, 1.0, 0))], 0.12, KEY)
    lg.lathe(m0 + dm * s - up * 1.45 + V((0, -0.9, 0)), (0, -1, 0), [(0.2, 0), (0.33, 0.05), (0.33, 0.6), (0.2, 0.68)], KEY, 20)
lg.build("Ligature")

# ---------------------------------------------------------------- mécanique
def gl(v): return [round(v.x * S, 5), round(v.z * S, 5), round(-v.y * S, 5)]

HAND = {}
def touch(id, hand, origin, n, part, travel=0.34):
    part.build("T_" + id, origin, {"key": id, "hand": hand, "kind": "touch", "move": gl(-V(n).normalized() * travel), "normal": gl(V(n).normalized() / S)})

def pearl(part, c, n, r=0.72):
    part.lathe(c, n, [(r * 0.7, -0.22), (r, -0.12), (r, 0.12), (r * 0.9, 0.16)], KEY, 36)
    part.lathe(c, n, [(r * 0.84, 0.1), (r * 0.82, 0.2), (r * 0.65, 0.25), (r * 0.3, 0.27), (0.02, 0.27)], PEARL, 36)

chimneys = Part(); rods = Part(); cages = Part(); cupn = {}
def cup(id, c, n, r, opened, arm=None, surf_drop=0.0):
    """Plateau : opened=True -> ouvert au repos (descend) ; False -> fermé au repos (se lève)."""
    n = V(n).normalized(); c = V(c)
    chimneys.lathe(c, n, [(r * 0.86, -0.9 - surf_drop), (r * 0.86, 0.3), (r * 0.8, 0.3), (r * 0.8, -0.2)], BRASS, 40, cap0=False)
    gap = 0.34 if opened else 0.02
    o = c + n * (0.3 + gap); p = Part()
    p.lathe(o, n, [(r * 0.93, 0), (r * 0.93, 0.1)], PAD, 40)
    p.lathe(o, n, [(r * 0.95, 0.04), (r, 0.06), (r, 0.24), (r * 0.9, 0.34), (r * 0.5, 0.42), (r * 0.36, 0.42), (r * 0.3, 0.5), (0.02, 0.52)], KEY, 40)
    if arm: p.tube([o + n * 0.4] + arm, 0.13, KEY, 10)
    i = cupn.get(id, 0); cupn[id] = i + 1
    p.build(f"P_{id}_{i}", o, {"key": id, "kind": "pad", "move": gl(n * (-0.32 if opened else 0.42)), "opened": opened})

def rod(th, z0, z1, h, r=0.13, posts=2):
    a, b = P(th, z0, h), P(th, z1, h)
    rods.tube([a, b], r, KEY, 12)
    for i in range(posts):
        z = lerp(z0, z1, i / (posts - 1)); q = P(th, z, h)
        rods.ball(q, r * 1.9, KEY); rods.tube([P(th, z, -0.05), q], [0.16, 0.12], BRASS, 10)
        rods.lathe(P(th, z, -0.02), N(th), [(0.36, 0), (0.34, 0.08), (0.18, 0.14)], BRASS, 20)

ST, PE, HR = -44, -84, 1.05
rod(-10, 49, 35.4, 0.85, posts=3); rod(-10, 32.8, 18.6, 0.85, posts=4)

def stack_cup(id, z, r, th=ST, opened=True):
    cup(id, P(th, z, 0.0), N(th), r, opened, [P(-10, z, 0.95)])
stack_cup("lh1", 47.2, 0.62); stack_cup("lh2", 45.2, 0.72); stack_cup("bis", 43.0, 0.80)
stack_cup("lh2", 40.7, 0.92); stack_cup("lh3", 38.2, 1.02); stack_cup("gs", 35.6, 1.05, opened=False)
stack_cup("fs", 31.6, 1.22); stack_cup("rh1", 28.4, 1.32); stack_cup("rh2", 25.0, 1.45); stack_cup("rh3", 21.3, 1.55)

def finger(id, hand, z, zc, r=0.72, th=PE):
    p = Part(); c = P(th, z, HR); pearl(p, c, N(th), r)
    p.tube([c - N(th) * 0.12] + arc((th, z, HR - 0.25), (ST - 6, zc, 1.0), 6), 0.15, KEY, 10)
    touch(id, hand, c, N(th), p)
finger("lh1", "L", 46.4, 47.2); finger("lh2", "L", 42.6, 43.9, 0.74); finger("lh3", "L", 39.6, 38.6, 0.74)
finger("bis", "L", 44.55, 43.4, 0.46, -80); finger("frontF", "L", 48.6, 48.8, 0.5, -80)
finger("rh1", "R", 28.0, 28.4, 0.78); finger("rh2", "R", 25.0, 25.0, 0.78); finger("rh3", "R", 22.0, 21.6, 0.78)

def lever(id, hand, th, z, h, lx, ly, path=None, tangent=(0, 0, 1), dz=0.22, dt=0.0, rodline=None):
    p = Part(); n = N(th); t = V((-n.y, n.x, 0)); c = P(th, z, h) + t * dt
    p.plate(c, n, tangent if tangent != "t" else t, lx, ly, dz, KEY, dome=0.06)
    if path: p.tube([c + n * 0.05] + path, 0.14, KEY, 10)
    touch(id, hand, c + n * dz, n, p)

# table de l'auriculaire gauche
TT = -100
lever("gs", "L", TT, 36.3, 1.55, 2.5, 0.95, arc((TT, 36.1, 1.3), (ST - 8, 35.7, 1.0), 6), "t")
lever("cs", "L", TT, 34.9, 1.55, 1.15, 1.45, arc((TT - 14, 34.3, 1.1), (-120, 32, 0.9), 5), "t", dt=-0.66)
lever("b", "L", TT, 34.9, 1.55, 1.15, 1.45, arc((TT + 10, 34.3, 1.1), (-70, 33.6, 1.0), 5), "t", dt=0.62)
lever("bb", "L", TT, 33.5, 1.55, 2.5, 1.0, arc((TT, 33.3, 1.2), (-72, 33.0, 1.0), 5), "t")
# auriculaire droit
lever("eb", "R", -72, 18.3, 1.6, 2.5, 0.98, arc((-72, 18.2, 1.3), (-20, 16.6, 1.0), 6), "t")
lever("c", "R", -72, 16.9, 1.6, 2.5, 1.05, arc((-72, 16.8, 1.3), (-50, 13.6, 1.0), 6), "t")
lever("altFs", "R", -118, 23.4, 1.1, 1.3, 0.6, arc((-118, 23.4, 1.0), (-100, 24.4, 0.6), 4))
# clés latérales droites, tiges vers les plateaux hauts
for id, th, z, zc, rc, tr in (("sideE", -158, 33.2, 49.0, 0.62, -146), ("sideC", -158, 30.7, 45.6, 0.68, -138), ("sideBb", -158, 28.2, 41.8, 0.78, -130)):
    lever(id, "R", th, z, 1.35, 2.15, 0.95, arc((th, z, 1.2), (tr, z + 1.4, 0.8), 5))
    rod(tr, z + 1.4, zc, 0.75, 0.11)
    cup(id, P(-112 if id != "sideBb" else -112, zc, 0), N(-112), rc, False, [P(tr, zc, 0.8)])
lever("highFs", "R", -128, 27.0, 1.3, 1.5, 0.7, arc((-128, 27, 1.1), (-122, 28.6, 0.8), 4))
rod(-122, 28.6, 49.8, 0.95, 0.1); cup("highFs", P(-78, 50.0, 0), N(-78), 0.5, False, [P(-122, 49.8, 1.0)])
# clés de paume
for id, th, z, zc, rc, thc in (("palmD", 118, 43.6, 46.2, 0.66, 62), ("palmEb", 146, 45.6, 48.2, 0.6, 78), ("palmF", 112, 47.6, 49.9, 0.55, 48)):
    lever(id, "L", th, z, 1.45, 2.0, 0.95, arc((th, z, 1.2), (lerp(th, thc, .5), lerp(z, zc, .6), 0.9), 6))
    cup(id, P(thc, zc, 0), N(thc), rc, False, arc((thc + 8, zc, 0.95), (lerp(th, thc, .5), lerp(z, zc, .6), 0.9), 5))
    q = lerp(th, thc, .5); rods.ball(P(q, lerp(z, zc, .6), 0.85), 0.26, KEY); rods.tube([P(q, lerp(z, zc, .6), 0), P(q, lerp(z, zc, .6), 0.85)], 0.14, BRASS)
# octave
lever("oct", "L", 180, 45.0, 1.15, 1.5, 1.35, arc((180, 45.4, 1.0), (165, 50.6, 0.8), 6), "t")
cup("octBody", P(200, 48.2, 0), N(200), 0.36, False, [P(172, 48.6, 0.8)])
i0 = 34; nc = np_[i0]; tn = (np_[i0 + 1] - np_[i0 - 1]).normalized(); nn = V((0, 1, 0)).cross(tn); nn = nn if nn.z > 0 else -nn
nr = lerp(1.18, 0.66, i0 / (len(np_) - 1))
bar = [np_[i] + (lambda t: (V((0, 1, 0)).cross(t) * (1 if V((0, 1, 0)).cross(t).z + abs(V((0, 1, 0)).cross(t).x) > 0 else -1)))((np_[min(i + 1, 60)] - np_[i - 1]).normalized()) * (lerp(1.18, 0.66, i / 60) + 0.62) for i in range(6, i0, 4)]
cup("octNeck", nc + nn * nr, nn, 0.36, False, list(reversed(bar)) + [np_[3] + V((1.7, 0, 0))])
rods.tube([V((1.62 * math.cos(2 * math.pi * k / 40), 1.62 * math.sin(2 * math.pi * k / 40), 53.6)) for k in range(40)], 0.13, KEY, 10, loop=True)

# grands plateaux : mi b grave, do grave, do# / si / si b sur le pavillon
cup("eb", P(-14, 16.0, 0), N(-14), 1.35, False, [P(-40, 16.6, 1.1)])
cup("c", P(-52, 11.9, 0), N(-52), 1.7, True, [P(-52, 14.3, 1.0)])
def side(z, th=-90):
    n = V((math.cos(rad(th)), math.sin(rad(th)), 0)); return bell_c(z) + n * (bell_r(z) - 0.25), n
def cage(c, n, r):
    c = c + n * 0.3; t = V((0, 0, 1)); b = n.cross(t)
    H = 1.55; k = 28
    cages.tube([c + n * H + (t * math.cos(2 * math.pi * j / k) + b * math.sin(2 * math.pi * j / k)) * r * 0.62 for j in range(k)], 0.12, KEY, 8, loop=True)
    for a in (40, 160, 280):
        q = t * math.cos(rad(a)) + b * math.sin(rad(a))
        cages.tube(catmull([c + q * r * 0.62 + n * H, c + q * (r + 0.35) + n * (H - 0.25), c + q * (r + 0.6) - n * 0.55 - n * (0.10 * r * r * abs(q.dot(b)))], 5), 0.13, KEY, 8)
    cages.lathe(c + n * (H - 0.45), n, [(0.42, 0), (0.42, 0.45), (0.3, 0.55)], EBON, 24)
    cages.tube([c + n * H + t * r * 0.62, c + n * H - t * r * 0.62], 0.1, KEY, 8)
for id, z, r, th, op in (("cs", 12.4, 1.5, -90, False), ("b", 18.0, 1.75, -90, True), ("bb", 24.0, 1.85, -90, True)):
    c, n = side(z, th); lz = bell_c(z) + V((-(bell_r(z) + 0.45), -1.9, 0))
    cup(id, c, n, r, op, [c + n * 0.95 + V((-r * 1.05, 0, 0)), lz], 0.3); cage(c, n, r)
xl = bell_c(18).x - bell_r(18) - 0.45
rods.tube([(xl - 0.0, -1.9, 11.6), (xl - 0.15, -1.9, 26)], 0.13, KEY); rods.tube([(xl - 0.45, -1.9, 11.6), (xl - 0.55, -1.9, 32.6)], 0.13, KEY)
for z in (11.6, 21.5, 25.8):
    rods.ball((xl - 0.2, -1.9, z), 0.26, KEY); rods.tube([(xl - 0.1, -1.9, z), (xl + 1.0, -1.2, z)], 0.14, BRASS)
rods.tube(catmull([(xl - 0.55, -1.9, 32.6), (xl - 1.2, -2.3, 33.2), tuple(P(-70, 33.3, 1.0))], 6), 0.13, KEY)
chimneys.build("Cheminees"); rods.build("Tringles"); cages.build("Protections")

# ---------------------------------------------------------------- export + rendus
tris = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in bpy.data.objects if o.type == "MESH")
print("OBJETS", len(bpy.data.objects), "TRIANGLES", tris)
os.makedirs(os.path.join(OUT, "docs", "assets"), exist_ok=True)
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, "docs", "assets", "saxophone.glb"), export_format="GLB", export_extras=True, export_yup=True, export_texcoords=False, export_cameras=False, export_lights=False)

sc = bpy.context.scene
w_ = bpy.data.worlds.new("Monde"); sc.world = w_; w_.use_nodes = True
bg = next((n for n in w_.node_tree.nodes if n.type == "BACKGROUND"), None)
if bg: bg.inputs[0].default_value = (0.75, 0.82, 0.9, 1); bg.inputs[1].default_value = 0.55
def area(loc, e, size, col=(1, 1, 1)):
    l = bpy.data.lights.new("L", "AREA"); l.energy = e; l.size = size; l.color = col
    o = bpy.data.objects.new("Lumiere", l); o.location = loc; sc.collection.objects.link(o)
    o.rotation_euler = (V((0.4, 0, 3)) - V(loc)).to_track_quat("-Z", "Y").to_euler()
area((-6, -9, 9), 900, 4, (1, .95, .88)); area((8, -7, 4), 500, 3); area((0, 9, 7), 700, 5, (.8, .9, 1))
cam = bpy.data.objects.new("Camera", bpy.data.cameras.new("Camera")); sc.collection.objects.link(cam); sc.camera = cam
cam.data.lens = 70
def shoot(name, loc, tgt, w=700, h=1000, transp=True):
    cam.location = loc; cam.rotation_euler = (V(tgt) - V(loc)).to_track_quat("-Z", "Y").to_euler()
    sc.render.resolution_x, sc.render.resolution_y = w, h; sc.render.film_transparent = transp
    sc.render.filepath = os.path.join(OUT, "blender", "rendus", name + ".png"); bpy.ops.render.render(write_still=True)
sc.render.engine = "CYCLES"; sc.cycles.samples = 48; sc.cycles.use_denoising = True
sc.view_settings.view_transform = "AgX"
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, "blender", "saxophone_alto.blend"))
if "--rendus" in sys.argv:
    shoot("face", (2, -17.5, 4.2), (0, 0, 3.1)); shoot("dos", (-13, 12, 5), (0, 0, 3.1)); shoot("cles", (-2.0, -9, 4.0), (0.2, 0, 3.3), 800, 1000)
if "--icones" in sys.argv:
    import numpy as np
    area((-2, -12, 3), 1500, 6, (1, .95, .85)); sc.view_settings.view_transform = "Standard"; bg.inputs[1].default_value = 1.0
    area((-7, 6, 9), 1800, 3); area((7, 6, 5), 1200, 3)   # contre-jour : détache le bec noir du fond noir
    cam.data.lens = 58
    cam.location = (0.6, -14.6, 3.6); q = (V((0.0, 0, 3.05)) - V(cam.location)).to_track_quat("-Z", "Y")
    from mathutils import Quaternion
    cam.rotation_euler = (q @ Quaternion((0, 0, 1), rad(32))).to_euler()
    sc.render.resolution_x = sc.render.resolution_y = N = 1024; sc.render.film_transparent = True
    sc.render.filepath = os.path.join(OUT, "blender", "rendus", "icone.png"); bpy.ops.render.render(write_still=True)
    im = bpy.data.images.load(os.path.join(OUT, "blender", "rendus", "icone.png"))
    a = np.array(im.pixels[:]).reshape(N, N, 4); a[..., :3] *= a[..., 3:]
    # Recadrage : la boîte englobante du saxophone est centrée et occupe 80 % du côté, sur fond noir.
    ys, xs = np.where(a[..., 3] > 0.1); cy, cx = (ys.min() + ys.max()) // 2, (xs.min() + xs.max()) // 2
    half = int(max(np.ptp(ys), np.ptp(xs)) / 0.80 / 2); a = np.pad(a, ((half, half), (half, half), (0, 0)))[cy:cy + 2 * half, cx:cx + 2 * half]
    a[..., 3] = 1
    im = bpy.data.images.new("Icone", 2 * half, 2 * half); im.pixels = a.astype(np.float32).ravel().tolist(); im.update()
    for px in (512, 192, 180):
        im.scale(px, px); im.filepath_raw = os.path.join(OUT, "docs", "assets", f"icon-{px}.png"); im.file_format = "PNG"; im.save()
print("OK")

# Blender inscrit le chemin local dans les PNG : on ne garde que les blocs utiles à l'image.
import glob, struct
for f in glob.glob(os.path.join(OUT, "docs", "assets", "*.png")):
    d = open(f, "rb").read(); o, i = d[:8], 8
    while i < len(d):
        n = struct.unpack(">I", d[i:i + 4])[0]
        if d[i + 4:i + 8] in (b"IHDR", b"PLTE", b"IDAT", b"IEND", b"tRNS"): o += d[i:i + 12 + n]
        i += 12 + n
    open(f, "wb").write(o)

"""Kapak sahneleri için ortak Blender parçaları.

Kapağın 1600×900 pikselleri doğrudan sahne koordinatıdır: X(px), Z(py), 1 birim = 100 px. Kamera ortografik ve
8° yukarıdan bakar; y = 0 düzlemindeki nokta tam verilen piksele düşer, öne gelen (y < 0) yüzey SIN·y kadar aşağı kayar.
"""
import math, os
import bpy, bmesh
from mathutils import Matrix, Vector

BURA = os.path.dirname(os.path.abspath(__file__))
MODEL = os.environ.get('PASA_MODEL', '')          # Meshy'nin asıl GLB klasörü (repoda yok)
IFADE = os.environ.get('PASA_IFADE', '')          # saydam ifade PNG'leri (repoda yok)
TILT = math.radians(8)
COS, SIN = math.cos(TILT), math.sin(TILT)

def srgb(h, a=1.0):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in c) + (a,)

R = dict(kobalt='#1235ac', lacivert='#0d2262', gece='#0a1844', turkuaz='#2f9c95', mercan='#cf4630', altin='#d9a441',
         krem='#f3e9d3', ceviz='#6b4229', servi='#1f4f49', cimen='#1d3b39', murekkep='#1d1b29')

def X(px): return (px - 800) / 100
def Z(py): return (450 - py) / 100 / COS

# ------------------------------------------------------------------ malzeme
_mat = {}
def mat(ad, renk=None, puruz=0.38, metal=0.0, kat=0.25, **ek):
    if ad in _mat: return _mat[ad]
    m = bpy.data.materials.new(ad); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = srgb(renk or R[ad])
    b.inputs['Roughness'].default_value = puruz
    b.inputs['Metallic'].default_value = metal
    b.inputs['Coat Weight'].default_value = kat
    b.inputs['Coat Roughness'].default_value = 0.25
    for k, v in ek.items(): b.inputs[k.replace('_', ' ')].default_value = v
    _mat[ad] = m
    return m
def altin(): return mat('altin', puruz=0.28, metal=0.85, kat=0)
def cam(ad, renk='#ffffff', puruz=0.04, kenar=0.75, sis=0.0, dalga=0.0):
    """Kâğıdı da gösteren cam: saydam + kenara doğru artan parlak yansıma (kırılma yok). sis: süt beyazlığı."""
    if ad in _mat: return _mat[ad]
    m = bpy.data.materials.new(ad); m.use_nodes = True; t = m.node_tree; N = t.nodes; N.clear(); L = t.links.new
    s, g, d = N.new('ShaderNodeBsdfTransparent'), N.new('ShaderNodeBsdfGlossy'), N.new('ShaderNodeEmission')
    s.inputs[0].default_value = srgb(renk); g.inputs['Roughness'].default_value = puruz; d.inputs[0].default_value = srgb('#eaf6fc')
    w = N.new('ShaderNodeLayerWeight'); w.inputs[0].default_value = 0.35; r = N.new('ShaderNodeMath'); r.operation = 'MULTIPLY_ADD'; r.inputs[1].default_value = kenar; r.inputs[2].default_value = 0.05
    L(w.outputs['Facing'], r.inputs[0]); a, b, out = N.new('ShaderNodeMixShader'), N.new('ShaderNodeMixShader'), N.new('ShaderNodeOutputMaterial')
    L(r.outputs[0], a.inputs[0]); L(s.outputs[0], a.inputs[1]); L(g.outputs[0], a.inputs[2]); b.inputs[0].default_value = sis; L(a.outputs[0], b.inputs[1]); L(d.outputs[0], b.inputs[2]); L(b.outputs[0], out.inputs[0])
    if dalga:
        n, q, bu, tc = N.new('ShaderNodeTexNoise'), N.new('ShaderNodeMapRange'), N.new('ShaderNodeBump'), N.new('ShaderNodeTexCoord')
        n.inputs['Scale'].default_value = 1.1; n.inputs['Detail'].default_value = 5; n.inputs['Distortion'].default_value = 1.2; L(tc.outputs['Object'], n.inputs['Vector'])
        q.inputs[1].default_value, q.inputs[2].default_value, q.inputs[3].default_value, q.inputs[4].default_value = 0.5, 0.72, sis, sis + dalga; L(n.outputs[0], q.inputs[0]); L(q.outputs[0], b.inputs[0])
        bu.inputs['Strength'].default_value = 0.5; bu.inputs['Distance'].default_value = 0.25; L(n.outputs[0], bu.inputs['Height']); L(bu.outputs[0], g.inputs['Normal'])
    _mat[ad] = m
    return m

# ------------------------------------------------------------------ biçimler
def nesne(ad, me, m=None, yumusak=False):
    o = bpy.data.objects.new(ad, me); bpy.context.collection.objects.link(o)
    if m: me.materials.append(m)
    if yumusak:
        for p in me.polygons: p.use_smooth = True
    return o
def pah(o, w=0.03, seg=3, aci=35):
    b = o.modifiers.new('pah', 'BEVEL'); b.width = w; b.segments = seg; b.limit_method = 'ANGLE'; b.angle_limit = math.radians(aci)
    for p in o.data.polygons: p.use_smooth = True
    o.modifiers.new('n', 'WEIGHTED_NORMAL')
    return o
def kutu(x0, x1, y0, y1, z0, z1, m, w=0.03):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.transform(bm, verts=bm.verts, matrix=Matrix.Translation(((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)) @ Matrix.Diagonal((x1 - x0, y1 - y0, z1 - z0, 1)))
    me = bpy.data.meshes.new('kutu'); bm.to_mesh(me); o = nesne('kutu', me, m)
    return pah(o, w) if w else o
def torna(x, z, profil, m, y=0.0, n=96, yumusak=True):
    """profil: [(yarıçap, yükseklik)] → dönel cisim."""
    bm = bmesh.new(); hal = []
    for r, h in profil:
        hal.append([bm.verts.new((x + r * math.cos(2 * math.pi * i / n), y + r * math.sin(2 * math.pi * i / n), z + h)) for i in range(n)] if r > 1e-5 else [bm.verts.new((x, y, z + h))])
    for a, b in zip(hal, hal[1:]):
        for i in range(n):
            j = (i + 1) % n
            if len(a) == 1 and len(b) == 1: continue
            if len(a) == 1: bm.faces.new((a[0], b[j], b[i]))
            elif len(b) == 1: bm.faces.new((a[i], a[j], b[0]))
            else: bm.faces.new((a[i], a[j], b[j], b[i]))
    for h, ters in ((hal[0], True), (hal[-1], False)):
        if len(h) > 1: bm.faces.new(h[::-1] if ters else h)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new('torna'); bm.to_mesh(me)
    o = nesne('torna', me, m, yumusak)
    if yumusak:
        bpy.context.view_layer.objects.active = o
        e = o.modifiers.new('kenar', 'EDGE_SPLIT'); e.split_angle = math.radians(38)
    return o
def levha(nokta, y0, y1, m, w=0.02):
    """(x, z) çokgenini y0…y1 arasında kalınlaştır."""
    bm = bmesh.new(); f = bm.faces.new([bm.verts.new((x, y0, z)) for x, z in nokta])
    r = bmesh.ops.extrude_face_region(bm, geom=[f])
    bmesh.ops.translate(bm, verts=[v for v in r['geom'] if isinstance(v, bmesh.types.BMVert)], vec=(0, y1 - y0, 0))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if not w: bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4], ngon_method='EAR_CLIP')
    me = bpy.data.meshes.new('levha'); bm.to_mesh(me); o = nesne('levha', me, m)
    return pah(o, w) if w else o
def boru(nokta, r, m):
    c = bpy.data.curves.new('boru', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = r; c.bevel_resolution = 6; c.use_fill_caps = True
    s = c.splines.new('POLY'); s.points.add(len(nokta) - 1)
    for p, q in zip(s.points, nokta): p.co = (*q, 1)
    return nesne('boru', c, m)
def kure(x, y, z, r, m, sx=1, sy=1, sz=1):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=48, v_segments=24, radius=r)
    bmesh.ops.transform(bm, verts=bm.verts, matrix=Matrix.Translation((x, y, z)) @ Matrix.Diagonal((sx, sy, sz, 1)))
    me = bpy.data.meshes.new('kure'); bm.to_mesh(me); return nesne('kure', me, m, True)
def yildiz(x, y, z, r, m, kal=0.03, bak='on'):
    """Sekiz köşeli yıldız kabartması; r = köşe yarıçapı."""
    p = []
    for i in range(16):
        a = math.pi * i / 8; q = r if i % 2 == 0 else r * 0.765
        p.append((x + q * math.cos(a), z + q * math.sin(a)))
    return levha(p, y - kal, y, m, w=0)
def kemer(cx, tz, w, h, sh, n=40):
    """lib.js archPath ile aynı sivri kemer (birim cinsinden): taban genişliği w, yükseklik h, omuz sh."""
    l, r, top, omuz = cx - w / 2, cx + w / 2, tz + h, tz + sh
    def bez(p0, p1, p2, p3):
        return [tuple(sum(k * q[j] for k, q in zip(((1 - t) ** 3, 3 * t * (1 - t) ** 2, 3 * t * t * (1 - t), t ** 3), (p0, p1, p2, p3))) for j in (0, 1)) for t in [i / n for i in range(1, n + 1)]]
    c = omuz + (top - omuz) * 0.65
    return [(r, tz), (r, omuz)][::-1][:0] + [(l, tz), (l, omuz)] + bez((l, omuz), (l, omuz), (l + w * 0.02, c), (cx, top)) + bez((cx, top), (r - w * 0.02, c), (r, omuz), (r, omuz)) + [(r, tz)]

# ------------------------------------------------------------------ Paşa
def glb(ad):
    # Önce seyreltilmiş .blend (hazirla.py üretir), yoksa asıl GLB.
    hafif = os.path.join(MODEL, ad + '.blend')
    if os.path.exists(hafif):
        with bpy.data.libraries.load(hafif) as (kay, hed): hed.objects = [ad]
        o = hed.objects[0]; bpy.context.collection.objects.link(o); bpy.context.view_layer.update()
    else:
        once = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=os.path.join(MODEL, ad + '.glb'))
        o = [q for q in bpy.data.objects if q not in once and q.type == 'MESH'][0]
    o.data.transform(o.matrix_world); o.matrix_world = Matrix.Identity(4)
    zs = [v.co.z for v in o.data.vertices]; h = max(zs) - min(zs); k = PASA_BOY / h if ad == 'vezir-pasa' else 1
    o.data.transform(Matrix.Scale(k, 4) @ Matrix.Translation((0, 0, -min(zs)))); o['boy'] = h * k
    return o
PASA_BOY = 1.904          # Paşa hep bu boya getirilir; aşağıdaki kesim yükseklikleri buna göre
SARIK_Z = 1.44           # modelde sarığın dolamasının üstü
def pasa(x, z, boy, don=0, sarik=1.0, y=0.0):
    """Paşa'nın modeli: taban ortası (x, z), sarık normal boydayken yükseklik boy. sarik: külahın boy çarpanı."""
    o = glb('vezir-pasa')
    if sarik != 1:
        for v in o.data.vertices:
            if v.co.z > SARIK_Z: v.co.z = SARIK_Z + (v.co.z - SARIK_Z) * sarik
    k = boy / o['boy']
    o.matrix_world = Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.radians(don), 4, 'Z') @ Matrix.Scale(k, 4)
    return o
def kallavi(x, z, h, y=0.0, m=None, don=0, en=0.86):
    """Yalnız sarık: Paşa'nın modelinden kesilir. h: toplam yükseklik, en: dolamanın genişliği."""
    o = glb('vezir-pasa'); ALT = 1.315
    bm = bmesh.new(); bm.from_mesh(o.data)
    bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, ALT), plane_no=(0, 0, 1), clear_inner=True)
    xs = [v.co.x for v in bm.verts]; k = en / (max(xs) - min(xs)); ust = SARIK_Z - ALT; kul = max(v.co.z for v in bm.verts) - SARIK_Z
    f = max(0.05, (h - ust * k) / (kul * k)); ox = (max(xs) + min(xs)) / 2
    for v in bm.verts:
        q = v.co.z - ALT; v.co.z = q if q < ust else ust + (q - ust) * f; v.co.x -= ox
    bm.to_mesh(o.data); bm.free()
    if m: o.data.materials.clear(); o.data.materials.append(m)
    o.matrix_world = Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.radians(don), 4, 'Z') @ Matrix.Scale(k, 4)
    return o
def ifade(ad, x, z, boy, y=0.0, parlak=1.0, golge=True):
    """İfadeli Paşa: saydam görsel, kameraya dönük düz levha (taban ortası x, z)."""
    im = bpy.data.images.load(os.path.join(IFADE, f'pasa-{ad}.png')); w, h = im.size; p = 7
    k = boy / (h - 2 * p); W, H = w * k, h * k
    n, u = Vector((0, -COS, SIN)), Vector((0, SIN, COS)); o0 = Vector((x, y, z)) - u * p * k
    me = bpy.data.meshes.new('ifade'); me.from_pydata([o0 + Vector((-W / 2, 0, 0)), o0 + Vector((W / 2, 0, 0)), o0 + Vector((W / 2, 0, 0)) + u * H, o0 + Vector((-W / 2, 0, 0)) + u * H], [], [(0, 1, 2, 3)])
    uv = me.uv_layers.new(); [setattr(uv.data[i], 'uv', c) for i, c in enumerate([(0, 0), (1, 0), (1, 1), (0, 1)])]
    m = bpy.data.materials.new('ifade'); m.use_nodes = True; t = m.node_tree; t.nodes.clear()
    tx = t.nodes.new('ShaderNodeTexImage'); tx.image = im; tx.interpolation = 'Cubic'
    e = t.nodes.new('ShaderNodeEmission'); e.inputs[1].default_value = parlak
    s = t.nodes.new('ShaderNodeBsdfTransparent'); mx = t.nodes.new('ShaderNodeMixShader'); out = t.nodes.new('ShaderNodeOutputMaterial')
    t.links.new(tx.outputs[0], e.inputs[0]); t.links.new(tx.outputs[1], mx.inputs[0]); t.links.new(s.outputs[0], mx.inputs[1]); t.links.new(e.outputs[0], mx.inputs[2]); t.links.new(mx.outputs[0], out.inputs[0])
    if golge:   # levhanın gölgesi dolgun olsun: kameraya görünmeyen gövde
        b = boy; g = torna(x, z, [(0.20 * b, 0), (0.21 * b, 0.05 * b), (0.14 * b, 0.15 * b), (0.19 * b, 0.19 * b), (0.10 * b, 0.4 * b), (0.17 * b, 0.55 * b), (0.08 * b, 0.62 * b), (0.1 * b, 0.75 * b), (0.11 * b, b)], mat('govde', '#5a4030'), y=y + 0.21 * b + 0.02)
        g.visible_camera = False; g.visible_glossy = False
    return nesne('ifade', me, m)
def sorguc(x, y, z, s=1.0, egim=14, don=0):
    """Mücevherli tepelik ve tüy; (x, y, z) taşın yeri."""
    kok = bpy.data.objects.new('sorguc', None); bpy.context.collection.objects.link(kok)
    n = 26; sol, sag, orta = [], [], []
    for i in range(n + 1):
        t = i / n; ox, oz = 0.30 * t ** 2.2, 1.45 * t; g = 0.17 * math.sin(math.pi * min(1, t * 0.93 + 0.05)) ** 0.75 * (1 - 0.35 * t)
        orta.append((ox, 0.0, oz)); sol.append((ox - g, -0.02, oz + g * 0.35)); sag.append((ox + g, -0.02, oz + g * 0.35))
    me = bpy.data.meshes.new('tuy'); v = sol + [(a, b - 0.06, c) for a, b, c in orta] + sag; N = n + 1
    me.from_pydata(v, [], [(i, i + 1, N + i + 1, N + i) for i in range(n)] + [(N + i, N + i + 1, 2 * N + i + 1, 2 * N + i) for i in range(n)])
    parca = [nesne('tuy', me, mat('tuy', '#fbf4e4', puruz=0.7, kat=0), True), boru([(a, b - 0.075, c) for a, b, c in orta], 0.014, mat('sap', '#d8c49a', puruz=0.6, kat=0))]
    for i in range(3, n - 1, 1):                     # tüyün damarları
        a, _, c = orta[i]
        for q in (sol[i + 1 if i < n - 2 else i], sag[i + 1 if i < n - 2 else i]): parca.append(boru([(a, -0.07, c), (q[0], -0.045, q[2])], 0.006, mat('sap')))
    parca += [levha([(-0.16, 0.0), (0, 0.22), (0.16, 0.0), (0, -0.24)], -0.13, -0.03, altin(), 0.03), kure(0, -0.14, 0.0, 0.082, mat('yakut', '#c01822', puruz=0.08, kat=1)),
              *[kure(a, -0.09, b, 0.042, altin()) for a, b in ((-0.13, -0.15), (0.13, -0.15), (0, -0.29))]]
    for p in parca: p.parent = kok
    kok.matrix_world = Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.radians(don), 4, 'Z') @ Matrix.Rotation(math.radians(egim), 4, 'Y') @ Matrix.Scale(s, 4)
    return kok

# ------------------------------------------------------------------ sahne
def basla():
    bpy.ops.wm.read_factory_settings(use_empty=True); _mat.clear()
    s = bpy.context.scene; s.render.engine = 'CYCLES'; c = s.cycles
    c.device = 'CPU'; c.samples = int(os.environ.get('ORNEK', 128)); c.use_adaptive_sampling = True; c.adaptive_threshold = 0.04
    c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.max_bounces = 6; c.transparent_max_bounces = 16
    c.caustics_reflective = c.caustics_refractive = False; c.film_transparent_glass = True; c.sample_clamp_indirect = 4
    s.render.film_transparent = True; s.view_settings.view_transform = 'Standard'
    o = float(os.environ.get('OLCEK', 1)); s.render.resolution_x, s.render.resolution_y = round(1600 * o), round(900 * o)
    s.render.image_settings.file_format = 'PNG'; s.render.image_settings.color_mode = 'RGBA'
    k = bpy.data.cameras.new('k'); k.type = 'ORTHO'; k.ortho_scale = 16; k.clip_end = 200; ko = bpy.data.objects.new('k', k)
    ko.location = (0, -40 * COS, 40 * SIN); ko.rotation_euler = (math.pi / 2 - TILT, 0, 0); bpy.context.collection.objects.link(ko); s.camera = ko
    # Işık: sol üstten geniş ana ışık, sağdan dolgu, arkadan kenar ışığı, sıcak gri çevre.
    w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; t = w.node_tree; bg = t.nodes['Background']
    g = t.nodes.new('ShaderNodeTexGradient'); mp = t.nodes.new('ShaderNodeMapping'); tc = t.nodes.new('ShaderNodeTexCoord'); r = t.nodes.new('ShaderNodeValToRGB')
    mp.inputs['Rotation'].default_value = (0, math.radians(90), 0); mp.inputs['Location'].default_value = (0.5, 0, 0); mp.inputs['Scale'].default_value = (0.5, 0.5, 0.5)
    r.color_ramp.elements[0].color = (0.16, 0.14, 0.13, 1); r.color_ramp.elements[1].color = (1.0, 0.97, 0.92, 1)
    t.links.new(tc.outputs['Generated'], mp.inputs[0]); t.links.new(mp.outputs[0], g.inputs[0]); t.links.new(g.outputs[0], r.inputs[0]); t.links.new(r.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = 0.55
    def alan(yer, hedef, guc, boy, renk=(1, 1, 1)):
        l = bpy.data.lights.new('a', 'AREA'); l.energy = guc; l.size = boy; l.color = renk; a = bpy.data.objects.new('a', l); a.location = yer
        a.rotation_euler = (Vector(hedef) - Vector(yer)).to_track_quat('-Z', 'Y').to_euler(); bpy.context.collection.objects.link(a)
    alan((-9, -13, 11), (0, 0, -1), 1750, 5, (1, 0.96, 0.9)); alan((12, -12, 3), (0, 0, -1), 520, 9, (0.92, 0.96, 1)); alan((3, 9, 10), (0, 0, 0), 700, 7)
    return s
def zemin(z, y0=-20, y1=70, duvar=False):
    """Görünmez zemin: yalnız gölgeyi alır, kâğıt alttan görünür."""
    for v in ([(-30, y0, z), (30, y0, z), (30, y1, z), (-30, y1, z)],) + (([(-30, y1, z), (30, y1, z), (30, y1, z + 12), (-30, y1, z + 12)],) if duvar else ()):
        me = bpy.data.meshes.new('zemin'); me.from_pydata(v, [], [(0, 1, 2, 3)]); o = nesne('zemin', me, mat('zemin', '#e9dcc0', puruz=1, kat=0)); o.is_shadow_catcher = True
def ciz(ad, cam_yeri=None):
    s = bpy.context.scene; s.render.filepath = os.path.join(os.environ.get('CIKTI', '/tmp'), ad + '.png'); bpy.ops.render.render(write_still=True)
    # Gölge alıcının her yere düşen hafif karanlığını çıkar, gölgeyi siyah yerine sıcak kahveye çevir.
    import numpy as np
    from PIL import Image
    a = np.asarray(Image.open(s.render.filepath)).astype(np.float32) / 255; rgb, al = a[..., :3], a[..., 3]
    if cam_yeri:   # camın saydamlık kanalındaki tanecikleri yumuşat (renk zaten temizlenmiş geliyor); yalnız camın kutusunda
        from scipy.ndimage import median_filter
        on, orta = rgb * al[..., None], (al > 0.03) & (al < 0.93); k = al.shape[1] / 1600; q = np.zeros_like(orta); x0, y0, x1, y1 = (int(v * k) for v in cam_yeri); q[y0:y1, x0:x1] = True; orta &= q; al = np.where(orta, median_filter(al, 7), al); rgb = np.clip(on / np.maximum(al, 1e-3)[..., None], 0, 1)
    taban = float(np.percentile(al[: max(4, al.shape[0] // 60)], 20)); g = np.clip(1 - rgb.max(-1) / 0.06, 0, 1) * (al < 0.97)
    al2 = np.clip((al - taban) / (1 - taban), 0, 1) * 0.9; kahve = np.array([0.20, 0.13, 0.07], np.float32)
    out = np.dstack([rgb * (1 - g[..., None]) + kahve * g[..., None], al * (1 - g) + al2 * g])
    Image.fromarray((out * 255 + 0.5).astype(np.uint8)).save(s.render.filepath); print('çizildi', s.render.filepath, 'taban', round(taban, 3))

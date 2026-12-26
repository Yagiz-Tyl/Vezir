"""Kapakların 3B katmanı. Kullanım: PASA_MODEL=... PASA_IFADE=... CIKTI=... python sahneler.py 01 [02 ... s01]
Çıktı saydam PNG; yazı ve kâğıt kapak-NN.js'te. Koordinatlar oradaki piksellerle aynı."""
import sys, random
from ortak import *

def yildizlar(nokta, y, r=0.045):
    for x, z in nokta: yildiz(x, y, z, r, altin(), 0.02)

def kemer_sahnesi(by, alt=0.0):
    # alt: kemerin ayakları Paşa'nın tabanından bu kadar aşağı insin (gölge zemini yokken boşluk kalmasın)
    y = 1.15; b = by - alt
    levha(kemer(0, b, 5.56, 7.12 + alt, 4.3 + alt), y, y + 0.35, mat('kobalt'), 0.06)
    levha(kemer(0, b, 5.06, 6.72 + alt, 4.18 + alt), y - 0.06, y + 0.1, mat('gece', puruz=0.7, kat=0, Specular_IOR_Level=0.08), 0.02)
    boru([(x, y - 0.06, z) for x, z in kemer(0, b, 5.08, 6.74 + alt, 4.18 + alt)], 0.045, altin())
    boru([(x, y + 0.02, z) for x, z in kemer(0, b, 5.56, 7.12 + alt, 4.3 + alt)], 0.05, altin())
    for r in range(15):
        for c in range(9):
            x = -2.4 + c * 0.6 + (0.3 if r % 2 else 0); z = by + 0.3 + r * 0.46
            w = 2.38 if z < by + 4.0 else 2.38 * max(0, 1 - ((z - by - 4.0) / 2.75)) ** 0.62
            if abs(x) > w - 0.12 or math.hypot(x - 1.32, z - by - 5.38) < 0.5: continue
            yildiz(x, y - 0.06, z, 0.058 if r % 3 == 0 else 0.038, altin(), 0.02)
    hilal(1.32, y - 0.08, by + 5.38, 0.36)
    pasa(0, by, 5.75, y=-0.1)

def s_01(): zemin(Z(790)); kemer_sahnesi(Z(790))
def s_kemer():   # sitenin ana sayfası: kemer tek başına, dik kadraj (gölge zemini yok)
    s = bpy.context.scene; s.render.resolution_x, s.render.resolution_y = 1000, 1270; s.camera.data.ortho_scale = 7.9; s.camera.data.sensor_fit = 'VERTICAL'
    kemer_sahnesi(-3.5, 0.36)
def s_boy():     # küçük tam boy Paşa (yürüyen vezir, alt bilgi, oyun kartı, favicon)
    s = bpy.context.scene; s.render.resolution_x, s.render.resolution_y = 500, 1000; s.camera.data.ortho_scale = 5; s.camera.data.sensor_fit = 'VERTICAL'
    pasa(0, -2.35, 4.6)

def hilal(x, y, z, r):
    p = [(x + r * math.cos(a), z + r * math.sin(a)) for a in [math.radians(90 + 260 / 60 * i) for i in range(61)]]
    ax, az = p[0]; bx, bz = p[-1]; cx, cz = x + r * 0.42, z + r * 0.36; R2 = math.hypot(ax - cx, az - cz)
    a1, a0 = math.atan2(bz - cz, bx - cx), math.atan2(az - cz, ax - cx)
    a1 += 2 * math.pi if a1 < a0 else 0
    p += [(cx + R2 * math.cos(a1 + (a0 - a1) * i / 50), cz + R2 * math.sin(a1 + (a0 - a1) * i / 50)) for i in range(1, 50)]
    levha(p, y - 0.1, y, altin(), 0)

def s_02():
    by = Z(790); zemin(by); boy = 5.05
    pasa(0, by, boy)
    pz = by + boy + 0.24; a = math.radians(7); hf = 3.0
    boru([(0, 0, pz - 0.32), (0, 0, pz)], 0.035, altin()); torna(0, pz - 0.36, [(0.2, 0), (0.2, 0.04), (0.07, 0.09)], altin())
    e = lambda d: (d * hf * math.cos(a), 0, pz + d * hf * math.sin(a))
    L, Rr = e(-1), e(1); boru([L, Rr], 0.045, altin())
    kure(0, 0, pz, 0.13, altin()); boru([(0, 0, pz), (0, 0, pz + 0.24)], 0.025, altin()); yildiz(0, 0.03, pz + 0.36, 0.16, altin(), 0.06)
    for (x, _, z) in (L, Rr):
        kure(x, 0, z, 0.075, altin()); t = z - 2.3
        for q in (100, 220, 340):
            q = math.radians(q); boru([(x, 0, z), (x + 0.8 * math.cos(q), 0.8 * math.sin(q), t)], 0.013, altin())
        torna(x, t, [(0, -0.30), (0.3, -0.27), (0.6, -0.15), (0.84, 0.0), (0.88, 0.02), (0.88, 0.05), (0.82, 0.04), (0.58, -0.08), (0.3, -0.18), (0, -0.21)], altin())
    # sol kefe: sinir ağı + pirinç ağırlık
    x, t = L[0] - 0.16, L[2] - 2.3
    torna(L[0], t - 0.03, [(0.8, 0), (0.8, 0.03)], altin())
    kol = [[(x - 0.34, t + 0.16 + 0.25 * i) for i in range(4)], [(x, t + 0.285 + 0.25 * i) for i in range(3)], [(x + 0.34, t + 0.535)]]
    for A, B in zip(kol, kol[1:]):
        for p in A:
            for q in B: boru([(p[0], 0, p[1]), (q[0], 0, q[1])], 0.012, mat('murekkep'))
    for i, K in enumerate(kol):
        for p in K: kure(p[0], 0, p[1], 0.092, mat('mercan') if i == 2 else mat('turkuaz', puruz=0.2))
    torna(L[0] + 0.52, t, [(0.21, 0), (0.21, 0.05), (0.17, 0.3), (0.13, 0.34), (0.05, 0.36), (0.05, 0.4), (0.09, 0.44), (0.09, 0.48), (0.04, 0.52), (0, 0.52)], altin(), y=-0.35)
    # sağ kefe: el yapımı → piyon
    torna(Rr[0], t := Rr[2] - 2.33, [(0.8, 0), (0.8, 0.03)], altin())
    p = glb('piyon'); k = 1.35 / p['boy']; p.matrix_world = Matrix.Translation((Rr[0], 0, t + 0.03)) @ Matrix.Scale(k, 4)

def s_03():
    gy = 696; g = Z(gy); random.seed(4)
    cim = mat('cimen', puruz=0.95, kat=0); tas = mat('tas', '#e9e2d0', puruz=0.62, kat=0.05); srv = mat('servi', puruz=0.9, kat=0)
    # zemin: hafif dalgalı çayır
    bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=160, y_segments=60, size=1); 
    for v in bm.verts:
        x, y = v.co.x * 9, v.co.y * 5 - 2.4; v.co = (x, y, g - 0.02 + (0.1 * math.sin(x * 0.7 + 1) + 0.05 * math.sin(x * 2.1 + y)) * max(0, (y - 0.4)) * 0.6)
    me = bpy.data.meshes.new('cim'); bm.to_mesh(me); nesne('cim', me, cim, True)
    ot = []
    for _ in range(1500):
        x, y = random.uniform(-7, 7), random.uniform(-3, 2.2); h = random.uniform(0.04, 0.1); d = random.uniform(-0.04, 0.04); ot.append((x, y, h, d))
    v, f = [], []
    for x, y, h, d in ot: n = len(v); v += [(x - 0.012, y, g - 0.02), (x + 0.012, y, g - 0.02), (x + d, y, g + h)]; f.append((n, n + 1, n + 2))
    me = bpy.data.meshes.new('ot'); me.from_pydata(v, [], f); nesne('ot', me, mat('ot', '#2f6256', puruz=0.9, kat=0))
    for px, h, w in ((413, 4.7, 0.62), (697, 5.2, 0.7), (981, 4.5, 0.62), (1268, 4.0, 0.56), (150, 3.6, 0.54)):
        o = torna(X(px), g, [(0.05, 0), (0.05, 0.18), (w * 0.34, 0.2), (w * 0.47, h * 0.2), (w * 0.46, h * 0.4), (w * 0.34, h * 0.65), (w * 0.16, h * 0.87), (0, h)], srv, y=1.7, n=60)
        s = o.modifiers.new('s', 'SUBSURF'); s.levels = s.render_levels = 3
        t = bpy.data.textures.new('d', 'CLOUDS'); t.noise_scale = 0.13; d = o.modifiers.new('d', 'DISPLACE'); d.texture = t; d.strength = 0.16; d.mid_level = 0.5; d.texture_coords = 'GLOBAL'
    K = [('kavuk', 236), ('kallavi', 250), ('fes', 222), ('kavuk', 214), ('kafes', 240), ('susllu', 300), ('fes', 228), ('kafes', 206)]
    for i, (kind, h) in enumerate(K):
        x = X(200 + i * 142); H = h / 100 / COS; t = g + H; w = 0.53; c = 0.17
        p = [(x - w, g - 0.1), (x + w, g - 0.1)] + [(x + w - c + c * math.cos(a), t - c + c * math.sin(a)) for a in [math.radians(9 * j) for j in range(11)]] + [(x - w + c - c * math.cos(a), t - c + c * math.sin(a)) for a in [math.radians(90 - 9 * j) for j in range(11)]]
        levha(p, -0.18, 0.18, tas, 0.035)
        torna(x, t - 0.03, [(0.2, 0), (0.2, 0.1)], tas)
        if kind == 'kavuk':
            for r, zz, q in ((0.40, 0.17, 0.12), (0.43, 0.29, 0.12), (0.37, 0.42, 0.12), (0.24, 0.53, 0.1)): simit(x, t + zz, r - q * 0.8, q, tas)
            kure(x, 0, t + 0.36, 0.3, tas)
        elif kind == 'kafes':
            kure(x, 0, t + 0.1, 0.42, tas, 1, 1, 0.85); torna(x, t, [(0.4, 0), (0.42, 0.06), (0.4, 0.13)], tas)
            for q in range(12):
                q = math.radians(30 * q + 15); boru([(x + 0.43 * math.cos(q) * math.sin(b), 0.43 * math.sin(q) * math.sin(b), t + 0.1 + 0.375 * math.cos(b)) for b in [math.radians(6 + 7 * j) for j in range(12)]], 0.03, tas)
            kure(x, 0, t + 0.51, 0.075, tas)
        elif kind == 'fes':
            torna(x, t + 0.05, [(0.3, 0), (0.235, 0.52), (0.22, 0.55), (0, 0.55)], tas)
            boru([(x, 0, t + 0.61), (x + 0.12, -0.1, t + 0.615), (x + 0.235, -0.16, t + 0.56), (x + 0.29, -0.2, t + 0.32)], 0.017, altin()); kure(x, 0, t + 0.62, 0.035, altin())
            torna(x + 0.29, t + 0.13, [(0.05, 0), (0.035, 0.14), (0, 0.19)], altin(), y=-0.2)
        else: kallavi(x, t + 0.04, 0.98 if kind == 'kallavi' else 1.05, m=tas if kind == 'kallavi' else None, en=0.76)
        if kind == 'susllu': kure(x, 0, t + 1.12, 0.05, altin()); yildiz(x, 0.02, t + 1.24, 0.09, altin(), 0.04)
    hilal(X(1290), 2.0, Z(215), 0.6)
    pasa(X(1366), g, 3.35, don=-32, y=-0.75)

def simit(x, z, R1, r, m, y=0):
    bpy.ops.mesh.primitive_torus_add(location=(x, y, z), major_radius=R1, minor_radius=r, major_segments=64, minor_segments=20)
    o = bpy.context.object; o.data.materials.append(m); [setattr(p, 'use_smooth', True) for p in o.data.polygons]; return o

def s_04():
    by = Z(760); zemin(by)
    # pencere: kalın bir ekran levhası
    x0, x1, z1, z0 = X(170), X(930), Z(120), Z(720)
    kutu(x0, x1, 0.0, 0.5, z0, z1, mat('altin-mat', '#c39338', puruz=0.5, metal=0.4), 0.05)
    kutu(x0 + 0.03, x1 - 0.03, -0.06, 0.2, z0 + 0.03, z1 - 0.03, mat('gece', puruz=0.7, kat=0, Specular_IOR_Level=0.08), 0.03)
    kutu(x0 + 0.03, x1 - 0.03, -0.1, 0.2, Z(174), z1 - 0.03, mat('krem', puruz=0.5), 0.03)
    # fare imleci
    P = [(0, 0), (0, 116), (28, 88), (46, 132), (66, 124), (48, 81), (86, 81)]; q = math.radians(-8); s = 0.95
    P = [(X(320 + s * (a * math.cos(q) - b * math.sin(q))), Z(418 + s * (a * math.sin(q) + b * math.cos(q)))) for a, b in P]
    levha(P[::-1], -0.42, -0.2, mat('krem'), 0.03)
    orta = (sum(a for a, _ in P) / 7, sum(b for _, b in P) / 7)
    levha([(orta[0] + (a - orta[0]) * 1.13, orta[1] + (b - orta[1]) * 1.1) for a, b in P][::-1], -0.2, -0.12, mat('murekkep'), 0.02)
    # buz
    ifade('sasirmis', X(1300), by + 0.06, 4.45, y=0.1, golge=False)
    buz = cam('buz', '#cfeaf7', puruz=0.08, kenar=0.7, sis=0.07, dalga=0.42)
    T = [(1168, 0), (1166, 200), (1172, 440), (1200, 470), (1262, 484), (1318, 474), (1392, 490), (1430, 450), (1434, 210), (1430, 0)]
    o = levha([(X(a), by + b / 100 / COS) for a, b in T], -1.0, 1.0, buz, 0.0)
    b = o.modifiers.new('p', 'BEVEL'); b.width = 0.09; b.segments = 2; b.limit_method = 'ANGLE'; b.angle_limit = math.radians(20)
    kar = mat('kar', '#ffffff', puruz=0.8, kat=0, Subsurface_Weight=0.3); random.seed(2)
    for i in range(46):
        a = random.uniform(1150, 1450); r = random.uniform(0.07, 0.19); kure(X(a), random.uniform(-1.25, -0.95), by, r, kar, 1.5, 1, 0.75)
    for a, c, r in ((1180, 180, 13), (1420, 150, 9), (1465, 260, 12), (1125, 330, 8), (1490, 400, 9), (1150, 250, 7)):
        for q in (0, 60, 120):
            q = math.radians(q + 15); d = r * 0.016
            boru([(X(a) - d * math.cos(q), -0.3, Z(c) - d * math.sin(q)), (X(a) + d * math.cos(q), -0.3, Z(c) + d * math.sin(q))], 0.011, mat('kristal', '#6fa7d8', puruz=0.15))

def kum_saati(x, z, H, R_, y=0.0, doluluk=(0.35, 0.42), ayak=True):
    """Kum saati: H cam yüksekliği, R_ cam yarıçapı; z = camın altı. Döner: boğaz yüksekliği."""
    def g(t): # 0..1 → iç yarıçap oranı
        u = abs(t - 0.5) * 2; return 0.06 + 0.94 * (u * u * (3 - 2 * u)) ** 0.8
    n = 60; pr = [(R_ * g(i / n), H * i / n) for i in range(n + 1)]
    c = cam('ince cam', '#fbfdfd', kenar=0.55)
    torna(x, z, pr, c, y=y)
    kum = mat('kum', '#cf3d28', puruz=0.75, kat=0)
    a, b = doluluk
    alt = [(r * 0.955, h) for r, h in pr if h <= H * a * 0.62]; r0, h0 = alt[-1]
    torna(x, z, [(0, 0.005)] + [(r, max(h, 0.005)) for r, h in alt] + [(r0 * (1 - q), h0 + (H * a - h0) * (q ** 0.75)) for q in [i / 14 for i in range(1, 15)]], kum, y=y)
    ust = [(r * 0.955, h) for r, h in pr if H * 0.5 <= h <= H * (0.5 + b * 0.5)]
    torna(x, z, [(0, H * 0.5)] + ust + [(ust[-1][0] * 0.5, ust[-1][1] - H * 0.012), (0, ust[-1][1] - H * 0.035)], kum, y=y)
    boru([(x, y, z + H * a * 0.95), (x, y, z + H * 0.5)], R_ * 0.022, kum)
    e = R_ * 1.36; k = H * 0.055
    for zz, q in ((z - k, 1), (z + H, 1)):
        torna(x, zz, [(e, 0), (e, k)], mat('kobalt'), y=y); [pah(bpy.context.view_layer.objects.active, k * 0.25)]
        torna(x, zz - k * 0.16 if zz > z else zz + k, [(e * 0.95, 0), (e * 0.95, k * 0.18)], altin(), y=y)
        for i in range(5):
            q = math.radians(-90 + (i - 2) * 30); rr = e
            o = yildiz(0, 0, 0, k * 0.34, altin(), 0.02 * R_); o.matrix_world = Matrix.Translation((x + rr * math.cos(q), y + rr * math.sin(q), zz + k / 2)) @ Matrix.Rotation(q + math.pi / 2, 4, 'Z')
    for q in (35, 145, 215, 325):
        q = math.radians(q); px, py = x + e * 0.86 * math.cos(q), y + e * 0.86 * math.sin(q); r = R_ * 0.045
        torna(px, z, [(r, 0), (r * 2, H * 0.06), (r, H * 0.12), (r, H * 0.46), (r * 2.1, H * 0.5), (r, H * 0.54), (r, H * 0.88), (r * 2, H * 0.94), (r, H)], altin(), y=py, n=28)

def s_05():
    by = Z(790); zemin(by)
    torna(X(860), by, [(1.95, 0), (1.95, 0.12), (1.85, 0.2), (1.85, 0.3)], mat('lacivert'))
    kum_saati(X(860), Z(728), 5.23 / COS, 1.28, doluluk=(0.27, 0.42))
    ifade('dusunuyor', X(430), by, 4.95, y=-0.2)

def s_06():
    by = Z(790); zemin(by, y1=1.05, duvar=True)
    x0, x1, sz, bt = X(520), X(1450), Z(600), Z(258); cv = mat('ceviz', puruz=0.42); yy = 0.5
    # damarlı ceviz
    n = cv.node_tree; w = n.nodes.new('ShaderNodeTexNoise'); w.inputs['Scale'].default_value = 2.2; w.inputs['Detail'].default_value = 6; mp = n.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (0.7, 1, 9); tc = n.nodes.new('ShaderNodeTexCoord')
    r = n.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].color = srgb('#4e2d1a'); r.color_ramp.elements[1].color = srgb('#8a5836'); r.color_ramp.elements[0].position = 0.35; r.color_ramp.elements[1].position = 0.68
    n.links.new(tc.outputs['Object'], mp.inputs[0]); n.links.new(mp.outputs[0], w.inputs[0]); n.links.new(w.outputs[0], r.inputs[0]); n.links.new(r.outputs[0], n.nodes['Principled BSDF'].inputs['Base Color'])
    c = 0.3; p = [(x0, sz), (x1, sz)] + [(x1 - c + c * math.cos(a), bt - c + c * math.sin(a)) for a in [math.radians(10 * i) for i in range(10)]] + [(x0 + c - c * math.cos(a), bt - c + c * math.sin(a)) for a in [math.radians(90 - 10 * i) for i in range(10)]]
    pano = levha(p, yy - 0.12, 0.98, cv, 0.0)
    slot = (x1 - x0) / 5; h = bt - sz - 0.34; om = h - 0.76; H = [0.92, 1.23, 2.04, 2.04]
    for i in range(5):
        x = x0 + slot * (i + 0.5); k = kemer(x, sz - 0.2, slot - 0.3, h + 0.2, om + 0.2)
        kes = levha(k, -1, 0.86, None, 0); kes.hide_render = True
        b = pano.modifiers.new('k', 'BOOLEAN'); b.object = kes; b.operation = 'DIFFERENCE'; b.solver = 'EXACT'
        levha(kemer(x, sz, slot - 0.3, h, om), 0.80, 0.85, mat('gece', puruz=0.7, kat=0, Specular_IOR_Level=0.08), 0)
        boru([(a, yy - 0.12, b) for a, b in kemer(x, sz, slot - 0.3, h, om)], 0.022, altin())
        yildiz(x + (0.5 if i % 2 else -0.5), 0.8, sz + h * 0.76, 0.05, altin())
        if i < 4: kallavi(x, sz + 0.02, H[i], y=0.18, en=1.12)
    boru([(a, yy - 0.12, b) for a, b in p[1:] + p[:1]], 0.022, altin())
    kutu(x0 - 0.18, x1 + 0.18, -0.42, 0.98, sz - 0.6, sz, cv, 0.05)
    for z in (sz - 0.09, sz - 0.51): boru([(x0 - 0.1, -0.42, z), (x1 + 0.1, -0.42, z)], 0.014, altin())
    for x, f in ((x0 + 0.2, 1), (x1 - 0.2, -1)):
        q = [(0, 0), (0, -0.95), (0.12, -0.85), (0.24, -0.6), (0.32, -0.46), (0.5, -0.36), (0.6, -0.18), (0.62, 0)]
        P = [(x + f * a, sz - 0.58 + b) for a, b in q]; levha(P if f < 0 else P[::-1], -0.12, 0.1, cv, 0.03); kure(x + f * 0.24, -0.13, sz - 0.86, 0.07, altin())
    pasa(X(300), by, 5.0, don=16, sarik=1.5, y=-0.75); sorguc(X(338), -1.27, by + 5.12, 1.0, egim=16, don=14)

def s_s01():
    by = Z(790); zemin(by); k = 1.1 / COS / 100; yo, ya = -0.95, 0.95
    B = [(150, 420, 0), (420, 610, 64), (610, 800, 85), (800, 990, 35), (990, 1180, 31), (1180, 1480, 0)]; acc = 96; tepe = []
    for i, (a, b, d) in enumerate(B):
        acc += d * 1.1; t = by + acc / 100 / COS; tepe.append(t); a, b = X(a), X(b)
        kutu(a, b, yo, ya, by, t - 0.14, mat('basamak%d' % (i % 2), ['#0a1a4c', '#102a86'][i % 2], puruz=0.45, kat=0, Specular_IOR_Level=0.2), 0.02)
        kutu(a - 0.03, b + 0.03, yo - 0.07, ya, t - 0.15, t, mat('krem', puruz=0.35), 0.03)
        boru([(a - 0.02, yo - 0.05, t - 0.17), (b + 0.02, yo - 0.05, t - 0.17)], 0.02, altin())
        e = 0.1; boru([(a + e, yo - 0.005, by + 0.1), (b - e, yo - 0.005, by + 0.1), (b - e, yo - 0.005, t - 0.28), (a + e, yo - 0.005, t - 0.28), (a + e, yo - 0.005, by + 0.1)], 0.009, altin())
        r = 0; z = t - 1.0
        while z > by + 0.66:
            q = a + 0.34 + (0.2 if r % 2 else 0)
            while q < b - 0.24: yildiz(q, yo, z, 0.036 if r % 2 else 0.048, altin(), 0.015); q += 0.4
            z -= 0.4; r += 1
    # kapı
    x, t = X(1350), tepe[5]; y = 0.35
    levha(kemer(x, t, 2.06, 3.16, 1.92), y, y + 0.4, mat('kobalt'), 0.05); boru([(a, y, b) for a, b in kemer(x, t, 2.06, 3.16, 1.92)], 0.03, altin())
    levha(kemer(x, t, 1.76, 2.94, 1.88), y - 0.04, y + 0.1, mat('gece', puruz=0.7, kat=0, Specular_IOR_Level=0.08), 0.02); boru([(a, y - 0.04, b) for a, b in kemer(x, t, 1.76, 2.94, 1.88)], 0.022, altin())
    for dx, dz in ((0, 2.55), (-0.62, 1.2), (0.62, 1.2), (-0.62, 0.35), (0.62, 0.35), (0, 0.2)): yildiz(x + dx, y - 0.04, t + dz, 0.04, altin(), 0.02)
    # levha: yarın gel
    q = math.radians(4); m = Matrix.Translation((x, 0, t + 0.72)) @ Matrix.Rotation(q, 4, 'Y')
    for o in (kutu(-0.66, 0.66, y - 0.2, y - 0.12, -0.27, 0.27, mat('krem'), 0.03),): o.matrix_world = m
    boru([(x - 0.32, y - 0.15, t + 1.0), (x, y - 0.12, t + 1.3), (x + 0.32, y - 0.15, t + 0.96)], 0.012, altin()); kure(x, y - 0.1, t + 1.3, 0.04, altin())
    kum_saati(X(895), tepe[3] + 0.06, 0.62, 0.2, y=-0.2)
    # kandil
    x, z, y = X(300), Z(290), 0
    for q in (90, 210, 330):
        q = math.radians(q); boru([(x, y, Z(43)), (x, y, Z(60)), (x + 0.4 * math.cos(q), y + 0.4 * math.sin(q), z + 0.36)], 0.014, altin())
    torna(x, z + 0.28, [(0.42, 0), (0.44, 0.03), (0.44, 0.1), (0.4, 0.14)], altin())
    torna(x, z - 0.62, [(0, 0), (0.16, 0.03), (0.34, 0.16), (0.47, 0.38), (0.53, 0.62), (0.5, 0.8), (0.42, 0.92)], mat('kandil', '#1f9e95', puruz=0.08, kat=1, Transmission_Weight=0.35, Emission_Color=srgb('#1fb0a0'), Emission_Strength=0.12))
    torna(x, z - 0.06, [(0.53, 0), (0.545, 0.03), (0.53, 0.06)], altin()); torna(x, z - 0.72, [(0.02, 0), (0.07, 0.04), (0.07, 0.09), (0.03, 0.12)], altin()); kure(x, y, z - 0.95, 0.05, mat('mercan')); boru([(x, y, z - 0.95), (x, y, z - 0.7)], 0.01, altin())
    for q in (-40, 0, 40):
        q = math.radians(q); o = yildiz(0, 0, 0, 0.07, mat('krem'), 0.02); o.matrix_world = Matrix.Translation((x + 0.505 * math.sin(q), y - 0.505 * math.cos(q), z - 0.21)) @ Matrix.Rotation(q, 4, 'Z')
    ifade('kutluyor', X(716), tepe[2], 3.75, y=-0.25)

if __name__ == '__main__':
    for ad in sys.argv[1:]: basla(); globals()['s_' + ad](); ciz(ad, {'04': (1164, 256, 1438, 775), '05': (720, 195, 1000, 740)}.get(ad))

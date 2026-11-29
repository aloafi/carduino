#!/usr/bin/env python3
"""فحص نماذج KiCad (GLB): الأبعاد الفعلية بالمليمتر مقابل الأبعاد المعلنة في اسم الحزمة، وعدد المثلثات.
وحدة KiCad = 0.1 بوصة = 2.54mm. الاستخدام: python3 scripts/model_audit.py"""
import json, struct, glob, os, re, sys
U = 2.54
rows = []
for f in sorted(glob.glob(os.path.join(os.path.dirname(__file__), '..', 'public/models/kicad/*.glb'))):
    b = open(f, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n])
    mn, mx = [1e9] * 3, [-1e9] * 3
    for m in j['meshes']:
        for p in m['primitives']:
            a = j['accessors'][p['attributes']['POSITION']]
            for i in range(3): mn[i] = min(mn[i], a['min'][i]); mx[i] = max(mx[i], a['max'][i])
    tris = sum(j['accessors'][p['indices']]['count'] // 3 for m in j['meshes'] for p in m['primitives'] if 'indices' in p)
    name = os.path.basename(f)[:-4]; dims = [round((mx[i] - mn[i]) * U, 2) for i in range(3)]
    rows.append((name, dims, tris, os.path.getsize(f) // 1024))
print(f"{'model':52} {'X mm':>7} {'Y mm':>7} {'Z mm':>7} {'tris':>6} {'KB':>5}")
for name, d, t, kb in rows: print(f"{name:52} {d[0]:7.2f} {d[1]:7.2f} {d[2]:7.2f} {t:6} {kb:5}")

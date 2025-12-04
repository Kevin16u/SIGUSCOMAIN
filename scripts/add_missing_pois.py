import json
from pathlib import Path
import re

root = Path(__file__).resolve().parents[1]
floor2_fp = root / 'app' / 'mock' / 'indoor-map' / 'floor-2.json'
floor3_fp = root / 'app' / 'mock' / 'indoor-map' / 'floor-3.json'
pois_fp = root / 'app' / 'mock' / 'pois.json'
out_fp = root / 'scripts' / 'pois_new.json'


def norm(s):
    if s is None:
        return ''
    return re.sub(r"\s+"," ", s.strip().lower())

floor2 = json.loads(floor2_fp.read_text(encoding='utf-8'))
floor3 = json.loads(floor3_fp.read_text(encoding='utf-8'))
pois = json.loads(pois_fp.read_text(encoding='utf-8'))

# Known missing names from earlier check
missing_f2 = [
    "Servicios",
    "Servicios 7",
    "Programa Ingeniería Agrícola - Petroleos",
    "Archivo",
    "PISO #34 - PISO ANDEN #7 - FAC. EDUCACION - ILEUSCO"
]
# For floor3 the unit is missing (we'll create a combined POI for the unit with floor [2,3])

# Build lookup maps from normalized name to first vertex coordinate
def build_lookup(fc):
    m = {}
    for f in fc.get('features', []):
        props = f.get('properties', {})
        name = props.get('name')
        geom = f.get('geometry') or f.get('geometry')
        if not name or not f.get('geometry'):
            continue
        coords = None
        if f['geometry']['type'].lower() == 'polygon' or f['geometry']['type'].lower()=='multipolygon':
            # polygon: take first coordinate of first ring
            try:
                coords = f['geometry']['coordinates'][0][0]
            except Exception:
                coords = None
        if coords:
            m[norm(name)] = coords
    return m

lookup2 = build_lookup(floor2)
lookup3 = build_lookup(floor3)

# Determine next numeric id
max_id = 0
for feat in pois.get('features', []):
    pid = feat.get('properties', {}).get('id')
    try:
        if isinstance(pid, int):
            max_id = max(max_id, pid)
        else:
            # attempt parse
            pid_int = int(str(pid))
            max_id = max(max_id, pid_int)
    except Exception:
        continue

new_feats = []
next_id = max_id + 1

for name in missing_f2:
    n = norm(name)
    if n == norm("PISO #34 - PISO ANDEN #7 - FAC. EDUCACION - ILEUSCO"):
        # combined for floors 2 and 3
        coord = lookup2.get(n) or lookup3.get(n)
        if coord:
            feat = {
                "type": "Feature",
                "geometry": {
                    "type": "Point",
                    "coordinates": [coord[0], coord[1]]
                },
                "properties": {
                    "id": next_id,
                    "name": name,
                    "type": "unit",
                    "floor": [2,3]
                }
            }
            new_feats.append(feat)
            next_id += 1
        else:
            print('No encontré coordenadas para', name)
    else:
        # look in floor2
        coord = lookup2.get(n)
        if coord:
            feat = {
                "type": "Feature",
                "geometry": {
                    "type": "Point",
                    "coordinates": [coord[0], coord[1]]
                },
                "properties": {
                    "id": next_id,
                    "name": name,
                    "type": "service" if 'servic' in n.lower() else "office",
                    "floor": 2
                }
            }
            new_feats.append(feat)
            next_id += 1
        else:
            print('No encontré coordenadas en floor-2 para', name)

# Append new features to pois
pois['features'].extend(new_feats)

# write out
out_fp.write_text(json.dumps(pois, ensure_ascii=False, indent=2), encoding='utf-8')
print('Wrote', out_fp)
print('New features added:', len(new_feats))

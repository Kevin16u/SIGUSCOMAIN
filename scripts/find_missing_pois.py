import json
import re
from pathlib import Path

root = Path(__file__).resolve().parents[1]

floor2 = root / 'app' / 'mock' / 'indoor-map' / 'floor-2.json'
floor3 = root / 'app' / 'mock' / 'indoor-map' / 'floor-3.json'
pois = root / 'app' / 'mock' / 'pois.json'


def normalize(s):
    if s is None:
        return ''
    s = s.strip().lower()
    s = re.sub(r"\s+", " ", s)
    return s


def load_names(fp):
    data = json.loads(fp.read_text(encoding='utf-8'))
    names = []
    for f in data.get('features', []):
        props = f.get('properties', {})
        name = props.get('name')
        if name:
            names.append(name)
    return names

pois_data = json.loads(pois.read_text(encoding='utf-8'))
poi_names = [normalize(f.get('properties', {}).get('name')) for f in pois_data.get('features', []) if f.get('properties')]
poi_set = set(poi_names)

floor2_names = load_names(floor2)
floor3_names = load_names(floor3)

missing_floor2 = []
missing_floor3 = []

for n in floor2_names:
    if normalize(n) not in poi_set:
        missing_floor2.append(n)

for n in floor3_names:
    if normalize(n) not in poi_set:
        missing_floor3.append(n)

print('Missing in pois.json (floor-2):', len(missing_floor2))
for n in missing_floor2:
    print('-', n)

print('\nMissing in pois.json (floor-3):', len(missing_floor3))
for n in missing_floor3:
    print('-', n)

# Also print a summary of total POIs and floors found
floors_in_pois = set()
for f in pois_data.get('features', []):
    props = f.get('properties', {})
    floor = props.get('floor')
    if isinstance(floor, list):
        for fl in floor:
            floors_in_pois.add(fl)
    elif floor is not None:
        floors_in_pois.add(floor)

print('\nPOIs total:', len(pois_data.get('features', [])))
print('Floors present in pois.json:', sorted(list(floors_in_pois)))

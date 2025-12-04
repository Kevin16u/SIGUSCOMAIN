const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..', 'app', 'mock');
const poisPath = path.join(root, 'pois.json');
const floor2Path = path.join(root, 'indoor-map', 'floor-2.json');
const floor3Path = path.join(root, 'indoor-map', 'floor-3.json');

function loadJson(p) { return JSON.parse(fs.readFileSync(p, 'utf8')); }
function saveJson(p, obj) { fs.writeFileSync(p, JSON.stringify(obj, null, 2) + '\n', 'utf8'); }

const pois = loadJson(poisPath);
const floor2 = loadJson(floor2Path);
const floor3 = loadJson(floor3Path);

const existingNames = new Set(pois.features.map(f => (f.properties && f.properties.name) || '').filter(Boolean));
let maxId = 0;
for(const f of pois.features){ const id = f.properties && f.properties.id; if(typeof id === 'number' && id>maxId) maxId=id; }
let added = 0;

function heuristicType(name){
  const n = name.toLowerCase();
  if(/aula|classroom|sala/ig.test(n)) return 'classroom';
  if(/oficina|office/ig.test(n)) return 'office';
  if(/auditorio|auditorium/ig.test(n)) return 'auditorium';
  if(/ba[ií]o|ba\u00f1o|bathroom|baños/ig.test(n)) return 'bathroom';
  if(/lab|laboratorio/ig.test(n)) return 'lab';
  if(/biblioteca|library/ig.test(n)) return 'library';
  if(/servicio|cuarto|storage|almacen/ig.test(n)) return 'service';
  return 'room';
}

function firstCoordFromFeature(feat){
  const geom = feat.geometry;
  if(!geom) return null;
  if(geom.type === 'Polygon'){
    const coords = geom.coordinates && geom.coordinates[0] && geom.coordinates[0][0];
    if(Array.isArray(coords)) return coords;
    // fallback first coordinate
    const c = geom.coordinates && geom.coordinates[0] && geom.coordinates[0][0];
    return c || null;
  }
  if(geom.type === 'Point') return geom.coordinates;
  return null;
}

function addFromFloor(floorJson, level){
  for(const feat of floorJson.features||[]){
    const name = (feat.properties && feat.properties.name) || '';
    if(!name) continue;
    // only consider likely rooms/offices/aulas/auditorios/labs
    if(!/(aula|oficina|auditorio|lab|laboratorio|ba[ií]o|sala|aula_|aula\s|AULA_)/i.test(name)) continue;
    // normalize name (trim)
    const nm = name.trim();
    if(existingNames.has(nm)) continue;
    const coord = firstCoordFromFeature(feat);
    if(!coord) continue;
    maxId += 1;
    const type = heuristicType(nm);
    const newFeat = {
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [coord[0], coord[1]] },
      properties: { id: maxId, name: nm, type, floor: level }
    };
    pois.features.push(newFeat);
    existingNames.add(nm);
    added += 1;
  }
}

addFromFloor(floor2, 2);
addFromFloor(floor3, 3);

saveJson(poisPath, pois);
console.log(`Added ${added} POI(s). New max id ${maxId}.`);

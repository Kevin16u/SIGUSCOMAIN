const fs = require('fs');
const path = require('path');

const dir = path.join(__dirname, '..', 'app', 'mock', 'indoor-map');
const files = fs.readdirSync(dir).filter(f => f.endsWith('.json'));

function collectCoords(geom) {
  const coords = [];
  const recurse = (node) => {
    if (!node) return;
    if (Array.isArray(node) && node.length > 0 && typeof node[0] === 'number') {
      coords.push([Number(node[0]), Number(node[1])]);
      return;
    }
    if (Array.isArray(node)) {
      for (const child of node) recurse(child);
    }
  };
  recurse((geom || {}).coordinates);
  return coords;
}

function bboxOf(coords) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const [x,y] of coords) {
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  }
  return {minX, minY, maxX, maxY};
}

const allowedWhenLevelNull = new Set(['unit','corridor']);
const AREA_THRESHOLD = 0.0002; // same as in layer code
const shown = [];

for (const file of files) {
  const p = path.join(dir, file);
  const raw = fs.readFileSync(p, 'utf8');
  const doc = JSON.parse(raw);
  const feats = doc.features || [];
  for (const f of feats) {
    const rawLevel = f.properties && f.properties.level_id;
    const fid = rawLevel === null || rawLevel === undefined ? null : Number(rawLevel);
    const ftype = f.properties && f.properties.feature_type;

    let include = false;
    if (fid === null || Number.isNaN(fid)) {
      if (1 === 1 && ftype && allowedWhenLevelNull.has(String(ftype))) {
        const coords = collectCoords(f.geometry);
        if (coords.length === 0) {
          include = false;
        } else {
          const b = bboxOf(coords);
          const area = (b.maxX - b.minX) * (b.maxY - b.minY);
          if (area <= AREA_THRESHOLD) include = true;
        }
      }
    } else {
      if (fid === 1) include = true;
    }

    if (include) {
      const coords = collectCoords(f.geometry);
      const b = coords.length ? bboxOf(coords) : null;
      const area = b ? (b.maxX - b.minX) * (b.maxY - b.minY) : 0;
      shown.push({
        file,
        id: f.id,
        name: f.properties && f.properties.name,
        feature_type: f.properties && f.properties.feature_type,
        level_id: f.properties && f.properties.level_id,
        bbox: b,
        area,
      });
    }
  }
}

// sort by area desc
shown.sort((a,b)=>b.area - a.area);
const outPath = path.join(__dirname, 'shown_on_floor1.json');
fs.writeFileSync(outPath, JSON.stringify(shown, null, 2), 'utf8');
console.log('Wrote', outPath, 'entries:', shown.length);
console.log('Top 50:');
console.log(JSON.stringify(shown.slice(0,50), null, 2));

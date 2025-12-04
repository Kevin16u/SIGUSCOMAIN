const fs = require('fs');
const path = require('path');

const dir = path.join(__dirname, '..', 'app', 'mock', 'indoor-map');
const files = fs.readdirSync(dir).filter(f => f.endsWith('.json'));

function forAllCoords(geom, cb) {
  if (!geom) return;
  const recurse = (coords) => {
    if (!coords) return;
    if (typeof coords[0] === 'number') {
      cb(coords);
      return;
    }
    coords.forEach(recurse);
  };
  recurse(geom.coordinates);
}

function bboxOfCoords(coordsArr) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  coordsArr.forEach(c => {
    const [x,y] = c;
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  });
  return {minX, minY, maxX, maxY};
}

(function main(){
  const features = [];
  for (const file of files) {
    const p = path.join(dir, file);
    const raw = fs.readFileSync(p,'utf8');
    const doc = JSON.parse(raw);
    const feats = doc.features || [];
    feats.forEach(f => {
      const coords = [];
      forAllCoords(f.geometry, (c) => coords.push(c));
      if (coords.length === 0) return;
      const b = bboxOfCoords(coords);
      const area = (b.maxX - b.minX) * (b.maxY - b.minY);
      features.push({file, id: f.id, name: f.properties && f.properties.name, type: f.properties && f.properties.feature_type, level_id: f.properties && f.properties.level_id, bbox: b, area});
    });
  }

  features.sort((a,b) => b.area - a.area);
  const top = features.slice(0,20);
  console.log('Top 20 features by bbox-area (deg^2):');
  top.forEach((f,idx) => {
    console.log(`${idx+1}. ${f.file} id:${f.id} level:${f.level_id} type:${f.type} area:${f.area} bbox:${JSON.stringify(f.bbox)} name:${f.name || ''}`);
  });

  const outPath = path.join(__dirname, 'largest_features.json');
  fs.writeFileSync(outPath, JSON.stringify(top, null, 2));
  console.log('\nWrote', outPath);
})();

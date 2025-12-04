const fs = require('fs');
const path = require('path');

const dir = path.join(__dirname, '..', 'app', 'mock', 'indoor-map');
const files = fs.readdirSync(dir).filter(f => f.endsWith('.json'));

function forAllCoords(geom, cb) {
  if (!geom) return;
  const t = geom.type;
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
  const allCoords = [];
  const featuresByFile = {};

  for (const file of files) {
    const p = path.join(dir, file);
    const raw = fs.readFileSync(p,'utf8');
    const doc = JSON.parse(raw);
    const feats = doc.features || [];
    featuresByFile[file] = feats;
    for (const f of feats) {
      forAllCoords(f.geometry, (c) => allCoords.push(c));
    }
  }

  if (allCoords.length === 0) {
    console.error('No coordinates found');
    process.exit(1);
  }

  const globalBbox = bboxOfCoords(allCoords);
  // expand small tolerance
  const pad = 0.01; // ~1.1km
  const gb = {
    minX: globalBbox.minX - pad,
    minY: globalBbox.minY - pad,
    maxX: globalBbox.maxX + pad,
    maxY: globalBbox.maxY + pad,
  };

  console.log('Global bbox (expanded):', gb);
  console.log('\nScanning features for outliers...\n');

  const outliers = [];
  for (const [file, feats] of Object.entries(featuresByFile)) {
    feats.forEach(f => {
      const coords = [];
      forAllCoords(f.geometry, (c) => coords.push(c));
      if (coords.length === 0) return;
      const b = bboxOfCoords(coords);
      const outside = b.minX < gb.minX || b.maxX > gb.maxX || b.minY < gb.minY || b.maxY > gb.maxY;
      // compute bbox area
      const area = (b.maxX - b.minX) * (b.maxY - b.minY);
      if (outside || area > 0.1) { // area threshold (deg^2) large polygons
        outliers.push({file, id: f.id, name: f.properties && f.properties.name, feature_type: f.properties && f.properties.feature_type, level_id: f.properties && f.properties.level_id, bbox: b, area});
      }
    });
  }

  if (outliers.length === 0) {
    console.log('No outliers detected.');
    return;
  }

  console.log('Detected outliers:');
  outliers.forEach(o => {
    console.log(`- File: ${o.file}  id:${o.id}  name:${o.name || ''}  type:${o.feature_type || ''}  level_id:${o.level_id}  bbox:${JSON.stringify(o.bbox)}  area:${o.area}`);
  });

  // Also write a JSON report
  const report = {globalBbox: gb, outliers};
  const outPath = path.join(__dirname, 'outliers_report.json');
  fs.writeFileSync(outPath, JSON.stringify(report, null, 2), 'utf8');
  console.log('\nWrote report to', outPath);
})();

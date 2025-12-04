const fs = require('fs');
const path = require('path');

function readJson(p) {
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}

function writeJson(p, obj) {
  fs.writeFileSync(p, JSON.stringify(obj, null, 2) + '\n', 'utf8');
}

const repoRoot = path.resolve(__dirname, '..');
const shownPath = path.join(repoRoot, 'scripts', 'shown_floor9999.json');
const floor9999Path = path.join(repoRoot, 'app', 'mock', 'indoor-map', 'floor--9999.json');
const floor3Path = path.join(repoRoot, 'app', 'mock', 'indoor-map', 'floor-3.json');

if (!fs.existsSync(shownPath)) {
  console.error('Missing', shownPath);
  process.exit(1);
}
if (!fs.existsSync(floor9999Path) || !fs.existsSync(floor3Path)) {
  console.error('Missing one of the target files.');
  process.exit(1);
}

const shown = readJson(shownPath);
const idsToMove = new Set(shown.map(s => Number(s.id)));

const floor9999 = readJson(floor9999Path);
const floor3 = readJson(floor3Path);

if (!Array.isArray(floor9999.features) || !Array.isArray(floor3.features)) {
  console.error('Unexpected GeoJSON structure (missing features array)');
  process.exit(1);
}

// Backup originals
const bakSuffix = new Date().toISOString().replace(/[:.]/g, '-') + '.bak';
fs.copyFileSync(floor9999Path, floor9999Path + '.' + bakSuffix);
fs.copyFileSync(floor3Path, floor3Path + '.' + bakSuffix);
console.log('Backed up original files with suffix', bakSuffix);

// Find features to move
const toMove = [];
const remaining = [];
for (const feat of floor9999.features) {
  // feature id is top-level `id` in this dataset
  const fid = Number(feat.id);
  if (idsToMove.has(fid)) {
    // ensure properties exists
    feat.properties = feat.properties || {};
    feat.properties.level_id = 3;
    toMove.push(feat);
  } else {
    remaining.push(feat);
  }
}

console.log('Found', toMove.length, 'features to move.');

// Avoid id collisions in floor-3: if an id exists, prefix moved id by 10000 (keep original in properties.original_id)
const existingIds = new Set(floor3.features.map(f => Number(f.id)));
let collisionCount = 0;
for (const feat of toMove) {
  if (existingIds.has(Number(feat.id))) {
    feat.properties = feat.properties || {};
    feat.properties.original_id = feat.id;
    feat.id = String(10000 + Number(feat.id));
    collisionCount++;
  }
}
if (collisionCount > 0) console.log('Detected and resolved', collisionCount, 'id collisions by renaming moved feature ids.');

// Append to floor-3
floor3.features = floor3.features.concat(toMove);

// Write updated files
writeJson(floor3Path, floor3);
writeJson(floor9999Path, Object.assign({}, floor9999, { features: remaining }));

console.log('Wrote updated files:');
console.log(' -', floor3Path, 'features:', floor3.features.length);
console.log(' -', floor9999Path, 'features remaining:', remaining.length);
console.log('Done. Please review changes and run the dev server to verify.');

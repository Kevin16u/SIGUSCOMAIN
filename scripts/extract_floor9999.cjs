const fs = require('fs');
const path = require('path');
const inPath = path.join(__dirname, 'shown_on_floor1.json');
if (!fs.existsSync(inPath)) {
  console.error('Input not found:', inPath);
  process.exit(1);
}
const all = JSON.parse(fs.readFileSync(inPath,'utf8'));
const filtered = all.filter(x => x.file === 'floor--9999.json');
const outPath = path.join(__dirname, 'shown_floor9999.json');
fs.writeFileSync(outPath, JSON.stringify(filtered, null, 2), 'utf8');
console.log('Wrote', outPath, 'entries:', filtered.length);
console.log(JSON.stringify(filtered.slice(0,100), null, 2));

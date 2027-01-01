const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
require.extensions['.ts'] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
}).outputText, filename);

const { catalogFromShards } = require('../app/catalog.ts');
const { patternMedia, patternPhotos, setPatternMedia } = require('../app/pattern-media.ts');
const sample = id => ({id,name:id,collection:'Test',category:'Nymph',summary:'',source:'',size:'',colors:[],materials:[],steps:[]});
const item = { pattern: sample('first'), media: { image: 'https://example.com/fly.jpg' } };
const snapshot = catalogFromShards([{ schemaVersion: 1, items: [item] }]);
assert.equal(snapshot.patterns[0].id, 'first');
assert.equal(snapshot.media.first.image, item.media.image);
assert.deepEqual(catalogFromShards([{ schemaVersion: 1, items: [
  { pattern: sample('second'), order: 1 }, { pattern: sample('first'), order: 0 },
] }]).patterns.map(p => p.id), ['first', 'second']);
assert.throws(() => catalogFromShards([]));
assert.throws(() => catalogFromShards([{ schemaVersion: 1, items: [item, item] }]));
const multi = {photos:[
  {image:'https://example.com/violet.jpg',label:'Dark Violet'},
  {image:'https://example.com/copper.jpg',label:'Dark Copper'},
]};
setPatternMedia({first:multi});
assert.equal(patternMedia(sample('first')).image,multi.photos[0].image);
assert.deepEqual(patternPhotos(patternMedia(sample('first'))).map(photo=>photo.label),['Dark Violet','Dark Copper']);
assert.throws(()=>catalogFromShards([{schemaVersion:1,items:[{pattern:sample('bad'),media:{photos:[{label:'Missing URL'}]}}]}]));

if (process.env.FLYBRARY_CATALOG_FILE) {
  const catalog = JSON.parse(fs.readFileSync(process.env.FLYBRARY_CATALOG_FILE, 'utf8'));
  const live = catalogFromShards([catalog]);
  assert.equal(live.patterns.length, 401);
  assert.equal(live.patterns.filter(p => p.collection === 'Flys and Guides').length, 111);
  assert.equal(Object.keys(live.media).filter(id => id.startsWith('fg-')).length, 109);
  console.log('Full Firestore catalog backup validated.');
}
console.log('Catalog parsing tests passed.');

const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
// Run against actual built-in pattern data, including all documented colorways.
require.extensions['.ts'] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,filename);
const {seed,materialKey} = require('../app/patterns.ts');
const {colorRecipes} = require('../app/streamer-colorways.ts');
const {canonicalMaterial,normalizeOwnedKeys} = require('../app/material-canonical.ts');
const {materialReadiness} = require('../app/material-requirements.ts');
const raw = m=>m.item.trim().toLowerCase()+'|'+m.variant.trim().toLowerCase();
const m = (item,variant)=>({role:'Material',item,variant});
const key = (item,variant)=>materialKey(m(item,variant));
const all = seed.flatMap(p=>[...p.materials,...colorRecipes(p).flatMap(v=>v.materials)]);
for(const mat of all) {
  assert.equal(materialKey(canonicalMaterial(mat)),materialKey(mat), JSON.stringify(mat));
  assert.equal(normalizeOwnedKeys([raw(mat)])[0],materialKey(mat), JSON.stringify(mat));
}
const mirage=all.filter(m=>m.item.toLowerCase()==='mirage tinsel');
assert.equal(new Set(mirage.map(materialKey)).size,4);
assert.equal(key('Mirage tinsel','Medium opal'),key('Mirage Tinsel','Opal · Medium'));
assert.equal(key('Mirage tinsel','Small'),key('Mirage Tinsel','Opal - Small'));
assert.notEqual(key('Mirage tinsel','Opal'),key('Mirage Tinsel','Opal · Medium'));
assert.notEqual(key('Mirage Tinsel','Small'),key('Mirage Tinsel','Large'));
assert.equal(key('UNI 8/0','Olive dun'),key('8/0 UNI-Thread Waxed Midge','Olive Dun'));
assert.notEqual(key('UNI 8/0','Olive dun'),key('UNI 6/0','Olive dun'));
assert.equal(key('Fulling Mill 5045 Jig Force Barbless Hook','14'),key('Fulling Mill FM5045 Jig Force','#14'));
assert.notEqual(key('Fulling Mill 5045 Jig Force','14'),key('Fulling Mill 5125 Jig Force Short','14'));
assert.equal(key('Hanak Round+ Slotted Tungsten Beads','3.0mm · Silver'),key('Hanak Round+ slotted tungsten bead','Silver, 3.0 mm'));
assert.notEqual(key('Hanak Round+ Slotted Tungsten Beads','Silver · 3.0 mm'),key('Fulling Mill Slotted Tungsten Beads','Silver · 3.0 mm'));
assert.equal(key('Semperfli Tying Wire','0.2 mm March brown'),key('Semperfli wire','March brown · 0.2 mm'));
assert.notEqual(key('UTC Ultra Wire','Silver · Small'),key('UTC Ultra Wire','Silver · Brassie'));
const owned=['coq de leon|corzuno / aconchado','uv craft resin|clear','uv craft resin|black','sulky metallic tinsel|opalescent pearl 8040','glo brite floss|#2 fluorescent hot pink','semperfli perdigon body|iridescent purple','sybai uvr thread|golden olive','sybai uvr thread|fluorescent salmon','hends perdigon body|#233 · fine','semperfli gel core body micro fritz|cinnamon','semperfli gel core body micro fritz|olive dun'];
const migrated=normalizeOwnedKeys(owned);
assert.equal(migrated.length,owned.length);
assert.deepEqual(normalizeOwnedKeys(migrated),migrated);
const catalog=new Set(all.map(materialKey));
for(const k of migrated) assert(catalog.has(k),'Missing owned material '+k);
assert.deepEqual(materialReadiness({materials:[m('Mirage tinsel','Medium opal')]},new Set(normalizeOwnedKeys(['mirage tinsel|opal · medium']))),{total:1,covered:1});
console.log({patterns:seed.length,rawVariants:new Set(all.map(raw)).size,canonicalVariants:catalog.size,migratedOwned:migrated.length});

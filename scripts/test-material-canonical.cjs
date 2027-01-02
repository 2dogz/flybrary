const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
// Optionally validate the full Firestore catalog from an exported backup.
require.extensions['.ts'] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,filename);
const {materialKey} = require('../app/patterns.ts');
const {colorRecipes,setColorways} = require('../app/streamer-colorways.ts');
const {canonicalMaterial,normalizeOwnedKeys} = require('../app/material-canonical.ts');
const {materialReadiness} = require('../app/material-requirements.ts');
const backup=process.env.FLYBRARY_CATALOG_FILE?JSON.parse(fs.readFileSync(process.env.FLYBRARY_CATALOG_FILE,'utf8')):null;
const items=backup?.items??[];
const patterns=items.map(item=>item.pattern);
setColorways(Object.fromEntries(items.filter(item=>item.colorways).map(item=>[item.pattern.id,item.colorways])));
assert.equal(new Set(patterns.map(p=>p.id)).size, patterns.length);
for (const item of items.filter(item=>item.research?.recipe)) {
  const verified=item.research.recipe.status==='verified'?item.research.recipe:null;
  assert.deepEqual(item.pattern.materials,verified?.materials??[],item.pattern.id);
  assert.deepEqual(item.pattern.steps,verified?.steps??[],item.pattern.id);
  if(!verified) assert.equal(materialReadiness(item.pattern,new Set()).total,0,item.pattern.id);
}
const raw = m=>m.item.trim().toLowerCase()+'|'+m.variant.trim().toLowerCase();
const m = (item,variant)=>({role:'Material',item,variant});
const key = (item,variant)=>materialKey(m(item,variant));
const all = patterns.flatMap(p=>[...p.materials,...colorRecipes(p).flatMap(v=>v.materials)]);
for(const mat of all) {
  assert.equal(materialKey(canonicalMaterial(mat)),materialKey(mat), JSON.stringify(mat));
  assert.equal(normalizeOwnedKeys([raw(mat)])[0],materialKey(mat), JSON.stringify(mat));
}
const mirage=all.filter(m=>m.item.toLowerCase()==='mirage tinsel');
if(backup)assert.equal(new Set(mirage.map(materialKey)).size,4);
assert.equal(key('Mirage tinsel','Medium opal'),key('Mirage Tinsel','Opal · Medium'));
assert.equal(key('Mirage tinsel','Small'),key('Mirage Tinsel','Opal - Small'));
assert.notEqual(key('Mirage tinsel','Opal'),key('Mirage Tinsel','Opal · Medium'));
assert.notEqual(key('Mirage Tinsel','Small'),key('Mirage Tinsel','Large'));
assert.equal(key('UNI 8/0','Olive dun'),key('8/0 UNI-Thread Waxed Midge','Olive Dun'));
assert.notEqual(key('UNI 8/0','Olive dun'),key('UNI 6/0','Olive dun'));
assert.equal(key('Fulling Mill 5045 Jig Force Barbless Hook','14'),key('Fulling Mill FM5045 Jig Force','#14'));
assert.notEqual(key('Fulling Mill 5045 Jig Force','14'),key('Fulling Mill 5125 Jig Force Short','14'));
assert.equal(key('Hanak Round+ Slotted Tungsten Beads','3.0mm · Silver'),key('Hanak Round+ slotted tungsten bead','Silver, 3.0 mm'));
assert.equal(key('Hanak Round+ Slotted Tungsten Beads','Silver · 3.0 mm'),key('Firehole Stones Slotted Tungsten Beads','Sterling Silver · 3.0 mm'));
assert.equal(key('Fulling Mill Slotted Tungsten Beads','Silver Nickel, 2.8mm'),key('Hareline Slotted Tungsten Beads','Silver · 2.8 mm'));
assert.equal(key('Fulling Mill Slotted Tungsten Beads','Copper 3.8mm'),key('Hareline Slotted Tungsten Beads','Classic Colors · Copper · 5/32" (3.8mm)'));
assert.equal(key('Hanak Round+ Slotted Tungsten Beads','Black Matte · 3.0 mm'),key('Hanak Slotted Tungsten Beads','Matte black, 3mm'));
assert.notEqual(key('Hanak Round+ Slotted Tungsten Beads','Gold · 3.0 mm'),key('Fulling Mill Slotted Tungsten Beads','Gold · 3.2 mm'));
assert.notEqual(key('Fulling Mill Slotted Tungsten Beads','Silver · 3.2 mm'),key('Hareline Slotted Tungsten Beads','Silver · 1/8 in'));
assert.notEqual(key('Hareline Slotted Tungsten Beads','Black · 4.6 mm'),key('Firehole Stones Matte Slotted Tungsten Beads','Black · 4.6 mm'));
assert.notEqual(key('TFF Slotted Tungsten Beads','Copper'),key('Slotted Tungsten Beads','Copper · 3.0 mm'));
assert.notEqual(key('Tactical Tungsten Drop Bead','Copper · 3.0 mm'),key('Slotted Tungsten Beads','Copper · 3.0 mm'));
assert.equal(key('Fulling Mill Tactical Tungsten Drop Bead','Gold · 3.5 mm'),key('Fulling Mill Tungsten Drop Bead','3.5 mm, Gold'));
assert.equal(key('Hanak Round+ Slotted Tungsten Beads','Silver · 3.5 mm'),key('Firehole Stones Plated Slotted Tungsten Beads','Sterling silver, 3.5mm'));
assert.equal(normalizeOwnedKeys(['fulling mill slotted tungsten beads|silver nickel · 3.2 mm','fulling mill slotted tungsten beads|silver · 3.2 mm']).length,1);
assert.equal(key('Semperfli Tying Wire','0.2 mm March brown'),key('Semperfli wire','March brown · 0.2 mm'));
assert.notEqual(key('UTC Ultra Wire','Silver · Small'),key('UTC Ultra Wire','Silver · Brassie'));
const owned=['coq de leon|corzuno / aconchado','uv craft resin|clear','uv craft resin|black','sulky metallic tinsel|opalescent pearl 8040','glo brite floss|#2 fluorescent hot pink','semperfli perdigon body|iridescent purple','sybai uvr thread|golden olive','sybai uvr thread|fluorescent salmon','hends perdigon body|#233 · fine','semperfli gel core body micro fritz|cinnamon','semperfli gel core body micro fritz|olive dun'];
const migrated=normalizeOwnedKeys(owned);
assert.equal(migrated.length,owned.length);
assert.deepEqual(normalizeOwnedKeys(migrated),migrated);
const catalog=new Set(all.map(materialKey));
if(backup)for(const k of migrated) assert(catalog.has(k),'Missing owned material '+k);
assert.deepEqual(materialReadiness({materials:[m('Mirage tinsel','Medium opal')]},new Set(normalizeOwnedKeys(['mirage tinsel|opal · medium']))),{total:1,covered:1});
const slotted=new Set(all.filter(m=>materialKey(m).startsWith("slotted tungsten beads|")).map(materialKey));
if(backup)console.log({slottedVariants:slotted.size,patterns:patterns.length,rawVariants:new Set(all.map(raw)).size,canonicalVariants:catalog.size,migratedOwned:migrated.length});
const {parseStock,mergeStock,stockKey,validStock}=require('../app/inventory-stock.ts');
assert.equal(key('Lead-Free Wire','0.015 in'),key('Lead Free Round Wire','.015'));
assert.equal(key('MFC Slotted Tungsten Beads','Copper · 3.3 mm'),key('Slotted Tungsten Beads','3.3mm, Copper'));
assert.notEqual(key('MFC Slotted Tungsten Beads','Gold · 2.8 mm'),key('Non-slotted tungsten beads','Gold · 2.8 mm'));
assert.equal(key('Cyclops Brass Beads','Brass · 2.3 mm'),key('Hareline Cyclops Brass Beads','Gold · 3/32 in'));
assert.equal(key('Plummeting Tungsten Beads','Gold · 2.8mm'),key('Non-Slotted Tungsten Beads','Gold · 2.8mm'));
const sampleStock=parseStock('MFC Slotted Tungsten Beads | Hot Pink · 4.3 mm | MFC |\nNon-Slotted Tungsten Beads | Gold · 2 mm | | 100 count (5/64 in)');
assert(validStock(sampleStock));
assert.equal(sampleStock.length,2);
assert.equal(mergeStock(sampleStock,sampleStock).length,2);
assert.equal(stockKey(sampleStock[0]),key('Slotted Tungsten Beads','Hot Pink · 4.3 mm'));
assert.throws(()=>parseStock('Just a material name'));
const pheasantNatural=key('Pheasant tail','Natural');
assert.equal(key('Ringneck Pheasant Tail',''),pheasantNatural);
assert.equal(key('Natural Pheasant Tail Fibers','Four strands'),pheasantNatural);
assert.equal(key('Pheasant tail barbs','4–8 barbs (4 for #14)'),pheasantNatural);
assert.equal(key('Pheasant tail fibers','Use the remaining abdomen fibers as a shellback over the thorax.'),pheasantNatural);
assert.equal(key("Nature's Spirit Ringneck Pheasant Center Tails",'Muskrat Gray'),
  key('Ringneck pheasant tail','Muskrat gray; alternate black'));
assert.equal(key('2-3 black natural pheasant tail barbs',''),key('Pheasant Tail','Dyed black'));
for (const different of [m('Pheasant tail','Black'),m('Pheasant rump','Natural'),
  m('Pheasant Side Tails',''),m('Semperfli Picric Acid Dyed Pheasant Tail','Not specified')]) {
  assert.notEqual(materialKey(different),pheasantNatural);
}
assert.deepEqual(materialReadiness({materials:[m('Pheasant tail barbs','4–8 barbs'),m('Pheasant tail','Black')]},
  new Set(normalizeOwnedKeys(['pheasant tail fibres|']))),{total:2,covered:1});
console.log('Inventory stock and lead-free wire tests passed');

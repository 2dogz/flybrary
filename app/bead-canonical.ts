// Inventory identities are tying specs, not retail SKUs. Keep the source
// manufacturer/product wording in each recipe, and keep special shapes separate.
export const SLOTTED_BEADS = "Slotted Tungsten Beads";
export const ROUND_TUNGSTEN_BEADS = "Non-Slotted Tungsten Beads";
export const CYCLOPS_BEADS = "Cyclops Brass Beads";
const catalogNames = /^(?:(?:feather craft|firehole stones(?: (?:matte|plated|speckled))?|fulling mill|hanak(?: (?:round|metallic)\+)?|hareline(?: mottled tactical)?|mottled tactical|tff|tactical fly fisher|mfc|montana fly company) )?slotted tungsten(?: beads?)?$/i;
const title = (s:string) => s.toLowerCase().replace(/\b[a-z]/g,c=>c.toUpperCase()).replace(/'S\b/g,"'s");
const diameterPattern = /^(\d+(?:\.\d+)?)\s*mm$/i;
const sizesByBrand: Record<string,Record<string,string>> = {
  hareline:{"1/16":"1.5","5/64":"2","3/32":"2.3","7/64":"2.8","1/8":"3.3","5/32":"3.8","3/16":"4.6","7/32":"5.5"},
  "fulling mill":{"1/16":"1.5","5/64":"2","3/32":"2.4","7/64":"2.8","1/8":"3.2","5/32":"3.8","3/16":"4.6"}
};
const shade = (color: string) => {
  const c=color.trim().toLowerCase().replace(/\s+/g," ");
  // These phrases describe the same finish order. Standard bright silver,
  // sterling silver and silver nickel are one useful tying color; unlike a
  // retail SKU, the exact plating remains recorded in the source recipe.
  if(/^(?:silver|silver nickel|sterling silver|nickel)$/.test(c))return "Silver";
  if(/^(?:matte black|black matte)$/.test(c))return "Matte Black";
  if(/^blk nickel$/.test(c))return "Black Nickel";
  return title(c);
};
export function normalizeSlottedBead(name: string, variant: string): {item:string;variant:string}|undefined {
  if(!catalogNames.test(name))return;
  const n=name.toLowerCase();
  let v=variant.trim()
    // Source-specific size and alternate recommendations remain on the recipe.
    .replace(/;\s*use [\d.]+\s*(?:or|mm).*$/i,"")
    .replace(/,?\s*(?:third-party dressing)$/i,"")
    .replace(/\s+on #\d+$/i,"")
    .replace(/\s*[,;]\s*(?:sized to hook|matched to hook|size to suit)$/i,"")
    .replace(/\s*·\s*(?:matched to hook|sized to hook|size to suit)$/i,"")
    .replace(/(\d+(?:\.\d+)?)\s*mm\s*\(\s*\d+\/\d+\s*(?:"|in(?:ch)?)\s*\)/gi,"$1 mm")
    .replace(/\d+\/\d+\s*(?:"|in(?:ch)?)\s*\(\s*(\d+(?:\.\d+)?)\s*mm\s*\)/gi,"$1 mm");
  let prefix="";
  if(/\bmottled tactical\b/.test(n))prefix="Mottled";
  else if(/\bspeckled\b/.test(n))prefix="Speckled";
  else if(/\bmatte\b/.test(n))prefix="Matte";
  else if(/metallic\+/.test(n))prefix="Metallic";
  // The classic/metallic labels are vendor packaging categories, but a
  // metallic color is different from a matte/plain color of the same hue.
  if(/^classic colors\s*[-·]\s*/i.test(v))v=v.replace(/^classic colors\s*[-·]\s*/i,"");
  if(/^metallic colors\s*[-·]\s*/i.test(v)){prefix="Metallic";v=v.replace(/^metallic colors\s*[-·]\s*/i,"");}
  const finish=(c:string)=>{
    const color=shade(c);
    return prefix&&!new RegExp("\\b"+prefix+"\\b","i").test(color)?prefix+" "+color:color;
  };
  if(!v||/^not specified$/i.test(v))return {item:SLOTTED_BEADS,variant:""};
  const metric="(\\d+(?:\\.\\d+)?)\\s*mm";
  const imperial="(\\d+\\/\\d+)\\s*(?:in(?:ch(?:es)?)?\\.?|\")";
  // Match one exact diameter only. Do not round 2.4, 2.5, 2.8, 3.0,
  // 3.2 or 3.3 into the same bin, and don't treat ranges as an exact size.
  const sizeRe=new RegExp("^(?:"+metric+"|"+imperial+")$","i");
  const size=(s:string)=>{
    const match=s.trim().match(sizeRe);
    if(!match)return "";
    if(match[1])return Number(match[1])+" mm";
    const brand=n.startsWith("hareline")?"hareline":n.startsWith("fulling mill")?"fulling mill":"";
    const mm=sizesByBrand[brand]?.[match[2]];
    return mm?mm+" mm":match[2]+" in";
  };
  const colorRe=/^[a-z][a-z' -]*$/i;
  const plainColor=(s:string)=>colorRe.test(s)&&!/(?:\bor\b|\band\b|\bsize\b|\bunspecified\b|\bchoice\b|\bmatch\b)/i.test(s);
  if(size(v))return {item:SLOTTED_BEADS,variant:"Color unspecified · "+size(v)};
  // Accept a pre-normalized unknown color as well, for idempotent ownership migration.
  const sep=v.split(/\s+[-·]\s+|[;,]\s*/);
  const pairs:string[][]=sep.length===2?[sep]:[];
  const words=v.split(" ");
  for(let i=1;i<words.length;i++)pairs.push([words.slice(0,i).join(" "),words.slice(i).join(" ")]);
  for(const [a,b] of pairs){
    if(size(a)&&(plainColor(b)||/^color unspecified$/i.test(b)))return {item:SLOTTED_BEADS,variant:finish(b)+" · "+size(a)};
    if(size(b)&&(plainColor(a)||/^color unspecified$/i.test(a)))return {item:SLOTTED_BEADS,variant:finish(a)+" · "+size(b)};
  }
  if(plainColor(v))return {item:SLOTTED_BEADS,variant:finish(v)+" · Size unspecified"};
  const unknown=v.match(/^(.+)\s*·\s*size unspecified$/i);
  if(unknown&&plainColor(unknown[1]))return {item:SLOTTED_BEADS,variant:finish(unknown[1])+" · Size unspecified"};
  // Alternatives/ranges or recipe-specific sizing are retained instead of
  // granting ownership of a specific diameter or shade.
  return {item:SLOTTED_BEADS,variant:v};
}
export function normalizeRoundBead(name:string, variant:string):{item:string;variant:string}|undefined {
  const lower=name.toLowerCase();
  if(/^(?:(?:hareline )?(?:countersunk|plummeting)|non[ -]slotted) tungsten beads?$/.test(lower)){
    const product=/^(?:hareline |plummeting)/.test(lower)?"Hareline Slotted Tungsten Beads":"Slotted Tungsten Beads";
    const result=normalizeSlottedBead(product,variant);
    if(result)return {...result,item:ROUND_TUNGSTEN_BEADS};
  }
  if(/^(?:hareline )?cyclops(?: brass)?(?: bead eyes| beads?| bead heads?)$/.test(lower)){
    // The polished brass finish is sold as gold; keep the original product and finish in the source.
    const value=variant.replace(/^brass\b/i,"Gold").replace(/\bbrass$/i,"Gold");
    const result=normalizeSlottedBead("Hareline Slotted Tungsten Beads",value);
    if(result)return {...result,item:CYCLOPS_BEADS};
  }
}
export function slottedBeadSection(variant: string): string {
  const last=variant.split(" · ").at(-1)||"";
  if(diameterPattern.test(last)||/^\d+\/\d+ in$/i.test(last))return last;
  if(/size unspecified$/i.test(last)||!variant)return "Size unspecified";
  return "Recipe-specific sizes / colors";
}
export function compareBeadSections(a:string,b:string) {
  const value=(s:string)=>{
    const m=s.match(diameterPattern);if(m)return Number(m[1]);
    const inch=s.match(/^(\d+)\/(\d+) in$/i);if(inch)return Number(inch[1])/Number(inch[2])*25.4;
    return s==="Size unspecified"?1001:1000;
  };
  return value(a)-value(b)||a.localeCompare(b);
}
export function slottedBeadLabel(variant:string,section:string) {
  return variant.endsWith(" · "+section)?variant.slice(0,-section.length-3):variant||"Color unspecified";
}

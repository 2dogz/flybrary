import type { Material } from "./patterns";
import {normalizeRoundBead,normalizeSlottedBead} from "./bead-canonical";

// Stock identity is independent of a material's role in a recipe. Keep recipe
// text untouched; normalize only the inventory, ownership and shopping keys.
const clean = (s: string) => s.normalize("NFKC").replace(/[‘’]/g, "'")
  .replace(/[–—−]/g, "-").replace(/\s+/g, " ").trim();
const identity = (s: string) => clean(s).toLowerCase().replace(/\s*·\s*/g, " · ");
const title = (s: string) => s.replace(/\b[a-z]/g, c => c.toUpperCase()).replace(/\b(?:Uv|Cdc|Bwo|Pmd|Ptw|Fl)\b/g,c=>c.toUpperCase());
const aliasGroups: Record<string, string[]> = {
  "Mirage Tinsel": ["mirage tinsel", "utc mirage tinsel", "wapsi mirage tinsel"],
  "Sulky Metallic Tinsel": ["sulky metallic tinsel", "sulky sliver metallic tinsel", "sulky sliver tinsel"],
  "Glo-Brite Floss": ["glo brite floss", "glo-brite floss", "globrite floss", "glo-brite floss for hot-spots and tags"],
  "Hareline Ice Dub": ["ice dub", "ice dubbing", "hareline ice dub", "hareline ice dubbing"],
  "Senyo's Laser Dub": ["senyo's laser dub", "laser dub"],
  "UTC Ultra Wire": ["utc ultra wire", "ultra wire"],
  "Semperfli Tying Wire": ["semperfli tying wire", "semperfli wire"],
  "CDC Feathers": ["cdc", "cdc feather", "cdc feathers"],
  "CDC Puffs": ["cdc puff", "cdc puffs"],
  "Coq de Leon": ["coq de leon", "coq de león"],
  "Spanish Coq de Leon": ["spanish coq de leon", "spanish coq de león"],
  "Turkey Biots": ["turkey biot", "turkey biots", "turkey biot quills"],
  "Brass Cone Heads": ["brass cone", "brass cones", "brass conehead", "brass coneheads", "brass cone heads"],
  "Tungsten Cone Heads": ["tungsten cone", "tungsten cones", "tungsten conehead", "tungsten coneheads", "tungsten cone heads"],
  "Tactical Tungsten Drop Beads": ["fulling mill tactical tungsten drop bead", "fulling mill tungsten drop bead", "tactical tungsten drop bead", "fulling mill tactical tungsten drop beads", "fulling mill tungsten drop beads", "tactical tungsten drop beads"],
  "Slotted Tungsten Beads": ["slotted tungsten", "slotted tungsten bead", "slotted tungsten beads"],
  "Wapsi Super Fine Dry Fly Dubbing": ["super fine dubbing", "superfine dubbing", "super fine dry fly dubbing", "wapsi super fine dry fly dubbing"],
  "Dave Whitlock SLF Dubbing": ["dave whitlock slf dubbing", "whitlock slf dubbing"],
  "Pine Squirrel Strips": ["pine squirrel strip", "pine squirrel strips", "pine squirrel zonker"],
  "Rabbit Zonker Strips": ["rabbit zonker strip", "rabbit zonker strips"],
  "Super Glue": ["super glue", "superglue"],
  "Lead-Free Round Wire": ["lead free round wire", "lead-free round wire", "lead-free wire", "lead free wire"],
  "Lead Wire": ["lead wire", "lead wire spool"],
  "Sybai UVR Thread": ["sybai uvr thread"],
  "UV Craft Resin": ["uv craft resin", "uvcraft resin"],
  "Hends Perdigon Body": ["hends perdigon body", "hends perdigon body material fine", "hends perdigon body material fine (1-69\")"],
};
const aliases = new Map(Object.entries(aliasGroups).flatMap(([name, names]) => names.map(n => [n, name] as const)));

// Only exact product/model identifiers are collapsed. Never collapse alternatives,
// unspecified models, other brands or a generic hook to a particular numbered hook.
function hookName(name: string): string | undefined {
  if (/\bor\b|\/|\+|\balternat/i.test(name)) return;
  const fm = name.match(/^(?:fulling mill\s+(?:fm[- ]*)?|fm[- ]*)(\d{4,5})(?:\s+.*)?$/i);
  if (fm) {
    const models: Record<string,string>={"5045":"Jig Force","5125":"Jig Force Short","5130":"Jig Force Long","5140":"Jig Force Straight Point","5027":"Grab Gape Heavy","5050":"Ultimate Dry","5150":"Tactical Shorty","5115":"Heavy Grub","35005":"Heavyweight Champ","35045":"Jig Hook","35050":"Ultimate Dry Fly","35105":"Competition Heavyweight","36040":"Streamer Stripper"};
    return "Fulling Mill " + fm[1] + (models[fm[1]]?" "+models[fm[1]]:"");
  }
  const hanak = name.match(/^hanak\s+h\s*(\d+)\s*bl\b(?:\s+.*)?$/i);
  if (hanak) return "Hanak H " + hanak[1] + " BL";
  const tmc = name.match(/^(?:tiemco\s+(?:tmc\s*)?|tmc\s*)(\d{3,4})(\s*(?:sp-bl|blj|bl|h|r|s|b))?(?:\s+.*)?$/i);
  if (tmc) return "Tiemco " + tmc[1] + (tmc[2] || "").trim().toUpperCase();
  return;
}
const threadFamilies: [RegExp, string][] = [
  [/^(?:(\d+\/0)\s+)?uni(?:[ -](?:thread(?:\s+waxed(?:\s+midge)?)?|waxed(?:\s+midge)?\s+thread))?(?:\s+(\d+\/0))?$/i,"UNI-Thread"],
  [/^veevus(?:\s+thread)?(?:\s+(\d+\/0))?$/i,"Veevus Thread"],
  [/^semperfli classic waxed(?: thread)?(?:\s+(\d+\/0))?$/i,"Semperfli Classic Waxed Thread"],
  [/^utc\s+(?:ultra\s*thread\s*)?(?:(\d+)\s*(?:d|denier)(?:\s+thread)?)?$/i,"UTC Ultra Thread"],
  [/^danville flat waxed nylon thread(?:\s+(\d+)\s*(?:d|denier))?$/i,"Danville Flat Waxed Nylon Thread"],
  [/^semperfli nano silk(?: ultra fine)?(?:\s+(\d+)\s*(?:d|denier))?(?:\s+(\d+\/0))?$/i,"Semperfli Nano Silk"],
];
function normalizeVariant(raw: string): string {
  return clean(raw).replace(/;\s*(?:alternat(?:e|es|ive|ives|ively)|equivalent)\b.*$/i, "")
    .replace(/\bfl(?:uo)?\.?\s+(?=[a-z])/gi, "Fluorescent ")
    .replace(/\bgrey\b/gi, "Gray").replace(/\brootbeer\b/gi,"Root Beer")
    .replace(/\bchartruese\b/gi,"Chartreuse")
    .replace(/\s*·\s*/g, " · ").replace(/\s*,\s*/g, ", ").trim();
}
const colored = (s: string) => /^[a-z][a-z0-9' /-]*(?:\s+#\d+)?$/i.test(s)
  && !/\b(?:or|and|over|under|mix|blend|match|front|rear|top|bottom|size|sized|wraps?|turns?|alternate|not specified|to suit|choice|per|use)\b/i.test(s);
const num = (s: string) => String(Number(s));
function dimension(s: string, kind: "thread"|"wire"|"other"): string | undefined {
  const t = s.trim().toLowerCase();
  let m: RegExpMatchArray|null;
  if ((m = t.match(/^(\d+\/0)$/)) && kind === "thread") return m[1];
  if ((m = t.match(/^(\d+)\s*(?:denier|d)$/)) && kind === "thread") return m[1]+"D";
  if ((m = t.match(/^(\d*\.?\d+)\s*mm$/))) return num(m[1])+" mm";
  if ((m = t.match(/^(\d*\.?\d+)$/)) && kind === "wire") return num(m[1])+" mm";
  if ((m = t.match(/^(\d*\.?\d+|\d+\/\d+)\s*(?:in(?:ch(?:es)?)?\.?|")$/))) return (m[1].includes("/")?m[1]:num(m[1]))+' in';
  if ((m = t.match(/^(xs|extra small|x-small|small|medium|large|xl|extra large|x-large|brassie)(?: size)?$/))) return title(m[1].replace(/^(xs|x-small)$/,"extra small").replace(/^(xl|x-large)$/,"extra large"));
  return;
}
function simplePair(variant: string, kind: "thread"|"wire"|"other"): string {
  // Paired metric/imperial specifications describe one dimension; prefer metric.
  const v = variant.replace(/(\d*\.?\d+)\s*mm\s*\(\s*\d+\/\d+"\s*\)/gi,"$1 mm")
    .replace(/\d+\/\d+"\s*\(\s*(\d*\.?\d+)\s*mm\s*\)/gi,"$1 mm");
  const single = dimension(v,kind);
  if(single) return single;
  const candidates: string[][] = [];
  const separated=v.split(/\s+[-·]\s+|,\s*/);
  if(separated.length===2) candidates.push(separated);
  const words = v.split(" ");
  for(let i=1;i<words.length;i++) candidates.push([words.slice(0,i).join(" "),words.slice(i).join(" ")]);
  candidates.sort((a,b)=>{
    const score=(pair:string[])=>Math.max(...pair.map(part=>dimension(part,kind)?part.length:0));
    return score(b)-score(a);
  });
  for(const [a,b] of candidates) {
    const da=dimension(a,kind), db=dimension(b,kind);
    if(da&&!db&&colored(b)) return title(b.toLowerCase())+" · "+da;
    if(db&&!da&&colored(a)) return title(a.toLowerCase())+" · "+db;
  }
  return v;
}
function hookVariant(v: string): string {
  // Size descriptions or retail pack counts do not change an exact model's size.
  const plain = v.match(/^(?:#|size\s*)?(\d+(?:\/0)?)(?:\s*-\s*#?(\d+))?$/i);
  if(plain) return "#"+plain[1]+(plain[2]?"–"+plain[2]:"");
  const pack = v.match(/^(?:#?(\d+(?:\/0)?)\s*-\s*\d+\s*pack|\d+\s*pack\s*-\s*#?(\d+(?:\/0)?))$/i);
  if(pack) return "#"+(pack[1]||pack[2]);
  const desc=v.match(/^(?:heavy wire scud hook|bent shank nymph hook|long shank streamer hook|salt water hook)\s*[-·]\s*#?(\d+(?:\/0)?)$/i);
  if(desc) return "#"+desc[1];
  return v;
}

function pheasantTail(material: Material, name: string, variant: string): Material | undefined {
  const count = /^(?:(?:\d+(?:\s*-\s*\d+)?|one|two|three|four|five|six|several)\s+(?:pairs?(?:\s+of)?\s+)?)/i;
  const rawName = name.replace(count, "");
  const picric = /^(?:semperfli\s+)?picric acid dyed pheasant tails?(?:\s+(?:fibers|fibres|barbs|feathers?))?$/i;
  const standard = /^(?:nature's spirit\s+)?(?:(natural|black|olive|brown|yellow|red|green)\s+)?(?:(?:ring[- ]?neck|rooster)\s+)?pheasant\s+(?:center\s+)?tails?(?:\s+(?:fibers|fibres|barbs|feathers?|tips?|strands?))?$/i;
  const plain = rawName.match(standard) ??
    rawName.replace(/\bblack natural\b/i, "black").match(standard);
  if (!plain && !picric.test(rawName)) return;

  const quantityOrHandling = /^(?:(?:\d+(?:\s*-\s*\d+)?|one|two|three|four|five|six|several)\s+(?:pairs?|fibers|fibres|barbs|strands?)\b|reuse\s+(?:the\s+)?fibers\b|use\s+the\s+remaining\s+abdomen\s+fibers\b)/i;
  const shade = variant.replace(/^dyed\s+/i, "")
    .replace(/;\s*alternate\b.*$/i, "")
    .split(/\s*[,;]\s*(?=(?:\d|one\b|two\b|three\b|four\b|double knotted\b))/i)[0].trim();
  const unspecified = !shade || /^(?:natural|not specified)$/i.test(shade) || quantityOrHandling.test(shade);
  const color = unspecified ? plain?.[1] : shade;
  return {
    ...material,
    item: "Pheasant Tail Fibers",
    variant: picric.test(rawName)
      ? ["Picric Acid Dyed", color && title(color.toLowerCase())].filter(Boolean).join(" · ")
      : title((color || "natural").toLowerCase()),
  };
}

export function canonicalMaterial(material: Material): Material {
  const rawName=clean(material.item); const lower=identity(rawName);
  // Singular/plural of identical named product lines, without losing brand.
  let item=aliases.get(lower)||hookName(rawName)||rawName
    .replace(/\bslotted tungsten beads?$/i,"Slotted Tungsten Beads")
    .replace(/\b(tungsten|glass|brass) beads?$/i,(_,metal)=>title(metal.toLowerCase())+" Beads")
    .replace(/\b(peacock eye sticks?|pine squirrel strips?|round rubber legs?)$/i, phrase=>title(phrase.toLowerCase().replace(/s$/,"")+"s"))
    .replace(/\b(cdc) feathers?$/i,"CDC Feathers")
    .replace(/\beuro nymph flash dubbing$/i,"Euro Nymph Flash Dub");
  let variant=normalizeVariant(material.variant);
  const tail=pheasantTail(material,rawName,variant);
  if(tail)return tail;
  const slotted=normalizeSlottedBead(rawName,variant)||normalizeRoundBead(rawName,variant);
  if(slotted)return {...material,...slotted};
  for(const [re,family] of threadFamilies) {
    const match=rawName.match(re);
    if(!match)continue;
    // UTC's name alone isn't a specific thread product.
    if(lower==="utc"||lower==="uni"||lower==="veevus")continue;
    item=family;
    let size="";
    if(family==="Semperfli Nano Silk") {
      const denier=match[1], aught=match[2];
      // The manufacturer's 30D/18-0 and 50D/12-0 labels are the same size.
      size=aught||({30:"18/0",50:"12/0"} as Record<string,string>)[denier]||(denier?denier+"D":"");
      if(denier&&aught&&!((denier==="30"&&aught==="18/0")||(denier==="50"&&aught==="12/0")))size=denier+"D · "+aught;
    } else if(family==="UTC Ultra Thread"||family==="Danville Flat Waxed Nylon Thread")size=match[1]?match[1]+"D":"";
    else size=match[1]||match[2]||"";
    if(size){
      if(!variant)variant=size;
      else if(!variant.toLowerCase().includes(size.toLowerCase()))variant=variant+" · "+size;
    }
    variant=simplePair(variant,"thread");
    break;
  }
  if(item==="Tactical Tungsten Drop Beads"){
    variant=variant.replace(/^metallic\s*[-·]\s*metallic pink\s*[-·]\s*·?\s*/i,"Metallic Pink · ").replace(/^size\/color to suit$/i,"").replace(/;\s*size to suit$/i,"");
    variant=simplePair(variant,"other");
  } else if(item==="Mirage Tinsel"){
    if(!variant||/^opal$/i.test(variant))variant=variant?"Opal · Size unspecified":"";
    else if(/^size unspecified$/i.test(variant))variant="Opal · Size unspecified";
    else {
      const size=dimension(variant,"other");
      if(size)variant="Opal · "+size;
      else variant=simplePair(variant,"other");
    }
  } else if(item==="Sulky Metallic Tinsel"&&/^(?:opalescent(?:\s*\(?8040\)?)?|opalescent pearl(?: 8040)?|pearl 8040|8040)$/i.test(variant)) {
    variant="Opalescent Pearl 8040";
  } else if(item==="Glo-Brite Floss"){
    // The numbered shade is authoritative. Only aliases with an explicit code
    // or the exact documented shade name are interchangeable.
    const shades: Record<string,string>={"2":"Fluorescent Hot Pink","5":"Fluorescent Fire Orange","7":"Fluorescent Orange","11":"Fluorescent Yellow Chartreuse","15":"Fluorescent Purple","16":"White"};
    const code=variant.match(/(?:#|no\.\s*)(\d+)\b|(?:\s-\s)(\d+)$/i);
    let n=code?.[1]||code?.[2];
    if(!n&&/^(?:fluorescent )?hot pink$/i.test(variant)) n="2";
    if(n&&shades[n])variant="#"+n+" "+shades[n];
  } else if(hookName(rawName)||/\b(?:hook|hooks)\b/i.test(item)||/^(?:daiichi|tiemco|hanak|gamakatsu|ahrex|dohiku|mfc)\s+(?:[a-z ]*\d)/i.test(item)){
    if(/^Fulling Mill (?:5045|5125|5027)\b/.test(item)){
      const match=variant.match(/^black nickel(?:\s+barbless|\s*[-·]\s*barbless)?(?:,?\s+(?:size\s+)?|\s*[-·]\s*)(#?\d+(?:\s*-\s*#?\d+)?)$/i);
      if(match)variant=match[1];
    }
    variant=hookVariant(variant);
  } else if(/^(?:classic|metallic) colors\s*[-·]\s*/i.test(variant)&&/beads?$/i.test(item)){
    const [line,...parts]=variant.split(/\s+[-·]\s+/);
    variant=title(line.toLowerCase())+" · "+simplePair(parts.join(" · "),"other");
  } else if(/(?:tinsel|\bwire\b|beads?\b|cone heads?|chenille|sexi[- ]floss)/i.test(item)) {
    variant=simplePair(variant,item==="Semperfli Tying Wire"?"wire":"other");
  }
  if(/^(?:Lead Wire|Lead-Free Round Wire)$/.test(item)&&/^\d*\.\d+$/.test(variant))variant=num(variant)+" in";
  return {...material,item,variant};
}
export const materialItemKey = (item: string) => identity(item);
export function canonicalMaterialKey(m: Material): string {
  const c=canonicalMaterial(m);
  return identity(c.item)+"|"+identity(c.variant);
}
export function normalizeOwnedKeys(keys: string[]): string[] {
  return [...new Set(keys.map(key=>{
    const split=key.indexOf("|");
    if(split<0)return key;
    return canonicalMaterialKey({role:"",item:key.slice(0,split),variant:key.slice(split+1)});
  }))];
}

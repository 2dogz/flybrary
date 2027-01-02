import type {Material} from "./patterns";
export const materialTypes=["Hooks","Beads & weights","Thread & floss","Dubbing","Feathers","Hair & fur","Tinsel & flash","Chenille & body materials","Wire & articulation","Legs & synthetics","Eyes","Utilities","Other materials"] as const;
export type MaterialType=typeof materialTypes[number];
export function materialType(m:Material):MaterialType{
 const item=m.item.toLowerCase(),role=m.role.toLowerCase();
 const has=(re:RegExp)=>re.test(item);
 // Product-family exceptions before generic role words.
 if(has(/\b(?:slotted tungsten|tungsten|glass|brass) beads?\b|\b(?:brass|tungsten) cone heads?\b/))return "Beads & weights";
 if(has(/peacock eye sticks|peacock sword|peacock sticks|hen cape|\bemu\b/))return "Feathers";
 if(has(/adhesive eyes|stick.on eyes|eye sticks(?!.*peacock)|holographic dome/))return "Eyes";
 if(has(/\bthin skin\b|anti.static bag|swiss straw|midge stretch rib|eggstasy|squishenille|perdigones pearl body/))return "Chenille & body materials";
 if(has(/z.ment|fly tyer.s cement/))return "Utilities";
 if(has(/diamond braid|mirage lateral scale|lateral scale|shimmerbou|glamour madeira/))return "Tinsel & flash";
 if(has(/\btippet\b|leader material|amnesia line/))return "Wire & articulation";
 if(has(/superhair|fluoro fibre|fluoro fiber|mcflylon|mcflyfoam|life.flex|spandex|web wing|stonefly wing|fibbetts|para post|para.post|ep trigger|pillow stuffing|uni flexx|plastic bag|chamois strip/))return "Legs & synthetics";
 if(has(/ultrathread|pure silk/)||/^(?:tying )?thread\b/.test(role))return "Thread & floss";
 if(has(/dubbin\b/))return "Dubbing";

 if(has(/resin|cement|super.?glue|adhesive|varnish|solarez|raidzap|tear mender|uv cure|uv finish|uv clear fly finish|marker|sharpie|loon.*(?:finish|glue)|brush.on|head finish|dubbing wax|powder|floatant|tool|scissors|bobbin|bodkin|finisher|comb\/brush|dubbing spinner/ )||/adhesive|finish|marker|tool/.test(role)&&!has(/tinsel|feather|flash|thread|hair|dubbing/))return "Utilities";
 if(has(/\bhooks?\b|daiichi|dai.riki|tiemco|\btmc\b|gamakatsu|hanak|ahrex|partridge.*(?:predator|hook)|fulling mill\s*(?:[0-9]|jig force)|\bmfc\s*7[02]\d{2}|\bkona\s*bc1\b|\bumpqua\s*u\d/)||/^(?:front |rear )?hooks?\b/.test(role))return "Hooks";
 if(has(/\beyes?\b|ballzeyes|dumbbell|fish skull living|jurassic eyes/)||/\beyes?\b/.test(role))return "Eyes";
 if(has(/\bbeads?\b|coneheads?|\bcones?\b|tungsten|weighting wire|lead.free (?:round )?wire|lead wire|\blead shot\b|popper heads|fish skull(?:\s+head)?/)||/^(?:weight|beads?|cone|spacer)(?:\b|\/)/.test(role))return "Beads & weights";
 if(has(/body quill|perdigon body quill|stretch floss|\bchenille\b|\bfritz\b|\bestaz\b|micro tubing|scud back/))return "Chenille & body materials";
 if(has(/shimmer fringe|ripple ice fiber|\bflashabou\b|\btinsel\b|krystal flash/))return "Tinsel & flash";
 if(has(/\bthread\b|\bfloss\b|glo brite|nano silk|\bgsp\b|monocord|veevus\s*\d+\/\d+|uni\s*\d+\/\d+|danville|silk thread|tying silk/)||/\bthread\b/.test(role))return "Thread & floss";
 if(has(/\bdub(?:bing)?\b|laser dub|simi seal|bruiser blend|hare'?s ear dubbing|slf|superfine|ice dub(?! shimmer)|dubbing blends?/)||/\bdubbing\b/.test(role))return "Dubbing";
 if(has(/marabou|buggerbou|hackle|schlappen|saddle|\bcdc\b|coq de le[oó]n|mallard|pheasant|peacock herl|\bherl\b|feather|flank|goose|\bbiot|\bquill\b|bird fur|chickabou|partridge|hen neck|rooster/)||/hackle|feather|flank/.test(role))return "Feathers";
 if(has(/\bhair\b|bucktail|calf tail|rabbit|squirrel|possum|fox|\bfur\b|sculpin wool|ram.?s wool|deer|elk|ungulate|moose|wool|\bskin\b/))return "Hair & fur";
 if(has(/tinsel|flashabou|\bflash\b|metallic|holographic|perdigon body|shimmer fringe|ghost flash|krystal|holosheen|mirror flash|ripple ice fiber/)||/\bflash\b/.test(role))return "Tinsel & flash";
 if(has(/\bwire\b|surflon|beadalon|spider ?wire|trailer wire|micro ultra|articulation|monofilament|\bmono\b|\bcable\b|braid.*(connection|line)/)||/connection|articulation|rib.*wire/.test(role))return "Wire & articulation";
 if(has(/chenille|\bestaz\b|fritz|\bbody quill\b|micro tubing|d.rib|\bribbing\b|stretch floss|sparkle braid|\bbraid\b|scud back|perdigon.*material|body material|\bmylar\b|\btubing\b|\bvinyl\b/))return "Chenille & body materials";
 if(has(/legs|sexi.floss|silicone|rubber|\bfoam\b|yarn|polar fibre|polar fiber|predator wrap|synthetic|polypropylene|antron|\bz.lon\b|\bep fiber/))return "Legs & synthetics";
 return "Other materials";
}

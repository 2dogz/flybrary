import type {Material, Pattern} from "./patterns";
import {materialReadiness, type MaterialCoverage} from "./material-requirements";

export type ColorRecipe = {
 id:string;
 label:string;
 colors:string[];
 source:string;
 kind:"tutorial"|"guide"|"documented"|"adapted"|"suggested";
 materials:Material[];
 note?:string;
};
export type ColorwayEntry={tutorialLabel:string;variants:ColorRecipe[]};
let catalog:Record<string,ColorwayEntry> = {};
export function setColorways(next:Record<string,ColorwayEntry>){catalog=next;}
export function colorRecipes(p:Pattern):ColorRecipe[]{
 const entry=p.custom?undefined:catalog[p.id];
 if(!entry)return [];
 return [{id:"tutorial",label:entry.tutorialLabel+" (tutorial)",colors:p.colors,source:p.source,kind:"tutorial",materials:p.materials},...entry.variants];
}
export function applyColor(p:Pattern,recipe?:ColorRecipe):Pattern{
 return recipe?{...p,materials:recipe.materials,colors:recipe.colors}:p;
}
export function bestRecipe(p:Pattern,owned:ReadonlySet<string>,extra?:MaterialCoverage){
 const options=colorRecipes(p).filter(v=>v.kind!=="suggested");
 let best={recipe:undefined as ColorRecipe|undefined,pattern:p,...materialReadiness(p,owned,extra)};
 for(const recipe of options){
  const pattern=applyColor(p,recipe),r=materialReadiness(pattern,owned,extra);
  const fraction=r.total?r.covered/r.total:0,oldFraction=best.total?best.covered/best.total:0;
  if(fraction>oldFraction||(fraction===oldFraction&&r.covered>best.covered))best={recipe,pattern,...r};
 }
 return best;
}
export function colorEvidence(v:ColorRecipe){
 return v.kind==="guide"?"Published tying-kit color guide":v.kind==="documented"?"Documented color details":v.kind==="adapted"?"Adapted from related tying guide":v.kind==="suggested"?"Suggested tying palette":"Original tutorial recipe";
}

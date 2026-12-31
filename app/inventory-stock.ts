import { canonicalMaterialKey } from "./material-canonical";
import type { Material } from "./patterns";

export type StockEntry = {item:string;variant:string;supplier:string;note:string};
export const stockMaterial=(entry:StockEntry):Material=>({role:"Material",item:entry.item,variant:entry.variant});
export const stockKey=(entry:StockEntry)=>canonicalMaterialKey(stockMaterial(entry));
export function validStock(value:unknown):value is StockEntry[]{
 return Array.isArray(value)&&value.length<=5000&&value.every(x=>x&&typeof x==="object"&&["item","variant","supplier","note"].every(k=>typeof x[k]==="string"&&x[k].length<=1000)&&x.item.trim().length>0);
}
export function parseStock(text:string):StockEntry[]{
 const lines=text.split(/\r?\n/).map(l=>l.trim()).filter(Boolean);
 if(!lines.length)throw new Error("Enter at least one material.");
 if(lines.length>500)throw new Error("Add at most 500 materials at once.");
 return lines.map((line,i)=>{
  const fields=line.split("|").map(p=>p.trim());
  if(fields.length<2||fields.length>4||!fields[0]||fields.some(f=>f.length>1000))throw new Error("Line "+(i+1)+": enter material | variant | brand (optional) | notes (optional).");
  const [item,variant,supplier="",note=""]=fields;
  return {item,variant,supplier,note};
 });
}
export function mergeStock(existing:StockEntry[],added:StockEntry[]):StockEntry[]{
 const signature=(entry:StockEntry)=>stockKey(entry)+"|"+entry.supplier.trim().toLowerCase();
 const map=new Map(existing.map(s=>[signature(s),s]));
 for(const s of added){
  const key=signature(s), prior=map.get(key);
  map.set(key,{...s,note:s.note||prior?.note||""});
 }
 return [...map.values()];
}

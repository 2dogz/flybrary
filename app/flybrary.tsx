"use client";
import {useEffect,useMemo,useRef,useState} from "react";
import { BookOpen, Bookmark, Check, ChevronRight, CircleCheck, Cloud, Download, ExternalLink, Filter, Fish, Folder, Grid, Menu, Plus, Search, ShoppingBag, X, Pencil, Trash2, ListChecks, Package, Sparkles, AlertCircle, Home, ChevronDown, ImageIcon, Play, Feather, LogIn, LogOut } from "lucide-react";
import { materialKey, type Pattern, type Material } from "./patterns";
import { canonicalMaterial, materialItemKey, normalizeOwnedKeys } from "./material-canonical";
import { SLOTTED_BEADS, ROUND_TUNGSTEN_BEADS, CYCLOPS_BEADS, slottedBeadSection, compareBeadSections, slottedBeadLabel } from "./bead-canonical";
import {type StockEntry,stockMaterial,stockKey,validStock,parseStock} from "./inventory-stock";
import { patternMedia, patternPhotos, photoSearch, safeHttp, setPatternMedia, videoId, type PatternImage } from "./pattern-media";
import { expandHookSizes, getHookSpecs, getOwnedHooks, hookApprovalKey, hookChoices, hookFamily, isHookRequirement, matchesHookSpecs } from "./hooks";
import { hookSpecDetails, type HookSpecs } from "./hook-catalog";
import { materialReadiness, missingPrimaryKeys, requiredMaterialGroups } from "./material-requirements";
import { colorRecipes, applyColor, bestRecipe, colorEvidence, setColorways, type ColorRecipe } from "./streamer-colorways";
import type { CatalogStorage } from "./catalog";
import { TyingList, useTyingList } from "./tying-list";
import { publicCatalogStorage } from "./public-catalog";
import { materialType, materialTypes, type MaterialType } from "./material-types";
function HookSpecsDetails({ spec }: { spec: HookSpecs }) {
 return <details className="hook-specs">
  <summary>Hook specs</summary>
  <dl>{hookSpecDetails(spec).map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
  <a href={spec.source} target="_blank" rel="noreferrer">Source <ExternalLink size={12}/></a>
 </details>;
}
const needsRecipe=(p:Pattern)=>p.materials.length===0;
const flysAndGuidesTyer="Jeremy Hunt";
const guideGallery=(url:string)=>/^https:\/\/flysandguides\.com\/fly-tying\/how-to-steps-(?:dry-flies|nymph-patterns|streamers|warmwater-flies)\/$/.test(url);
const collectionLabel=(collection:string)=>collection==="Flys and Guides"?`${flysAndGuidesTyer} · ${collection}`:collection;
export type State={custom:Pattern[];favorites:string[];tied:string[];owned:string[];notes:Record<string,string>;hidden:string[];stock?:StockEntry[];hookApprovals?:Record<string,string>};
export const blank:State={custom:[],favorites:[],tied:[],owned:[],notes:{},hidden:[],stock:[]};
const cats=["All patterns","Perdigon","Nymph","Midge","Dry fly","Streamer","Attractor","Other"];
const plural=(c:string)=>({"Perdigon":"Perdigons","Nymph":"Nymphs","Midge":"Midges","Dry fly":"Dry flies","Streamer":"Streamers","Attractor":"Attractors"}[c]||c);
const collectionHubs:Record<string,{url:string;label:string}>={
 "Devin Olsen":{url:"https://tacticalflyfisher.com/blogs/news/updated-materials-links-for-fly-tying-tutorials",label:"Original tutorial index"},
 "George Daniel":{url:"https://www.fullingmill.com/signature-tyers/george-daniel",label:"Signature pattern catalog"},
 "Lance Egan":{url:"https://www.flyfishfood.com/blogs/euro-nymph-tutorials",label:"Euro nymph tutorial library"},
 "Charlie Craven":{url:"https://charliesflybox.com/blogs/fly-tying-videos",label:"Original video library"},
 "Kelly Galloup":{url:"https://www.youtube.com/channel/UCeiQJ7VQq8g54_ZS5lkbx1w",label:"Slide Inn video library"},
 "Luboš Roza":{url:"https://www.fullingmill.com/signature-tyers/lubo-roza-designer",label:"Signature pattern catalog"},
 "Josh Miller":{url:"https://www.fullingmill.com/signature-tyers/josh-miller",label:"Signature pattern catalog"},
 "Howard Croston":{url:"https://www.fullingmill.com/signature-tyers/howard-croston",label:"Signature pattern catalog"},
 "Pat Dorsey":{url:"https://www.patdorseyflyfishing.com/",label:"Pat Dorsey’s website"},
 "Cheech Clark":{url:"https://www.flyfishfood.com/blogs/euro-nymph-tutorials",label:"Fly Fish Food tutorials"},
 "Curtis Fry":{url:"https://www.flyfishfood.com/blogs/euro-nymph-tutorials",label:"Fly Fish Food tutorials"},
 "Davy Wotton":{url:"https://davyandtbird.wordpress.com/category/davys-fly-of-the-month/",label:"Fly of the month archive"}
};
const emptyForm={name:"",collection:"My patterns",category:"Nymph",summary:"",source:"",size:"",materials:"",steps:""};
const fmtMaterials=(p:Pattern)=>p.materials.map(m=>[m.role,m.item,m.variant].join(" | ")).join("\n");
const safeUrl=(s:string)=>{try{const u=new URL(s);return ["https:","http:"].includes(u.protocol)?u.href:""}catch{return ""}};
export function validState(v:unknown):v is State{
 if(!v||typeof v!=="object")return false;
 const s=v as State;
 return (s.hookApprovals===undefined||!!s.hookApprovals&&typeof s.hookApprovals==="object"&&!Array.isArray(s.hookApprovals)&&Object.values(s.hookApprovals).every(value=>typeof value==="string"))&&(s.stock===undefined||validStock(s.stock))&&[s.favorites,s.tied,s.owned,s.hidden].every(x=>Array.isArray(x)&&x.every(y=>typeof y==="string"))&&!!s.notes&&typeof s.notes==="object"&&!Array.isArray(s.notes)&&Object.values(s.notes).every(x=>typeof x==="string")&&Array.isArray(s.custom)&&s.custom.every(p=>p&&["id","name","collection","category","summary","source","size"].every(k=>typeof p[k as keyof Pattern]==="string")&&Array.isArray(p.materials)&&p.materials.every(m=>m&&typeof m.item==="string"&&typeof m.role==="string"&&typeof m.variant==="string")&&Array.isArray(p.steps)&&p.steps.every(x=>typeof x==="string")&&Array.isArray(p.colors));
}
function Swatches({p}:{p:Pattern}){return <div className="swatches" aria-label="Pattern palette">{p.colors.slice(0,3).map((c,i)=><span key={i} style={{backgroundColor:c}}/>)}</div>}
const attractorTilePhoto:PatternImage = {
 image:"https://tacticalflyfisher.com/cdn/shop/products/img_proxy_aacbd57f-11d5-4537-bd86-731ce7f164bc.jpg?v=1680668263&width=1646",
 label:"Attractor fly",
};
function PatternPhoto({p,detail=false,photo}:{p:Pattern;detail?:boolean;photo?:PatternImage}){
 const media=patternMedia(p); const [failed,setFailed]=useState(false);
 const image=photo?.image??media.image;
 const label=photo?photo.imageLabel:media.imageLabel;
 useEffect(()=>setFailed(false),[p.id,image]);
 const src=safeHttp(image);
 return <div className={`pattern-photo ${detail?"detail-photo":""} ${!src||failed?"no-photo":""}`}>
  {src&&!failed?<img src={src} alt={label==="Tutorial thumbnail"?`${p.name} tying tutorial thumbnail`:photo?.label?(detail?`${p.name} — ${photo.label}`:photo.label):`${p.name} fly pattern`} loading={detail?"eager":"lazy"} referrerPolicy="no-referrer" onError={()=>setFailed(true)}/>:<div className="photo-placeholder"><ImageIcon size={26} strokeWidth={1.5}/><span>Photo not verified</span></div>}
  {src&&!failed&&label==="Tutorial thumbnail"&&<span className="photo-type"><Play size={11}/> Tutorial thumbnail</span>}
 </div>
}
function PatternPhotoGallery({p,referencePhoto}:{p:Pattern;referencePhoto:boolean}){
 const media=patternMedia(p);
 const photos=patternPhotos(media);
 const [active,setActive]=useState(0);
 const photoKey=photos.map(photo=>photo.image).join("|");
 useEffect(()=>setActive(0),[p.id,photoKey]);
 const selected=photos[Math.min(active,photos.length-1)];
 const source=safeHttp(selected?.imageSource??media.imageSource);
 return <>
  <PatternPhoto p={p} detail photo={selected}/>
  {photos.length>1&&<div className="photo-gallery-options" aria-label={`${p.name} photos`}>{photos.map((photo,index)=><button key={photo.image} className={`photo-gallery-option ${index===active?"selected":""}`} type="button" aria-pressed={index===active} onClick={()=>setActive(index)}><img src={safeHttp(photo.image)} alt="" loading="lazy" referrerPolicy="no-referrer"/><span>{photo.label}</span></button>)}</div>}
  <div className="photo-attribution">{referencePhoto&&<span className="reference-photo-label">Reference photo · color may differ</span>}{source?<a href={source} target="_blank" rel="noreferrer">Photo source: {selected?.imageLabel??media.imageLabel} <ExternalLink size={12}/></a>:<a href={photoSearch(p)} target="_blank" rel="noreferrer">Search for pattern images <ExternalLink size={12}/></a>}</div>
 </>;
}
function VideoLink({p,detail=false}:{p:Pattern;detail?:boolean}){
 const videos=patternMedia(p).youtube||[];
 return <>{videos.map((url,i)=><a key={url} className={detail?"secondary youtube-link":"card-youtube"} href={safeHttp(url)} target="_blank" rel="noreferrer" title={`Watch ${p.name} on YouTube`} aria-label={`Watch ${p.name} on YouTube${i? " "+(i+1):""}`}><span className="youtube-icon" aria-hidden="true"><Play size={11} fill="currentColor" strokeWidth={0}/></span>{detail&&"YouTube tutorial"+(videos.length>1?" "+(i+1):"")}</a>)}</>
}
type AccountUser={displayName:string;email:string};
export type LibraryStorage={load:()=>Promise<unknown>; save:(serialized:string,replace:boolean)=>Promise<unknown>; addStock:(stock:StockEntry[])=>Promise<unknown>};
type AccountActions={signInPath:string;signOutPath:string;provider?:string;signIn?:()=>void;signOut?:()=>void};
type AppProps=AccountActions&{initialUser:AccountUser|null;storage?:LibraryStorage;catalogStorage?:CatalogStorage};
function AccountControl({user,signInPath,signOutPath,provider="ChatGPT",signIn,signOut,saving,unsaved}:AccountActions&{user:AccountUser|null;saving:boolean;unsaved:boolean}){
 const [open,setOpen]=useState(false);
 const menuRef=useRef<HTMLDivElement>(null);
 const triggerRef=useRef<HTMLButtonElement>(null);
 useEffect(()=>{
  if(!open)return;
  const closeOutside=(event:PointerEvent)=>{if(!menuRef.current?.contains(event.target as Node))setOpen(false)};
  const closeOnEscape=(event:KeyboardEvent)=>{if(event.key==="Escape"){setOpen(false);triggerRef.current?.focus()}};
  document.addEventListener("pointerdown",closeOutside);
  document.addEventListener("keydown",closeOnEscape);
  return()=>{document.removeEventListener("pointerdown",closeOutside);document.removeEventListener("keydown",closeOnEscape)};
 },[open]);
 const accountClick=(event:React.MouseEvent<HTMLAnchorElement>,action?:()=>void)=>{
  if(unsaved&&!window.confirm("Some library changes have not been saved. Export a backup before leaving if you want to keep them. Continue anyway?")){event.preventDefault();return;}
  if(action){event.preventDefault();action();}
 };
 if(!user)return <a className="secondary account-sign-in" href={signInPath} target="_top" aria-label={`Sign in with ${provider}`} onClick={event=>accountClick(event,signIn)}><LogIn size={17}/><span className="signin-full">Sign in with {provider}</span><span className="signin-short">Sign in</span></a>;
 const initials=user.displayName===user.email?user.email.slice(0,2).toUpperCase():user.displayName.trim().split(/\s+/).slice(0,2).map(part=>Array.from(part)[0]||"").join("").toUpperCase();
 return <div className="account-menu" ref={menuRef}>
  <button className="account-trigger" ref={triggerRef} onClick={()=>setOpen(!open)} aria-expanded={open} aria-controls="account-popover" aria-label={`Account: ${user.displayName}, signed in`}><span className="account-avatar" aria-hidden="true">{initials||"?"}</span><span className="account-text"><strong className="account-name">{user.displayName}</strong><small className="account-status"><span className="account-dot"/> Signed in</small></span><ChevronDown size={14} className="account-chevron"/></button>
  {open&&<div className="account-popover" id="account-popover"><div className="account-info"><strong>{user.displayName}</strong>{user.email!==user.displayName&&<span>{user.email}</span>}<small className="account-status"><span className="account-dot"/> Signed in with {provider}</small></div>{saving?<button className="account-logout" disabled><LogOut size={17}/> Finish saving before sign-out</button>:<a className="account-logout" href={signOutPath} target="_top" onClick={event=>accountClick(event,signOut)}><LogOut size={17}/> Sign out</a>}</div>}
 </div>;
}
function App({initialUser,storage,catalogStorage,...account}:AppProps){
 const sharedCatalog=catalogStorage??publicCatalogStorage;
 const [sessionUser,setSessionUser]=useState(initialUser);
 const [state,setState]=useState<State>(blank);
 const [sharedPatterns,setSharedPatterns]=useState<Pattern[]>([]);
 const [catalogLoading,setCatalogLoading]=useState(true);
 const [catalogError,setCatalogError]=useState(false);
 const [ready,setReady]=useState(false);
 const [sync,setSync]=useState<"loading"|"saved"|"saving"|"error"|"load-error"|"signed-out">(initialUser?"loading":"signed-out");
 const [collection,setCollection]=useState("All collections");
 const [view,setView]=useState<"home"|"recipes"|"favorites"|"tied"|"materials"|"todo">("home");
 const tyingList=useTyingList();
 const queuedPatterns=new Set(tyingList.tasks.map(task=>task.patternId));
 const addToTyingList=(id:string)=>tyingList.setTasks(tasks=>
  tasks.some(task=>task.patternId===id)?tasks:[...tasks,{patternId:id,done:false}]);
 const [expanded,setExpanded]=useState<string[]>([]);
 const [creatorOpen,setCreatorOpen]=useState(false);
 const [homeQuery,setHomeQuery]=useState("");
 const [needsOnly,setNeedsOnly]=useState(false);
 const [readyOnly,setReadyOnly]=useState(false);
 const [category,setCategory]=useState("All patterns");
 const [query,setQuery]=useState("");
 const [selected,setSelected]=useState<string|null>(null);
 const [selectedColor,setSelectedColor]=useState("tutorial");
 const [typeFilter,setTypeFilter]=useState<"All types"|MaterialType>("All types");
 const [openMaterialTypes,setOpenMaterialTypes]=useState<MaterialType[]>([]);
 const openRecipe=(id:string,color="tutorial")=>{setSelectedColor(color);setColorShoppingCopied(false);setSelected(id)};
 const [form,setForm]=useState<typeof emptyForm|null>(null);
 const [editing,setEditing]=useState<string|null>(null);
 const [nav,setNav]=useState(false);
 const [onlyMissing,setOnlyMissing]=useState(false);
 const [materialFilter,setMaterialFilter]=useState("");
 const [notice,setNotice]=useState("");
 const [stockForm,setStockForm]=useState<string|null>(null);
 const [stockError,setStockError]=useState("");
 const [stockSaving,setStockSaving]=useState(false);
 const queue=useRef(Promise.resolve());
 const lastSaved=useRef("");
 const saveSerial=useRef(0);
 const active=useRef(true);
 const importRef=useRef<HTMLInputElement>(null);
 const load=async()=>{
  setSync("loading");
  try{
   let stored:unknown;
   if(storage)stored=await storage.load();
   else{
    const r=await fetch("/api/library",{cache:"no-store"});
    if(r.status===401){setSessionUser(null);setReady(false);setSync("signed-out");return;}
    if(!r.ok)throw Error();
    stored=(await r.json() as {state:unknown}).state;
   }
   const data=stored===null?blank:stored;
   if(!validState(data))throw Error();
   lastSaved.current=JSON.stringify(data); setState({...data,owned:normalizeOwnedKeys(data.owned)});setReady(true);setSync("saved");
  }catch{setSync("load-error");setReady(false)}
 };
 useEffect(()=>{active.current=true; if(initialUser)void load(); return()=>{active.current=false}},[]);
 useEffect(()=>{
  return sharedCatalog.subscribe(snapshot=>{
   setPatternMedia(snapshot.media);setColorways(snapshot.colorways);
   setSharedPatterns(snapshot.patterns);setCatalogLoading(false);setCatalogError(false);
  },()=>{setCatalogLoading(false);setCatalogError(true)});
 },[sharedCatalog]);
 const scheduleSave=(snapshot:State,replace=false)=>{
  const serialized=JSON.stringify(snapshot);
  const version=++saveSerial.current;
  setSync("saving");
  queue.current=queue.current.catch(()=>{}).then(async()=>{
   try{
    const savedState=storage?await storage.save(serialized,replace):await (async()=>{
     const r=await fetch("/api/library",{method:"PUT",headers:{"Content-Type":"application/json",...(replace?{"X-Flybrary-Replace":"backup"}:{})},body:serialized}); if(r.status===401){if(active.current){setSessionUser(null);setReady(false);}throw Error();} if(!r.ok)throw Error();
     return (await r.json() as {state?:unknown}).state;
    })();
    lastSaved.current=serialized;
    if(active.current&&version===saveSerial.current){
     if(validState(savedState)){const saved={...savedState,owned:normalizeOwnedKeys(savedState.owned)};stateRef.current=saved;setState(saved);lastSaved.current=JSON.stringify(saved);}
     setSync("saved");
    }
   }catch{if(active.current&&version===saveSerial.current)setSync("error")}
  })
 };
 const stateRef=useRef(state);
 useEffect(()=>{stateRef.current=state},[state]);
 const update=(fn:(s:State)=>State,replace=false)=>{
  if(!ready){setNotice("Library sync is unavailable. Try loading again before making changes.");return;}
  const changed=fn(stateRef.current);
  const next={...changed,owned:normalizeOwnedKeys(changed.owned)};
  stateRef.current=next; setState(next);scheduleSave(next,replace);
 };
 const toggle=(kind:"favorites"|"tied"|"owned",id:string)=>update(s=>({...s,[kind]:s[kind].includes(id)?s[kind].filter(x=>x!==id):[...s[kind],id]}));
 const patterns=useMemo(()=>[...sharedPatterns,...state.custom].filter(p=>!state.hidden.includes(p.id)),[sharedPatterns,state.custom,state.hidden]);
 const collections=useMemo(()=>Array.from(new Set(["Devin Olsen",...patterns.map(p=>p.collection)])),[patterns]);
 const count=(c:string)=>patterns.filter(p=>c==="All collections"||p.collection===c).length;
 const typeCounts=useMemo(()=>cats.slice(1).map(category=>({category,patterns:patterns.filter(p=>p.category===category)})).filter(x=>x.patterns.length>0),[patterns]);
 const scoped=useMemo(()=>patterns.filter(p=>collection==="All collections"||p.collection===collection),[patterns,collection]);

 const currentBase=patterns.find(p=>p.id===selected);
 const currentOptions=currentBase?colorRecipes(currentBase):[];
 const currentColor=currentOptions.find(v=>v.id===selectedColor)||currentOptions[0];
 const current=currentBase?applyColor(currentBase,currentColor):undefined;
 const ownedKeys=useMemo(()=>new Set(state.owned),[state.owned]);
 const hookStock=useMemo(()=>getOwnedHooks(state.owned),[state.owned]);
 const hookCovered=useMemo(()=>(p:Pattern,m:Material)=>{
  if(!isHookRequirement(m))return false;
  const approved=state.hookApprovals?.[hookApprovalKey(p,m)];
  return hookChoices(p,m,hookStock).some(hook=>hook.exact||hook.key===approved);
 },[state.hookApprovals,hookStock]);
 const currentReadiness=current?materialReadiness(current,ownedKeys,hookCovered):{total:0,covered:0};
 const readiness=useMemo(()=>new Map(patterns.map(p=>[p.id,bestRecipe(p,ownedKeys,hookCovered)])),[patterns,ownedKeys,hookCovered]);
 const hookStatus=(pattern:Pattern)=>{
  const recipe=readiness.get(pattern.id)?.pattern??pattern;
  const hooks=requiredMaterialGroups(recipe).filter(group=>isHookRequirement(group[0]));
  if(!hooks.length)return undefined;
  const uncovered=hooks.filter(group=>!group.some(m=>ownedKeys.has(materialKey(m))||hookCovered(recipe,m)));
  if(!uncovered.length)return "Hook covered";
  return uncovered.some(group=>group.some(m=>hookChoices(recipe,m,hookStock).length))?"Check hook fit":"Hook needed";
 };
 const inventory=useMemo(()=>{
  const map=new Map<string,{m:Material;aliases:Set<string>;stock:StockEntry[];patterns:Pattern[];uses:Record<string,{id:string;label:string}>}>();
  for(const p of scoped){
   const options=colorRecipes(p), recipes=options.length?options:[{id:"tutorial",label:"",materials:p.materials}];
   for(const recipe of recipes)for(const m of recipe.materials){
    const key=materialKey(m);let row=map.get(key);
    if(!row){row={m:canonicalMaterial(m),aliases:new Set(),stock:[],patterns:[],uses:{}};map.set(key,row)}
    row.aliases.add(m.item+" "+m.variant);
    if(!row.patterns.some(x=>x.id===p.id)){row.patterns.push(p);row.uses[p.id]={id:recipe.id,label:recipe.id==="tutorial"?"":recipe.label}}
   }
  }
  // Stock belongs to the user and may exist before any recipe calls for it.
  for(const entry of state.stock||[]){
   const key=stockKey(entry);let row=map.get(key);
   if(!row){
    if(collection!=="All collections")continue;
    row={m:canonicalMaterial(stockMaterial(entry)),aliases:new Set(),stock:[],patterns:[],uses:{}};map.set(key,row);
   }
   row.stock.push(entry);
  }
  // Determine the category at the product level, so role differences cannot
  // split different variants of one material across categories.
  const productTypes=new Map<string,Map<MaterialType,number>>();
  for(const row of map.values()){
   const key=materialItemKey(row.m.item);const types=productTypes.get(key)||new Map<MaterialType,number>();
   const type=materialType(row.m);types.set(type,(types.get(type)||0)+1);productTypes.set(key,types);
  }
  return [...map.entries()].map(([key,row])=>{
   const specified=materialType({...row.m,role:""});
   const counts=productTypes.get(materialItemKey(row.m.item))!;
   const type=specified!=="Other materials"?specified:[...counts.entries()].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]))[0][0];
   return [key,{...row,type}] as const;
  }).sort((a,b)=>b[1].patterns.length-a[1].patterns.length||a[1].m.item.localeCompare(b[1].m.item));
 },[scoped,state.stock,collection]);
 const visible=useMemo(()=>{const q=query.trim().toLowerCase();return scoped.filter(p=>(!needsOnly||needsRecipe(p))&&(view!=="favorites"||state.favorites.includes(p.id))&&(view!=="tied"||state.tied.includes(p.id))&&(category==="All patterns"||p.category===category)&&(!readyOnly||(readiness.get(p.id)?.total??0)>0&&readiness.get(p.id)?.covered===readiness.get(p.id)?.total)&&(!q||[p.name,p.collection,p.tyer,p.summary,p.category,patternMedia(p).commercial?.brand,...p.materials.map(m=>m.item+" "+m.variant),...colorRecipes(p).flatMap(v=>[v.label,...v.materials.map(m=>m.item+" "+m.variant)])].join(" ").toLowerCase().includes(q)))},[scoped,state.favorites,state.tied,view,category,query,needsOnly,readyOnly,readiness]);
 const filteredScope=scoped.filter(p=>(category==="All patterns"||p.category===category)&&(view!=="favorites"||state.favorites.includes(p.id))&&(view!=="tied"||state.tied.includes(p.id)));
 const readyPatterns=patterns.filter(p=>(readiness.get(p.id)?.total??0)>0&&readiness.get(p.id)?.covered===readiness.get(p.id)?.total);
 const favoritePatterns=patterns.filter(p=>state.favorites.includes(p.id));
 const tiedPatterns=patterns.filter(p=>state.tied.includes(p.id));
 const featuredIds=["roza-french-bomb","kelly-sex-dungeon","lance-rainbow-warrior","charlie-two-bit-hooker"];
 const featured=featuredIds.map(id=>patterns.find(p=>p.id===id)).filter((p):p is Pattern=>!!p);
 // Missing shopping list follows one documented recipe per pattern, not every color at once.
 const neededKeys=useMemo(()=>missingPrimaryKeys(scoped.map(p=>readiness.get(p.id)?.pattern||p),ownedKeys,hookCovered),[scoped,readiness,ownedKeys,hookCovered]);
 const inventoryGroups=useMemo(()=>{
  const groups=new Map<MaterialType,Map<string,typeof inventory>>();
  const names=new Map<string,string>();
  for(const row of inventory){
   const [key,v]=row;if(onlyMissing&&!neededKeys.has(key))continue;
   if(materialFilter&&!matchesHookSpecs(v.m,materialFilter)&&!([v.m.item,v.m.variant,hookFamily(v.m),...v.aliases,...v.stock.flatMap(s=>[s.item,s.variant,s.supplier,s.note]),...v.patterns.map(p=>p.name+" "+(v.uses[p.id]?.label||""))].join(" ").toLowerCase().includes(materialFilter.toLowerCase())))continue;
   const type=v.type;if(typeFilter!=="All types"&&type!==typeFilter)continue;
   const map=groups.get(type)||new Map<string,typeof inventory>();const itemKey=materialItemKey(v.m.item);if(!names.has(itemKey)){const family=type==="Hooks"?hookFamily(v.m):undefined;names.set(itemKey,family?`${family} · ${v.m.item}`:v.m.item);}const rows=map.get(itemKey)||[];rows.push(row);map.set(itemKey,rows);groups.set(type,map);
  }
  return materialTypes.filter(type=>groups.has(type)).map(type=>({type,groups:[...groups.get(type)!.entries()].map(([key,rows])=>[names.get(key)!,rows] as [string,typeof inventory]).sort((a,b)=>a[0].localeCompare(b[0]))}));
 },[inventory,onlyMissing,materialFilter,neededKeys,typeFilter]);
 const renderMaterialRow=([key,v]:typeof inventory[number],section?:string)=>(
  <div className="mat-row" key={key}>
   <div className="material-stock">
    <label><input type="checkbox" checked={state.owned.includes(key)} aria-label={v.m.variant||"Not specified"} onChange={()=>toggle("owned",key)}/><span>{section?slottedBeadLabel(v.m.variant,section):v.m.variant||"Not specified"}</span></label>
    {[SLOTTED_BEADS,ROUND_TUNGSTEN_BEADS,CYCLOPS_BEADS].includes(v.m.item)&&v.aliases.size>0&&<details className="bead-sources"><summary>Recipe sources ({v.aliases.size})</summary><ul>{[...v.aliases].sort((a,b)=>a.localeCompare(b)).map(a=><li key={a}>{a}</li>)}</ul></details>}
    {v.stock.length>0&&<div className="stock-notes">{v.stock.map((s,i)=><small key={i}>{[s.supplier,s.note].filter(Boolean).join(" · ")||"Added to inventory"}</small>)}</div>}
   </div>
   <div className="mat-uses">{!v.patterns.length&&<span>No matching recipes yet</span>}{v.patterns.slice(0,3).map(p=><button key={p.id} onClick={()=>openRecipe(p.id,v.uses[p.id]?.id)}>{p.name}{v.uses[p.id]?.label&&" · "+v.uses[p.id].label}</button>)}{v.patterns.length>3&&<span title={v.patterns.slice(3).map(p=>p.name).join(", ")}>+{v.patterns.length-3} more</span>}</div>
  </div>
 );
 const renderHookGroup=(name:string,rows:typeof inventory)=>{
  const bySize=new Map<string,typeof inventory>();
  const unspecified:typeof inventory=[];
  for(const row of rows){
   const sizes=expandHookSizes(row[1].m.variant);
   if(!sizes){unspecified.push(row);continue;}
   for(const size of sizes){
    const bucket=bySize.get(size)??[];
    bucket.push(row);
    bySize.set(size,bucket);
   }
  }
  const sizeRank=(size:string)=>size.endsWith("/0")?-parseInt(size,10):Number(size);
  const sizes=[...bySize.keys()].sort((a,b)=>sizeRank(a)-sizeRank(b));
  const sizeSummary=sizes.length>1?`#${sizes[0]}–${sizes.at(-1)}`:sizes[0]&&`#${sizes[0]}`;
  const spec=getHookSpecs(rows[0][1].m);
  return <section className="mat-group" key={name}>
   <h3>{name}{sizeSummary&&<span>{sizeSummary}</span>}</h3>
   {spec&&<HookSpecsDetails spec={spec}/>}
   {sizes.map(size=>{
    const rows=bySize.get(size)!;
    const material={...rows[0][1].m,variant:`#${size}`};
    const key=materialKey(material);
    const recipes=new Map<string,{pattern:Pattern;id:string;label:string}>();
    for(const [,row] of rows)for(const pattern of row.patterns){
     const use=row.uses[pattern.id];
     recipes.set(pattern.id,{pattern,id:use?.id||"tutorial",label:use?.label||""});
    }
    const sortedRecipes=[...recipes.values()].sort((a,b)=>a.pattern.name.localeCompare(b.pattern.name));
    const recipeButton=({pattern,id,label}:typeof sortedRecipes[number])=>
     <button key={pattern.id} onClick={()=>openRecipe(pattern.id,id)}>{pattern.name}{label&&` · ${label}`}</button>;
    const stock=rows.filter(([rowKey])=>rowKey===key).flatMap(([,row])=>row.stock);
    return <div className="mat-row hook-size-row" key={size}>
     <div className="material-stock">
      <label><input type="checkbox" checked={ownedKeys.has(key)} aria-label={`Own ${material.item} #${size}`}
       onChange={()=>toggle("owned",key)}/><strong>#{size}</strong></label>
      {stock.length>0&&<div className="stock-notes">{stock.map((entry,i)=><small key={i}>{[entry.supplier,entry.note].filter(Boolean).join(" · ")||"Added to inventory"}</small>)}</div>}
     </div>
     <div className="mat-uses">
      {sortedRecipes.slice(0,3).map(recipeButton)}
      {sortedRecipes.length>3&&<details className="hook-size-more">
       <summary>+{sortedRecipes.length-3} more</summary>
       <div className="mat-uses">{sortedRecipes.slice(3).map(recipeButton)}</div>
      </details>}
      {!recipes.size&&<span>No matching recipes yet</span>}
     </div>
    </div>;
   })}
   {unspecified.map(row=>renderMaterialRow(row))}
  </section>;
 };
 const renderMaterialGroup=(name:string,rows:typeof inventory)=>{
  if(![SLOTTED_BEADS,ROUND_TUNGSTEN_BEADS,CYCLOPS_BEADS].includes(name))return rows.map(row=>renderMaterialRow(row));
  const bySize=new Map<string,typeof inventory>();
  for(const row of rows){const section=slottedBeadSection(row[1].m.variant);const bucket=bySize.get(section)||[];bucket.push(row);bySize.set(section,bucket);}
  return <>
   {name===SLOTTED_BEADS&&<p className="bead-group-note">Grouped by diameter and tying color; original product names are retained. Check hook fit and weight when substituting brands.</p>}
   {[...bySize].sort(([a],[b])=>compareBeadSections(a,b)).map(([size,bucket])=><details key={size} className="bead-size" open={Boolean(materialFilter.trim())}><summary><strong>{size}</strong><span>{bucket.filter(([key])=>ownedKeys.has(key)).length} / {bucket.length} owned</span></summary><div className="bead-size-rows">{bucket.sort((a,b)=>a[1].m.variant.localeCompare(b[1].m.variant)).map(row=>renderMaterialRow(row,size))}</div></details>)}
  </>;
 };
 const typeStats=useMemo(()=>{const counts=new Map<MaterialType,{total:number;owned:number}>();for(const [key,value] of inventory){const type=value.type,stats=counts.get(type)||{total:0,owned:0};stats.total++;if(ownedKeys.has(key))stats.owned++;counts.set(type,stats)}return counts},[inventory,ownedKeys]);
 const ownedCount=(p:Pattern)=>readiness.get(p.id)?.covered??0;
 const requiredCount=(p:Pattern)=>readiness.get(p.id)?.total??0;
 const navigate=(next:typeof view,c="All collections",type="All patterns")=>{setView(next);setCollection(c);setCategory(type);if(next==="materials"){setTypeFilter("All types");setMaterialFilter("");setOpenMaterialTypes([]);}setQuery("");setReadyOnly(false);setNeedsOnly(false);setNav(false);setSelected(null);setNotice("");if(type!=="All patterns"&&c!=="All collections")setExpanded(prev=>prev.includes(type)?prev:[...prev,type]);window.scrollTo(0,0)};
 const homeSearch=(e:React.FormEvent)=>{e.preventDefault();navigate("recipes");setQuery(homeQuery.trim())};
 const showReady=()=>{navigate("recipes");setReadyOnly(true)};
 const toggleExpand=(type:string)=>setExpanded(old=>old.includes(type)?old.filter(t=>t!==type):[...old,type]);
 const beginAdd=()=>{setForm({...emptyForm,collection:collection==="All collections"?"My patterns":collection,category:category==="All patterns"?"Other":category});setEditing(null)};
 const edit=(p:Pattern)=>{setEditing(p.id);setForm({name:p.name,collection:p.collection,category:p.category,summary:p.summary,source:p.source,size:p.size,materials:fmtMaterials(p),steps:p.steps.join("\n")})};
 const saveForm=(e:React.FormEvent)=>{e.preventDefault();if(!ready||!form||!form.name.trim()||!form.collection.trim())return;
  const materials=form.materials.split("\n").map(l=>l.trim()).filter(Boolean).map(l=>{const p=l.split("|").map(x=>x.trim());return p.length===1?{role:"Material",item:p[0],variant:""}:{role:p[0]||"Material",item:p[1]||p[0],variant:p.slice(2).join(" | ")}});
  const prev=patterns.find(p=>p.id===editing); const id=editing||"custom-"+crypto.randomUUID();
  const p:Pattern={id,name:form.name.trim(),collection:form.collection.trim(),category:form.category,summary:form.summary.trim(),source:safeUrl(form.source),size:form.size,colors:prev?.colors||["#738579","#b5a47e","#b77549"],materials,steps:form.steps.split("\n").map(x=>x.trim()).filter(Boolean),custom:true};
  update(s=>({...s,custom:[...s.custom.filter(x=>x.id!==id),p],hidden:s.hidden.filter(x=>x!==id)}));
  setForm(null);setEditing(null);setCollection(p.collection);setView("recipes");setCategory("All patterns");setQuery("");setReadyOnly(false);setNeedsOnly(false);openRecipe(id);setNotice("Pattern saved.");
 };
 const exportData=()=>{
  const blob=new Blob([JSON.stringify({version:1,state:stateRef.current},null,2)],{type:"application/json"});
  const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download="flybrary-backup.json";a.click();URL.revokeObjectURL(url);
 };
 const saveStock=async(e:React.FormEvent)=>{
  e.preventDefault();if(stockForm===null||!ready||stockSaving)return;
  try{
   const added=parseStock(stockForm);
   const distinct=new Set(added.map(stockKey));
   setStockSaving(true);setStockError("");
   await queue.current.catch(()=>{});
   setSync("saving");
   const savedState=storage?await storage.addStock(added):await (async()=>{
    const response=await fetch("/api/library",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({stock:added})});
    const data=await response.json() as {state?:unknown;error?:string};
    if(!response.ok)throw new Error(data.error||"Could not save materials.");
    return data.state;
   })();
   if(!validState(savedState))throw new Error("Could not save materials.");
   const saved={...savedState,owned:normalizeOwnedKeys(savedState.owned)};
   // Confirm the server returned every added entry before closing the form.
   if([...distinct].some(key=>!saved.owned.includes(key)))throw new Error("Some materials were not saved. Please retry.");
   stateRef.current=saved;setState(saved);lastSaved.current=JSON.stringify(saved);setSync("saved");
   setStockForm(null);setStockError("");setOnlyMissing(false);setTypeFilter("All types");setCollection("All collections");setMaterialFilter("");setOpenMaterialTypes(["Beads & weights"]);setNotice(distinct.size+" materials added or marked owned.");
  }catch(err){setStockError(err instanceof Error?err.message:"Could not import materials.");setSync("error")}finally{setStockSaving(false)}
 };
 const importData=async(e:React.ChangeEvent<HTMLInputElement>)=>{try{const f=e.target.files?.[0];if(!f)return;const j=JSON.parse(await f.text());if(!validState(j.state))throw Error();if(!confirm("Replace your saved recipes, favorites, notes and material inventory with this backup?"))return;update(()=>j.state,true);setNotice("Backup imported.");}catch{setNotice("That file is not a valid Flybrary backup.")}finally{e.target.value=""}};
 useEffect(()=>{const close=(e:KeyboardEvent)=>{if(e.key==="Escape"){if(form){setForm(null)}else if(selected){setSelected(null)}else setNav(false)}};window.addEventListener("keydown",close);return()=>window.removeEventListener("keydown",close)},[selected,form]);
 const title=view==="home"?"Home":view==="todo"?"Tying list":view==="materials"?"Materials":view==="favorites"?"Favorites":view==="tied"?"Tied patterns":category!=="All patterns"?(collection==="All collections"?plural(category):collection+" / "+plural(category)):collection==="All collections"?"All patterns":collection;
 const [copied,setCopied]=useState(false);
 const copyShopping=async()=>{const list=inventory.filter(([k,v])=>neededKeys.has(k)&&(typeFilter==="All types"||v.type===typeFilter)).map(([,v])=>v.m.item+(v.m.variant?" — "+v.m.variant:"")).join("\n");try{await navigator.clipboard.writeText(list);setCopied(true);setTimeout(()=>setCopied(false),1800)}catch{const blob=new Blob([list],{type:"text/plain"});const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download="flybrary-shopping-list.txt";a.click();URL.revokeObjectURL(url)}};
 const [colorShoppingCopied,setColorShoppingCopied]=useState(false);
 const copyColorShopping=async()=>{
  if(!current)return;
  const missing=missingPrimaryKeys([current],ownedKeys,hookCovered);
  const list=[...new Map(current.materials.filter(m=>missing.has(materialKey(m))).map(m=>[materialKey(m),m.item+(m.variant?" — "+m.variant:"")])).values()].join("\n");
  try{await navigator.clipboard.writeText(list||"All required materials are covered.");setColorShoppingCopied(true);setTimeout(()=>setColorShoppingCopied(false),1800)}catch{const blob=new Blob([list],{type:"text/plain"});const u=URL.createObjectURL(blob);const a=document.createElement("a");a.href=u;a.download="flybrary-color-shopping-list.txt";a.click();URL.revokeObjectURL(u)}
 };
 const renderCard=(p:Pattern)=><article className="recipe" key={p.id}><button className="recipe-main" onClick={()=>openRecipe(p.id,readyOnly?readiness.get(p.id)?.recipe?.id:undefined)}><PatternPhoto p={p}/><div className="recipe-content"><div className="recipe-top"><span className={`category ${p.category.toLowerCase().replace(" ","-")}`}>{p.category}</span><Swatches p={p}/></div><h2>{p.name}</h2><div className="card-credit">{p.tyer?collectionLabel(p.collection):p.collection}</div>{colorRecipes(p).length>1&&<div className="card-colorways"><span className="color-preview">{colorRecipes(p).slice(1,6).map(v=><span key={v.id} title={v.label} style={{background:v.colors[0]}}/>)}</span><strong>{colorRecipes(p).length-1} additional color recipes</strong></div>}{(p.summary||p.custom&&!needsRecipe(p))&&<p>{p.summary||"Custom recipe"}</p>}{needsRecipe(p)?<div className="recipe-meta"><strong className="needs-recipe">Needs recipe</strong><span>{p.size}</span></div>:<><div className="recipe-meta"><span>{p.size||"Any size"}</span><span>{requiredCount(p)} material needs</span></div><div className="readiness"><div className="progress"><span style={{width:requiredCount(p)?ownedCount(p)/requiredCount(p)*100+"%":"0%"}}/></div><span>{ownedCount(p)}/{requiredCount(p)} covered</span></div></>}{readiness.get(p.id)?.recipe&&<small className="best-color">Best match: {readiness.get(p.id)?.recipe?.label}</small>}</div></button>{!patternMedia(p).image&&<a className="photo-search-link" href={photoSearch(p)} target="_blank" rel="noreferrer"><ImageIcon size={14}/> Find pattern photo <ExternalLink size={12}/></a>}{patternMedia(p).commercial&&<a className="commercial-link" href={safeHttp(patternMedia(p).commercial?.url)} target="_blank" rel="noreferrer"><ShoppingBag size={14}/> {patternMedia(p).commercial?.brand}<ExternalLink size={12}/></a>}<div className="recipe-actions"><button className={state.favorites.includes(p.id)?"saved-button":""} onClick={()=>toggle("favorites",p.id)} aria-label={state.favorites.includes(p.id)?"Remove favorite":"Save favorite"} title="Favorite" aria-pressed={state.favorites.includes(p.id)}><Bookmark size={17} fill={state.favorites.includes(p.id)?"currentColor":"none"}/>{state.favorites.includes(p.id)?"Favorited":"Favorite"}</button><button type="button" className={queuedPatterns.has(p.id)?"saved-button":""} disabled={!tyingList.loaded||queuedPatterns.has(p.id)} onClick={()=>addToTyingList(p.id)} aria-label={queuedPatterns.has(p.id)?"On tying list":"Add to tying list"} title={queuedPatterns.has(p.id)?"On tying list":"Add to tying list"}><ListChecks size={17}/>{queuedPatterns.has(p.id)?"On list":"Add to list"}</button><button className={state.tied.includes(p.id)?"saved-button":""} onClick={()=>toggle("tied",p.id)} title="Mark tied" aria-label={state.tied.includes(p.id)?"Mark not tied":"Mark tied"}><CircleCheck size={17}/></button><VideoLink p={p}/><button className="openrecipe" onClick={()=>openRecipe(p.id,readyOnly?readiness.get(p.id)?.recipe?.id:undefined)}>{needsRecipe(p)?"View pattern":"View recipe"} <ChevronRight size={16}/></button></div></article>;
 return <div className="shell">
  {nav&&<button className="nav-overlay" aria-label="Close navigation" onClick={()=>setNav(false)}/>}
  <aside className={`sidebar ${nav?"open":""}`}>
   <button className="brand" onClick={()=>navigate("home")} aria-label="Flybrary home"><div className="brandmark"><Fish size={25} strokeWidth={1.8}/></div><div><strong>flybrary<span>.</span></strong><small>THE TYING BENCH</small></div></button>
   <div className="navsection"><div className="navlabel">LIBRARY</div>
    <button className={`navitem ${view==="home"?"active":""}`} onClick={()=>navigate("home")}><Home size={18}/> Home</button>
    <button className={`navitem ${view==="recipes"&&collection==="All collections"&&category==="All patterns"?"active":""}`} onClick={()=>navigate("recipes","All collections")}><BookOpen size={18}/> All patterns <span>{patterns.length}</span></button>
    <button className={`navitem ${view==="favorites"?"active":""}`} onClick={()=>navigate("favorites","All collections")}><Bookmark size={18}/> Favorites <span>{state.favorites.filter(id=>patterns.some(p=>p.id===id)).length}</span></button>
    <button className={`navitem ${view==="todo"?"active":""}`} onClick={()=>navigate("todo")}><ListChecks size={18}/> Tying list <span>{tyingList.tasks.filter(task=>!task.done).length}</span></button>
    <button className={`navitem ${view==="tied"?"active":""}`} onClick={()=>navigate("tied","All collections")}><CircleCheck size={18}/> Tied patterns <span>{state.tied.filter(id=>patterns.some(p=>p.id===id)).length}</span></button>
    <button className={`navitem ${view==="materials"?"active":""}`} onClick={()=>navigate("materials","All collections")}><Package size={18}/> Materials</button>
   </div>
   <div className="navsection type-navigation"><div className="navlabel">FLIES BY TYPE</div>
    {typeCounts.map(({category:type,patterns:items},i)=>{const open=expanded.includes(type);const active=view==="recipes"&&category===type;return <div key={type} className="navgroup"><div className={`type-row ${active?"active":""}`}><button className="type-main" onClick={()=>navigate("recipes","All collections",type)}><span className={"collection-dot dot"+i%4}/><span>{plural(type)}</span><small>{items.length}</small></button><button className="expand-type" aria-label={`${open?"Collapse":"Expand"} ${plural(type)} tyers`} aria-expanded={open} onClick={()=>toggleExpand(type)}>{open?<ChevronDown size={16}/>:<ChevronRight size={16}/>}</button></div>{open&&<div className="navchildren">{Array.from(new Set(items.map(p=>p.collection))).sort((a,b)=>a.localeCompare(b)).map(c=><button key={c} className={`navitem child ${active&&collection===c?"active":""}`} onClick={()=>navigate("recipes",c,type)}><span className="collection-name">{collectionLabel(c)}</span><span>{items.filter(p=>p.collection===c).length}</span></button>)}</div>}</div>})}
   </div>
   <div className="navsection"><button className="navlabel creator-toggle" aria-expanded={creatorOpen} onClick={()=>setCreatorOpen(!creatorOpen)}>ALL TYERS <span>{creatorOpen?<ChevronDown size={16}/>:<ChevronRight size={16}/>}</span></button>
    {creatorOpen&&collections.slice().sort((a,b)=>a.localeCompare(b)).map((c,i)=><button key={c} className={`navitem ${view==="recipes"&&collection===c&&category==="All patterns"?"active":""}`} onClick={()=>navigate("recipes",c)}><span className={"collection-dot dot"+i%4}/><span className="collection-name">{collectionLabel(c)}</span><span>{count(c)}</span></button>)}
   </div>
   <div className="sidebottom"><button onClick={exportData}><Download size={16}/> Export backup</button><button onClick={()=>importRef.current?.click()} disabled={!ready}><Folder size={16}/> Import backup</button><input ref={importRef} type="file" accept=".json,application/json" hidden onChange={importData}/></div>
  </aside>
  <main>
   <header className="topbar"><div className="breadcrumbs"><button className="mobile-only iconbtn" aria-label="Open navigation" onClick={()=>setNav(true)}><Menu size={22}/></button><span>Flybrary</span><ChevronRight size={15}/><strong>{title}</strong></div><div className="topactions">{(sessionUser||sync==="error")&&<span className={`sync ${sync.includes("error")?"sync-error":""}`} role="status" title={sync==="saved"?"Library synced":sync==="saving"?"Saving library changes":sync==="loading"?"Loading your library":"Library not synced"}>{sync==="saved"?<Cloud size={16}/>:sync==="error"||sync==="load-error"?<AlertCircle size={16}/>:<Cloud size={16}/>} {sync==="saved"?"Synced":sync==="saving"?"Saving…":sync==="loading"?"Loading…":"Not synced"}</span>}<button className="primary add-recipe" onClick={beginAdd} disabled={!ready} aria-label="Add pattern"><Plus size={18}/><span>Add pattern</span></button><AccountControl user={sessionUser} {...account} saving={sync==="saving"} unsaved={sync==="error"}/></div></header>
   {sync==="signed-out"&&<div className="warning">You’re not signed in. <a href={account.signInPath} target="_top" onClick={event=>{if(account.signIn){event.preventDefault();account.signIn();}}}>Sign in with {account.provider||"ChatGPT"}</a> to save your library and material inventory.</div>}
   {sync==="load-error"&&<div className="warning">You can browse the collection, but your saved library could not be loaded. <button onClick={load}>Retry</button></div>}
   {sync==="error"&&<div className="warning">Changes are in memory but were not saved. {sessionUser?<button onClick={()=>scheduleSave(stateRef.current)}>Retry saving</button>:<span>Sign in again after exporting a backup.</span>} · <button onClick={exportData}>Export backup</button></div>}
   {catalogLoading&&<div className="warning" role="status">Loading the shared catalog…</div>}
   {catalogError&&<div className="warning" role="alert">The shared catalog could not be loaded. Check your connection and reload the page.</div>}
   <div className="workspace">
    {view!=="home"&&<div className="heading-row"><div><div className="eyebrow">{view==="recipes"&&collection==="Devin Olsen"?"TACTICAL FLY FISHER COLLECTION":view==="materials"?"TYING BENCH":"PERSONAL LIBRARY"}</div><h1>{title}<span className="heading-period">.</span></h1><p>{view==="todo"?"Keep track of what you want to tie next.":view==="materials"?"Track materials you own and find what you still need.":view==="favorites"?"Your saved patterns, ready for the bench.":view==="tied"?"Keep track of the patterns you've tied.":collection==="Devin Olsen"?"All fly patterns from the Tactical Fly Fisher tutorial index, including nymphs, perdigons, dries, streamers and attractors.":"Your collected recipes and tying references."}</p></div>{view==="materials"&&<button className="primary" disabled={!ready} onClick={()=>{setStockForm("");setStockError("")}}><Plus size={17}/> Add materials</button>}{view==="recipes"&&collectionHubs[collection]&&<a className="source-link" href={collectionHubs[collection].url} target="_blank" rel="noreferrer">{collectionHubs[collection].label} <ExternalLink size={15}/></a>}</div>}
    {notice&&<div className="notice" role="status">{notice}<button onClick={()=>setNotice("")} aria-label="Dismiss"><X size={16}/></button></div>}
    {view==="todo"?<TyingList tasks={tyingList.tasks} patterns={patterns} hookStatus={state.owned.length?hookStatus:undefined} openRecipe={openRecipe} storageError={tyingList.storageError}
      onToggle={id=>tyingList.setTasks(tasks=>tasks.map(task=>task.patternId===id?{...task,done:!task.done}:task))}
      onRemove={id=>tyingList.setTasks(tasks=>tasks.filter(task=>task.patternId!==id))}/>:view==="home"?<div className="home">
     <section className="home-hero">
      <div className="hero-content"><div className="hero-kicker"><Feather size={17}/> YOUR PERSONAL FLY TYING LIBRARY</div><h1>Find your next fly.</h1><p>Discover patterns from the tyers you trust, check your materials, and sit down at the bench ready to tie.</p>
       <form className="hero-search" onSubmit={homeSearch}><Search size={21}/><input aria-label="Search the fly library" placeholder="Search a fly, tyer, or material..." value={homeQuery} onChange={e=>setHomeQuery(e.target.value)}/><button type="submit">Search</button></form>
       <div className="hero-meta"><span><strong>{patterns.length}</strong> patterns</span><span><strong>{collections.length}</strong> tyers</span><span><strong>{typeCounts.length}</strong> fly types</span></div>
      </div>
      {featured[0]&&<button className="hero-feature" onClick={()=>openRecipe(featured[0].id)}><PatternPhoto p={featured[0]}/><div className="hero-feature-caption"><div><small>FEATURED PATTERN</small><strong>{featured[0].name}</strong><span>{featured[0].collection}</span></div><ChevronRight size={22}/></div></button>}
     </section>
     <section className="home-section"><div className="section-header"><div><h2>Browse by fly type</h2><p>Find a pattern for the way you fish.</p></div><button className="subtle" onClick={()=>navigate("recipes")}>All patterns <ChevronRight size={16}/></button></div><div className="type-tiles">{typeCounts.map(({category:type,patterns:items},i)=>{const sample=(type==="Streamer"?items.find(p=>p.id==="kelly-sex-dungeon"&&patternMedia(p).image):undefined)||items.find(p=>patternMedia(p).commercial&&patternMedia(p).image)||items.find(p=>patternMedia(p).image&&patternMedia(p).imageLabel!=="Tutorial thumbnail")||items.find(p=>patternMedia(p).image)||items[0];return <button className="type-tile" key={type} onClick={()=>navigate("recipes","All collections",type)}><PatternPhoto p={sample} photo={type==="Attractor"?attractorTilePhoto:undefined}/><div><strong>{plural(type)}</strong><span>{items.length} {items.length===1?"pattern":"patterns"}</span></div><ChevronRight size={17}/></button>})}</div></section>
     <section className="home-section"><div className="section-header"><div><h2>Your tying bench</h2><p>Keep your next session organized.</p></div></div><div className="bench-grid">
      <button className="bench-tile" onClick={showReady}><span className="bench-icon"><CircleCheck size={23}/></span><div><strong>{readyPatterns.length}</strong><span>Ready to tie</span><small>{state.owned.length?"All required materials covered":"Add materials to find ready recipes"}</small></div><ChevronRight size={18}/></button>
      <button className="bench-tile" onClick={()=>navigate("favorites")}><span className="bench-icon amber"><Bookmark size={22}/></span><div><strong>{favoritePatterns.length}</strong><span>Favorites</span><small>Patterns you've saved</small></div><ChevronRight size={18}/></button>
      <button className="bench-tile" onClick={()=>navigate("tied")}><span className="bench-icon blue"><CircleCheck size={22}/></span><div><strong>{tiedPatterns.length}</strong><span>Tied patterns</span><small>Your completed recipes</small></div><ChevronRight size={18}/></button>
      <button className="bench-tile" onClick={()=>navigate("materials")}><span className="bench-icon"><Package size={22}/></span><div><strong>{state.owned.length}</strong><span>Materials owned</span><small>Manage inventory & shopping list</small></div><ChevronRight size={18}/></button>
     </div></section>
     <section className="home-section"><div className="section-header"><div><h2>{readyPatterns.length?"Ready for the vise":favoritePatterns.length?"From your favorites":"Patterns to explore"}</h2><p>{readyPatterns.length?"You already own the materials for these recipes.":favoritePatterns.length?"Pick up where you left off.":"A few proven patterns from across the library."}</p></div><button className="subtle" onClick={readyPatterns.length?showReady:favoritePatterns.length?()=>navigate("favorites"):()=>navigate("recipes")}>View all <ChevronRight size={16}/></button></div><div className="recipes-grid">{(readyPatterns.length?readyPatterns:favoritePatterns.length?favoritePatterns:featured).slice(0,3).map(renderCard)}</div></section>
    </div>:view!=="materials"?<>
     <div className="metrics"><div><BookOpen size={19}/><strong>{filteredScope.length}</strong><span>Patterns</span></div><div><Feather size={19}/><strong>{new Set(filteredScope.map(p=>p.collection)).size}</strong><span>Tyers</span></div><div><Package size={19}/><strong>{filteredScope.filter(p=>readyPatterns.some(r=>r.id===p.id)).length}</strong><span>Ready to tie</span></div><div><CircleCheck size={19}/><strong>{filteredScope.filter(p=>state.tied.includes(p.id)).length}</strong><span>Tied</span></div></div>
     <div className="toolbar"><div className="searchbox"><Search size={19}/><input placeholder="Search patterns or materials" value={query} onChange={e=>setQuery(e.target.value)}/>{query&&<button className="iconbtn" onClick={()=>setQuery("")} aria-label="Clear search"><X size={16}/></button>}</div><div className="filter-list">{cats.filter(c=>c==="All patterns"||scoped.some(p=>p.category===c)).map(c=><button key={c} className={category===c?"selected":""} onClick={()=>{setCategory(c);if(c!=="All patterns"&&collection!=="All collections")setExpanded(prev=>prev.includes(c)?prev:[...prev,c])}}>{plural(c)}</button>)}</div></div>
     <div className="results-head"><span>{visible.length} {visible.length===1?"pattern":"patterns"}</span><div className="result-controls"><label className="checklabel"><input type="checkbox" checked={needsOnly} onChange={e=>{setNeedsOnly(e.target.checked);setReadyOnly(false)}}/> Needs recipe ({filteredScope.filter(needsRecipe).length})</label><label className="checklabel"><input type="checkbox" checked={readyOnly} onChange={e=>{setReadyOnly(e.target.checked);setNeedsOnly(false)}}/> Ready to tie</label><button className="subtle" onClick={()=>navigate("materials",collection)}><ShoppingBag size={16}/> Materials list</button></div></div>
     <div className="recipes-grid">{visible.map(renderCard)}</div>
     {!visible.length&&<div className="empty"><BookOpen size={35}/><h2>No patterns found</h2><p>Try another search or add a new pattern to this collection.</p><button className="secondary" onClick={()=>{setQuery("");setCategory("All patterns");setReadyOnly(false);setNeedsOnly(false)}}>Clear filters</button></div>}
    </>:<>
     <div className="inventory-summary"><div><span>Materials owned</span><strong>{inventory.filter(([k])=>state.owned.includes(k)).length}<small> / {inventory.length}</small></strong><div className="progress"><span style={{width:inventory.length?inventory.filter(([k])=>state.owned.includes(k)).length/inventory.length*100+"%":"0%"}}/></div></div><div><span>Recipes ready to tie</span><strong>{scoped.filter(p=>requiredCount(p)>0&&ownedCount(p)===requiredCount(p)).length}<small> / {scoped.filter(p=>requiredCount(p)>0).length}</small></strong></div><button className="primary" onClick={copyShopping}><ListChecks size={18}/>{copied?"Copied!":typeFilter==="All types"?"Copy missing materials":"Copy missing in this type"}</button></div>
     <div className="toolbar"><div className="searchbox"><Search size={19}/><input value={materialFilter} onChange={e=>{setMaterialFilter(e.target.value);setOpenMaterialTypes(e.target.value.trim()?[...materialTypes]:typeFilter==="All types"?[]:[typeFilter])}} placeholder="Search materials or pattern names"/></div><select className="collection-select" value={collection} onChange={e=>{setCollection(e.target.value);setTypeFilter("All types");setOpenMaterialTypes(materialFilter.trim()?[...materialTypes]:[])}}><option>All collections</option>{collections.map(c=><option key={c}>{c}</option>)}</select><label className="checklabel"><input type="checkbox" checked={onlyMissing} onChange={e=>setOnlyMissing(e.target.checked)}/> Missing only</label></div>
     <div className="material-type-filters" aria-label="Filter by material type"><button className={typeFilter==="All types"?"selected":""} aria-pressed={typeFilter==="All types"} onClick={()=>{setTypeFilter("All types");setOpenMaterialTypes(materialFilter.trim()?[...materialTypes]:[])}}>All types <span>{inventory.length}</span></button>{materialTypes.filter(type=>typeStats.has(type)).map(type=><button key={type} className={typeFilter===type?"selected":""} aria-pressed={typeFilter===type} onClick={()=>{setTypeFilter(type);setOpenMaterialTypes([type])}}>{type} <span>{typeStats.get(type)?.total}</span></button>)}</div>
     <p className="inventory-hint">Expand a material type or use the filters. Missing materials use one documented recipe per pattern; open a pattern for its color-specific checklist.</p>
     <div className="material-groups">{inventoryGroups.map(({type,groups})=>{const isOpen=openMaterialTypes.includes(type);return <section key={type} className="material-type-section"><h2 className="material-type-heading"><button className="material-type-toggle" aria-expanded={isOpen} onClick={()=>setOpenMaterialTypes(prev=>prev.includes(type)?prev.filter(t=>t!==type):[...prev,type])}><span className="material-type-name">{type}</span><span className="material-type-count"><strong>{typeStats.get(type)?.owned||0}</strong> / {typeStats.get(type)?.total||0} owned</span><ChevronDown size={19} className={isOpen?"expanded":""}/></button></h2>{isOpen&&<div className="material-type-items">{groups.map(([name,rows])=>type==="Hooks"?renderHookGroup(name,rows):<section className="mat-group" key={name}><h3>{name}<span>{rows.length} {rows.length===1?"variant":"variants"}</span></h3>{renderMaterialGroup(name,rows)}</section>)}</div>}</section>})}</div>
     {!inventoryGroups.length&&<div className="empty"><Package size={32}/><h2>No matching materials</h2></div>}
    </>}
    <footer>Original sources are linked with each pattern. New creator collections retain published materials; some Devin Olsen recipes use Fulling Mill-focused equivalents.</footer>
   </div>
  </main>
  {current&&<div className="modal-backdrop" onClick={()=>setSelected(null)}><section className="detail" role="dialog" aria-modal="true" aria-label={current.name} onClick={e=>e.stopPropagation()}>
   <div className="detail-top"><div className="eyebrow">{current.collection} / {current.category}</div><button className="iconbtn" onClick={()=>setSelected(null)} aria-label="Close recipe"><X size={23}/></button></div>
   <PatternPhotoGallery p={currentBase!} referencePhoto={currentOptions.length>1}/>
   <div className="detail-heading"><div><h1>{current.name}</h1><p>{current.summary}</p>{current.tyer&&<p className="credit">Tyer: {current.tyer}</p>}{current.credit&&<p className="credit">{current.credit}</p>}</div><Swatches p={current}/></div>
   {currentOptions.length>1&&<section className="colorway-panel" aria-label="Color recipes">
     <div className="section-heading"><h2>Color recipes</h2><span>{currentOptions.length-1} additional</span></div>
     <div className="colorway-options" role="group" aria-label="Select color recipe">{currentOptions.map(v=><button key={v.id} className={`colorway-option ${v.id===currentColor?.id?"selected":""}`} aria-pressed={v.id===currentColor?.id} onClick={()=>{setSelectedColor(v.id);setColorShoppingCopied(false)}}><span className="colorway-swatch" style={{background:v.colors.length>1?`linear-gradient(120deg,${v.colors.join(",")})`:v.colors[0]}}/><span>{v.label}</span>{v.id===currentColor?.id&&<Check size={15}/>}</button>)}</div>
     {currentColor&&<div className="colorway-evidence"><div><span className={`color-evidence-tag ${currentColor.kind==="suggested"?"suggested":""}`}>{colorEvidence(currentColor)}</span><p>{currentColor.note||(currentColor.kind==="guide"?"Color-specific materials follow the published guide; hardware and unspecified details follow the original tutorial.":currentColor.kind==="suggested"?"The color is listed by a supplier or tyer. Material shades are suggested substitutions, not a verified commercial recipe.":currentColor.kind==="tutorial"?"Original material list, retained as published.":"Color details follow the linked source; other materials are retained from the tutorial.")}</p></div><div className="colorway-links">{safeHttp(currentColor.source)&&<a href={safeHttp(currentColor.source)} target="_blank" rel="noreferrer">{currentColor.kind==="guide"||currentColor.kind==="adapted"?"Color guide":"Color source"} <ExternalLink size={13}/></a>}<a href={"https://www.google.com/search?tbm=isch&q="+encodeURIComponent(current.name+" "+current.collection+" "+currentColor.label.replace(" (tutorial)","")+" fly pattern")} target="_blank" rel="noreferrer">Find color photos <ImageIcon size={13}/></a></div></div>}
   </section>}
   <div className="detail-actions"><button className="secondary" disabled={!tyingList.loaded||queuedPatterns.has(current.id)} onClick={()=>addToTyingList(current.id)}><ListChecks size={17}/>{queuedPatterns.has(current.id)?"On tying list":"Add to tying list"}</button><button className={`secondary ${state.favorites.includes(current.id)?"active-btn":""}`} onClick={()=>toggle("favorites",current.id)}><Bookmark size={17} fill={state.favorites.includes(current.id)?"currentColor":"none"}/>{state.favorites.includes(current.id)?"Favorited":"Favorite"}</button><button className={`secondary ${state.tied.includes(current.id)?"active-btn":""}`} onClick={()=>toggle("tied",current.id)}><CircleCheck size={17}/>{state.tied.includes(current.id)?"Tied":"Mark tied"}</button>{safeUrl(current.source)&&!videoId(current.source)&&<a className="primary" href={safeUrl(current.source)} target="_blank" rel="noreferrer">{guideGallery(current.source)?"How-to gallery":current.custom?"View source":"Original tutorial"} <ExternalLink size={16}/></a>}<VideoLink p={current} detail/></div>
   {patternMedia(current).commercial&&<div className="commercial-detail"><ShoppingBag size={22}/><div><small>COMMERCIALLY TIED BY</small><strong>{patternMedia(current).commercial?.brand}</strong><span>{patternMedia(current).commercial?.title}</span></div><a className="secondary" href={safeHttp(patternMedia(current).commercial?.url)} target="_blank" rel="noreferrer">View fly <ExternalLink size={15}/></a></div>}
   {needsRecipe(current)?<div className="detail-section"><strong className="needs-recipe">Needs recipe</strong><p className="detail-info">{current.custom?"Add materials to check what you own and what’s missing.":"A complete materials list hasn’t been added yet."}</p>{current.custom&&<button className="secondary" onClick={()=>edit(current)}><Plus size={16}/> Add recipe</button>}</div>:<div className="detail-section"><div className="section-heading"><h2>Materials</h2><span>{currentReadiness.covered}/{currentReadiness.total} covered</span></div><div className="progress detail-progress"><span style={{width:currentReadiness.total?currentReadiness.covered/currentReadiness.total*100+"%":"0%"}}/></div><div className="recipe-materials">{current.materials.map((m,i)=>{
    const isHook=isHookRequirement(m);
    const choices=isHook?hookChoices(current,m,hookStock):[];
    const spec=isHook?getHookSpecs(m):undefined;
    const approvalKey=hookApprovalKey(current,m);
    const approved=state.hookApprovals?.[approvalKey];
    const exact=choices.find(hook=>hook.exact);
    return <div key={i}>
     <label className="recipe-material"><input type="checkbox" checked={state.owned.includes(materialKey(m))} onChange={()=>toggle("owned",materialKey(m))}/><span className="material-role">{m.role}</span><span><strong>{m.item}</strong>{m.variant&&<small>{m.variant}</small>}</span></label>
     {spec&&<HookSpecsDetails spec={spec}/>}
     {choices.length>0&&<div className="hook-options">
      {exact&&<strong>In inventory · {exact.material.item} {exact.material.variant}</strong>}
      {choices.some(hook=>!hook.exact)&&<><label>Hook substitute
       <select value={choices.some(hook=>!hook.exact&&hook.key===approved)?approved:""} disabled={!ready}
        onChange={event=>{
         const key=event.target.value;
         update(s=>{
          const hookApprovals={...s.hookApprovals};
          if(key)hookApprovals[approvalKey]=key;
          else delete hookApprovals[approvalKey];
          return {...s,hookApprovals};
         });
        }}>
        <option value="">Choose an owned hook</option>
        {choices.filter(hook=>!hook.exact).map(hook=><option key={hook.key} value={hook.key}>
         {hook.material.item} {hook.material.variant} · {hook.sizeMatches?"check fit":"check size and fit"}
        </option>)}
       </select>
      </label>
      <small>Choose a substitute after checking shank length, wire weight and bead fit.</small>
      <details className="hook-comparisons">
       <summary>Compare owned hooks</summary>
       <ul>{choices.filter(hook=>!hook.exact).map(hook=><li key={hook.key}>
        <strong>{hook.material.item} {hook.material.variant}</strong>
        {hook.comparison.shared.length>0&&<span>Matches {hook.comparison.shared.join(", ")}</span>}
        {hook.comparison.differences.length>0&&<span>Differs in {hook.comparison.differences.join("; ")}</span>}
        {hook.comparison.unknown>0&&<span>Some recipe hook specs are unverified for this model</span>}
        {!hook.sizeMatches&&<span>Check size</span>}
       </li>)}</ul>
      </details></>}
     </div>}
    </div>;
   })}</div>{currentOptions.length>1&&<button className="secondary color-shopping" onClick={copyColorShopping}><ListChecks size={17}/>{colorShoppingCopied?"Copied!":"Copy missing materials for this color"}</button>}{!current.custom&&<p className="detail-info">{currentColor&&currentColor.kind!=="tutorial"?"Material checklist is for the selected color recipe. The original tutorial gives the tying method.":current.collection==="Devin Olsen"?"Selected materials and suggested hook sizes are bench-friendly equivalents; check the original tutorial for the exact variants and bead fit.":"Materials reflect the linked recipe. Explicit alternates satisfy the same requirement, and optional items do not count as missing. Check the original for substitutions and bead fit."}</p>}</div>}
   {(!current.custom||current.steps.length>0)&&<div className="detail-section"><h2>Bench sequence</h2>{current.steps.length? <>{!current.custom&&<p className="detail-info">Concise tying guide based on the recipe; follow the linked original tutorial for exact technique.</p>}<ol className="steps">{current.steps.map((s,i)=><li key={i}><span>{i+1}</span><p>{s}</p></li>)}</ol></>:<p className="detail-info">Follow the original tutorial linked above for the tying sequence. A written guide has not been added for this recipe.</p>}</div>}
   <div className="detail-section"><h2>My notes</h2><textarea placeholder="Bead sizes, favorite colors, tying tweaks, or where it worked..." value={state.notes[current.id]||""} onChange={e=>update(s=>({...s,notes:{...s.notes,[current.id]:e.target.value}}))} disabled={!ready}/></div>
   {current.custom&&<div className="custom-actions"><button className="secondary" onClick={()=>edit(current)}><Pencil size={16}/> Edit pattern</button><button className="danger" onClick={()=>{if(confirm("Delete this custom pattern?")){update(s=>({...s,custom:s.custom.filter(p=>p.id!==current.id)}));setSelected(null)}}}><Trash2 size={16}/> Delete pattern</button></div>}
  </section></div>}
  {stockForm!==null&&<div className="modal-backdrop form-overlay" onClick={()=>{if(!stockSaving)setStockForm(null)}}><section className="form-modal" role="dialog" aria-modal="true" aria-label="Add materials" onClick={e=>e.stopPropagation()}><div className="detail-top"><h2>Add materials</h2><button className="iconbtn" aria-label="Close material form" disabled={stockSaving} onClick={()=>setStockForm(null)}><X size={22}/></button></div><form onSubmit={saveStock}><label>Materials (optional) <small>One per line · material | color and size | brand (optional) | notes (optional)</small><textarea rows={12} required disabled={stockSaving} value={stockForm} onChange={e=>setStockForm(e.target.value)} placeholder={"Slotted Tungsten Beads | Gold · 2.8 mm | Hareline | 20 pack\nUNI-Thread | Olive · 8/0 | UNI"}/></label>{stockError&&<p className="warning" role="alert">{stockError}</p>}<div className="form-actions"><button type="button" className="secondary" disabled={stockSaving} onClick={()=>setStockForm(null)}>Cancel</button><button type="submit" className="primary" disabled={!ready||stockSaving}><Check size={17}/> {stockSaving?"Saving materials…":"Save materials"}</button></div></form></section></div>}
  {form&&<div className="modal-backdrop form-overlay" onClick={()=>setForm(null)}><section className="form-modal" role="dialog" aria-modal="true" aria-label="Add pattern" onClick={e=>e.stopPropagation()}><div className="detail-top"><h2>{editing?"Edit pattern":"Add a pattern"}</h2><button className="iconbtn" aria-label="Close form" onClick={()=>setForm(null)}><X size={22}/></button></div><form onSubmit={saveForm}>
   <p className="detail-info">Save just a name now. Patterns without materials stay under Needs recipe until you add a materials list.</p>
   <label>Pattern name<input required value={form.name} onChange={e=>setForm({...form,name:e.target.value})} placeholder="e.g. Olive Zebra Midge"/></label><div className="form-grid"><label>Collection<input required list="collection-options" value={form.collection} onChange={e=>setForm({...form,collection:e.target.value})}/><datalist id="collection-options">{collections.map(c=><option key={c} value={c}/>)}</datalist></label><label>Category<select value={form.category} onChange={e=>setForm({...form,category:e.target.value})}>{cats.slice(1).map(c=><option key={c}>{c}</option>)}</select></label></div><div className="form-grid"><label>Hook sizes<input value={form.size} onChange={e=>setForm({...form,size:e.target.value})} placeholder="#16–20"/></label><label>Source URL<input type="url" value={form.source} onChange={e=>setForm({...form,source:e.target.value})} placeholder="https://..."/></label></div><label>Description<input value={form.summary} onChange={e=>setForm({...form,summary:e.target.value})} placeholder="Short pattern description"/></label><label>Materials (optional) <small>One per line · role | material | color or size</small><textarea rows={5} value={form.materials} onChange={e=>setForm({...form,materials:e.target.value})} placeholder={"Hook | Fulling Mill 5125 | #18\nBead | TFF slotted tungsten bead | Copper"}/></label><label>Tying steps (optional) <small>One step per line.</small><textarea rows={5} value={form.steps} onChange={e=>setForm({...form,steps:e.target.value})} placeholder="Start the thread behind the bead..."/></label><div className="form-actions"><button type="button" className="secondary" onClick={()=>setForm(null)}>Cancel</button><button type="submit" className="primary" disabled={!ready}><Check size={17}/> Save pattern</button></div></form></section></div>}
 </div>
}
export default App;

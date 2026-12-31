"use client";
import {useEffect,useMemo,useRef,useState} from "react";
import { BookOpen, Bookmark, Check, ChevronRight, CircleCheck, Cloud, Download, ExternalLink, Filter, Fish, Folder, Grid, Menu, Plus, Search, ShoppingBag, X, Pencil, Trash2, ListChecks, Package, Sparkles, AlertCircle } from "lucide-react";
import { seed, materialKey, type Pattern, type Material } from "./patterns";
import { materialReadiness, missingPrimaryKeys } from "./material-requirements";

type State={custom:Pattern[];favorites:string[];tied:string[];owned:string[];notes:Record<string,string>;hidden:string[]};
const blank:State={custom:[],favorites:[],tied:[],owned:[],notes:{},hidden:[]};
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
function validState(v:unknown):v is State{
 if(!v||typeof v!=="object")return false;
 const s=v as State;
 return [s.favorites,s.tied,s.owned,s.hidden].every(x=>Array.isArray(x)&&x.every(y=>typeof y==="string"))&&!!s.notes&&typeof s.notes==="object"&&!Array.isArray(s.notes)&&Object.values(s.notes).every(x=>typeof x==="string")&&Array.isArray(s.custom)&&s.custom.every(p=>p&&["id","name","collection","category","summary","source","size"].every(k=>typeof p[k as keyof Pattern]==="string")&&Array.isArray(p.materials)&&p.materials.every(m=>m&&typeof m.item==="string"&&typeof m.role==="string"&&typeof m.variant==="string")&&Array.isArray(p.steps)&&p.steps.every(x=>typeof x==="string")&&Array.isArray(p.colors));
}
function Swatches({p}:{p:Pattern}){return <div className="swatches" aria-label="Pattern palette">{p.colors.slice(0,3).map((c,i)=><span key={i} style={{backgroundColor:c}}/>)}</div>}
function App(){
 const [state,setState]=useState<State>(blank);
 const [ready,setReady]=useState(false);
 const [sync,setSync]=useState<"loading"|"saved"|"saving"|"error"|"load-error">("loading");
 const [collection,setCollection]=useState("Devin Olsen");
 const [view,setView]=useState<"recipes"|"favorites"|"tied"|"materials">("recipes");
 const [category,setCategory]=useState("All patterns");
 const [query,setQuery]=useState("");
 const [selected,setSelected]=useState<string|null>(null);
 const [form,setForm]=useState<typeof emptyForm|null>(null);
 const [editing,setEditing]=useState<string|null>(null);
 const [nav,setNav]=useState(false);
 const [onlyMissing,setOnlyMissing]=useState(false);
 const [materialFilter,setMaterialFilter]=useState("");
 const [notice,setNotice]=useState("");
 const queue=useRef(Promise.resolve());
 const lastSaved=useRef("");
 const saveSerial=useRef(0);
 const active=useRef(true);
 const importRef=useRef<HTMLInputElement>(null);
 const load=async()=>{
  setSync("loading");
  try{
   const r=await fetch("/api/library",{cache:"no-store"}); if(!r.ok)throw Error();
   const j=await r.json() as {state: unknown}; const data=j.state===null?blank:j.state;
   if(!validState(data))throw Error();
   lastSaved.current=JSON.stringify(data); setState(data);setReady(true);setSync("saved");
  }catch{setSync("load-error");setReady(false)}
 };
 useEffect(()=>{active.current=true; void load(); return()=>{active.current=false}},[]);
 const scheduleSave=(snapshot:State)=>{
  const serialized=JSON.stringify(snapshot);
  const version=++saveSerial.current;
  setSync("saving");
  queue.current=queue.current.catch(()=>{}).then(async()=>{
   try{
    const r=await fetch("/api/library",{method:"PUT",headers:{"Content-Type":"application/json"},body:serialized}); if(!r.ok)throw Error();
    lastSaved.current=serialized;
    if(active.current&&version===saveSerial.current)setSync("saved");
   }catch{if(active.current&&version===saveSerial.current)setSync("error")}
  })
 };
 const stateRef=useRef(state);
 useEffect(()=>{stateRef.current=state},[state]);
 const update=(fn:(s:State)=>State)=>{
  if(!ready){setNotice("Library sync is unavailable. Try loading again before making changes.");return;}
  const next=fn(stateRef.current);
  stateRef.current=next; setState(next);scheduleSave(next);
 };
 const toggle=(kind:"favorites"|"tied"|"owned",id:string)=>update(s=>({...s,[kind]:s[kind].includes(id)?s[kind].filter(x=>x!==id):[...s[kind],id]}));
 const patterns=useMemo(()=>[...seed,...state.custom].filter(p=>!state.hidden.includes(p.id)),[state.custom,state.hidden]);
 const collections=useMemo(()=>Array.from(new Set(["Devin Olsen",...patterns.map(p=>p.collection)])),[patterns]);
 const count=(c:string)=>patterns.filter(p=>c==="All collections"||p.collection===c).length;
 const scoped=useMemo(()=>patterns.filter(p=>collection==="All collections"||p.collection===collection),[patterns,collection]);
 const visible=useMemo(()=>{const q=query.trim().toLowerCase(); return scoped.filter(p=>(view!=="favorites"||state.favorites.includes(p.id))&&(view!=="tied"||state.tied.includes(p.id))&&(category==="All patterns"||p.category===category)&&(!q||[p.name,p.summary,p.category,...p.materials.map(m=>m.item+" "+m.variant)].join(" ").toLowerCase().includes(q)))},[scoped,state.favorites,state.tied,view,category,query]);
 const current=patterns.find(p=>p.id===selected);
 const inventory=useMemo(()=>{const map=new Map<string,{m:Material;patterns:Pattern[]}>(); for(const p of scoped)for(const m of p.materials){const k=materialKey(m);const e=map.get(k);if(e){if(!e.patterns.some(x=>x.id===p.id))e.patterns.push(p)}else map.set(k,{m,patterns:[p]})} return [...map.entries()].sort((a,b)=>b[1].patterns.length-a[1].patterns.length||a[1].m.item.localeCompare(b[1].m.item));},[scoped]);
 const ownedKeys=useMemo(()=>new Set(state.owned),[state.owned]);
 const readiness=useMemo(()=>new Map(patterns.map(p=>[p.id,materialReadiness(p,ownedKeys)])),[patterns,ownedKeys]);
 const neededKeys=useMemo(()=>missingPrimaryKeys(scoped,ownedKeys),[scoped,ownedKeys]);
 const inventoryGroups=useMemo(()=>{const map=new Map<string,typeof inventory>(); for(const row of inventory){const [key,v]=row;if(onlyMissing&&!neededKeys.has(key))continue; if(materialFilter&&!([v.m.item,v.m.variant,...v.patterns.map(p=>p.name)].join(" ").toLowerCase().includes(materialFilter.toLowerCase())))continue;const rows=map.get(v.m.item)||[];rows.push(row);map.set(v.m.item,rows)} return [...map.entries()];},[inventory,onlyMissing,materialFilter,neededKeys]);
 const ownedCount=(p:Pattern)=>readiness.get(p.id)?.covered??0;
 const requiredCount=(p:Pattern)=>readiness.get(p.id)?.total??0;
 const navigate=(next:typeof view,c?:string)=>{setView(next);if(c)setCollection(c);setCategory("All patterns");setQuery("");setNav(false);setSelected(null);setNotice("")};
 const beginAdd=()=>{setForm({...emptyForm,collection:collection==="All collections"?"My patterns":collection,category:category==="All patterns"?"Nymph":category});setEditing(null)};
 const edit=(p:Pattern)=>{setEditing(p.id);setForm({name:p.name,collection:p.collection,category:p.category,summary:p.summary,source:p.source,size:p.size,materials:fmtMaterials(p),steps:p.steps.join("\n")})};
 const saveForm=(e:React.FormEvent)=>{e.preventDefault();if(!ready||!form||!form.name.trim()||!form.collection.trim())return;
  const materials=form.materials.split("\n").map(l=>l.trim()).filter(Boolean).map(l=>{const p=l.split("|").map(x=>x.trim());return p.length===1?{role:"Material",item:p[0],variant:""}:{role:p[0]||"Material",item:p[1]||p[0],variant:p.slice(2).join(" | ")}});
  const prev=patterns.find(p=>p.id===editing); const id=editing||"custom-"+crypto.randomUUID();
  const p:Pattern={id,name:form.name.trim(),collection:form.collection.trim(),category:form.category,summary:form.summary.trim(),source:safeUrl(form.source),size:form.size,colors:prev?.colors||["#738579","#b5a47e","#b77549"],materials,steps:form.steps.split("\n").map(x=>x.trim()).filter(Boolean),custom:true};
  update(s=>({...s,custom:[...s.custom.filter(x=>x.id!==id),p],hidden:s.hidden.filter(x=>x!==id)}));
  setForm(null);setEditing(null);setCollection(p.collection);setView("recipes");setCategory("All patterns");setQuery("");setSelected(id);setNotice("Recipe saved.");
 };
 const exportData=()=>{
  const blob=new Blob([JSON.stringify({version:1,state:stateRef.current},null,2)],{type:"application/json"});
  const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download="flybrary-backup.json";a.click();URL.revokeObjectURL(url);
 };
 const importData=async(e:React.ChangeEvent<HTMLInputElement>)=>{try{const f=e.target.files?.[0];if(!f)return;const j=JSON.parse(await f.text());if(!validState(j.state))throw Error();if(!confirm("Replace your saved recipes, favorites, notes and material inventory with this backup?"))return;update(()=>j.state);setNotice("Backup imported.");}catch{setNotice("That file is not a valid Flybrary backup.")}finally{e.target.value=""}};
 useEffect(()=>{const close=(e:KeyboardEvent)=>{if(e.key==="Escape"){if(form){setForm(null)}else if(selected){setSelected(null)}else setNav(false)}};window.addEventListener("keydown",close);return()=>window.removeEventListener("keydown",close)},[selected,form]);
 const title=view==="materials"?"Materials":view==="favorites"?"Favorites":view==="tied"?"Tied patterns":collection==="All collections"?"All collections":collection;
 const [copied,setCopied]=useState(false);
 const copyShopping=async()=>{const list=inventory.filter(([k])=>neededKeys.has(k)).map(([,v])=>v.m.item+(v.m.variant?" — "+v.m.variant:"")).join("\n");try{await navigator.clipboard.writeText(list);setCopied(true);setTimeout(()=>setCopied(false),1800)}catch{const blob=new Blob([list],{type:"text/plain"});const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download="flybrary-shopping-list.txt";a.click();URL.revokeObjectURL(url)}};
 return <div className="shell">
  {nav&&<button className="nav-overlay" aria-label="Close navigation" onClick={()=>setNav(false)}/>}
  <aside className={`sidebar ${nav?"open":""}`}>
   <div className="brand"><div className="brandmark"><Fish size={25} strokeWidth={1.8}/></div><div><strong>flybrary<span>.</span></strong><small>THE TYING BENCH</small></div></div>
   <div className="navsection"><div className="navlabel">LIBRARY</div>
    <button className={`navitem ${view==="recipes"&&collection==="All collections"?"active":""}`} onClick={()=>navigate("recipes","All collections")}><BookOpen size={18}/> All recipes <span>{patterns.length}</span></button>
    <button className={`navitem ${view==="favorites"?"active":""}`} onClick={()=>navigate("favorites","All collections")}><Bookmark size={18}/> Favorites <span>{state.favorites.filter(id=>patterns.some(p=>p.id===id)).length}</span></button>
    <button className={`navitem ${view==="tied"?"active":""}`} onClick={()=>navigate("tied","All collections")}><CircleCheck size={18}/> Tied patterns <span>{state.tied.filter(id=>patterns.some(p=>p.id===id)).length}</span></button>
    <button className={`navitem ${view==="materials"?"active":""}`} onClick={()=>navigate("materials","All collections")}><Package size={18}/> Materials</button>
   </div>
   <div className="navsection"><div className="navlabel">COLLECTIONS <button title="Add a recipe in a new collection" aria-label="Add recipe in a new collection" onClick={()=>{setForm({...emptyForm});setEditing(null)}}><Plus size={16}/></button></div>
    {collections.map((c,i)=><button key={c} className={`navitem ${view==="recipes"&&collection===c?"active":""}`} onClick={()=>navigate("recipes",c)}><span className={"collection-dot dot"+i%4}/><span className="collection-name">{c}</span><span>{count(c)}</span></button>)}
   </div>
   <div className="sidebottom"><button onClick={exportData}><Download size={16}/> Export backup</button><button onClick={()=>importRef.current?.click()} disabled={!ready}><Folder size={16}/> Import backup</button><input ref={importRef} type="file" accept=".json,application/json" hidden onChange={importData}/></div>
  </aside>
  <main>
   <header className="topbar"><div className="breadcrumbs"><button className="mobile-only iconbtn" aria-label="Open navigation" onClick={()=>setNav(true)}><Menu size={22}/></button><span>Flybrary</span><ChevronRight size={15}/><strong>{title}</strong></div><div className="topactions"><span className={`sync ${sync.includes("error")?"sync-error":""}`} role="status">{sync==="saved"?<Cloud size={16}/>:sync==="error"||sync==="load-error"?<AlertCircle size={16}/>:<Cloud size={16}/>} {sync==="saved"?"Synced":sync==="saving"?"Saving…":sync==="loading"?"Loading…":"Not synced"}</span><button className="primary" onClick={beginAdd} disabled={!ready}><Plus size={18}/><span>Add recipe</span></button></div></header>
   {sync==="load-error"&&<div className="warning">You can browse the collection, but your saved library could not be loaded. <button onClick={load}>Retry</button></div>}
   {sync==="error"&&<div className="warning">Changes are in memory but were not saved. <button onClick={()=>scheduleSave(stateRef.current)}>Retry saving</button> · <button onClick={exportData}>Export backup</button></div>}
   <div className="workspace">
    <div className="heading-row"><div><div className="eyebrow">{view==="recipes"&&collection==="Devin Olsen"?"TACTICAL FLY FISHER COLLECTION":view==="materials"?"TYING BENCH":"PERSONAL LIBRARY"}</div><h1>{title}<span className="heading-period">.</span></h1><p>{view==="materials"?"Track materials you own and find what you still need.":view==="favorites"?"Your saved patterns, ready for the bench.":view==="tied"?"Keep track of the patterns you've tied.":collection==="Devin Olsen"?"All fly patterns from the Tactical Fly Fisher tutorial index, including nymphs, perdigons, dries, streamers and attractors.":"Your collected recipes and tying references."}</p></div>{view==="recipes"&&collectionHubs[collection]&&<a className="source-link" href={collectionHubs[collection].url} target="_blank" rel="noreferrer">{collectionHubs[collection].label} <ExternalLink size={15}/></a>}</div>
    {notice&&<div className="notice" role="status">{notice}<button onClick={()=>setNotice("")} aria-label="Dismiss"><X size={16}/></button></div>}
    {view!=="materials"?<>
     <div className="metrics"><div><BookOpen size={19}/><strong>{scoped.length}</strong><span>Recipes</span></div><div><span className="metric-dot perdigon-dot"/><strong>{scoped.filter(p=>p.category==="Perdigon").length}</strong><span>Perdigons</span></div><div><span className="metric-dot nymph-dot"/><strong>{scoped.filter(p=>p.category==="Nymph").length}</strong><span>Nymphs</span></div><div><CircleCheck size={19}/><strong>{scoped.filter(p=>state.tied.includes(p.id)).length}</strong><span>Tied</span></div></div>
     <div className="toolbar"><div className="searchbox"><Search size={19}/><input placeholder="Search patterns or materials" value={query} onChange={e=>setQuery(e.target.value)}/>{query&&<button className="iconbtn" onClick={()=>setQuery("")} aria-label="Clear search"><X size={16}/></button>}</div><div className="filter-list">{cats.filter(c=>c==="All patterns"||scoped.some(p=>p.category===c)).map(c=><button key={c} className={category===c?"selected":""} onClick={()=>setCategory(c)}>{plural(c)}</button>)}</div></div>
     <div className="results-head"><span>{visible.length} {visible.length===1?"pattern":"patterns"}</span><button className="subtle" onClick={()=>navigate("materials")}><ShoppingBag size={16}/> Materials list</button></div>
     <div className="recipes-grid">{visible.map(p=><article className="recipe" key={p.id}><button className="recipe-main" onClick={()=>setSelected(p.id)}><div className="recipe-top"><span className={`category ${p.category.toLowerCase().replace(" ","-")}`}>{p.category}</span><Swatches p={p}/></div><h2>{p.name}</h2><p>{p.summary||"Custom recipe"}</p><div className="recipe-meta"><span>{p.size||"Any size"}</span><span>{requiredCount(p)} material needs</span></div><div className="readiness"><div className="progress"><span style={{width:requiredCount(p)?ownedCount(p)/requiredCount(p)*100+"%":"0%"}}/></div><span>{ownedCount(p)}/{requiredCount(p)} covered</span></div></button><div className="recipe-actions"><button className={state.favorites.includes(p.id)?"saved-button":""} onClick={()=>toggle("favorites",p.id)} aria-label={state.favorites.includes(p.id)?"Remove favorite":"Save favorite"} title="Favorite"><Bookmark size={17} fill={state.favorites.includes(p.id)?"currentColor":"none"}/></button><button className={state.tied.includes(p.id)?"saved-button":""} onClick={()=>toggle("tied",p.id)} title="Mark tied" aria-label={state.tied.includes(p.id)?"Mark not tied":"Mark tied"}><CircleCheck size={17}/></button><button className="openrecipe" onClick={()=>setSelected(p.id)}>View recipe <ChevronRight size={16}/></button></div></article>)}</div>
     {!visible.length&&<div className="empty"><BookOpen size={35}/><h2>No patterns found</h2><p>Try another search or add a new recipe to this collection.</p><button className="secondary" onClick={()=>{setQuery("");setCategory("All patterns")}}>Clear filters</button></div>}
    </>:<>
     <div className="inventory-summary"><div><span>Materials owned</span><strong>{inventory.filter(([k])=>state.owned.includes(k)).length}<small> / {inventory.length}</small></strong><div className="progress"><span style={{width:inventory.length?inventory.filter(([k])=>state.owned.includes(k)).length/inventory.length*100+"%":"0%"}}/></div></div><div><span>Recipes ready to tie</span><strong>{scoped.filter(p=>requiredCount(p)>0&&ownedCount(p)===requiredCount(p)).length}<small> / {scoped.length}</small></strong></div><button className="primary" onClick={copyShopping}><ListChecks size={18}/>{copied?"Copied!":"Copy missing materials"}</button></div>
     <div className="toolbar"><div className="searchbox"><Search size={19}/><input value={materialFilter} onChange={e=>setMaterialFilter(e.target.value)} placeholder="Search materials or pattern names"/></div><select className="collection-select" value={collection} onChange={e=>setCollection(e.target.value)}><option>All collections</option>{collections.map(c=><option key={c}>{c}</option>)}</select><label className="checklabel"><input type="checkbox" checked={onlyMissing} onChange={e=>setOnlyMissing(e.target.checked)}/> Missing only</label></div>
     <div className="material-groups">{inventoryGroups.map(([name,rows])=><section className="mat-group" key={name}><h3>{name}<span>{rows.length} {rows.length===1?"variant":"variants"}</span></h3>{rows.map(([key,v])=><div className="mat-row" key={key}><label><input type="checkbox" checked={state.owned.includes(key)} onChange={()=>toggle("owned",key)}/><span>{v.m.variant||"Any"}</span></label><div className="mat-uses">{v.patterns.slice(0,3).map(p=><button key={p.id} onClick={()=>setSelected(p.id)}>{p.name}</button>)}{v.patterns.length>3&&<span title={v.patterns.slice(3).map(p=>p.name).join(", ")}>+{v.patterns.length-3} more</span>}</div></div>)}</section>)}</div>
     {!inventoryGroups.length&&<div className="empty"><Package size={32}/><h2>No matching materials</h2></div>}
    </>}
    <footer>Original sources are linked with each pattern. New creator collections retain published materials; some Devin Olsen recipes use Fulling Mill-focused equivalents.</footer>
   </div>
  </main>
  {current&&<div className="modal-backdrop" onClick={()=>setSelected(null)}><section className="detail" role="dialog" aria-modal="true" aria-label={current.name} onClick={e=>e.stopPropagation()}>
   <div className="detail-top"><div className="eyebrow">{current.collection} / {current.category}</div><button className="iconbtn" onClick={()=>setSelected(null)} aria-label="Close recipe"><X size={23}/></button></div>
   <div className="detail-heading"><div><h1>{current.name}</h1><p>{current.summary}</p>{current.credit&&<p className="credit">{current.credit}</p>}</div><Swatches p={current}/></div>
   <div className="detail-actions"><button className={`secondary ${state.favorites.includes(current.id)?"active-btn":""}`} onClick={()=>toggle("favorites",current.id)}><Bookmark size={17} fill={state.favorites.includes(current.id)?"currentColor":"none"}/>{state.favorites.includes(current.id)?"Favorited":"Favorite"}</button><button className={`secondary ${state.tied.includes(current.id)?"active-btn":""}`} onClick={()=>toggle("tied",current.id)}><CircleCheck size={17}/>{state.tied.includes(current.id)?"Tied":"Mark tied"}</button>{safeUrl(current.source)&&<a className="primary" href={safeUrl(current.source)} target="_blank" rel="noreferrer">Original tutorial <ExternalLink size={16}/></a>}</div>
   <div className="detail-section"><div className="section-heading"><h2>Materials</h2><span>{ownedCount(current)}/{requiredCount(current)} covered</span></div><div className="progress detail-progress"><span style={{width:requiredCount(current)?ownedCount(current)/requiredCount(current)*100+"%":"0%"}}/></div><div className="recipe-materials">{current.materials.map((m,i)=><label className="recipe-material" key={i}><input type="checkbox" checked={state.owned.includes(materialKey(m))} onChange={()=>toggle("owned",materialKey(m))}/><span className="material-role">{m.role}</span><span><strong>{m.item}</strong>{m.variant&&<small>{m.variant}</small>}</span></label>)}</div>{!current.custom&&<p className="detail-info">{current.collection==="Devin Olsen"?"Selected materials and suggested hook sizes are bench-friendly equivalents; check the original tutorial for the exact variants and bead fit.":"Materials reflect the linked recipe. Explicit alternates satisfy the same requirement, and optional items do not count as missing. Check the original for substitutions and bead fit."}</p>}</div>
   <div className="detail-section"><h2>Bench sequence</h2>{current.steps.length? <>{!current.custom&&<p className="detail-info">Concise tying guide based on the recipe; follow the linked original tutorial for exact technique.</p>}<ol className="steps">{current.steps.map((s,i)=><li key={i}><span>{i+1}</span><p>{s}</p></li>)}</ol></>:<p className="detail-info">Follow the original tutorial linked above for the tying sequence. A written guide has not been added for this recipe.</p>}</div>
   <div className="detail-section"><h2>My notes</h2><textarea placeholder="Bead sizes, favorite colors, tying tweaks, or where it worked..." value={state.notes[current.id]||""} onChange={e=>update(s=>({...s,notes:{...s.notes,[current.id]:e.target.value}}))} disabled={!ready}/></div>
   {current.custom&&<div className="custom-actions"><button className="secondary" onClick={()=>edit(current)}><Pencil size={16}/> Edit recipe</button><button className="danger" onClick={()=>{if(confirm("Delete this custom recipe?")){update(s=>({...s,custom:s.custom.filter(p=>p.id!==current.id)}));setSelected(null)}}}><Trash2 size={16}/> Delete recipe</button></div>}
  </section></div>}
  {form&&<div className="modal-backdrop form-overlay" onClick={()=>setForm(null)}><section className="form-modal" role="dialog" aria-modal="true" aria-label="Add recipe" onClick={e=>e.stopPropagation()}><div className="detail-top"><h2>{editing?"Edit recipe":"Add a recipe"}</h2><button className="iconbtn" aria-label="Close form" onClick={()=>setForm(null)}><X size={22}/></button></div><form onSubmit={saveForm}><label>Pattern name<input required value={form.name} onChange={e=>setForm({...form,name:e.target.value})} placeholder="e.g. Olive Zebra Midge"/></label><div className="form-grid"><label>Collection<input required list="collection-options" value={form.collection} onChange={e=>setForm({...form,collection:e.target.value})}/><datalist id="collection-options">{collections.map(c=><option key={c} value={c}/>)}</datalist></label><label>Category<select value={form.category} onChange={e=>setForm({...form,category:e.target.value})}>{cats.slice(1).map(c=><option key={c}>{c}</option>)}</select></label></div><div className="form-grid"><label>Hook sizes<input value={form.size} onChange={e=>setForm({...form,size:e.target.value})} placeholder="#16–20"/></label><label>Source URL<input type="url" value={form.source} onChange={e=>setForm({...form,source:e.target.value})} placeholder="https://..."/></label></div><label>Description<input value={form.summary} onChange={e=>setForm({...form,summary:e.target.value})} placeholder="Short pattern description"/></label><label>Materials <small>One per line: role | material | color or size</small><textarea rows={5} value={form.materials} onChange={e=>setForm({...form,materials:e.target.value})} placeholder={"Hook | Fulling Mill 5125 | #18\nBead | TFF slotted tungsten bead | Copper"}/></label><label>Tying steps <small>One step per line.</small><textarea rows={5} value={form.steps} onChange={e=>setForm({...form,steps:e.target.value})} placeholder="Start the thread behind the bead..."/></label><div className="form-actions"><button type="button" className="secondary" onClick={()=>setForm(null)}>Cancel</button><button type="submit" className="primary" disabled={!ready}><Check size={17}/> Save recipe</button></div></form></section></div>}
 </div>
}
export default App;

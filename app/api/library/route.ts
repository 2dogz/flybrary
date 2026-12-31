import { and, eq } from "drizzle-orm";
import { getDb } from "../../../db";
import { libraryState } from "../../../db/schema";
import { getChatGPTUser } from "../../chatgpt-auth";
import {validStock,mergeStock,stockKey,type StockEntry} from "../../inventory-stock";
import {normalizeOwnedKeys} from "../../material-canonical";

export const dynamic = "force-dynamic";
const response = (data: unknown, status = 200) => Response.json(data, {status, headers: {"Cache-Control":"no-store"}});
type LibraryData = {custom:unknown[];favorites:string[];tied:string[];owned:string[];notes:Record<string,string>;hidden:string[];stock?:StockEntry[]};
const empty=():LibraryData=>({custom:[],favorites:[],tied:[],owned:[],notes:{},hidden:[],stock:[]});
function validLibrary(data:unknown):data is LibraryData{
 const d=data as LibraryData;
 return !!d&&[d.favorites,d.tied,d.owned,d.hidden].every(a=>Array.isArray(a)&&a.every(s=>typeof s==="string"))&&Array.isArray(d.custom)&&!!d.notes&&typeof d.notes==="object"&&!Array.isArray(d.notes)&&(d.stock===undefined||validStock(d.stock));
}
// Compare-and-swap the latest record rather than overwriting another device's
// changes between a read and a write. Each retry recomputes the stock merge.
async function writeLibrary(userId:string,change:(current:LibraryData)=>LibraryData){
 const db=getDb();
 for(let attempt=0;attempt<5;attempt++){
  const rows=await db.select().from(libraryState).where(eq(libraryState.userId,userId)).limit(1);
  const prior=rows[0];
  const old=prior?JSON.parse(prior.data):empty();
  if(!validLibrary(old))throw new Error("Invalid saved library");
  const next=change(old);
  const data=JSON.stringify(next);
  if(data.length>750000)throw new Error("Library data is too large");
  const updatedAt=new Date().toISOString();
  const result=prior
   ?await db.update(libraryState).set({data,updatedAt}).where(and(eq(libraryState.userId,userId),eq(libraryState.data,prior.data))).returning({id:libraryState.userId})
   :await db.insert(libraryState).values({userId,data,updatedAt}).onConflictDoNothing().returning({id:libraryState.userId});
  if(result.length)return next;
 }
 throw new Error("Library changed concurrently, please retry");
}
export async function GET() {
  const user = await getChatGPTUser();
  if (!user) return response({error:"Sign in required"},401);
  try {
    const rows = await getDb().select().from(libraryState).where(eq(libraryState.userId,user.userId)).limit(1);
    return response({state: rows.length ? JSON.parse(rows[0].data) : null});
  } catch { return response({error:"Unable to load your library"},500); }
}
export async function POST(request:Request){
 const user=await getChatGPTUser();
 if(!user)return response({error:"Sign in required"},401);
 try{
  const raw=await request.text();
  if(raw.length>750000)return response({error:"Inventory data is too large"},413);
  const {stock}=JSON.parse(raw);
  if(!validStock(stock)||!stock.length||stock.length>500)return response({error:"Invalid stock entries"},400);
  const state=await writeLibrary(user.userId,old=>({...old,stock:mergeStock(old.stock||[],stock),owned:normalizeOwnedKeys([...old.owned,...stock.map(stockKey)])}));
  return response({state});
 }catch{return response({error:"Could not save new materials. Please retry."},500);}
}
export async function PUT(request: Request) {
  const user = await getChatGPTUser();
  if (!user) return response({error:"Sign in required"},401);
  try {
    const raw = await request.text();
    if (raw.length > 750000) return response({error:"Library data is too large"},413);
    const data:unknown = JSON.parse(raw);
    if (!validLibrary(data)) return response({error:"Invalid library"},400);
    const replace=request.headers.get("X-Flybrary-Replace")==="backup";
    const state=await writeLibrary(user.userId,old=>{
      if(replace)return data;
      const incoming=normalizeOwnedKeys(data.owned);
      const knownStock=new Set((data.stock||[]).map(stockKey));
      const oldOwned=new Set(normalizeOwnedKeys(old.owned));
      // Older or stale devices do not know about new inventory entries.
      // Preserve those entries and ownership without making known unchecked
      // entries owned again.
      for(const entry of old.stock||[]){
        const key=stockKey(entry);
        if(!knownStock.has(key)&&oldOwned.has(key))incoming.push(key);
      }
      return {...data,stock:mergeStock(old.stock||[],data.stock||[]),owned:normalizeOwnedKeys(incoming)};
    });
    return response({ok:true,state});
  } catch {return response({error:"Unable to save your library"},500);}
}

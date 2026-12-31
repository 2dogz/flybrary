import { eq } from "drizzle-orm";
import { getDb } from "../../../db";
import { libraryState } from "../../../db/schema";
import { getChatGPTUser } from "../../chatgpt-auth";
import {validStock} from "../../inventory-stock";
export const dynamic = "force-dynamic";
const response = (data: unknown, status = 200) => Response.json(data, {status, headers: {"Cache-Control":"no-store"}});
export async function GET() {
  const user = await getChatGPTUser();
  if (!user) return response({error:"Sign in required"},401);
  try {
    const rows = await getDb().select().from(libraryState).where(eq(libraryState.userId,user.userId)).limit(1);
    return response({state: rows.length ? JSON.parse(rows[0].data) : null});
  } catch { return response({error:"Unable to load your library"},500); }
}
export async function PUT(request: Request) {
  const user = await getChatGPTUser();
  if (!user) return response({error:"Sign in required"},401);
  try {
    const raw = await request.text();
    if (raw.length > 750000) return response({error:"Library data is too large"},413);
    const data = JSON.parse(raw);
    if (!data || !Array.isArray(data.custom) || !Array.isArray(data.favorites) || !Array.isArray(data.tied) || !Array.isArray(data.owned) || typeof data.notes !== "object" || !data.notes || Array.isArray(data.notes) || !Array.isArray(data.hidden) || (data.stock!==undefined&&!validStock(data.stock))) return response({error:"Invalid library"},400);
    const value = JSON.stringify(data);
    await getDb().insert(libraryState).values({userId:user.userId,data:value,updatedAt:new Date().toISOString()}).onConflictDoUpdate({target:libraryState.userId,set:{data:value,updatedAt:new Date().toISOString()}});
    return response({ok:true});
  } catch {return response({error:"Unable to save your library"},500);}
}

import data from "./pattern-media.json";
import reviewed from "./pattern-media-reviewed.json";
import flysAndGuides from "./flys-and-guides-media.json";
import type { Pattern } from "./patterns";

export type PatternMedia = {
 image?:string;
 imageSource?:string;
 imageLabel?:string;
 youtube?:string[];
 commercial?:{brand:string;url:string;title:string};
};
const index:Record<string,PatternMedia> = data;
const curated:Record<string,PatternMedia> = reviewed;
const guidePhotos:Record<string,PatternMedia> = flysAndGuides;
export function safeHttp(s?:string){try{const u=new URL(s||"");return ["https:","http:"].includes(u.protocol)?u.href:""}catch{return ""}}
export function videoId(s:string){
 try{
  const u=new URL(s), host=u.hostname.replace(/^www\./,"");
  if(host==="youtu.be")return u.pathname.split("/")[1]?.match(/^[\w-]{11}$/)?.[0];
  if(host==="youtube.com"||host==="m.youtube.com"||host==="youtube-nocookie.com"){
   const id=u.searchParams.get("v")||u.pathname.match(/^\/(?:embed|shorts|live)\/([\w-]{11})/)?.[1];
   return id?.match(/^[\w-]{11}$/)?.[0];
  }
 }catch{}
}
export function patternMedia(p:Pattern):PatternMedia {
 const entry={...index[p.id],...curated[p.id],...guidePhotos[p.id]};
 // Extract explicit video references from all existing recipe fields, not just source.
 const links=JSON.stringify(p).match(/https?:\/\/[^\s"'<>\\]+/g)||[];
 const ids=[...(entry.youtube||[]),...links].map(videoId).filter((v):v is string=>Boolean(v));
 const youtube=[...new Set(ids)].map(id=>"https://www.youtube.com/watch?v="+id);
 if(entry.image)return {...entry,youtube};
 return youtube.length?{...entry,youtube,image:"https://i.ytimg.com/vi/"+videoId(youtube[0])+"/hqdefault.jpg",imageSource:youtube[0],imageLabel:"Tutorial thumbnail"}:{...entry,youtube};
}
export const photoSearch=(p:Pattern)=>"https://www.google.com/search?tbm=isch&q="+encodeURIComponent(p.name+" "+p.collection+" fly pattern");

import type { Pattern } from "./patterns";
import type { PatternMedia } from "./pattern-media";
import type { ColorwayEntry } from "./streamer-colorways";

export type CatalogItem = {
  pattern: Pattern;
  order?: number;
  media?: PatternMedia;
  colorways?: ColorwayEntry;
  research?: unknown;
};

export type CatalogSnapshot = {
  patterns: Pattern[];
  media: Record<string, PatternMedia>;
  colorways: Record<string, ColorwayEntry>;
};

export type CatalogStorage = {
  subscribe: (onData: (snapshot: CatalogSnapshot) => void, onError: () => void) => () => void;
};

export function catalogFromShards(shards: unknown[]): CatalogSnapshot {
  if (!shards.length) throw new Error("Shared catalog is empty.");
  const ordered: {pattern:Pattern;order:number}[] = [];
  const media: Record<string, PatternMedia> = {};
  const colorways: Record<string, ColorwayEntry> = {};
  const ids = new Set<string>();
  for (const shard of shards) {
    if (!shard || typeof shard !== "object") throw new Error("Invalid catalog shard.");
    const data = shard as {schemaVersion?:unknown;items?:unknown};
    if (data.schemaVersion !== 1 || !Array.isArray(data.items)) throw new Error("Unsupported catalog shard.");
    for (const item of data.items as CatalogItem[]) {
      const p = item?.pattern;
      if (!p || typeof p.id !== "string" || !p.id || typeof p.name !== "string" ||
          typeof p.collection !== "string" || typeof p.category !== "string" ||
          typeof p.summary !== "string" || typeof p.source !== "string" ||
          typeof p.size !== "string" || !Array.isArray(p.colors) ||
          !p.colors.every(value=>typeof value === "string") ||
          !Array.isArray(p.materials) || !p.materials.every(m=>m &&
            typeof m.role === "string" && typeof m.item === "string" && typeof m.variant === "string") ||
          !Array.isArray(p.steps) || !p.steps.every(value=>typeof value === "string") || ids.has(p.id) ||
          item.media && (typeof item.media !== "object" || Array.isArray(item.media)) ||
          item.media?.photos && (!Array.isArray(item.media.photos) ||
            !item.media.photos.every(photo=>photo && typeof photo.image === "string" &&
              typeof photo.label === "string" &&
              (photo.imageSource === undefined || typeof photo.imageSource === "string") &&
              (photo.imageLabel === undefined || typeof photo.imageLabel === "string"))) ||
          item.colorways && (!Array.isArray(item.colorways.variants) ||
            typeof item.colorways.tutorialLabel !== "string")) {
        throw new Error("Invalid or duplicate catalog pattern.");
      }
      ids.add(p.id);
      ordered.push({pattern:p,order:typeof item.order === "number" ? item.order : Number.MAX_SAFE_INTEGER});
      if (item.media) media[p.id] = item.media;
      if (item.colorways) colorways[p.id] = item.colorways;
    }
  }
  return { patterns:ordered.sort((a,b)=>a.order-b.order).map(item=>item.pattern), media, colorways };
}

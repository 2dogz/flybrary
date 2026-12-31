import dryFlies from "./collections/fg-dry-flies.json";
import nymphPatterns from "./collections/fg-nymph-patterns.json";
import streamers from "./collections/fg-streamers.json";
import warmwaterFlies from "./collections/fg-warmwater-flies.json";
import type { Material, Pattern } from "./patterns";

export const flysAndGuidesTyer = "Jeremy Hunt";

type CatalogEntry = {
  id: string;
  name: string;
  collection: string;
  category: string;
  galleryUrl: string;
  patternUrl: string | null;
  summary?: string;
  recipe: {
    status: string;
    hookSizes: string | null;
    materials: Material[];
    steps: string[];
  } | null;
};

function toPattern(entry: CatalogEntry): Pattern {
  // Partial lists stay in the research files so they cannot count toward tying readiness.
  const recipe = entry.recipe?.status === "verified" ? entry.recipe : null;
  return {
    id: entry.id,
    name: entry.name,
    collection: entry.collection,
    tyer: flysAndGuidesTyer,
    category: entry.category,
    source: entry.patternUrl ?? entry.galleryUrl,
    summary: entry.summary ?? "",
    size: recipe?.hookSizes ?? "",
    colors: [],
    materials: recipe?.materials ?? [],
    steps: recipe?.steps ?? [],
  };
}

export const flysAndGuidesPatterns = [...dryFlies, ...nymphPatterns, ...streamers, ...warmwaterFlies].map(toPattern);

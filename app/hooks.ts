import { canonicalMaterial, canonicalMaterialKey } from "./material-canonical";
import { compareHookSpecs, hookCatalog, hookSpecDetails } from "./hook-catalog";
import type { Material, Pattern } from "./patterns";

const models: Record<string, string> = {
  "daiichi 1130": "Curved scud / pupa",
  "tiemco 2487": "Curved scud / pupa",
  "tiemco 2487bl": "Curved scud / pupa",
  "mfc 7048": "Curved scud / pupa",
  "mfc 7045": "Curved scud / pupa",
  "kona bc1": "Curved scud / pupa",
  "mfc 7203": "Jig nymph",
  "mfc 7204": "Jig nymph",
  "mfc 7220": "Jig nymph",
  "fulling mill 5045": "Jig nymph",
  "fulling mill 5125": "Jig nymph",
  "fulling mill 5130": "Jig nymph",
  "fulling mill 5140": "Jig nymph",
  "daiichi 2220": "Long streamer",
  "daiichi 2460": "Long streamer",
  "daiichi 2461": "Long streamer",
  "mfc 7050": "Long streamer",
  "mfc 7052": "Vertical eye streamer",
  "tiemco 100": "Standard dry",
  "tiemco 100bl": "Standard dry",
  "tiemco 100spbl": "Standard dry",
  "tiemco 100sp-bl": "Standard dry",
  "fulling mill 5050": "Standard dry",
};

const modelMatchers = Object.keys(models).sort((a,b)=>b.length-a.length)
  .map(model=>({model, pattern:new RegExp(`\\b${model}\\b`)}));

export function hookModel(material: Material) {
  const name = canonicalMaterial(material).item.toLowerCase().replace(/\b(?:tmc\s*|tiemco\s+(?:tmc\s*)?)(\d+)/g, "tiemco $1");
  // A string with several alternatives does not identify a single model.
  if (/\bor\b|;/.test(name)) return undefined;
  return modelMatchers.find(({pattern}) => pattern.test(name))?.model;
}

export function hookFamily(material: Material) {
  const model = hookModel(material);
  return model ? models[model] : undefined;
}

export function getHookSpecs(material: Material) {
  const model = hookModel(material);
  return model ? hookCatalog[model] : undefined;
}

function normalizeHookSearch(value: string) {
  return value.toLowerCase().replace(/nickle/g, "nickel").replace(/°/g, " degree")
    .replace(/(\d)\s*x\s*/g, "$1x ").replace(/\bgap\b/g, "gape")
    .replace(/\bdegrees\b/g, "degree").replace(/[^a-z0-9]+/g, " ").trim();
}

export function matchesHookSpecs(material: Material, query: string) {
  const spec = getHookSpecs(material);
  if (!spec) return false;
  const words = normalizeHookSearch(query).split(" ").filter(Boolean);
  const source = normalizeHookSearch([material.item, material.variant, hookFamily(material),
    ...hookSpecDetails(spec).flat()].join(" "));
  const tokens = new Set(source.split(" "));
  return words.length > 0 && words.every(word => tokens.has(word));
}

export function isHookRequirement(material: Material) {
  return /\bhooks?\b/i.test(material.role);
}

export function expandHookSizes(text: string): string[] | undefined {
  const match = text.trim().match(/^(?:sizes?\s*)?#?(\d+(?:\/0)?)(?:\s*[-–—]\s*#?(\d+))?$/i);
  if (!match) return undefined;
  const [, first, last] = match;
  if (!last) return [first.includes("/") ? first : String(Number(first))];
  const min = Math.min(Number(first), Number(last));
  const max = Math.max(Number(first), Number(last));
  if (!Number.isFinite(min) || max - min > 40) return undefined;
  const step = (max - min) % 2 === 0 ? 2 : 1;
  return Array.from({ length: (max - min) / step + 1 }, (_, i) => String(min + i * step));
}

function sizes(material: Material, fallback = "") {
  const text = material.variant || material.item.match(/(?:#|\bsize\s+)(\d+(?:\/0)?(?:\s*[-–]\s*#?\d+)?)/i)?.[1] || fallback;
  const accepted = expandHookSizes(text);
  return accepted ? new Set(accepted) : undefined;
}

export const hookApprovalKey = (p: Pattern, m: Material) =>
  JSON.stringify([p.id, m.role.toLowerCase(), canonicalMaterialKey(m), p.size]);

export function getOwnedHooks(owned: readonly string[]) {
  return owned.flatMap(key => {
    const [item, variant = ""] = key.split("|");
    const material = { role: "Hook", item, variant };
    const model = hookModel(material);
    return model ? [{ key, model, family: models[model], material, sizes: sizes(material) }] : [];
  });
}

export function hookChoices(p: Pattern, m: Material, stock: ReturnType<typeof getOwnedHooks>) {
  const model = hookModel(m);
  const family = hookFamily(m);
  if (!model || !family || !isHookRequirement(m)) return [];
  const accepted = sizes(m, p.size);
  return stock.flatMap(hook => {
    if (hook.family !== family) return [];
    const sizeMatches = !!accepted && !!hook.sizes && [...hook.sizes].every(size => accepted.has(size));
    const comparison = compareHookSpecs(hookCatalog[model], hookCatalog[hook.model]);
    return [{ ...hook, exact: model === hook.model && sizeMatches, sizeMatches, comparison }];
  }).sort((a, b) => Number(b.exact) - Number(a.exact) || Number(b.sizeMatches) - Number(a.sizeMatches) ||
    a.comparison.differences.length - b.comparison.differences.length ||
    b.comparison.shared.length - a.comparison.shared.length);
}

import { canonicalMaterial, canonicalMaterialKey } from "./material-canonical";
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

export function hookModel(material: Material) {
  const name = canonicalMaterial(material).item.toLowerCase().replace(/\b(?:tmc\s*|tiemco\s+(?:tmc\s*)?)(\d+)/g, "tiemco $1");
  // A string with several alternatives does not identify a single model.
  if (/\bor\b|;/.test(name)) return undefined;
  return Object.keys(models).find(model => new RegExp(`\\b${model}\\b`).test(name));
}

export function hookFamily(material: Material) {
  const model = hookModel(material);
  return model ? models[model] : undefined;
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
    return [{ ...hook, exact: model === hook.model && sizeMatches, sizeMatches }];
  }).sort((a, b) => Number(b.exact) - Number(a.exact) || Number(b.sizeMatches) - Number(a.sizeMatches));
}

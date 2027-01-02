import { materialKey, type Material, type Pattern } from "./patterns";

// A documented alternate satisfies the same tying requirement as its primary.
// Repeated unqualified roles (e.g. two layers of dubbing) remain separate.
const alternate = /\s*\(?(?:alternate|alt)(?:\s*\d+)?\)?\s*$/i;
const preferred = /\s*\(?preferred\)?\s*$/i;
const optional = /^(?:optional\b\s*)|\(optional\)\s*$/i;
const roleKey = (role: string) => role.replace(alternate, "").replace(preferred, "").trim().toLowerCase();

export function requiredMaterialGroups(p: Pattern): Material[][] {
  const groups: Material[][] = [];
  const alternatives: Material[] = [];
  for (const m of p.materials) {
    if (optional.test(m.role)) continue;
    if (alternate.test(m.role)) alternatives.push(m);
    else groups.push([m]);
  }
  for (const m of alternatives) {
    const matching = groups.filter(g => roleKey(g[0].role) === roleKey(m.role));
    // Keep ambiguous alternates visible, but don't invent a substitution.
    if (matching.length === 1) matching[0].push(m);
    else groups.push([m]);
  }
  return groups;
}
export type MaterialCoverage = (pattern: Pattern, material: Material) => boolean;

export function materialReadiness(p: Pattern, owned: ReadonlySet<string>, extra?: MaterialCoverage) {
  const groups = requiredMaterialGroups(p);
  return {total: groups.length, covered: groups.filter(g => g.some(m => owned.has(materialKey(m)) || extra?.(p, m))).length};
}
export function missingPrimaryKeys(patterns: Pattern[], owned: ReadonlySet<string>, extra?: MaterialCoverage) {
  const keys = new Set<string>();
  for (const p of patterns) for (const g of requiredMaterialGroups(p)) {
    if (!g.some(m => owned.has(materialKey(m)) || extra?.(p, m))) keys.add(materialKey(g[0]));
  }
  return keys;
}

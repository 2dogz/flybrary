#!/usr/bin/env node
// Convert research-agent pattern arrays to the shared catalog upload format.
import { readFileSync, writeFileSync } from "node:fs";

const args = process.argv.slice(2);
const value = name => args[args.indexOf(name) + 1];
if (!["--input", "--output"].every(name => args.includes(name))) {
  throw Error("Usage: node scripts/prepare-catalog-upload.mjs --input research.json --output upload.json");
}
const source = JSON.parse(readFileSync(value("--input"), "utf8"));
const entries = Array.isArray(source) ? source : source.items;
if (!Array.isArray(entries) || !entries.length) throw Error("Expected a nonempty array of patterns.");

const ids = new Set();
const items = entries.map(entry => {
  if (!entry || typeof entry !== "object") throw Error("Invalid research entry.");
  if (entry.pattern) return entry;
  let pattern;
  if (entry.collection === "Flys and Guides" && "galleryUrl" in entry) {
    const recipe = entry.recipe?.status === "verified" ? entry.recipe : null;
    pattern = {
      id: entry.id, name: entry.name, collection: entry.collection, tyer: "Jeremy Hunt",
      category: entry.category, source: entry.patternUrl ?? entry.galleryUrl,
      summary: entry.summary ?? "", size: recipe?.hookSizes ?? "", colors: [],
      materials: recipe?.materials ?? [], steps: recipe?.steps ?? [],
    };
  } else pattern = entry;
  if (!["id", "name", "collection", "category", "summary", "source", "size"].every(key => typeof pattern[key] === "string") ||
      !pattern.id || !pattern.name || !pattern.collection || !Array.isArray(pattern.materials) ||
      !pattern.materials.every(m => m && ["role", "item", "variant"].every(key => typeof m[key] === "string")) ||
      !Array.isArray(pattern.steps) || !pattern.steps.every(s => typeof s === "string") ||
      !Array.isArray(pattern.colors) || !pattern.colors.every(c => typeof c === "string") || ids.has(pattern.id)) {
    throw Error(`Invalid or duplicate pattern: ${pattern.id}`);
  }
  ids.add(pattern.id);
  return { pattern, ...(pattern === entry ? {} : { research: entry }) };
});
writeFileSync(value("--output"), JSON.stringify({ schemaVersion: 1, items }, null, 2) + "\n");
console.log(`Prepared ${items.length} catalog patterns.`);

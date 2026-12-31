#!/usr/bin/env node
import { readFileSync, writeFileSync } from "node:fs";

const args = process.argv.slice(2);
const value = name => args[args.indexOf(name) + 1];
if (!["--catalog", "--media", "--output"].every(name => args.includes(name))) {
  throw Error("Usage: node scripts/merge-catalog-media.mjs --catalog backup.json --media media.json --output updated.json");
}
const catalog = JSON.parse(readFileSync(value("--catalog"), "utf8"));
const media = JSON.parse(readFileSync(value("--media"), "utf8"));
if (catalog.schemaVersion !== 1 || !Array.isArray(catalog.items) || !media || Array.isArray(media)) {
  throw Error("Invalid catalog or media file.");
}
const known = new Set(catalog.items.map(item => item.pattern.id));
for (const id of Object.keys(media)) if (!known.has(id)) throw Error(`Unknown pattern: ${id}`);
for (const item of catalog.items) if (media[item.pattern.id]) item.media = { ...item.media, ...media[item.pattern.id] };
writeFileSync(value("--output"), JSON.stringify(catalog, null, 2) + "\n");
console.log(`Merged media for ${Object.keys(media).length} patterns.`);

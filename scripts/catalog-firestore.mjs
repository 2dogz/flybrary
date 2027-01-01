#!/usr/bin/env node
// Upload or export the shared catalog using the account signed in to Firebase CLI.
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { readFileSync, realpathSync, writeFileSync } from "node:fs";

const args = process.argv.slice(2);
const option = name => args[args.indexOf(name) + 1];
const project = args.includes("--project") ? option("--project") : "";
const file = args.includes("--file") ? option("--file") : "";
const exportFile = args.includes("--export") ? option("--export") : "";
const apply = args.includes("--apply");
if (!/^[a-z][a-z0-9-]+$/.test(project) || Boolean(file) === Boolean(exportFile)) {
  throw Error("Usage: node scripts/catalog-firestore.mjs --project PROJECT (--file catalog.json [--apply] | --export backup.json)");
}

const firebaseBinary = realpathSync(execFileSync("which", ["firebase"], { encoding: "utf8" }).trim());
const firebaseRequire = createRequire(firebaseBinary);
const auth = firebaseRequire("../auth");
const account = auth.getProjectDefaultAccount(process.cwd()) ?? auth.getGlobalDefaultAccount();
if (!account?.tokens?.refresh_token) throw Error("Sign in first with firebase login.");
const token = (await auth.getAccessToken(account.tokens.refresh_token, ["https://www.googleapis.com/auth/cloud-platform"])).access_token;
const root = `https://firestore.googleapis.com/v1/projects/${project}/databases/(default)/documents/catalogShards`;

async function request(url, method = "GET", body) {
  const response = await fetch(url, {
    method,
    headers: { Authorization: `Bearer ${token}`, ...(body ? { "Content-Type": "application/json" } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  if (!response.ok) throw Error(`Firestore ${method} failed (${response.status}): ${(await response.text()).slice(0, 500)}`);
  return response.json();
}

async function readShards() {
  const result = new Map();
  let pageToken = "";
  do {
    const query = new URLSearchParams({ pageSize: "100" });
    if (pageToken) query.set("pageToken", pageToken);
    const page = await request(`${root}?${query}`);
    for (const doc of page.documents ?? []) {
      const id = doc.name.split("/").at(-1);
      const payload = doc.fields?.payload?.stringValue;
      if (!id || typeof payload !== "string") throw Error("Invalid Firestore catalog shard.");
      const data = JSON.parse(payload);
      if (data.schemaVersion !== 1 || !Array.isArray(data.items)) throw Error(`Invalid catalog shard: ${id}`);
      result.set(id, data);
    }
    pageToken = page.nextPageToken ?? "";
  } while (pageToken);
  return result;
}

const shardId = collection => collection.toLowerCase().normalize("NFKD")
  .replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
function validPattern(p) {
  return p && ["id", "name", "collection", "category", "summary", "source", "size"]
    .every(key => typeof p[key] === "string") && p.id && p.name && p.collection &&
    Array.isArray(p.colors) && p.colors.every(value => typeof value === "string") &&
    Array.isArray(p.steps) && p.steps.every(value => typeof value === "string") &&
    Array.isArray(p.materials) && p.materials.every(m => m &&
      ["role", "item", "variant"].every(key => typeof m[key] === "string"));
}
const existing = await readShards();
console.log(`Firebase account: ${account.user.email}; existing shards: ${existing.size}`);

if (exportFile) {
  const items = [...existing.entries()].sort(([a], [b]) => a.localeCompare(b))
    .flatMap(([, shard]) => shard.items);
  writeFileSync(exportFile, JSON.stringify({ schemaVersion: 1, items }, null, 2) + "\n");
  console.log(`Exported ${items.length} patterns to ${exportFile}`);
} else {
  const incoming = JSON.parse(readFileSync(file, "utf8"));
  if (incoming.schemaVersion !== 1 || !Array.isArray(incoming.items) || !incoming.items.length) throw Error("Invalid catalog upload file.");
  const groups = new Map();
  const seen = new Set();
  const existingIds = new Map([...existing].flatMap(([id, shard]) => shard.items.map(item => [item.pattern.id, id])));
  const collectionNames = new Map();
  for (const item of incoming.items) {
    const p = item?.pattern;
    if (!validPattern(p) || seen.has(p.id) ||
        item.media && (typeof item.media !== "object" || Array.isArray(item.media)) ||
        item.media?.photos && (!Array.isArray(item.media.photos) ||
          !item.media.photos.every(photo => photo && typeof photo.image === "string" &&
            typeof photo.label === "string" &&
            (photo.imageSource === undefined || typeof photo.imageSource === "string") &&
            (photo.imageLabel === undefined || typeof photo.imageLabel === "string"))) ||
        item.colorways && (!Array.isArray(item.colorways.variants) || typeof item.colorways.tutorialLabel !== "string") ||
        item.order !== undefined && (!Number.isInteger(item.order) || item.order < 0)) {
      throw Error("Invalid or duplicate pattern in upload.");
    }
    seen.add(p.id);
    const id = shardId(p.collection);
    if (!id) throw Error(`Invalid collection name: ${p.collection}`);
    if (existingIds.has(p.id) && existingIds.get(p.id) !== id) throw Error(`Pattern ${p.id} already belongs to another collection.`);
    if (collectionNames.has(id) && collectionNames.get(id) !== p.collection) throw Error(`Collection slug collision: ${p.collection}`);
    collectionNames.set(id, p.collection);
    if (!groups.has(id)) groups.set(id, []);
    groups.get(id).push(item);
  }
  const changes = [];
  for (const [id, items] of groups) {
    const old = existing.get(id)?.items ?? [];
    const merged = new Map(old.map(item => [item.pattern.id, item]));
    for (const item of items) {
      const previous = merged.get(item.pattern.id) ?? {};
      merged.set(item.pattern.id, { ...previous, ...item });
    }
    const payload = JSON.stringify({ schemaVersion: 1, items: [...merged.values()] });
    if (Buffer.byteLength(payload, "utf8") > 900000) throw Error(`Shard ${id} is too large; split this collection.`);
    if (payload !== JSON.stringify(existing.get(id))) changes.push({ id, payload, count: merged.size });
  }
  console.log(`${incoming.items.length} uploaded patterns across ${groups.size} collections; ${changes.length} shards changed.`);
  for (const change of changes) console.log(`${change.id}: ${change.count} patterns, ${Buffer.byteLength(change.payload)} bytes`);
  if (!apply) console.log("Dry run. Add --apply to write Firestore.");
  else {
    for (const { id, payload } of changes) {
      await request(`${root}/${encodeURIComponent(id)}`, "PATCH", { fields: { payload: { stringValue: payload } } });
      console.log(`Wrote ${id}`);
    }
    const verified = await readShards();
    for (const { id, payload } of changes) {
      if (JSON.stringify(verified.get(id)) !== payload) throw Error(`Verification failed for ${id}`);
    }
    console.log(`Verified ${changes.length} Firestore shards.`);
  }
}

export type HookSpecs = {
  eye?: string;
  eyeOrientation?: string;
  gape?: string;
  shank?: string;
  wire?: string;
  bend?: string;
  point?: string;
  barb?: string;
  finish?: string;
  construction?: string;
  source: string;
};

const fullingMillCatalog = "https://www.royalcastingclub.vlaanderen/news/FullingMill2024.pdf#page=103";

// Missing fields are unpublished or unverified. They don't count as matches.
export const hookCatalog: Readonly<Record<string, HookSpecs>> = {
  "fulling mill 5045": {
    eye: "50°", wire: "2X heavy", point: "Claw", barb: "Barbless", finish: "Black nickel",
    source: "https://www.fullingmill.co.uk/Products-UK/Full-Metal-Jacket-Nymph/FM-Jig-Force-Barbless-Hook-Black-Nickel-S16-UK",
  },
  "fulling mill 5125": {
    eye: "45°", eyeOrientation: "Horizontal", gape: "2X wide", shank: "2X short",
    point: "Claw", barb: "Barbless", finish: "Black nickel", construction: "Forged",
    source: "https://www.fullingmill.co.uk/Jig-Force-Short-Black-Nickel-Barbless-UK",
  },
  "fulling mill 5130": {
    eye: "60°", shank: "2X long", point: "Claw", barb: "Barbless",
    finish: "Black nickel", construction: "Forged", source: fullingMillCatalog,
  },
  "fulling mill 5140": {
    eye: "58°", shank: "Standard", wire: "2X heavy", point: "Straight",
    barb: "Barbless", finish: "Black nickel", source: fullingMillCatalog,
  },
  "fulling mill 5050": {
    eye: "Down", gape: "1X wide", wire: "Standard", barb: "Barbless",
    finish: "Black nickel", source: "https://www.fullingmill.co.uk/Ultimate-Dry-Fly-Black-Nickel-Barbless-UK",
  },
  "daiichi 1130": {
    eye: "Down", gape: "Wide", shank: "1X short", wire: "1X fine", bend: "Continuous curve",
    finish: "Bronze", construction: "Forged",
    source: "https://wilkinsonflyfishing.com/collections/hooks/products/daiichi-1130-multi-use-curved-hook",
  },
  "tiemco 2487": {
    eye: "Down", gape: "2X wide", shank: "2X short", wire: "1X fine", bend: "Continuous curve",
    finish: "Bronze", source: "https://www.theessentialfly.com/TMC2487.html",
  },
  "mfc 7048": {
    eye: "Down", gape: "Wide", shank: "Short", wire: "Fine", bend: "Continuous curve", finish: "Bronze",
    source: "https://www.flyshopnw.com/products/mfc-light-wire-scud-hook-7048",
  },
  "mfc 7045": {
    wire: "Heavy", bend: "Continuous curve",
    source: "https://firstdriftfly.com/hooks/mfc",
  },
  "kona bc1": {
    bend: "Continuous curve", barb: "Barbless", finish: "Black nickel",
    source: "https://www.tridentflyfishing.com/products/kona-bc1-barbless-curved-nymph-scud-pupa-hooks",
  },
  "mfc 7203": {
    eye: "60°", gape: "Extra wide", finish: "Black nickel",
    source: "https://www.avidmax.com/mfc-tactical-jig-hook-barbless/",
  },
  "mfc 7204": {
    gape: "Wide", source: "https://firstdriftfly.com/hooks/mfc",
  },
  "mfc 7220": {
    eye: "60°", barb: "Barbless", finish: "Black nickel",
    source: "https://fredscustomtackle.com/products/mfc-barbless-black-nickel-jig-60-dergree-hook",
  },
  "daiichi 2220": {
    eye: "Down", shank: "4X long", wire: "1X heavy",
    source: "https://www.fishusa.com/Daiichi-2220-Streamer-Hooks/",
  },
  "mfc 7050": {
    gape: "Wide", shank: "3X long",
    source: "https://www.slideinn.com/product/mfc-7050-articulated-streamer-hook/",
  },
  "mfc 7052": {
    eyeOrientation: "Vertical ring", gape: "Wide", shank: "3X long",
    source: "https://www.slideinn.com/product/mfc-7052-vertical-ring-eye-streamer-hook/",
  },
};

const fields = [
  ["eye", "Eye"], ["eyeOrientation", "Eye orientation"], ["gape", "Gape"],
  ["shank", "Shank"], ["wire", "Wire"], ["bend", "Bend"], ["point", "Point"],
  ["barb", "Barb"], ["finish", "Finish"], ["construction", "Construction"],
] as const;

export function hookSpecDetails(spec: HookSpecs) {
  return fields.flatMap(([key, label]) => spec[key] ? [[label, spec[key]] as const] : []);
}

export function compareHookSpecs(original?: HookSpecs, candidate?: HookSpecs) {
  const shared: string[] = [];
  const differences: string[] = [];
  let unknown = 0;
  // Finish and manufacturing process are searchable but don't drive fit.
  for (const [key, label] of fields.slice(0, 8)) {
    const required = original?.[key];
    const available = candidate?.[key];
    if (!required) continue;
    if (!available) unknown++;
    else if (required === available) shared.push(label.toLowerCase());
    else differences.push(`${label.toLowerCase()} ${available} vs ${required}`);
  }
  return { shared, differences, unknown };
}

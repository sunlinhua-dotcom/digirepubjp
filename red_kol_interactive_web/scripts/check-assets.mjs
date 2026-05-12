import { existsSync } from "node:fs";
import { deck } from "../data/deck.js";

const missing = [];

for (const slide of deck) {
  const images = [slide.sourceSlide, ...(slide.media ?? [])].filter(Boolean);
  for (const image of images) {
    if (!existsSync(new URL(`../${image}`, import.meta.url))) {
      missing.push(`${slide.id}: ${image}`);
    }
  }
}

if (missing.length) {
  console.error("Missing assets:");
  for (const item of missing) console.error(`- ${item}`);
  process.exit(1);
}

console.log(`OK: ${deck.length} sections, all referenced assets exist.`);

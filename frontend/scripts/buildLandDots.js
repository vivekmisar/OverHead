// Works out which dots on the globe are land and saves the result.
// Only needed when the grid changes: npm run build:land
import { writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { geoContains } from "d3-geo";
import { feature } from "topojson-client";
import {
  decodeLand,
  dotLongitude,
  dotsInRow,
  ROW_COUNT,
  rowLatitude,
} from "../src/globe/landGrid.js";

const atlas = createRequire(import.meta.url)("world-atlas/land-110m.json");
const land = feature(atlas, atlas.objects.land);

const rows = Array.from({ length: ROW_COUNT }, (_, row) => {
  const runs = [];
  let start = -1;

  for (let i = 0; i <= dotsInRow(row); i += 1) {
    const isLand =
      i < dotsInRow(row) &&
      geoContains(land, [dotLongitude(row, i), rowLatitude(row)]);

    if (isLand && start < 0) start = i;
    if (!isLand && start >= 0) {
      runs.push(start, i - start);
      start = -1;
    }
  }

  return runs;
});

const file = new URL("../src/globe/landDots.json", import.meta.url);
writeFileSync(file, JSON.stringify(rows));
console.log(`Saved ${decodeLand(rows).length} land dots`);

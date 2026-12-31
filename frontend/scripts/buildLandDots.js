// Works out which dots on the globe are land and saves the result, along with
// the coastline itself for the finer dots that appear when zooming in.
// Only needed when the grid changes: npm run build:land
import { writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { geoEquirectangular, geoPath } from "d3-geo";
import { feature } from "topojson-client";
import {
  decodeLand,
  dotLongitude,
  dotsInRow,
  ROW_COUNT,
  rowLatitude,
} from "../src/globe/landGrid.js";

const atlas = createRequire(import.meta.url)("world-atlas/land-50m.json");
const land = feature(atlas, atlas.objects.land);

// Flatten the coastlines into straight edges on a plain longitude/latitude
// map. D3 takes care of land that crosses the edge of the map or a pole.
const edges = [];
const rings = [];
let first = null;
let last = null;

const collector = {
  moveTo(x, y) {
    first = [x, -y];
    last = first;
    rings.push([first]);
  },
  lineTo(x, y) {
    const next = [x, -y];
    edges.push([last, next]);
    rings.at(-1).push(next);
    last = next;
  },
  closePath() {
    edges.push([last, first]);
  },
};

const projection = geoEquirectangular()
  .scale(180 / Math.PI)
  .translate([0, 0]);
geoPath(projection, collector)(land);

// Walking along a line of latitude, every coastline crossed switches between
// sea and land. That is far quicker than testing each dot on its own.
function crossings(latitude) {
  return edges
    .filter(([a, b]) => a[1] > latitude !== b[1] > latitude)
    .map(([a, b]) => a[0] + ((latitude - a[1]) / (b[1] - a[1])) * (b[0] - a[0]))
    .sort((a, b) => a - b);
}

const rows = Array.from({ length: ROW_COUNT }, (_, row) => {
  const coast = crossings(rowLatitude(row));
  const runs = [];
  let crossed = 0;
  let start = -1;

  for (let i = 0; i <= dotsInRow(row); i += 1) {
    while (crossed < coast.length && coast[crossed] <= dotLongitude(row, i)) {
      crossed += 1;
    }
    const isLand = i < dotsInRow(row) && crossed % 2 === 1;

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

// Each ring starts with a point and continues with the steps to the next ones,
// in hundredths of a degree (about 1 km). Small numbers keep the file small.
const coastline = rings.map((ring) => {
  const steps = [];
  let x = 0;
  let y = 0;
  for (const point of ring) {
    const [nextX, nextY] = point.map((value) => Math.round(value * 100));
    if (steps.length && nextX === x && nextY === y) continue;
    steps.push(nextX - x, nextY - y);
    x = nextX;
    y = nextY;
  }
  return steps;
});

const coastFile = new URL("../src/globe/coastline.json", import.meta.url);
writeFileSync(coastFile, JSON.stringify(coastline));
console.log(`Saved ${coastline.flat().length / 2} coastline points`);

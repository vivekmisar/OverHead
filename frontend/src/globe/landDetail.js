import { toVector } from "../lib/geo.js";
import { dotsInRow, ROW_COUNT, rowLatitude, STEP_DEGREES } from "./landGrid.js";

// Zooming in doubles the grid of land dots again and again. Every new level
// adds dots exactly halfway between the ones already there.

// A level's dots start to appear once the gaps they fill are this wide, in
// pixels, and reach full size at the second width.
const GAP_START = 12;
const GAP_FULL = 19;

const BASE_GAP = (STEP_DEGREES * Math.PI) / 180;
const MAX_LEVEL = 12;

// How far the zoom has gone, in doublings: level n appears from n - 1 on.
export function detailAt(groundPerPixel) {
  return Math.log2(BASE_GAP / groundPerPixel / GAP_START);
}

export const FULL_AFTER = Math.log2(GAP_FULL / GAP_START);

export function levelsNeeded(detail) {
  return Math.min(Math.max(Math.floor(detail) + 1, 0), MAX_LEVEL);
}

// Dots grow with the globe at first, then shrink steadily as you go closer.
export function dotDiameter(groundPerPixel) {
  const gap = BASE_GAP / groundPerPixel;
  return Math.min(gap * 0.5, 2 + 2.2 * (Math.max(gap, 8) / 8) ** -0.4);
}

// Sorts coastline edges into one-degree bands of latitude, so finding the
// coast along a line of latitude only means checking one band.
export function indexCoastline(rings) {
  const bands = Array.from({ length: 180 }, () => []);
  const bandOf = (latitude) =>
    Math.min(Math.max(Math.floor(latitude) + 90, 0), 179);

  for (const ring of rings) {
    const points = [];
    let x = 0;
    let y = 0;
    for (let i = 0; i < ring.length; i += 2) {
      x += ring[i];
      y += ring[i + 1];
      points.push([x / 100, y / 100]);
    }

    points.forEach((a, i) => {
      const b = points[(i + 1) % points.length];
      if (a[1] === b[1]) return;
      const top = bandOf(Math.max(a[1], b[1]));
      for (let band = bandOf(Math.min(a[1], b[1])); band <= top; band += 1) {
        bands[band].push([a, b]);
      }
    });
  }

  // Longitudes where the coast crosses a latitude, west to east. Land lies
  // between the first and second, the third and fourth, and so on.
  return (latitude) =>
    bands[bandOf(latitude)]
      .filter(([a, b]) => a[1] > latitude !== b[1] > latitude)
      .map(([a, b]) => a[0] + ((latitude - a[1]) / (b[1] - a[1])) * (b[0] - a[0]))
      .sort((a, b) => a - b);
}

// How many times a grid position can be halved, which tells how early in the
// zoom its dot appeared.
function halvings(n, limit) {
  let count = 0;
  while (count < limit && n % 2 === 0) {
    n /= 2;
    count += 1;
  }
  return count;
}

// Every land dot of levels 1 to `levels` within `radius` degrees of a point.
// Level 0 is the whole-globe grid, which is always drawn.
export function createDetail(crossingsAt, latitude, longitude, radius, levels) {
  const positions = [];
  const births = [];
  const split = 2 ** levels;

  // The circle spans more longitude towards the poles.
  const widest =
    Math.sin((radius * Math.PI) / 180) / Math.cos((latitude * Math.PI) / 180);
  const reach =
    radius < 90 && Math.abs(latitude) + radius < 90 && widest < 1
      ? (Math.asin(widest) * 180) / Math.PI
      : 180;

  const south = Math.max(latitude - radius, -90);
  const north = Math.min(latitude + radius, 90);
  const firstRow = Math.max(Math.floor((south + 90) / STEP_DEGREES), 0);
  const lastRow = Math.min(Math.floor((north + 90) / STEP_DEGREES), ROW_COUNT - 1);

  for (let row = firstRow; row <= lastRow; row += 1) {
    const middle = rowLatitude(row);
    const spacing = 360 / (dotsInRow(row) * split);
    const offset = -180 + (spacing * split) / 2;

    const line = STEP_DEGREES / split;
    const from = Math.max(Math.ceil((south - middle) / line), 1 - split / 2);
    const to = Math.min(Math.floor((north - middle) / line), split / 2);

    for (let j = from; j <= to; j += 1) {
      const lat = middle + j * line;
      const lineHalvings = halvings(j, levels);
      const coast = crossingsAt(lat);

      for (let c = 0; c + 1 < coast.length; c += 2) {
        // The view can reach past the edge of the map at 180 degrees.
        for (const turn of [-360, 0, 360]) {
          const west = Math.max(coast[c] + turn, longitude - reach);
          const east = Math.min(coast[c + 1] + turn, longitude + reach);
          const last = Math.floor((east - offset) / spacing);

          for (let i = Math.ceil((west - offset) / spacing); i <= last; i += 1) {
            const birth = levels - Math.min(lineHalvings, halvings(i, levels));
            if (birth === 0) continue;
            positions.push(...toVector(lat, offset + i * spacing));
            births.push(birth);
          }
        }
      }
    }
  }

  return { positions, births };
}

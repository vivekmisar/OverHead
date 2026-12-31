import { Vector3 } from "three";
import { positionAt } from "./planeData.js";

const point = new Vector3();

// Finds the plane nearest to a point on the canvas, within `radius` pixels.
export function pickPlane(planes, now, camera, size, x, y, radius) {
  let nearest = null;
  let shortest = radius;

  for (const [icao24, plane] of planes) {
    point.fromArray(positionAt(plane, now));

    // Skip planes hidden behind the globe.
    if (point.dot(camera.position) <= 1) continue;

    point.project(camera);
    const distance = Math.hypot(
      ((point.x + 1) / 2) * size.width - x,
      ((1 - point.y) / 2) * size.height - y
    );

    if (distance < shortest) {
      shortest = distance;
      nearest = icao24;
    }
  }

  return nearest;
}

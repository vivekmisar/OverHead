// Geometry on a globe with radius 1. The y axis points to the north pole
// and the x axis to latitude 0, longitude 0.
export const EARTH_RADIUS_METERS = 6_371_000;

const toRadians = (degrees) => (degrees * Math.PI) / 180;

export function toVector(latitude, longitude) {
  const lat = toRadians(latitude);
  const lon = toRadians(longitude);

  return [
    Math.cos(lat) * Math.cos(lon),
    Math.sin(lat),
    -Math.cos(lat) * Math.sin(lon),
  ];
}

export function toLatLon([x, y, z]) {
  const latitude = Math.asin(Math.min(Math.max(y / Math.hypot(x, y, z), -1), 1));
  return [(latitude * 180) / Math.PI, (Math.atan2(-z, x) * 180) / Math.PI];
}

// The direction of travel, as a vector lying flat on the globe's surface.
// Track is measured clockwise from north, as OpenSky reports it.
export function toHeading(latitude, longitude, trackDegrees) {
  const lat = toRadians(latitude);
  const lon = toRadians(longitude);
  const north = Math.cos(toRadians(trackDegrees));
  const east = Math.sin(toRadians(trackDegrees));

  return [
    -Math.sin(lat) * Math.cos(lon) * north - Math.sin(lon) * east,
    Math.cos(lat) * north,
    Math.sin(lat) * Math.sin(lon) * north - Math.cos(lon) * east,
  ];
}

// Moves along the curve of the globe. `angle` is distance / radius.
export function moveAlong(position, heading, angle) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);

  return position.map((p, i) => p * c + heading[i] * s);
}

function angleBetween(a, b) {
  const dot = a.reduce((sum, value, i) => sum + value * b[i], 0);
  return Math.acos(Math.min(Math.max(dot, -1), 1));
}

// A point part of the way (0 to 1) along the shortest route from a to b.
export function interpolate(a, b, amount) {
  const angle = angleBetween(a, b);
  const sin = Math.sin(angle);
  if (sin < 1e-6) return b;

  const fromA = Math.sin((1 - amount) * angle) / sin;
  const fromB = Math.sin(amount * angle) / sin;
  return a.map((value, i) => value * fromA + b[i] * fromB);
}

// Adds points between distant waypoints, so the line follows the curve of
// the globe instead of cutting through it.
export function curvePath(points, maxAngle = 0.004) {
  const curve = [points[0]];

  for (let i = 1; i < points.length; i += 1) {
    const steps = Math.ceil(angleBetween(points[i - 1], points[i]) / maxAngle);
    for (let step = 1; step <= steps; step += 1) {
      curve.push(interpolate(points[i - 1], points[i], step / steps));
    }
  }

  return curve;
}

export function pathLengthMeters(points) {
  let angle = 0;
  for (let i = 1; i < points.length; i += 1) {
    angle += angleBetween(points[i - 1], points[i]);
  }
  return angle * EARTH_RADIUS_METERS;
}

// Points from the Earth to the sun. Accurate to about a degree, which is
// plenty for drawing day and night.
export function sunDirection(date) {
  const startOfYear = Date.UTC(date.getUTCFullYear(), 0, 0);
  const dayOfYear = (date.getTime() - startOfYear) / 86_400_000;
  const hours =
    date.getUTCHours() + date.getUTCMinutes() / 60 + date.getUTCSeconds() / 3600;

  // How far north or south the sun is, which gives us the seasons.
  const latitude =
    -23.44 * Math.cos((2 * Math.PI * (dayOfYear + 10)) / 365.25);

  // The sun runs up to 16 minutes ahead of or behind the clock.
  const b = (2 * Math.PI * (dayOfYear - 81)) / 364;
  const correctionMinutes =
    9.87 * Math.sin(2 * b) - 7.53 * Math.cos(b) - 1.5 * Math.sin(b);

  const longitude = -15 * (hours - 12 + correctionMinutes / 60);

  return toVector(latitude, longitude);
}

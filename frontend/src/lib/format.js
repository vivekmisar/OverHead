const number = new Intl.NumberFormat("en", { maximumFractionDigits: 0 });
const DIRECTIONS = [
  "North", "North-east", "East", "South-east",
  "South", "South-west", "West", "North-west",
];

export const count = (value) => number.format(value);
export const metres = (value) => `${number.format(value)} m`;
export const feet = (value) =>
  `${number.format(Math.round((value * 3.28084) / 100) * 100)} ft`;
export const kmPerHour = (value) => `${number.format(value * 3.6)} km/h`;
export const knots = (value) => `${number.format(value * 1.94384)} knots`;
export const kilometres = (value) => `${number.format(value / 1000)} km`;

export function direction(degrees) {
  return DIRECTIONS[Math.round(degrees / 45) % 8];
}

export function duration(seconds) {
  const minutes = Math.max(1, Math.round(seconds / 60));
  if (minutes < 60) return `${minutes} min`;
  return `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
}

// Below 1 m/s is just noise in level flight.
export function climb(metersPerSecond) {
  if (metersPerSecond > 1) return "Climbing";
  if (metersPerSecond < -1) return "Descending";
  return "Level flight";
}

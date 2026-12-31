// The area we track, in decimal degrees.
// OpenSky charges by area: any box over 400 square degrees costs 4 credits,
// so the whole world costs the same as a single large country.
export const TRACKED_REGION = {
  name: "World",
  bounds: {
    lamin: -90,
    lomin: -180,
    lamax: 90,
    lomax: 180,
  },
};

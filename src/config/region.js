// The area we track, in decimal degrees.
// OpenSky charges by area: any box over 400 square degrees costs 4 credits,
// the same as a global request. The daily allowance is 4,000 credits.
export const TRACKED_REGION = {
  name: "India",
  bounds: {
    lamin: 6,
    lomin: 68,
    lamax: 37,
    lomax: 98,
  },
};

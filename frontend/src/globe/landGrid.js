// The land on the globe is drawn as evenly spaced dots, in rows of latitude.
// The build script and the app share this grid, so the data file only has to
// say which dots in each row are land.
export const STEP_DEGREES = 0.75;
export const ROW_COUNT = 180 / STEP_DEGREES;

export function rowLatitude(row) {
  return -90 + STEP_DEGREES * (row + 0.5);
}

// Circles of latitude shrink towards the poles, so they need fewer dots.
export function dotsInRow(row) {
  const shrink = Math.cos((rowLatitude(row) * Math.PI) / 180);
  return Math.max(1, Math.round((360 / STEP_DEGREES) * shrink));
}

export function dotLongitude(row, index) {
  return -180 + (360 * (index + 0.5)) / dotsInRow(row);
}

// Each row is a list of [first land dot, how many follow] pairs, flattened.
export function decodeLand(rows) {
  const dots = [];

  rows.forEach((runs, row) => {
    for (let i = 0; i < runs.length; i += 2) {
      for (let n = 0; n < runs[i + 1]; n += 1) {
        dots.push([rowLatitude(row), dotLongitude(row, runs[i] + n)]);
      }
    }
  });

  return dots;
}

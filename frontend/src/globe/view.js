import { Vector3 } from "three";

// Measurements of what the camera sees. The globe has radius 1, so a height
// of 0.001 is about 6 km above the ground.
export const cameraHeight = (camera) => camera.position.length() - 1;

// How much ground one pixel covers in the middle of the view.
export function groundPerPixel(camera, size) {
  const halfAngle = (camera.fov * Math.PI) / 360;
  return (2 * Math.tan(halfAngle) * cameraHeight(camera)) / size.height;
}

// Planes float a little above the ground so the globe never cuts into them.
// The gap shrinks with the camera's height, or the camera would end up below.
export const planeLift = (camera) => Math.min(0.004, cameraHeight(camera) * 0.005);

const direction = new Vector3();

// The point on the ground under a point on the canvas, or null for the sky.
export function groundAt(camera, size, x, y) {
  direction
    .set((x / size.width) * 2 - 1, 1 - (y / size.height) * 2, 0.5)
    .unproject(camera)
    .sub(camera.position)
    .normalize();

  const { position } = camera;
  const towards = position.dot(direction);
  const inside = towards ** 2 - (position.lengthSq() - 1);
  if (towards > 0 || inside < 0) return null;

  return position
    .clone()
    .addScaledVector(direction, -towards - Math.sqrt(inside))
    .toArray();
}
